const ALLOWED_ICONS = new Set(["wrench", "oil", "engine", "battery", "tire", "brake", "gear", "plug"]);
const SETTING_KEY = "INDICATOR_CONFIG";

function parseStored(raw) {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function sanitizeIndicator(formData) {
  const icon = String(formData.get("ind_icon") || "").trim();
  return {
    enabled: String(formData.get("ind_enabled") || "1") !== "0",
    label: String(formData.get("ind_label") || "").trim().toUpperCase().slice(0, 5),
    icon: ALLOWED_ICONS.has(icon) ? icon : "wrench"
  };
}

export async function saveIndicator(component, formData, env) {
  const name = String(component || "").trim().slice(0, 80);
  if (!name || !formData.has("ind_icon")) return;

  const row = await env.DB.prepare("SELECT id, Value FROM Settings WHERE Setting = ?").bind(SETTING_KEY).first();
  const config = row ? parseStored(row.Value) : {};
  config[name] = sanitizeIndicator(formData);
  const payload = JSON.stringify(config);

  if (row) {
    await env.DB.prepare("UPDATE Settings SET Value = ? WHERE Setting = ?").bind(payload, SETTING_KEY).run();
  } else {
    await env.DB.prepare("INSERT INTO Settings (Setting, Value) VALUES (?, ?)").bind(SETTING_KEY, payload).run();
  }
}
