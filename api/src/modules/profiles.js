// Interval profiles: "user" (the owner's own intervals) and "honda" (manufacturer defaults).
// Switching only swaps intervals on the Config table; components and their history are never deleted.

async function setSetting(env, key, value) {
  const existing = await env.DB.prepare("SELECT id FROM Settings WHERE Setting = ?").bind(key).first();
  if (existing) {
    await env.DB.prepare("UPDATE Settings SET Value = ? WHERE Setting = ?").bind(value, key).run();
  } else {
    await env.DB.prepare("INSERT INTO Settings (Setting, Value) VALUES (?, ?)").bind(key, value).run();
  }
}

function parseList(raw) {
  try {
    const list = JSON.parse(String(raw || "[]"));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function switchProfile(formData, env) {
  const profile = formData.get("profile") === "honda" ? "honda" : "user";
  const items = parseList(formData.get("items"));
  const snapshot = parseList(formData.get("snapshot"));

  for (const it of items) {
    const comp = String(it.c || "").trim();
    const km = Number(it.km);
    if (!comp || !Number.isFinite(km) || km <= 0) continue;
    const mo = it.mo ? Number(it.mo) : null;
    const existing = await env.DB.prepare("SELECT id FROM Config WHERE Component = ?").bind(comp).first();
    if (existing) {
      await env.DB.prepare("UPDATE Config SET KM_Interval = ?, Months_Interval = ? WHERE Component = ?").bind(km, mo, comp).run();
    } else {
      await env.DB.prepare("INSERT INTO Config (Component, KM_Interval, Months_Interval) VALUES (?, ?, ?)").bind(comp, km, mo).run();
    }
  }

  if (snapshot.length) await setSetting(env, "PROFILE_USER", JSON.stringify(snapshot));
  await setSetting(env, "ACTIVE_PROFILE", profile);
}
