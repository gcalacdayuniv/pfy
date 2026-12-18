// Edit / delete existing log entries (fuel, maintenance, Instant trips).
import { jsonResponse } from "./cors.js";

const KINDS = new Set(["fuel", "maintenance", "instant"]);
const ACTIONS = new Set(["Inspect", "Cleaned", "Replaced", "Not Working"]);
const round2 = n => Math.round(n * 100) / 100;

function optionalCost(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Replaces only the day of a stored "MM/dd/yyyy HH:mm:ss" timestamp, keeping its time.
function withDate(stored, isoDay) {
  const m = String(isoDay || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return stored;
  const time = String(stored || "").split(" ")[1] || "12:00:00";
  return `${m[2]}/${m[3]}/${m[1]} ${time}`;
}

// Picks which fuel-ups pay for an Instant trip (newest first) and returns [[fuelId, amount], ...].
export async function allocateInstant(env, cost, excludeInstantId = null) {
  const fuels = (await env.DB.prepare("SELECT id, Cost FROM FuelLog WHERE Cost IS NOT NULL AND Cost > 0 ORDER BY id DESC").all()).results || [];
  const prior = (await env.DB.prepare("SELECT id, Alloc FROM InstantLog WHERE Alloc IS NOT NULL").all()).results || [];
  const used = {};
  for (const row of prior) {
    if (excludeInstantId !== null && row.id === excludeInstantId) continue;
    try {
      for (const [fid, amt] of JSON.parse(row.Alloc)) used[fid] = (used[fid] || 0) + Number(amt);
    } catch {
      // ignore malformed rows
    }
  }
  const alloc = [];
  let need = cost;
  for (const f of fuels) {
    if (need <= 0) break;
    const left = Number(f.Cost) - (used[f.id] || 0);
    if (left <= 0) continue;
    const take = round2(Math.min(need, left));
    alloc.push([f.id, take]);
    need = round2(need - take);
  }
  return alloc;
}

// After a fuel entry is deleted or its cost changes, trips that were charged to it are charged again.
async function reallocateForFuel(env, fuelId) {
  const rows = (await env.DB.prepare("SELECT id, Cost, Alloc FROM InstantLog WHERE Alloc IS NOT NULL ORDER BY id ASC").all()).results || [];
  const affected = rows.filter(r => {
    try {
      return JSON.parse(r.Alloc).some(([fid]) => fid === fuelId);
    } catch {
      return false;
    }
  });
  for (const r of affected) {
    await env.DB.prepare("UPDATE InstantLog SET Alloc = '[]' WHERE id = ?").bind(r.id).run();
  }
  for (const r of affected) {
    const alloc = await allocateInstant(env, Number(r.Cost), r.id);
    await env.DB.prepare("UPDATE InstantLog SET Alloc = ? WHERE id = ?").bind(JSON.stringify(alloc), r.id).run();
  }
}

export async function updateEntry(formData, env) {
  const kind = String(formData.get("kind") || "");
  const id = Number(formData.get("id"));
  if (!KINDS.has(kind) || !Number.isInteger(id) || id <= 0) {
    return jsonResponse({ result: "error", message: "Invalid entry" }, 400);
  }
  const day = formData.get("date");

  if (kind === "fuel") {
    const row = await env.DB.prepare("SELECT id, Date, Cost FROM FuelLog WHERE id = ?").bind(id).first();
    if (!row) return jsonResponse({ result: "success" });
    const liters = Number(formData.get("liters"));
    if (!Number.isFinite(liters) || liters <= 0) return jsonResponse({ result: "error", message: "Invalid liters" }, 400);
    const odo = formData.get("odometer");
    const odoValue = odo !== null && String(odo).trim() !== "" ? Number(odo) : null;
    const cost = optionalCost(formData.get("cost"));
    await env.DB.prepare("UPDATE FuelLog SET Date = ?, Odometer = ?, Liters = ?, IsFullTank = ?, Cost = ? WHERE id = ?")
      .bind(withDate(row.Date, day), odoValue, liters, odoValue !== null ? 1 : 0, cost, id)
      .run();
    if (Number(row.Cost || 0) !== Number(cost || 0)) await reallocateForFuel(env, id);
    return jsonResponse({ result: "success" });
  }

  if (kind === "maintenance") {
    const row = await env.DB.prepare("SELECT id, Date FROM MaintenanceLog WHERE id = ?").bind(id).first();
    if (!row) return jsonResponse({ result: "success" });
    const action = String(formData.get("action") || "");
    const odo = Number(formData.get("odometer"));
    if (!ACTIONS.has(action) || !Number.isFinite(odo) || odo < 0) {
      return jsonResponse({ result: "error", message: "Invalid maintenance entry" }, 400);
    }
    await env.DB.prepare("UPDATE MaintenanceLog SET Date = ?, Action = ?, Remarks = ?, Odometer = ?, Cost = ? WHERE id = ?")
      .bind(withDate(row.Date, day), action, String(formData.get("remarks") || "").trim(), odo, optionalCost(formData.get("cost")), id)
      .run();
    return jsonResponse({ result: "success" });
  }

  const row = await env.DB.prepare("SELECT id, Date, Rate FROM InstantLog WHERE id = ?").bind(id).first();
  if (!row) return jsonResponse({ result: "success" });
  const km = Number(formData.get("km"));
  if (!Number.isFinite(km) || km <= 0 || km > 1000) return jsonResponse({ result: "error", message: "Invalid km" }, 400);
  const kmRounded = Math.round(km * 1000) / 1000;
  const cost = round2(kmRounded * Number(row.Rate));
  const alloc = await allocateInstant(env, cost, id);
  await env.DB.prepare("UPDATE InstantLog SET Date = ?, Km = ?, Cost = ?, Remarks = ?, Alloc = ? WHERE id = ?")
    .bind(withDate(row.Date, day), kmRounded, cost, String(formData.get("remarks") || "").trim().slice(0, 200), JSON.stringify(alloc), id)
    .run();
  return jsonResponse({ result: "success" });
}

export async function deleteEntry(formData, env) {
  const kind = String(formData.get("kind") || "");
  const id = Number(formData.get("id"));
  if (!KINDS.has(kind) || !Number.isInteger(id) || id <= 0) {
    return jsonResponse({ result: "error", message: "Invalid entry" }, 400);
  }
  if (kind === "fuel") {
    await env.DB.prepare("DELETE FROM FuelLog WHERE id = ?").bind(id).run();
    await reallocateForFuel(env, id);
  } else if (kind === "maintenance") {
    await env.DB.prepare("DELETE FROM MaintenanceLog WHERE id = ?").bind(id).run();
  } else {
    await env.DB.prepare("DELETE FROM InstantLog WHERE id = ?").bind(id).run();
  }
  return jsonResponse({ result: "success" });
}
