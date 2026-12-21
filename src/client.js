// RapidAPI client for Luca's eight APIs (profile: bianchiniluka).
// The user's own RapidAPI key comes from the RAPIDAPI_KEY environment
// variable; no key is ever stored in this package.

export const APIS = {
  euCompliance: {
    name: "EU Compliance API",
    host: "eu-compliance-api.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_EU_COMPLIANCE",
    listing: "https://rapidapi.com/bianchiniluka/api/eu-compliance-api",
  },
  iban: {
    name: "IBAN Validator",
    host: "iban-validator8.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_IBAN",
    listing: "https://rapidapi.com/bianchiniluka/api/iban-validator8",
  },
  vat: {
    name: "EU VAT Validator VIES",
    host: "eu-vat-validator-vies.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_VAT",
    listing: "https://rapidapi.com/bianchiniluka/api/eu-vat-validator-vies",
  },
  fiscalCode: {
    name: "Italian Fiscal Code Decoder",
    host: "italian-fiscal-code-decoder.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_FISCAL_CODE",
    listing: "https://rapidapi.com/bianchiniluka/api/italian-fiscal-code-decoder",
  },
  workingDays: {
    name: "EU Working Days & Holidays",
    host: "eu-working-days-holidays.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_WORKING_DAYS",
    listing: "https://rapidapi.com/bianchiniluka/api/eu-working-days-holidays",
  },
  ipa: {
    name: "Italy PA E-Invoicing Directory API",
    // Verified in RapidAPI Studio on 2026-12-20 from the public endpoint
    // snippet. Override with RAPIDAPI_HOST_IPA if ever needed.
    host: "italy-pa-e-invoicing-directory-api.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_IPA",
    listing: "https://rapidapi.com/bianchiniluka/api/italy-pa-e-invoicing-directory-api",
  },
  latePayment: {
    name: "Italy/EU Late Payment Interest API",
    host: "italy-eu-late-payment-interest-api.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_LATE_PAYMENT",
    listing: "https://rapidapi.com/bianchiniluka/api/italy-eu-late-payment-interest-api",
  },
  fuel: {
    name: "Italy Fuel Prices API",
    host: "italy-fuel-prices-api.p.rapidapi.com",
    hostEnv: "RAPIDAPI_HOST_FUEL",
    listing: "https://rapidapi.com/bianchiniluka/api/italy-fuel-prices-api",
  },
};

export class RapidApiError extends Error {}

export function createClient({ apiKey, env = process.env, fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  const key = apiKey ?? env.RAPIDAPI_KEY;

  async function request(apiId, path, { method = "GET", query = {}, body } = {}) {
    const api = APIS[apiId];
    if (!api) throw new RapidApiError(`Unknown API: ${apiId}`);
    if (!key) {
      throw new RapidApiError(
        "RAPIDAPI_KEY is not set. Subscribe to the free plan (500 requests/month) at " +
          `${api.listing} , copy your RapidAPI key, and set it as the RAPIDAPI_KEY ` +
          "environment variable in your MCP client configuration."
      );
    }
    const host = env[api.hostEnv] || api.host;
    const url = new URL(`https://${host}${path}`);
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
    let res;
    try {
      res = await fetchImpl(url, {
        method,
        headers: {
          "x-rapidapi-key": key,
          "x-rapidapi-host": host,
          ...(body ? { "content-type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new RapidApiError(`Network error calling ${api.name}: ${err.message}`);
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new RapidApiError(
          `${api.name} returned ${res.status}: your RapidAPI key is missing, invalid, or not ` +
            `subscribed to this API. Subscribe (free plan available) at ${api.listing} ` +
            "and make sure RAPIDAPI_KEY matches the key of that RapidAPI account."
        );
      }
      if (res.status === 429) {
        throw new RapidApiError(
          `${api.name} returned 429: monthly quota or rate limit reached on your RapidAPI plan. ` +
            `Wait for the quota reset or upgrade at ${api.listing} .`
        );
      }
      throw new RapidApiError(
        `${api.name} returned HTTP ${res.status}: ${JSON.stringify(data).slice(0, 500)}`
      );
    }
    return data;
  }

  return { request, hasKey: Boolean(key) };
}
