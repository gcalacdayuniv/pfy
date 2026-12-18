import { jsonResponse } from "./cors.js";
import { ensureSchema } from "./schema.js";
import { saveIndicator } from "./indicators.js";
import { switchProfile } from "./profiles.js";

const ALLOWED_REGULARITY = new Set(["", "Fixed", "Regular", "Occasional", "One-time"]);
const ALLOWED_NECESSITY = new Set(["", "Need", "Want", "Savings"]);
const ALLOWED_EXCLUDE = new Set(["", "true", "false"]);
const SUB_GROUP_KEYS = ["sub_group_1", "sub_group_2", "sub_group_3", "sub_group_4", "sub_group_5"];

// Uses the time the entry was saved on the device (for entries queued while offline),
// falling back to "now" if it is missing, invalid, in the future, or older than 90 days.
function getManilaTimestamp(clientTs) {
  let when = new Date();
  if (clientTs) {
    const parsed = new Date(String(clientTs));
    const age = Date.now() - parsed.getTime();
    if (!Number.isNaN(parsed.getTime()) && age > -5 * 60 * 1000 && age < 90 * 24 * 60 * 60 * 1000) {
      when = parsed;
    }
  }
  return when
    .toLocaleString("en-US", { timeZone: "Asia/Manila", hour12: false })
    .replace(",", "");
}

function parseOptionalCost(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function sanitizeFinanceGroup(formData, prefix) {
  const regularity = String(formData.get(`${prefix}_regularity`) || "").trim();
  const necessity = String(formData.get(`${prefix}_necessity`) || "").trim();
  const exclude = String(formData.get(`${prefix}_exclude`) || "").trim();

  const group = {
    main_group: String(formData.get(`${prefix}_main_group`) || "").trim(),
    regularity: ALLOWED_REGULARITY.has(regularity) ? regularity : "",
    necessity: ALLOWED_NECESSITY.has(necessity) ? necessity : "",
    exclude: ALLOWED_EXCLUDE.has(exclude) ? exclude : ""
  };

  for (const key of SUB_GROUP_KEYS) {
    group[key] = String(formData.get(`${prefix}_${key}`) || "").trim();
  }

  return group;
}

function sanitizeComponentOverrides(rawJson) {
  const clean = {};
  if (!rawJson) return clean;

  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object") return clean;

    for (const [comp, cfg] of Object.entries(parsed)) {
      const name = String(comp || "").trim();
      if (!name || !cfg || typeof cfg !== "object") continue;

      const entry = {
        main_group: String(cfg.main_group || "").trim(),
        regularity: ALLOWED_REGULARITY.has(String(cfg.regularity || "").trim())
          ? String(cfg.regularity || "").trim()
          : "",
        necessity: ALLOWED_NECESSITY.has(String(cfg.necessity || "").trim())
          ? String(cfg.necessity || "").trim()
          : ""
      };

      for (const key of SUB_GROUP_KEYS) {
        entry[key] = String(cfg[key] || "").trim();
      }

      const hasAnyValue = Object.values(entry).some(v => v !== "");
      if (hasAnyValue) {
        clean[name] = entry;
      }
    }
  } catch {
    return clean;
  }

  return clean;
}

export async function handleRecordPost(type, formData, env) {
  await ensureSchema(env);
  const cleanDate = getManilaTimestamp(formData.get("client_ts"));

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

  if (type === "instant") {
    // A trip logged as "Instant": km travelled x the fuel cost per km at the time of logging.
    const km = Number(formData.get("km"));
    const rate = Number(formData.get("rate"));
    if (!Number.isFinite(km) || km <= 0 || km > 1000) {
      return jsonResponse({ result: "error", message: "Invalid km" }, 400);
    }
    if (!Number.isFinite(rate) || rate <= 0 || rate > 100) {
      return jsonResponse({ result: "error", message: "Invalid cost per km" }, 400);
    }
    const cost = Math.round(km * rate * 100) / 100;
    const remarks = String(formData.get("remarks") || "").trim().slice(0, 200);
    // Lock in which fuel-ups pay for this trip now (newest first), so later fuel-ups or trips never change it.
    const alloc = [];
    const fuels = (await env.DB.prepare("SELECT id, Cost FROM FuelLog WHERE Cost IS NOT NULL AND Cost > 0 ORDER BY id DESC").all()).results || [];
    const used = {};
    const prior = (await env.DB.prepare("SELECT Alloc FROM InstantLog WHERE Alloc IS NOT NULL").all()).results || [];
    for (const row of prior) {
      try {
        for (const [fid, amt] of JSON.parse(row.Alloc)) used[fid] = (used[fid] || 0) + Number(amt);
      } catch {
        // ignore malformed rows
      }
    }
    let need = cost;
    for (const f of fuels) {
      if (need <= 0) break;
      const left = Number(f.Cost) - (used[f.id] || 0);
      if (left <= 0) continue;
      const take = Math.round(Math.min(need, left) * 100) / 100;
      alloc.push([f.id, take]);
      need = Math.round((need - take) * 100) / 100;
    }
    await env.DB.prepare("INSERT INTO InstantLog (Date, Km, Rate, Cost, Remarks, Alloc) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(cleanDate, Math.round(km * 10) / 10, rate, cost, remarks, JSON.stringify(alloc))
      .run();
    return jsonResponse({ result: "success" });
  }

  if (type === "switch_profile") {
    await switchProfile(formData, env);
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
    await saveIndicator(comp, formData, env);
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
      maintenance: sanitizeFinanceGroup(formData, "maint"),
      components: sanitizeComponentOverrides(formData.get("components_json"))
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
