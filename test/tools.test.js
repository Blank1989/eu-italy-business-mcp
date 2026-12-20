import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "../src/client.js";
import { callTool } from "../src/tools.js";

// Stubbed fetch: records requests, returns canned JSON per host/path.
function stubClient(handler) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url: String(url), opts });
    const { status = 200, body } = handler(String(url), opts);
    return { ok: status < 300, status, text: async () => JSON.stringify(body) };
  };
  return { client: createClient({ apiKey: "test-key", env: {}, fetchImpl }), calls };
}

test("validate_eu_vat_number strips prefix and hits VIES API", async () => {
  const { client, calls } = stubClient(() => ({ body: { valid: true, name: "ACME SRL" } }));
  const out = await callTool(client, "validate_eu_vat_number", { vatNumber: "IT01234567890" });
  assert.equal(out.valid, true);
  assert.match(calls[0].url, /eu-vat-validator-vies\.p\.rapidapi\.com\/check\?country=IT&vat=01234567890/);
  assert.equal(calls[0].opts.headers["x-rapidapi-key"], "test-key");
  assert.equal(calls[0].opts.headers["x-rapidapi-host"], "eu-vat-validator-vies.p.rapidapi.com");
});

test("find_italian_pa_einvoicing_code searches by name; officeCode validates", async () => {
  const { client, calls } = stubClient((url) =>
    url.includes("/validate/")
      ? { body: { data: { officeCode: "UF8XF6", exists: true } } }
      : { body: { data: [{ officeCode: "UF8XF6" }], meta: { ambiguous: true } } }
  );
  const search = await callTool(client, "find_italian_pa_einvoicing_code", { query: "Comune di Legnago" });
  assert.equal(search.data[0].officeCode, "UF8XF6");
  assert.match(calls[0].url, /\/search\?limit=5&q=Comune\+di\+Legnago/);
  const validate = await callTool(client, "find_italian_pa_einvoicing_code", { officeCode: "uf8xf6" });
  assert.equal(validate.data.exists, true);
  assert.match(calls[1].url, /\/validate\/UF8XF6/);
});

test("find_cheapest_fuel_italy nearby vs city", async () => {
  const { client, calls } = stubClient(() => ({ body: { data: { stations: [] } } }));
  await callTool(client, "find_cheapest_fuel_italy", {
    latitude: 45.19, longitude: 11.31, fuel: "diesel", selfServiceOnly: true,
  });
  assert.match(calls[0].url, /italy-fuel-prices-api\.p\.rapidapi\.com\/nearby\?/);
  assert.match(calls[0].url, /fuel=diesel/);
  assert.match(calls[0].url, /self=1/);
  await callTool(client, "find_cheapest_fuel_italy", { city: "Legnago", fuel: "petrol" });
  assert.match(calls[1].url, /\/search\?city=Legnago/);
});

test("check_customer_for_invoicing combines VAT lookup + IBAN validate", async () => {
  const { client, calls } = stubClient((url) =>
    url.includes("/v1/vat/lookup")
      ? { body: { valid: true, name: "ACME SRL" } }
      : { body: { valid: true, country: "IT" } }
  );
  const out = await callTool(client, "check_customer_for_invoicing", {
    vatCountry: "IT", vatNumber: "01234567890", iban: "IT60 X054 2811 1010 0000 0123 456",
  });
  assert.deepEqual(out.summary, { vatValid: true, ibanValid: true });
  const post = calls.find((c) => c.url.includes("/v1/iban/validate"));
  assert.equal(post.opts.method, "POST");
  assert.equal(JSON.parse(post.opts.body).iban, "IT60X0542811101000000123456");
});

test("403 and 429 produce actionable errors", async () => {
  const forbidden = stubClient(() => ({ status: 403, body: { message: "not subscribed" } }));
  await assert.rejects(
    () => callTool(forbidden.client, "validate_iban", { iban: "IT60X0542811101000000123456" }),
    /not subscribed to this API.*iban-validator8/
  );
  const limited = stubClient(() => ({ status: 429, body: {} }));
  await assert.rejects(
    () => callTool(limited.client, "decode_italian_fiscal_code", { code: "RSSMRA80A01H501U" }),
    /429.*quota/
  );
});

test("host override via environment (IPA host verification escape hatch)", async () => {
  const calls = [];
  const client = createClient({
    apiKey: "k",
    env: { RAPIDAPI_HOST_IPA: "italy-pa-einvoicing-directory-api.p.rapidapi.com" },
    fetchImpl: async (url) => {
      calls.push(String(url));
      return { ok: true, status: 200, text: async () => "{}" };
    },
  });
  await callTool(client, "find_italian_pa_einvoicing_code", { taxCode: "00597030238" });
  assert.match(calls[0], /^https:\/\/italy-pa-einvoicing-directory-api\.p\.rapidapi\.com\/search/);
});
