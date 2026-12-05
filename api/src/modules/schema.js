export async function ensureSchema(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS MaintenanceLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Date TEXT,
      Component TEXT,
      Action TEXT,
      Remarks TEXT,
      Odometer INTEGER
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS FuelLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Date TEXT,
      Odometer INTEGER,
      Liters REAL,
      IsFullTank BOOLEAN
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS Config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Component TEXT,
      KM_Interval INTEGER,
      Months_Interval INTEGER
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS Settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Setting TEXT,
      Value TEXT
    )`)
  ]);
}
