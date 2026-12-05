import { jsonResponse } from "./cors.js";

export async function handleBulkMigrate(formData, env) {
  const pin = formData.get("pin");
  const dbPinRow = await env.DB.prepare("SELECT Value FROM Settings WHERE Setting = 'PIN'").first();
  const validPin = dbPinRow ? dbPinRow.Value : "1234";

  if (pin !== validPin) {
    return jsonResponse({ error: "Invalid PIN" }, 403);
  }

  const payload = JSON.parse(formData.get("payload"));
  const statements = [
    env.DB.prepare("DELETE FROM FuelLog"),
    env.DB.prepare("DELETE FROM MaintenanceLog"),
    env.DB.prepare("DELETE FROM Config")
  ];

  (payload.fuel || []).forEach(r => {
    statements.push(
      env.DB.prepare("INSERT INTO FuelLog (Date, Odometer, Liters, IsFullTank) VALUES (?, ?, ?, ?)")
        .bind(r.Date, r.Odometer, r.Liters, r.IsFullTank)
    );
  });

  (payload.maintenance || []).forEach(r => {
    statements.push(
      env.DB.prepare("INSERT INTO MaintenanceLog (Date, Component, Action, Remarks, Odometer) VALUES (?, ?, ?, ?, ?)")
        .bind(r.Date, r.Component, r.Action, r.Remarks, r.Odometer)
    );
  });

  (payload.config || []).forEach(r => {
    statements.push(
      env.DB.prepare("INSERT INTO Config (Component, KM_Interval, Months_Interval) VALUES (?, ?, ?)")
        .bind(r.Component, r.KM_Interval, r.Months_Interval)
    );
  });

  const BATCH_SIZE = 90;
  for (let i = 0; i < statements.length; i += BATCH_SIZE) {
    await env.DB.batch(statements.slice(i, i + BATCH_SIZE));
  }

  return jsonResponse({ result: "success" });
}
