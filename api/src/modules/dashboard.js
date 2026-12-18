import { jsonResponse } from "./cors.js";
import { ensureSchema } from "./schema.js";

export async function handleGetDashboard(env) {
  await ensureSchema(env);

  const maintenance = await env.DB.prepare("SELECT * FROM MaintenanceLog ORDER BY id DESC").all();
  const fuel = await env.DB.prepare("SELECT * FROM FuelLog ORDER BY id DESC").all();
  const instant = await env.DB.prepare("SELECT * FROM InstantLog ORDER BY id DESC LIMIT 2000").all();
  const config = await env.DB.prepare("SELECT * FROM Config").all();
  const settings = await env.DB.prepare("SELECT * FROM Settings").all();

  return jsonResponse({
    maintenance: maintenance.results,
    fuel: fuel.results,
    instant: instant.results,
    config: config.results,
    settings: settings.results
  });
}
