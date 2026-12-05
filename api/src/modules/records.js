import { jsonResponse } from "./cors.js";

function getManilaTimestamp() {
  return new Date()
    .toLocaleString("en-US", { timeZone: "Asia/Manila", hour12: false })
    .replace(",", "");
}

export async function handleRecordPost(type, formData, env) {
  const cleanDate = getManilaTimestamp();

  if (type === "maintenance") {
    await env.DB.prepare(
      "INSERT INTO MaintenanceLog (Date, Component, Action, Remarks, Odometer) VALUES (?, ?, ?, ?, ?)"
    )
      .bind(
        cleanDate,
        formData.get("component"),
        formData.get("action"),
        formData.get("remarks"),
        Number(formData.get("odometer"))
      )
      .run();
    return jsonResponse({ result: "success" });
  }

  if (type === "fuel") {
    const odo = formData.get("odometer");
    const odoValue = odo ? Number(odo) : null;
    await env.DB.prepare(
      "INSERT INTO FuelLog (Date, Odometer, Liters, IsFullTank) VALUES (?, ?, ?, ?)"
    )
      .bind(cleanDate, odoValue, Number(formData.get("liters")), odoValue !== null ? 1 : 0)
      .run();
    return jsonResponse({ result: "success" });
  }

  if (type === "config_add" || type === "config_edit") {
    const comp = formData.get("component");
    const km = Number(formData.get("km"));
    const mo = formData.get("mo") ? Number(formData.get("mo")) : null;

    const existing = await env.DB.prepare("SELECT id FROM Config WHERE Component = ?").bind(comp).first();
    if (existing) {
      await env.DB.prepare("UPDATE Config SET KM_Interval = ?, Months_Interval = ? WHERE Component = ?")
        .bind(km, mo, comp)
        .run();
    } else if (type === "config_add") {
      await env.DB.prepare("INSERT INTO Config (Component, KM_Interval, Months_Interval) VALUES (?, ?, ?)")
        .bind(comp, km, mo)
        .run();
    }
    return jsonResponse({ result: "success" });
  }

  if (type === "change_pin") {
    const newPin = formData.get("new_pin");
    const existing = await env.DB.prepare("SELECT id FROM Settings WHERE Setting = 'PIN'").first();
    if (existing) {
      await env.DB.prepare("UPDATE Settings SET Value = ? WHERE Setting = 'PIN'").bind(newPin).run();
    } else {
      await env.DB.prepare("INSERT INTO Settings (Setting, Value) VALUES ('PIN', ?)").bind(newPin).run();
    }
    return jsonResponse({ result: "success" });
  }

  return jsonResponse({ error: "Unknown action type" }, 400);
}
