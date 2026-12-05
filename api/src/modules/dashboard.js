import { jsonResponse } from "./cors.js";

export async function handleGetDashboard(env) {
  const maintenance = await env.DB.prepare("SELECT * FROM MaintenanceLog ORDER BY id DESC").all();
  const fuel = await env.DB.prepare("SELECT * FROM FuelLog ORDER BY id DESC").all();
  const config = await env.DB.prepare("SELECT * FROM Config").all();
  const settings = await env.DB.prepare("SELECT * FROM Settings").all();

  return jsonResponse({
    maintenance: maintenance.results,
    fuel: fuel.results,
    config: config.results,
    settings: settings.results
  });
}
