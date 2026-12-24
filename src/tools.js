// Tool definitions + handlers. Each handler calls one (or, for the combined
// customer check, two) of Luca's RapidAPI APIs through the client in
// client.js and returns plain JSON for the agent.

const str = (description) => ({ type: "string", description });
const num = (description) => ({ type: "number", description });
const int = (description) => ({ type: "integer", description });

// All tools are read-only lookups/calculations against external APIs:
// they never modify data, are safe to repeat, and reach an open world
// of external services.
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

export const TOOLS = [
  {
    name: "validate_eu_vat_number",
    description:
      "Validate an EU VAT number in real time against the official VIES system (27 EU countries). " +
      "Use before invoicing a European business customer or applying reverse charge. " +
      "Returns validity and, when VIES provides it, the registered company name and address.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        countryCode: str("Two-letter EU country code, e.g. IT, DE, FR. Optional if vatNumber starts with the country prefix."),
        vatNumber: str("VAT number, with or without country prefix, e.g. 01234567890 or IT01234567890."),
      },
      required: ["vatNumber"],
    },
    async run(client, args) {
      let { countryCode, vatNumber } = args;
      vatNumber = String(vatNumber).replace(/[\s.-]/g, "").toUpperCase();
      const prefix = vatNumber.match(/^[A-Z]{2}/)?.[0];
      if (!countryCode && prefix) countryCode = prefix;
      if (countryCode && vatNumber.startsWith(countryCode.toUpperCase())) {
        vatNumber = vatNumber.slice(2);
      }
      if (!countryCode) throw new Error("countryCode is required when vatNumber has no country prefix.");
      return client.request("vat", "/check", {
        query: { country: countryCode.toUpperCase(), vat: vatNumber },
      });
    },
  },
  {
    name: "validate_iban",
    description:
      "Validate and parse a SEPA IBAN: mod-97 checksum, country, check digits, bank/branch codes and account number. " +
      "Use before paying a supplier or storing bank details.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        iban: str("IBAN, spaces allowed, e.g. IT60 X054 2811 1010 0000 0123 456."),
      },
      required: ["iban"],
    },
    async run(client, args) {
      return client.request("iban", "/parse", {
        query: { iban: String(args.iban).replace(/\s/g, "").toUpperCase() },
      });
    },
  },
  {
    name: "decode_italian_fiscal_code",
    description:
      "Decode and validate an Italian codice fiscale (personal tax code): date and place of birth, gender and checksum validity. " +
      "Use when onboarding Italian customers/employees or sanity-checking personal data.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        code: str("16-character codice fiscale, e.g. RSSMRA80A01H501U."),
      },
      required: ["code"],
    },
    async run(client, args) {
      return client.request("fiscalCode", "/decode", {
        query: { code: String(args.code).trim().toUpperCase() },
      });
    },
  },
  {
    name: "get_public_holidays",
    description:
      "List national public holidays for a year in Italy, Germany, France or Spain. " +
      "Use for delivery-date, payroll and deadline planning.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        countryCode: { type: "string", enum: ["IT", "DE", "FR", "ES"], description: "Country code." },
        year: int("Four-digit year, e.g. 2026."),
      },
      required: ["countryCode", "year"],
    },
    async run(client, args) {
      return client.request("workingDays", "/holidays", {
        query: { country: args.countryCode, year: args.year },
      });
    },
  },
  {
    name: "count_working_days",
    description:
      "Count working days between two dates (weekends and national holidays excluded) for Italy, Germany, France or Spain. " +
      "Use for payment terms, SLAs and shipping estimates.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        countryCode: { type: "string", enum: ["IT", "DE", "FR", "ES"], description: "Country code." },
        from: str("Start date, YYYY-MM-DD."),
        to: str("End date, YYYY-MM-DD."),
      },
      required: ["countryCode", "from", "to"],
    },
    async run(client, args) {
      return client.request("workingDays", "/workdays", {
        query: { country: args.countryCode, from: args.from, to: args.to },
      });
    },
  },
  {
    name: "find_italian_pa_einvoicing_code",
    description:
      "Find the Codice Univoco Ufficio (6-character FatturaPA recipient code) and PEC certified email of an Italian " +
      "public administration (municipality, hospital, school, university...) in the official IPA directory, " +
      "searching by name, tax code (codice fiscale/partita IVA), Codice IPA or office code. " +
      "Use before issuing an electronic invoice (FatturaPA) to an Italian public body. " +
      "When several offices match, candidates are ranked and flagged ambiguous: prefer the generic Uff_eFatturaPA office.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        query: str("Entity or office name, e.g. 'Comune di Legnago'. Use this OR one of the code fields."),
        taxCode: str("Codice fiscale / partita IVA of the entity, e.g. 00597030238."),
        ipaCode: str("Codice IPA of the entity, e.g. c_e512."),
        officeCode: str("Codice Univoco Ufficio to look up/validate, e.g. UF8XF6."),
        limit: int("Max candidates to return (1-100, default 5)."),
      },
    },
    async run(client, args) {
      if (args.officeCode && !args.query && !args.taxCode && !args.ipaCode) {
        return client.request("ipa", `/validate/${encodeURIComponent(args.officeCode.trim().toUpperCase())}`);
      }
      const query = { limit: args.limit ?? 5 };
      if (args.query) query.q = args.query;
      else if (args.taxCode) query.taxCode = args.taxCode;
      else if (args.ipaCode) query.ipaCode = args.ipaCode;
      else if (args.officeCode) query.officeCode = args.officeCode;
      else throw new Error("Provide one of: query, taxCode, ipaCode, officeCode.");
      return client.request("ipa", "/search", { query });
    },
  },
  {
    name: "find_cheapest_fuel_italy",
    description:
      "Find the cheapest petrol/diesel/LPG/methane/HVO stations in Italy from official MIMIT open data, updated daily " +
      "(prices in force at 08:00 the previous day, not real-time). Search near coordinates or by city/province. " +
      "Use for trip planning, fleet costs and price alerts.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        latitude: num("Latitude for a nearby search, e.g. 45.19. Use with longitude, OR use city/province."),
        longitude: num("Longitude for a nearby search, e.g. 11.31."),
        radiusKm: num("Search radius in km (default 10, max 50)."),
        city: str("City name, e.g. Legnago."),
        province: str("Two-letter province code, e.g. VR."),
        fuel: {
          type: "string",
          enum: ["petrol", "diesel", "lpg", "methane", "hvo", "lng", "premium_diesel", "premium_petrol"],
          description: "Fuel type (default: all).",
        },
        selfServiceOnly: { type: "boolean", description: "Only self-service prices." },
        sortBy: { type: "string", enum: ["price", "distance"], description: "Nearby search ordering (default price)." },
        limit: int("Max stations to return (default 5, max 100)."),
      },
    },
    async run(client, args) {
      const common = {
        fuel: args.fuel,
        self: args.selfServiceOnly === undefined ? undefined : args.selfServiceOnly ? 1 : 0,
        limit: args.limit ?? 5,
      };
      if (args.latitude !== undefined && args.longitude !== undefined) {
        return client.request("fuel", "/nearby", {
          query: {
            lat: args.latitude,
            lon: args.longitude,
            radius: args.radiusKm ?? 10,
            sort: args.sortBy ?? "price",
            ...common,
          },
        });
      }
      if (args.city || args.province) {
        return client.request("fuel", "/search", {
          query: { city: args.city, province: args.province, ...common },
        });
      }
      throw new Error("Provide latitude+longitude, or city, or province.");
    },
  },
  {
    name: "calculate_late_payment_interest",
    description:
      "Calculate statutory late-payment interest on an Italian/EU commercial invoice under D.Lgs. 231/2002 " +
      "(EU Directive 2011/7/EU): ECB reference rate + 8 points (+12 agri-food), split per half-year, plus the " +
      "EUR 40 fixed recovery sum. Use when a B2B/PA invoice was paid late or is still unpaid past its due date.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        amount: num("Invoice amount in EUR, VAT included."),
        dueDate: str("Due date, YYYY-MM-DD."),
        paidDate: str("Payment date, YYYY-MM-DD (use today if still unpaid)."),
        agriFood: { type: "boolean", description: "Agri-food supply: +12 points instead of +8." },
      },
      required: ["amount", "dueDate", "paidDate"],
    },
    async run(client, args) {
      return client.request("latePayment", "/calculate", {
        query: { amount: args.amount, dueDate: args.dueDate, paidDate: args.paidDate,
          agriFood: args.agriFood ? "true" : undefined },
      });
    },
  },
  {
    name: "check_customer_for_invoicing",
    description:
      "Combined pre-invoicing customer check via the EU Compliance API: live VIES VAT lookup (with company name/address) " +
      "and/or SEPA IBAN validation in one call. Use when onboarding a European B2B customer before issuing the first invoice. " +
      "Provide vatCountry+vatNumber, iban, or both.",
    annotations: READ_ONLY,
    inputSchema: {
      type: "object",
      properties: {
        vatCountry: str("Two-letter EU country code of the VAT number, e.g. IT."),
        vatNumber: str("VAT number without country prefix, e.g. 01234567890."),
        iban: str("Customer IBAN to validate, spaces allowed."),
      },
    },
    async run(client, args) {
      const jobs = {};
      if (args.vatNumber) {
        if (!args.vatCountry) throw new Error("vatCountry is required with vatNumber.");
        jobs.vat = client.request("euCompliance", "/v1/vat/lookup", {
          query: { country: args.vatCountry.toUpperCase(), number: args.vatNumber },
        });
      }
      if (args.iban) {
        jobs.iban = client.request("euCompliance", "/v1/iban/validate", {
          method: "POST",
          body: { iban: String(args.iban).replace(/\s/g, "").toUpperCase() },
        });
      }
      if (!Object.keys(jobs).length) throw new Error("Provide vatCountry+vatNumber and/or iban.");
      const settled = await Promise.allSettled(Object.values(jobs));
      const result = {};
      Object.keys(jobs).forEach((k, i) => {
        result[k] =
          settled[i].status === "fulfilled"
            ? settled[i].value
            : { error: settled[i].reason.message };
      });
      result.summary = {
        vatValid: result.vat ? result.vat.valid ?? null : null,
        ibanValid: result.iban ? result.iban.valid ?? null : null,
      };
      return result;
    },
  },
];

export async function callTool(client, name, args = {}) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);
  return tool.run(client, args ?? {});
}
