import { jsonResponse } from "./cors.js";
import { ensureSchema } from "./schema.js";

const ALLOWED_REGULARITY = new Set(["", "Fixed", "Regular", "Occasional", "One-time"]);
const ALLOWED_NECESSITY = new Set(["", "Need", "Want", "Savings"]);
const ALLOWED_EXCLUDE = new Set(["", "true", "false"]);

function getManilaTimestamp() {
  return new Date()
    .toLocaleString("en-US", { timeZone: "Asia/Manila", hour12: false })
    .replace(",", "");
}

function parseOptionalCost(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function sanitizeFinanceGroup(formData, prefix) {
  const project_name = String(formData.get(`${prefix}_project_name`) || "").trim();
  const regularity = String(formData.get(`${prefix}_regularity`) || "").trim();
  const necessity = String(formData.get(`${prefix}_necessity`) || "").trim();
  const exclude = String(formData.get(`${prefix}_exclude`) || "").trim();

  return {
    project_name,
    regularity: ALLOWED_REGULARITY.has(regularity) ? regularity : "",
    necessity: ALLOWED_NECESSITY.has(necessity) ? necessity : "",
    exclude: ALLOWED_EXCLUDE.has(exclude) ? exclude : ""
  };
}

export async function handleRecordPost(type, formData, env) {
  await ensureSchema(env);
  const cleanDate = getManilaTimestamp();

  if (type === "maintenance") {
    const costValue = parseOptionalCost(formData.get("cost"));
    await env.DB.prepare(
      "INSERT INTO MaintenanceLog (Date, Component, Action, Remarks, Odometer, Cost) VALUES (?, ?, ?, ?, ?, ?)"
    )
      .bind(
        cleanDate,
        formData.get("component"),
        formData.get("action"),
        formData.get("remarks"),
        Number(formData.get("odometer")),
        costValue
      )
      .run();
    return jsonResponse({ result: "success" });
  }

  if (type === "fuel") {
    const odo = formData.get("odometer");
    const odoValue = odo ? Number(odo) : null;
    const costValue = parseOptionalCost(formData.get("cost"));
    await env.DB.prepare(
      "INSERT INTO FuelLog (Date, Odometer, Liters, IsFullTank, Cost) VALUES (?, ?, ?, ?, ?)"
    )
      .bind(cleanDate, odoValue, Number(formData.get("liters")), odoValue !== null ? 1 : 0, costValue)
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

  if (type === "finance_settings") {
    const payload = JSON.stringify({
      fuel: sanitizeFinanceGroup(formData, "fuel"),
      maintenance: sanitizeFinanceGroup(formData, "maint")
    });
    const existing = await env.DB.prepare("SELECT id FROM Settings WHERE Setting = 'FINANCE_CONFIG'").first();
    if (existing) {
      await env.DB.prepare("UPDATE Settings SET Value = ? WHERE Setting = 'FINANCE_CONFIG'").bind(payload).run();
    } else {
      await env.DB.prepare("INSERT INTO Settings (Setting, Value) VALUES ('FINANCE_CONFIG', ?)").bind(payload).run();
    }
    return jsonResponse({ result: "success" });
  }

  return jsonResponse({ error: "Unknown action type" }, 400);
}
