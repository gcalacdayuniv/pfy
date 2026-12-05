import { jsonResponse } from "./cors.js";
import { ensureSchema } from "./schema.js";

async function fetchAllTables(env) {
  const maintenance = await env.DB.prepare("SELECT * FROM MaintenanceLog ORDER BY id DESC").all();
  const fuel = await env.DB.prepare("SELECT * FROM FuelLog ORDER BY id DESC").all();
  const config = await env.DB.prepare("SELECT * FROM Config").all();
  const settings = await env.DB.prepare("SELECT * FROM Settings").all();

  return {
    maintenance: maintenance.results,
    fuel: fuel.results,
    config: config.results,
    settings: settings.results
  };
}

export async function handleGetDashboard(env) {
  try {
    return jsonResponse(await fetchAllTables(env));
  } catch (e) {
    if (String(e.message).includes("no such table")) {
      await ensureSchema(env);
      return jsonResponse(await fetchAllTables(env));
    }
    throw e;
  }
}
