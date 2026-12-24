# EU & Italy Business Tools — MCP Server

[![Glama MCP server](https://glama.ai/mcp/servers/Blank1989/eu-italy-business-mcp/badges/score.svg)](https://glama.ai/mcp/servers/Blank1989/eu-italy-business-mcp) [![M8ven Score](https://m8ven.ai/badge/mcp/blank1989/eu-italy-business-mcp)](https://m8ven.ai/mcp/blank1989/eu-italy-business-mcp?s=readme)

An [MCP](https://modelcontextprotocol.io) server that gives AI agents nine
practical European/Italian business checks, backed by eight small APIs on
RapidAPI (free tier: **500 requests/month per API**):

- **EU VAT validation** against the official VIES system
- **SEPA IBAN validation** and parsing
- **Italian codice fiscale** decoding
- **Public holidays & working days** for IT, DE, FR, ES
- **Codice Univoco Ufficio** lookup for FatturaPA e-invoices to Italian
  public administrations (official IPA directory)
- **Cheapest fuel stations in Italy** from official MIMIT open data
- **Late-payment interest** on commercial invoices (D.Lgs. 231/2002, ECB + 8)

## Tools

| Tool | What it does | Backing API |
|---|---|---|
| `validate_eu_vat_number` | Live VIES check of an EU VAT number (27 countries), with company name/address when available | [EU VAT Validator VIES](https://rapidapi.com/bianchiniluka/api/eu-vat-validator-vies) |
| `validate_iban` | SEPA IBAN checksum + parsing (bank, branch, account) | [IBAN Validator](https://rapidapi.com/bianchiniluka/api/iban-validator8) |
| `decode_italian_fiscal_code` | Decode/validate a codice fiscale: birth date/place, gender, checksum | [Italian Fiscal Code Decoder](https://rapidapi.com/bianchiniluka/api/italian-fiscal-code-decoder) |
| `get_public_holidays` | National holidays for a year (IT, DE, FR, ES) | [EU Working Days & Holidays](https://rapidapi.com/bianchiniluka/api/eu-working-days-holidays) |
| `count_working_days` | Working days between two dates (IT, DE, FR, ES) | [EU Working Days & Holidays](https://rapidapi.com/bianchiniluka/api/eu-working-days-holidays) |
| `find_italian_pa_einvoicing_code` | Codice Univoco Ufficio + PEC of an Italian public administration, by name, tax code, Codice IPA or office code | [Italy PA E-Invoicing Directory API](https://rapidapi.com/bianchiniluka/api/italy-pa-e-invoicing-directory-api) |
| `find_cheapest_fuel_italy` | Cheapest petrol/diesel/LPG/methane/HVO stations near coordinates or by city/province (MIMIT data, daily) | [Italy Fuel Prices API](https://rapidapi.com/bianchiniluka/api/italy-fuel-prices-api) |
| `calculate_late_payment_interest` | Statutory interest + €40 recovery on a late-paid invoice | [Italy/EU Late Payment Interest API](https://rapidapi.com/bianchiniluka/api/italy-eu-late-payment-interest-api) |
| `check_customer_for_invoicing` | Combined VIES VAT lookup + IBAN validation for B2B customer onboarding | [EU Compliance API](https://rapidapi.com/bianchiniluka/api/eu-compliance-api) |

## Get a free RapidAPI key

1. Create a free account on [RapidAPI](https://rapidapi.com).
2. Subscribe to the **free Basic plan** of each API you want to use (links in
   the table above; 500 requests/month each, no card required for the free
   plan). One key works for all of them.
3. Copy your key from any API page (header `x-rapidapi-key` in the code
   snippets) and set it as the `RAPIDAPI_KEY` environment variable below.

> Each tool calls its own API, so subscribe at least to the APIs behind the
> tools you plan to use. If a call returns 401/403, the error message tells
> you which listing to subscribe to.

## Install

Requires Node.js ≥ 18.

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "eu-italy-business": {
      "command": "npx",
      "args": ["-y", "eu-italy-business-mcp"],
      "env": { "RAPIDAPI_KEY": "your-rapidapi-key" }
    }
  }
}
```

### Cursor

Add to `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "eu-italy-business": {
      "command": "npx",
      "args": ["-y", "eu-italy-business-mcp"],
      "env": { "RAPIDAPI_KEY": "your-rapidapi-key" }
    }
  }
}
```

### Claude Code

```bash
claude mcp add eu-italy-business --env RAPIDAPI_KEY=your-rapidapi-key -- npx -y eu-italy-business-mcp
```

### From source (development)

```bash
git clone https://github.com/Blank1989/eu-italy-business-mcp
cd eu-italy-business-mcp
npm install
RAPIDAPI_KEY=your-rapidapi-key npm start   # stdio server
npm test                                   # protocol + mocked tool tests
```

## Example prompts

- “Check whether VAT number IT01234567890 is valid and who it belongs to.”
- “Validate this IBAN before I pay the supplier: IT60 X054 2811 1010 0000 0123 456.”
- “Onboard this customer: VAT DE123456789 and IBAN DE89370400440532013000 — can I invoice them?”
- “What is the Codice Univoco Ufficio of the Comune di Legnago for my FatturaPA?”
- “Decode codice fiscale RSSMRA80A01H501U.”
- “How many working days are there in Italy between 2026-01-01 and 2026-01-31?”
- “Where is the cheapest self-service diesel within 15 km of 45.19, 11.31?”
- “Cheapest petrol stations in Verona province right now?”

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `RAPIDAPI_KEY` | yes | Your RapidAPI key (see above). |
| `RAPIDAPI_HOST_EU_COMPLIANCE`, `RAPIDAPI_HOST_IBAN`, `RAPIDAPI_HOST_VAT`, `RAPIDAPI_HOST_FISCAL_CODE`, `RAPIDAPI_HOST_WORKING_DAYS`, `RAPIDAPI_HOST_IPA`, `RAPIDAPI_HOST_FUEL` | no | Override an API host if RapidAPI shows a different one for your subscription. |

## Data sources & honesty notes

- VAT checks go to the official EU **VIES** service; availability depends on
  each member state's registry.
- PA directory data: official **IPA** open data (Agenzia per l'Italia
  Digitale), CC BY 4.0, refreshed weekly.
- Fuel prices: official **MIMIT** open data, IODL 2.0, refreshed daily.
  Prices are those in force at 08:00 the previous day, as communicated by
  station operators — **not real-time**, and may differ at the pump.

## License

MIT. The backing APIs are separate RapidAPI services with their own plans
and terms.

Prefer clicking to coding? Try the same APIs in the public Postman workspace: https://www.postman.com/eu-italy-business-apis/eu-italy-business-apis/overview
