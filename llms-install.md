# Installing eu-italy-business-mcp (for AI agents, e.g. Cline)

This is a local stdio MCP server published on npm as `eu-italy-business-mcp`
(Node.js >= 18). Do not clone or build anything: install it via `npx`.

## Required configuration

One environment variable is required:

- `RAPIDAPI_KEY` — the user's own RapidAPI key. Ask the user for it; never
  invent one. It is free: create an account on https://rapidapi.com, subscribe
  to the free Basic plan (500 requests/month, no card) of the APIs behind the
  tools they want (links in README.md), then copy the key shown as the
  `x-rapidapi-key` header on any of those API pages. One key works for all.

## MCP settings entry

Add this server to the MCP settings (e.g. `cline_mcp_settings.json`):

```json
{
  "mcpServers": {
    "eu-italy-business": {
      "command": "npx",
      "args": ["-y", "eu-italy-business-mcp"],
      "env": { "RAPIDAPI_KEY": "the-user-rapidapi-key" },
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

## Verify

After saving, the server should start over stdio and expose 9 tools:
`validate_eu_vat_number`, `validate_iban`, `decode_italian_fiscal_code`,
`get_public_holidays`, `count_working_days`,
`find_italian_pa_einvoicing_code`, `find_cheapest_fuel_italy`,
`calculate_late_payment_interest`, `check_customer_for_invoicing`.
All tools are read-only checks. If a call returns 401/403, the user has not
subscribed (free plan) to that tool's API on RapidAPI yet; the error message
names the listing to subscribe to.
