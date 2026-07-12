-- Schema definitions for TransitOps local SQLite database

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vehicles (
  registration_number TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  max_load_capacity REAL NOT NULL,
  odometer REAL NOT NULL,
  acquisition_cost REAL NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  license_number TEXT NOT NULL,
  license_category TEXT NOT NULL,
  license_expiry_date TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  safety_score REAL NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  destination TEXT NOT NULL,
  vehicle_id TEXT REFERENCES vehicles(registration_number),
  driver_id TEXT REFERENCES drivers(id),
  cargo_weight REAL NOT NULL,
  planned_distance REAL NOT NULL,
  revenue REAL,
  fuel_consumed REAL,
  odometer_end REAL,
  status TEXT NOT NULL,
  dispatched_at TEXT,
  completed_at TEXT,
  cancelled_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS maintenance_logs (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT REFERENCES vehicles(registration_number),
  description TEXT NOT NULL,
  cost REAL NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fuel_logs (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT REFERENCES vehicles(registration_number),
  trip_id TEXT REFERENCES trips(id),
  liters REAL NOT NULL,
  cost REAL NOT NULL,
  date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT REFERENCES vehicles(registration_number),
  trip_id TEXT REFERENCES trips(id),
  category TEXT NOT NULL,
  cost REAL NOT NULL,
  date TEXT NOT NULL,
  description TEXT
);
