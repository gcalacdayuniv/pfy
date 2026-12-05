import { jsonResponse } from "./cors.js";
import { ensureSchema } from "./schema.js";

export async function handleBulkMigrate(formData, env) {
  await ensureSchema(env);

  const pin = formData.get("pin");
  const dbPinRow = await env.DB.prepare("SELECT Value FROM Settings WHERE Setting = 'PIN'").first();
  const validPin = dbPinRow ? String(dbPinRow.Value) : "1234";

  if (String(pin) !== validPin) {
    return jsonResponse({ error: "Invalid PIN" }, 403);
  }

  const payload = JSON.parse(formData.get("payload"));
  const fuelRows = payload.fuel || [];
  const maintRows = payload.maintenance || [];
  const configRows = payload.config || [];
  const settingsRows = payload.settings || [];

  const statements = [
    env.DB.prepare("DELETE FROM FuelLog"),
    env.DB.prepare("DELETE FROM MaintenanceLog"),
    env.DB.prepare("DELETE FROM Config")
  ];

  fuelRows.forEach(r => {
    const odo = r.Odometer === "" || r.Odometer === undefined ? null : r.Odometer;
    const isFull = (r.IsFullTank == 1 || String(r.IsFullTank).toLowerCase() === "true") ? 1 : 0;
    statements.push(
      env.DB.prepare("INSERT INTO FuelLog (Date, Odometer, Liters, IsFullTank) VALUES (?, ?, ?, ?)")
        .bind(r.Date, odo, Number(r.Liters || 0), isFull)
    );
  });

  maintRows.forEach(r => {
    statements.push(
      env.DB.prepare("INSERT INTO MaintenanceLog (Date, Component, Action, Remarks, Odometer) VALUES (?, ?, ?, ?, ?)")
        .bind(r.Date, r.Component, r.Action, r.Remarks ?? "", Number(r.Odometer || 0))
    );
  });

  configRows.forEach(r => {
    const mo = r.Months_Interval === "" || r.Months_Interval === undefined ? null : r.Months_Interval;
    statements.push(
      env.DB.prepare("INSERT INTO Config (Component, KM_Interval, Months_Interval) VALUES (?, ?, ?)")
        .bind(r.Component, Number(r.KM_Interval || 0), mo)
    );
  });

  if (settingsRows.length > 0) {
    statements.push(env.DB.prepare("DELETE FROM Settings"));
    settingsRows.forEach(r => {
      statements.push(
        env.DB.prepare("INSERT INTO Settings (Setting, Value) VALUES (?, ?)")
          .bind(r.Setting, String(r.Value))
      );
    });
  }

  const BATCH_SIZE = 90;
  for (let i = 0; i < statements.length; i += BATCH_SIZE) {
    await env.DB.batch(statements.slice(i, i + BATCH_SIZE));
  }

  return jsonResponse({
    result: "success",
    counts: {
      fuel: fuelRows.length,
      maintenance: maintRows.length,
      config: configRows.length,
      settings: settingsRows.length
    }
  });
}
