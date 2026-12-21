import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Minimal JSON-RPC-over-stdio client: initialize, tools/list, tools/call
// (without a RAPIDAPI_KEY, so the call must fail with a helpful message).
test("MCP protocol: initialize + tools/list + tools/call error without key", async () => {
  const env = { ...process.env };
  delete env.RAPIDAPI_KEY;
  const proc = spawn("node", ["src/index.js"], { cwd: root, env });
  const pending = new Map();
  let buffer = "";
  proc.stdout.on("data", (chunk) => {
    buffer += chunk;
    let idx;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    }
  });
  const send = (msg) => proc.stdin.write(JSON.stringify(msg) + "\n");
  const request = (id, method, params) =>
    new Promise((resolve, reject) => {
      pending.set(id, resolve);
      setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), 10000);
      send({ jsonrpc: "2.0", id, method, params });
    });

  try {
    const init = await request(1, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test", version: "0.0.0" },
    });
    assert.equal(init.result.serverInfo.name, "eu-italy-business-mcp");
    assert.ok(init.result.capabilities.tools);
    send({ jsonrpc: "2.0", method: "notifications/initialized" });

    const list = await request(2, "tools/list", {});
    const names = list.result.tools.map((t) => t.name);
    assert.deepEqual(names.sort(), [
      "check_customer_for_invoicing",
      "count_working_days",
      "decode_italian_fiscal_code",
      "calculate_late_payment_interest",
      "find_cheapest_fuel_italy",
      "find_italian_pa_einvoicing_code",
      "get_public_holidays",
      "validate_eu_vat_number",
      "validate_iban",
    ]);
    for (const tool of list.result.tools) {
      assert.ok(tool.description.length > 40, tool.name);
      assert.equal(tool.inputSchema.type, "object", tool.name);
    }

    const call = await request(3, "tools/call", {
      name: "validate_iban",
      arguments: { iban: "IT60X0542811101000000123456" },
    });
    assert.equal(call.result.isError, true);
    assert.match(call.result.content[0].text, /RAPIDAPI_KEY is not set/);
    assert.match(call.result.content[0].text, /rapidapi\.com\/bianchiniluka/);
  } finally {
    proc.kill();
  }
});
