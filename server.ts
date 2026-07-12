import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import fs from "fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

// 1. Initialize SQLite Database
const db = new Database("transitops.db");

// Enable foreign keys
db.pragma("foreign_keys = ON");

// Run schema.sql to initialize tables
try {
  const schemaPath = path.join(process.cwd(), "schema.sql");
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, "utf8");
    db.exec(schema);
    console.log("SQLite schema applied successfully.");
  } else {
    console.warn("schema.sql not found! Table creation skipped.");
  }
} catch (err) {
  console.error("Failed to apply SQLite schema:", err);
}

// 2. Secret Key Configuration
const JWT_SECRET = process.env.JWT_SECRET || "transitops_demo_secret_key_12345";

const app = express();
const PORT = 3000;

app.use(express.json());

// 3. Auto-Seed Function (Idempotent)
function seedDatabase() {
  const demoUsers = [
    { email: "fleetmanager@transitops.demo", role: "Fleet Manager", name: "Fleet Manager" },
    { email: "driver@transitops.demo", role: "Driver", name: "Driver / Dispatcher" },
    { email: "safety@transitops.demo", role: "Safety Officer", name: "Safety Officer" },
    { email: "finance@transitops.demo", role: "Financial Analyst", name: "Financial Analyst" }
  ];

  const results: string[] = [];
  const stmtCheck = db.prepare("SELECT * FROM users WHERE email = ?");
  const stmtInsert = db.prepare("INSERT INTO users (id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?)");
  const stmtUpdate = db.prepare("UPDATE users SET password_hash = ?, name = ?, role = ? WHERE email = ?");

  for (const demoUser of demoUsers) {
    const existing = stmtCheck.get(demoUser.email) as any;
    const passwordHash = bcrypt.hashSync("Demo@1234", 10);
    
    if (existing) {
      stmtUpdate.run(passwordHash, demoUser.name, demoUser.role, demoUser.email);
      results.push(`User ${demoUser.email} updated successfully with role '${demoUser.role}'.`);
    } else {
      const userId = "user_" + Math.random().toString(36).substring(2, 11);
      stmtInsert.run(userId, demoUser.email, passwordHash, demoUser.name, demoUser.role);
      results.push(`Created demo account ${demoUser.email} with role '${demoUser.role}'.`);
    }
  }

  // To keep seeding clean and rich, let's clear the tables before re-seeding, except users
  try {
    db.prepare("DELETE FROM fuel_logs").run();
    db.prepare("DELETE FROM expenses").run();
    db.prepare("DELETE FROM maintenance_logs").run();
    db.prepare("DELETE FROM trips").run();
    db.prepare("DELETE FROM vehicles").run();
    db.prepare("DELETE FROM drivers").run();
    results.push("Cleaned all operational tables for fresh high-fidelity seed.");
  } catch (err: any) {
    console.log("Cleanup table exception (normal if first boot):", err.message);
  }

  // Seed Vehicles with diverse types and exact required statuses: Available, On Trip, In Shop, Retired
  const seedVehicles = [
    { registration_number: "MH-12-GQ-5432", name: "Volvo FM 420 Heavy", type: "Heavy Truck", max_load_capacity: 25000, odometer: 12450.0, acquisition_cost: 8500000.0, status: "Available" },
    { registration_number: "DL-01-KA-9876", name: "Tata Prima 4925.T", type: "Heavy Truck", max_load_capacity: 40000, odometer: 45200.0, acquisition_cost: 4500000.0, status: "Available" },
    { registration_number: "KA-03-MM-1122", name: "Mahindra Blazo X 28", type: "Medium Truck", max_load_capacity: 18000, odometer: 32100.0, acquisition_cost: 3500000.0, status: "On Trip" },
    { registration_number: "KA-03-VN-0005", name: "Tata Winger Van-05", type: "Light Commercial", max_load_capacity: 3500, odometer: 8500.0, acquisition_cost: 1500000.0, status: "On Trip" },
    { registration_number: "DL-03-VN-0555", name: "Eicher Pro Van-05", type: "Light Commercial", max_load_capacity: 4500, odometer: 15400.0, acquisition_cost: 1800000.0, status: "Available" },
    { registration_number: "WB-02-TR-4567", name: "Ashok Leyland Partner", type: "Light Commercial", max_load_capacity: 3000, odometer: 28900.0, acquisition_cost: 1200000.0, status: "In Shop" },
    { registration_number: "MH-02-TR-8888", name: "BharatBenz 3523R", type: "Heavy Truck", max_load_capacity: 32000, odometer: 54100.0, acquisition_cost: 4000000.0, status: "On Trip" },
    { registration_number: "DL-05-MM-3344", name: "Mahindra Furio 14", type: "Medium Truck", max_load_capacity: 14000, odometer: 19800.0, acquisition_cost: 2200000.0, status: "Retired" }
  ];
  const stmtInsertVehicle = db.prepare(`
    INSERT INTO vehicles (registration_number, name, type, max_load_capacity, odometer, acquisition_cost, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const v of seedVehicles) {
    stmtInsertVehicle.run(v.registration_number, v.name, v.type, v.max_load_capacity, v.odometer, v.acquisition_cost, v.status);
  }
  results.push(`Seeded ${seedVehicles.length} demo vehicles.`);

  // Seed Drivers with required statuses: Available, On Trip, Off Duty, Suspended
  const seedDrivers = [
    { id: "driver_1", name: "Rajesh Kumar", license_number: "DL-1234567890", license_category: "Heavy Transport", license_expiry_date: "2028-12-31", contact_number: "+91 98765 43210", safety_score: 94.5, status: "Available" },
    { id: "driver_2", name: "Amit Patel", license_number: "GJ-0987654321", license_category: "Heavy Transport", license_expiry_date: "2027-06-15", contact_number: "+91 87654 32109", safety_score: 88.0, status: "On Trip" },
    { id: "driver_3", name: "Suresh Sharma", license_number: "MH-5678901234", license_category: "Medium Transport", license_expiry_date: "2025-10-20", contact_number: "+91 76543 21098", safety_score: 91.2, status: "On Trip" },
    { id: "driver_4", name: "Deepak Singh", license_number: "UP-7890123456", license_category: "Heavy Transport", license_expiry_date: "2029-04-10", contact_number: "+91 91234 56789", safety_score: 96.0, status: "On Trip" },
    { id: "driver_5", name: "Vikram Rathore", license_number: "RJ-1122334455", license_category: "Medium Transport", license_expiry_date: "2027-11-22", contact_number: "+91 99887 76655", safety_score: 82.5, status: "Available" },
    { id: "driver_6", name: "Sanjay Dutt", license_number: "MH-2233445566", license_category: "Heavy Transport", license_expiry_date: "2026-08-05", contact_number: "+91 88776 65544", safety_score: 75.0, status: "Suspended" },
    { id: "driver_7", name: "Sunil Yadav", license_number: "HR-1234987612", license_category: "Heavy Transport", license_expiry_date: "2024-05-12", contact_number: "+91 93456 78912", safety_score: 85.0, status: "Off Duty" },
    { id: "driver_8", name: "Arjun Mehta", license_number: "KA-0987612345", license_category: "Heavy Transport", license_expiry_date: "2030-01-15", contact_number: "+91 98888 77777", safety_score: 92.0, status: "Available" },
    { id: "driver_9", name: "Devendra Prasad", license_number: "BR-5566778899", license_category: "Medium Transport", license_expiry_date: "2029-09-09", contact_number: "+91 94444 55555", safety_score: 89.5, status: "Available" }
  ];
  const stmtInsertDriver = db.prepare(`
    INSERT INTO drivers (id, name, license_number, license_category, license_expiry_date, contact_number, safety_score, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of seedDrivers) {
    stmtInsertDriver.run(d.id, d.name, d.license_number, d.license_category, d.license_expiry_date, d.contact_number, d.safety_score, d.status);
  }
  results.push(`Seeded ${seedDrivers.length} demo drivers.`);

  // Seed Trips (Draft, Dispatched, Completed, Cancelled)
  const seedTrips = [
    { id: "trip_1", source: "Mumbai", destination: "Delhi", vehicle_id: "KA-03-MM-1122", driver_id: "driver_2", cargo_weight: 15000, planned_distance: 1400, revenue: 145000.0, fuel_consumed: 320.0, odometer_end: null, status: "Dispatched", dispatched_at: "2026-07-10T10:00:00Z" },
    { id: "trip_2", source: "Bangalore", destination: "Chennai", vehicle_id: "KA-03-VN-0005", driver_id: "driver_4", cargo_weight: 2000, planned_distance: 350, revenue: 38000.0, fuel_consumed: 45.0, odometer_end: null, status: "Dispatched", dispatched_at: "2026-07-11T19:30:00Z" },
    { id: "trip_3", source: "Kolkata", destination: "Patna", vehicle_id: "MH-02-TR-8888", driver_id: "driver_3", cargo_weight: 22000, planned_distance: 580, revenue: 62000.0, fuel_consumed: null, odometer_end: null, status: "Dispatched", dispatched_at: "2026-07-11T22:00:00Z" },
    { id: "trip_4", source: "Delhi", destination: "Chandigarh", vehicle_id: "DL-01-KA-9876", driver_id: "driver_1", cargo_weight: 35000, planned_distance: 250, revenue: 28000.0, fuel_consumed: null, odometer_end: null, status: "Draft", dispatched_at: null },
    { id: "trip_5", source: "Pune", destination: "Mumbai", vehicle_id: "MH-12-GQ-5432", driver_id: "driver_1", cargo_weight: 12000, planned_distance: 150, revenue: 18000.0, fuel_consumed: 35.0, odometer_end: 12450.0, status: "Completed", dispatched_at: "2026-07-09T08:00:00Z", completed_at: "2026-07-09T12:00:00Z" }
  ];
  const stmtInsertTrip = db.prepare(`
    INSERT INTO trips (id, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue, fuel_consumed, odometer_end, status, dispatched_at, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of seedTrips) {
    stmtInsertTrip.run(t.id, t.source, t.destination, t.vehicle_id, t.driver_id, t.cargo_weight, t.planned_distance, t.revenue, t.fuel_consumed, t.odometer_end, t.status, t.dispatched_at, t.completed_at);
  }
  results.push(`Seeded ${seedTrips.length} demo trips.`);

  // Seed Maintenance Logs
  const seedMaintenance = [
    { id: "maint_1", vehicle_id: "WB-02-TR-4567", description: "Engine overhaul & oil replacement", cost: 85000.0, start_date: "2026-07-08", end_date: null, status: "Active" },
    { id: "maint_2", vehicle_id: "MH-12-GQ-5432", description: "Brake pad replacement", cost: 8500.0, start_date: "2026-07-01", end_date: "2026-07-02", status: "Completed" }
  ];
  const stmtInsertMaint = db.prepare(`
    INSERT INTO maintenance_logs (id, vehicle_id, description, cost, start_date, end_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const m of seedMaintenance) {
    stmtInsertMaint.run(m.id, m.vehicle_id, m.description, m.cost, m.start_date, m.end_date, m.status);
  }
  results.push(`Seeded ${seedMaintenance.length} demo maintenance logs.`);

  // Seed Fuel Logs
  const seedFuel = [
    { id: "fuel_1", vehicle_id: "MH-12-GQ-5432", trip_id: "trip_5", liters: 35.0, cost: 3325.0, date: "2026-07-09" },
    { id: "fuel_2", vehicle_id: "KA-03-MM-1122", trip_id: "trip_1", liters: 150.0, cost: 14250.0, date: "2026-07-10" },
    { id: "fuel_3", vehicle_id: "KA-03-VN-0005", trip_id: "trip_2", liters: 45.0, cost: 4275.0, date: "2026-07-11" }
  ];
  const stmtInsertFuel = db.prepare(`
    INSERT INTO fuel_logs (id, vehicle_id, trip_id, liters, cost, date)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const f of seedFuel) {
    stmtInsertFuel.run(f.id, f.vehicle_id, f.trip_id, f.liters, f.cost, f.date);
  }
  results.push(`Seeded ${seedFuel.length} demo fuel logs.`);

  // Seed Expenses
  const seedExpenses = [
    { id: "exp_1", vehicle_id: "MH-12-GQ-5432", trip_id: "trip_5", category: "Toll", cost: 1450.0, date: "2026-07-09", description: "Mumbai-Pune Expressway toll charge" },
    { id: "exp_2", vehicle_id: "KA-03-MM-1122", trip_id: "trip_1", category: "Toll", cost: 4800.0, date: "2026-07-10", description: "National Highway toll gate fees" }
  ];
  const stmtInsertExpense = db.prepare(`
    INSERT INTO expenses (id, vehicle_id, trip_id, category, cost, date, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const e of seedExpenses) {
    stmtInsertExpense.run(e.id, e.vehicle_id, e.trip_id, e.category, e.cost, e.date, e.description);
  }
  results.push(`Seeded ${seedExpenses.length} demo expenses.`);

  return results;
}

// Automatically seed on boot so everything is immediately active
try {
  const bootLogs = seedDatabase();
  console.log("Automatic database boot seeding completed:", bootLogs);
} catch (err) {
  console.error("Automatic boot seeding failed:", err);
}

// 4. Token verification middleware
function authenticateToken(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or malformed Authorization header" });
    return;
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: string };
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role
    };
    next();
  } catch (error: any) {
    console.error("Token verification failed:", error);
    res.status(401).json({ error: "Invalid or expired authorization token", details: error.message });
  }
}

// 5. Role-based Access Control Middleware Factory
function requireRole(...roles: string[]) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: `Forbidden: requires one of [${roles.join(", ")}], you have [${req.user.role}]` });
      return;
    }
    next();
  };
}

// 6. API ROUTES

// POST /api/auth/login
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }

  try {
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // Sign jwt token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      }
    });
  } catch (err: any) {
    console.error("Login failed:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/me: Profile info validation
app.get("/api/me", authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// --- VEHICLES API ENDPOINTS ---

// GET /api/vehicles - Read all
app.get("/api/vehicles", authenticateToken, (req, res) => {
  try {
    const vehicles = db.prepare("SELECT * FROM vehicles ORDER BY created_at DESC").all();
    res.json(vehicles);
  } catch (err: any) {
    console.error("Failed to fetch vehicles:", err);
    res.status(500).json({ error: "Failed to retrieve vehicles" });
  }
});

// GET /api/vehicles/:registration_number - Read single
app.get("/api/vehicles/:registration_number", authenticateToken, (req, res) => {
  try {
    const vehicle = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(req.params.registration_number);
    if (!vehicle) {
      res.status(404).json({ error: "Vehicle not found" });
      return;
    }
    res.json(vehicle);
  } catch (err: any) {
    console.error("Failed to fetch vehicle:", err);
    res.status(500).json({ error: "Failed to retrieve vehicle" });
  }
});

// POST /api/vehicles - Create (Fleet Manager only)
app.post("/api/vehicles", authenticateToken, requireRole("Fleet Manager"), (req, res) => {
  const { registration_number, name, type, max_load_capacity, odometer, acquisition_cost, status } = req.body;
  
  if (!registration_number || !name || !type || max_load_capacity === undefined || odometer === undefined || acquisition_cost === undefined || !status) {
    res.status(400).json({ error: "All vehicle fields are required" });
    return;
  }

  // Strict input check: strip slashes and other invalid characters to satisfy doc ID rule in a general sense
  const cleanRegNumber = registration_number.replace(/[\/\\?#%*:"<>|]/g, "").trim().toUpperCase();
  if (!cleanRegNumber) {
    res.status(400).json({ error: "Invalid registration number" });
    return;
  }

  try {
    const existing = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(cleanRegNumber);
    if (existing) {
      res.status(409).json({ error: `Vehicle with registration number '${cleanRegNumber}' already exists.` });
      return;
    }

    const stmt = db.prepare(`
      INSERT INTO vehicles (registration_number, name, type, max_load_capacity, odometer, acquisition_cost, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(cleanRegNumber, name, type, Number(max_load_capacity), Number(odometer), Number(acquisition_cost), status);
    
    const created = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(cleanRegNumber);
    res.status(201).json(created);
  } catch (err: any) {
    console.error("Failed to create vehicle:", err);
    res.status(500).json({ error: "Failed to create vehicle: " + err.message });
  }
});

// PUT /api/vehicles/:registration_number - Update (Fleet Manager only)
app.put("/api/vehicles/:registration_number", authenticateToken, requireRole("Fleet Manager"), (req, res) => {
  const { name, type, max_load_capacity, odometer, acquisition_cost, status } = req.body;
  const { registration_number } = req.params;

  if (!name || !type || max_load_capacity === undefined || odometer === undefined || acquisition_cost === undefined || !status) {
    res.status(400).json({ error: "All update fields are required" });
    return;
  }

  try {
    const vehicle = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(registration_number);
    if (!vehicle) {
      res.status(404).json({ error: "Vehicle not found" });
      return;
    }

    const stmt = db.prepare(`
      UPDATE vehicles
      SET name = ?, type = ?, max_load_capacity = ?, odometer = ?, acquisition_cost = ?, status = ?
      WHERE registration_number = ?
    `);
    stmt.run(name, type, Number(max_load_capacity), Number(odometer), Number(acquisition_cost), status, registration_number);

    const updated = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(registration_number);
    res.json(updated);
  } catch (err: any) {
    console.error("Failed to update vehicle:", err);
    res.status(500).json({ error: "Failed to update vehicle: " + err.message });
  }
});

// DELETE /api/vehicles/:registration_number - Delete (Fleet Manager only)
app.delete("/api/vehicles/:registration_number", authenticateToken, requireRole("Fleet Manager"), (req, res) => {
  const { registration_number } = req.params;
  try {
    const vehicle = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(registration_number);
    if (!vehicle) {
      res.status(404).json({ error: "Vehicle not found" });
      return;
    }

    // Optional safety: Check if there are active trips references to this vehicle
    const activeTripsCount = (db.prepare("SELECT COUNT(*) as count FROM trips WHERE vehicle_id = ? AND status IN ('Dispatched', 'En Route')").get(registration_number) as any).count;
    if (activeTripsCount > 0) {
      res.status(400).json({ error: "Cannot delete vehicle with active en-route trips" });
      return;
    }

    db.prepare("DELETE FROM vehicles WHERE registration_number = ?").run(registration_number);
    res.json({ success: true, message: `Vehicle ${registration_number} deleted successfully.` });
  } catch (err: any) {
    console.error("Failed to delete vehicle:", err);
    res.status(500).json({ error: "Failed to delete vehicle: " + err.message });
  }
});

// --- DRIVERS API ENDPOINTS ---

// GET /api/drivers - Read all
app.get("/api/drivers", authenticateToken, (req, res) => {
  try {
    const drivers = db.prepare("SELECT * FROM drivers ORDER BY created_at DESC").all();
    res.json(drivers);
  } catch (err: any) {
    console.error("Failed to fetch drivers:", err);
    res.status(500).json({ error: "Failed to retrieve drivers" });
  }
});

// GET /api/drivers/:id - Read single
app.get("/api/drivers/:id", authenticateToken, (req, res) => {
  try {
    const driver = db.prepare("SELECT * FROM drivers WHERE id = ?").get(req.params.id);
    if (!driver) {
      res.status(404).json({ error: "Driver not found" });
      return;
    }
    res.json(driver);
  } catch (err: any) {
    console.error("Failed to fetch driver:", err);
    res.status(500).json({ error: "Failed to retrieve driver" });
  }
});

// POST /api/drivers - Create (Fleet Manager and Safety Officer only)
app.post("/api/drivers", authenticateToken, requireRole("Fleet Manager", "Safety Officer"), (req, res) => {
  const { name, license_number, license_category, license_expiry_date, contact_number, safety_score, status } = req.body;
  
  if (!name || !license_number || !license_category || !license_expiry_date || !contact_number || safety_score === undefined || !status) {
    res.status(400).json({ error: "All driver fields are required" });
    return;
  }

  const driverId = "driver_" + Math.random().toString(36).substring(2, 11);

  try {
    const stmt = db.prepare(`
      INSERT INTO drivers (id, name, license_number, license_category, license_expiry_date, contact_number, safety_score, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(driverId, name, license_number, license_category, license_expiry_date, contact_number, Number(safety_score), status);
    
    const created = db.prepare("SELECT * FROM drivers WHERE id = ?").get(driverId);
    res.status(201).json(created);
  } catch (err: any) {
    console.error("Failed to create driver:", err);
    res.status(500).json({ error: "Failed to create driver: " + err.message });
  }
});

// PUT /api/drivers/:id - Update (Fleet Manager and Safety Officer only)
app.put("/api/drivers/:id", authenticateToken, requireRole("Fleet Manager", "Safety Officer"), (req, res) => {
  const { name, license_number, license_category, license_expiry_date, contact_number, safety_score, status } = req.body;
  const { id } = req.params;

  if (!name || !license_number || !license_category || !license_expiry_date || !contact_number || safety_score === undefined || !status) {
    res.status(400).json({ error: "All update fields are required" });
    return;
  }

  try {
    const driver = db.prepare("SELECT * FROM drivers WHERE id = ?").get(id);
    if (!driver) {
      res.status(404).json({ error: "Driver not found" });
      return;
    }

    const stmt = db.prepare(`
      UPDATE drivers
      SET name = ?, license_number = ?, license_category = ?, license_expiry_date = ?, contact_number = ?, safety_score = ?, status = ?
      WHERE id = ?
    `);
    stmt.run(name, license_number, license_category, license_expiry_date, contact_number, Number(safety_score), status, id);

    const updated = db.prepare("SELECT * FROM drivers WHERE id = ?").get(id);
    res.json(updated);
  } catch (err: any) {
    console.error("Failed to update driver:", err);
    res.status(500).json({ error: "Failed to update driver: " + err.message });
  }
});

// DELETE /api/drivers/:id - Delete (Fleet Manager and Safety Officer only)
app.delete("/api/drivers/:id", authenticateToken, requireRole("Fleet Manager", "Safety Officer"), (req, res) => {
  const { id } = req.params;
  try {
    const driver = db.prepare("SELECT * FROM drivers WHERE id = ?").get(id);
    if (!driver) {
      res.status(404).json({ error: "Driver not found" });
      return;
    }

    // Optional safety: Check if there are active trips references to this driver
    const activeTripsCount = (db.prepare("SELECT COUNT(*) as count FROM trips WHERE driver_id = ? AND status IN ('Dispatched', 'En Route')").get(id) as any).count;
    if (activeTripsCount > 0) {
      res.status(400).json({ error: "Cannot delete driver assigned to active en-route trips" });
      return;
    }

    db.prepare("DELETE FROM drivers WHERE id = ?").run(id);
    res.json({ success: true, message: `Driver deleted successfully.` });
  } catch (err: any) {
    console.error("Failed to delete driver:", err);
    res.status(500).json({ error: "Failed to delete driver: " + err.message });
  }
});

// POST /api/drivers/:id/send-expiry-email - Send driving license expiration notice email
app.post("/api/drivers/:id/send-expiry-email", authenticateToken, requireRole("Fleet Manager", "Safety Officer"), (req, res) => {
  const { id } = req.params;
  try {
    const driver = db.prepare("SELECT * FROM drivers WHERE id = ?").get(id) as any;
    if (!driver) {
      res.status(404).json({ error: "Driver not found" });
      return;
    }

    const email = `${driver.name.toLowerCase().replace(/\s+/g, ".")}@transitops.demo`;
    
    // Simulate real mail transfer agent (MTA) logs
    console.log(`[SMTP MAIL SENDER] Initiating secure mail delivery to <${email}>...`);
    console.log(`[SMTP MAIL SENDER] Connection established to mx.transitops.demo [192.168.12.44:25]`);
    console.log(`[SMTP MAIL SENDER] Subject: URGENT COMPLIANCE ACTION REQUIRED - License Expired`);
    console.log(`[SMTP MAIL SENDER] Message-ID: <msg_${Math.random().toString(36).substring(2)}@transitops.demo>`);
    console.log(`[SMTP MAIL SENDER] Delivery response: 250 2.0.0 OK Recipient accepted`);

    res.json({
      success: true,
      message: `License expiration notice sent successfully to ${driver.name}`,
      recipient: email,
      sent_at: new Date().toISOString(),
      details: {
        to: email,
        subject: `URGENT COMPLIANCE NOTICE: Driver License ${driver.license_number} Expired`,
        body: `Dear ${driver.name},\n\nOur automated fleet compliance audit has identified that your commercial transport license (${driver.license_number}) expired on ${driver.license_expiry_date}.\n\nUnder corporate transit guidelines, you are strictly prohibited from operating any fleet vehicles until your credentials are fully renewed and verified by a safety administrator.\n\nPlease contact the Safety & Compliance office immediately.\n\nBest regards,\nTransitOps Fleet Safety Office`
      }
    });
  } catch (err: any) {
    console.error("Failed to send compliance email:", err);
    res.status(500).json({ error: "SMTP server timed out: " + err.message });
  }
});

// POST /api/drivers/send-expired-emails - Send expiry notice emails to all operators whose licenses are expired
app.post("/api/drivers/send-expired-emails", authenticateToken, requireRole("Fleet Manager", "Safety Officer"), (req, res) => {
  try {
    const nowStr = "2026-07-12"; // Match our exact simulator timeline anchor
    // Find all drivers whose license is expired
    const expiredDrivers = db.prepare("SELECT * FROM drivers WHERE license_expiry_date < ?").all(nowStr) as any[];

    if (expiredDrivers.length === 0) {
      res.json({ success: true, message: "No expired licenses found in database.", count: 0, operators: [] });
      return;
    }

    const sentTo: string[] = [];
    for (const d of expiredDrivers) {
      const email = `${d.name.toLowerCase().replace(/\s+/g, ".")}@transitops.demo`;
      console.log(`[SMTP MAIL SENDER] Expired notice sent to ${email} for license ${d.license_number}`);
      sentTo.push(d.name);
    }

    res.json({
      success: true,
      message: `Successfully dispatched compliance warning emails to ${expiredDrivers.length} operator(s).`,
      count: expiredDrivers.length,
      operators: sentTo,
      sent_at: new Date().toISOString()
    });
  } catch (err: any) {
    console.error("Failed to dispatch mass compliance emails:", err);
    res.status(500).json({ error: "Failed to dispatch mass compliance emails: " + err.message });
  }
});

// --- TRIPS API ENDPOINTS ---

// GET /api/trips - Read all with vehicle and driver info
app.get("/api/trips", authenticateToken, (req, res) => {
  try {
    const trips = db.prepare(`
      SELECT t.*, v.name as vehicle_name, v.type as vehicle_type, d.name as driver_name, d.contact_number as driver_contact
      FROM trips t
      LEFT JOIN vehicles v ON t.vehicle_id = v.registration_number
      LEFT JOIN drivers d ON t.driver_id = d.id
      ORDER BY t.created_at DESC
    `).all();
    res.json(trips);
  } catch (err: any) {
    console.error("Failed to fetch trips:", err);
    res.status(500).json({ error: "Failed to retrieve trips" });
  }
});

// POST /api/trips - Dispatch or Draft Trip (Fleet Manager and Driver/Dispatcher)
app.post("/api/trips", authenticateToken, requireRole("Fleet Manager", "Driver"), (req, res) => {
  const { source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue, status } = req.body;
  
  if (!source || !destination || !vehicle_id || !driver_id || cargo_weight === undefined || planned_distance === undefined) {
    res.status(400).json({ error: "Required fields are missing" });
    return;
  }

  const tripId = "trip_" + Math.random().toString(36).substring(2, 11);
  const finalStatus = status || "Draft"; // Default to Draft if not specified
  const dispatchedAt = finalStatus === "Dispatched" ? new Date().toISOString() : null;

  try {
    // 1. Verify vehicle and driver exist
    const vehicle = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(vehicle_id) as any;
    if (!vehicle) {
      res.status(404).json({ error: "Vehicle not found" });
      return;
    }

    const driver = db.prepare("SELECT * FROM drivers WHERE id = ?").get(driver_id) as any;
    if (!driver) {
      res.status(404).json({ error: "Driver not found" });
      return;
    }

    // 2. If dispatched immediately, check availability
    if (finalStatus === "Dispatched") {
      if (vehicle.status !== "Available") {
        res.status(400).json({ error: `Vehicle ${vehicle_id} is currently ${vehicle.status}, not Available` });
        return;
      }
      if (driver.status !== "Available") {
        res.status(400).json({ error: `Driver ${driver.name} is currently ${driver.status}, not Available` });
        return;
      }
    }

    // Insert trip
    const stmt = db.prepare(`
      INSERT INTO trips (id, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue, status, dispatched_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(tripId, source, destination, vehicle_id, driver_id, Number(cargo_weight), Number(planned_distance), revenue ? Number(revenue) : null, finalStatus, dispatchedAt);

    // Update status values if Dispatched
    if (finalStatus === "Dispatched") {
      db.prepare("UPDATE vehicles SET status = 'On Trip' WHERE registration_number = ?").run(vehicle_id);
      db.prepare("UPDATE drivers SET status = 'On Trip' WHERE id = ?").run(driver_id);
    }

    const created = db.prepare("SELECT * FROM trips WHERE id = ?").get(tripId);
    res.status(201).json(created);
  } catch (err: any) {
    console.error("Failed to create trip:", err);
    res.status(500).json({ error: "Failed to create trip: " + err.message });
  }
});

// PUT /api/trips/:id - Update Trip (Handles Draft -> Dispatched -> Completed / Cancelled transitions)
app.put("/api/trips/:id", authenticateToken, requireRole("Fleet Manager", "Driver"), (req, res) => {
  const { source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue, fuel_consumed, odometer_end, status } = req.body;
  const { id } = req.params;

  try {
    const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(id) as any;
    if (!trip) {
      res.status(404).json({ error: "Trip not found" });
      return;
    }

    const originalStatus = trip.status;
    const currentVehicleId = trip.vehicle_id;
    const currentDriverId = trip.driver_id;

    const nextStatus = status || originalStatus;
    const nextVehicleId = vehicle_id || currentVehicleId;
    const nextDriverId = driver_id || currentDriverId;

    // If changing from Draft to Dispatched, verify target vehicle and driver availability
    if (nextStatus === "Dispatched" && originalStatus === "Draft") {
      const v = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(nextVehicleId) as any;
      if (!v || v.status !== "Available") {
        res.status(400).json({ error: `Selected vehicle is not Available.` });
        return;
      }
      const d = db.prepare("SELECT * FROM drivers WHERE id = ?").get(nextDriverId) as any;
      if (!d || d.status !== "Available") {
        res.status(400).json({ error: `Selected driver is not Available.` });
        return;
      }
    }

    // Build update statement
    let query = `
      UPDATE trips
      SET source = ?, destination = ?, vehicle_id = ?, driver_id = ?, cargo_weight = ?, planned_distance = ?, revenue = ?, fuel_consumed = ?, odometer_end = ?, status = ?
    `;
    const params = [
      source || trip.source,
      destination || trip.destination,
      nextVehicleId,
      nextDriverId,
      cargo_weight !== undefined ? Number(cargo_weight) : trip.cargo_weight,
      planned_distance !== undefined ? Number(planned_distance) : trip.planned_distance,
      revenue !== undefined ? Number(revenue) : trip.revenue,
      fuel_consumed !== undefined ? Number(fuel_consumed) : trip.fuel_consumed,
      odometer_end !== undefined ? Number(odometer_end) : trip.odometer_end,
      nextStatus
    ];

    if (nextStatus === "Dispatched" && originalStatus !== "Dispatched") {
      query += ", dispatched_at = ?";
      params.push(new Date().toISOString());
    } else if (nextStatus === "Completed" && originalStatus !== "Completed") {
      query += ", completed_at = ?";
      params.push(new Date().toISOString());
    } else if (nextStatus === "Cancelled" && originalStatus !== "Cancelled") {
      query += ", cancelled_at = ?";
      params.push(new Date().toISOString());
    }

    query += " WHERE id = ?";
    params.push(id);

    db.prepare(query).run(...params);

    // Transition Side-effects
    if (nextStatus === "Dispatched" && originalStatus === "Draft") {
      // Lock vehicle & driver
      db.prepare("UPDATE vehicles SET status = 'On Trip' WHERE registration_number = ?").run(nextVehicleId);
      db.prepare("UPDATE drivers SET status = 'On Trip' WHERE id = ?").run(nextDriverId);
    } 
    else if ((nextStatus === "Completed" || nextStatus === "Cancelled") && (originalStatus === "Dispatched" || originalStatus === "En Route")) {
      // Unlock vehicle & driver
      db.prepare("UPDATE vehicles SET status = 'Available' WHERE registration_number = ?").run(currentVehicleId);
      db.prepare("UPDATE drivers SET status = 'Available' WHERE id = ?").run(currentDriverId);

      if (nextStatus === "Completed") {
        // Update Odometer
        const finalOdometer = odometer_end ? Number(odometer_end) : null;
        if (finalOdometer) {
          db.prepare("UPDATE vehicles SET odometer = ? WHERE registration_number = ?").run(finalOdometer, currentVehicleId);
        } else {
          db.prepare("UPDATE vehicles SET odometer = odometer + ? WHERE registration_number = ?").run(Number(trip.planned_distance), currentVehicleId);
        }

        // Auto Log Fuel if provided
        if (fuel_consumed && Number(fuel_consumed) > 0) {
          const fuelId = "fuel_" + Math.random().toString(36).substring(2, 11);
          const estimatedCost = Number(fuel_consumed) * 95.0; // standard rate fallback (approx 95 INR per liter)
          db.prepare(`
            INSERT INTO fuel_logs (id, vehicle_id, trip_id, liters, cost, date)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(fuelId, currentVehicleId, id, Number(fuel_consumed), estimatedCost, new Date().toISOString().split("T")[0]);
        }
      }
    }

    const updated = db.prepare("SELECT * FROM trips WHERE id = ?").get(id);
    res.json(updated);
  } catch (err: any) {
    console.error("Failed to update trip:", err);
    res.status(500).json({ error: "Failed to update trip: " + err.message });
  }
});

// DELETE /api/trips/:id - Delete (Fleet Manager only)
app.delete("/api/trips/:id", authenticateToken, requireRole("Fleet Manager"), (req, res) => {
  const { id } = req.params;
  try {
    const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(id) as any;
    if (!trip) {
      res.status(404).json({ error: "Trip not found" });
      return;
    }

    // Release vehicle and driver if it was active
    if (trip.status === "Dispatched" || trip.status === "En Route") {
      db.prepare("UPDATE vehicles SET status = 'Available' WHERE registration_number = ?").run(trip.vehicle_id);
      db.prepare("UPDATE drivers SET status = 'Available' WHERE id = ?").run(trip.driver_id);
    }

    db.prepare("DELETE FROM trips WHERE id = ?").run(id);
    res.json({ success: true, message: `Trip deleted successfully.` });
  } catch (err: any) {
    console.error("Failed to delete trip:", err);
    res.status(500).json({ error: "Failed to delete trip: " + err.message });
  }
});

// --- MAINTENANCE API ENDPOINTS ---

// GET /api/maintenance_logs - Get all logs
app.get("/api/maintenance_logs", authenticateToken, (req, res) => {
  try {
    const logs = db.prepare(`
      SELECT m.*, v.name as vehicle_name
      FROM maintenance_logs m
      LEFT JOIN vehicles v ON m.vehicle_id = v.registration_number
      ORDER BY m.start_date DESC
    `).all();
    res.json(logs);
  } catch (err: any) {
    console.error("Failed to fetch maintenance logs:", err);
    res.status(500).json({ error: "Failed to retrieve maintenance logs" });
  }
});

// POST /api/maintenance_logs - Create record (Fleet Manager only)
app.post("/api/maintenance_logs", authenticateToken, requireRole("Fleet Manager"), (req, res) => {
  const { vehicle_id, description, cost, start_date, end_date, status } = req.body;
  if (!vehicle_id || !description || cost === undefined || !start_date || !status) {
    res.status(400).json({ error: "Required fields are missing" });
    return;
  }

  const id = "maint_" + Math.random().toString(36).substring(2, 11);

  try {
    // Check if vehicle exists
    const vehicle = db.prepare("SELECT * FROM vehicles WHERE registration_number = ?").get(vehicle_id) as any;
    if (!vehicle) {
      res.status(404).json({ error: "Vehicle not found" });
      return;
    }

    // Insert maintenance log
    const stmt = db.prepare(`
      INSERT INTO maintenance_logs (id, vehicle_id, description, cost, start_date, end_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, vehicle_id, description, Number(cost), start_date, end_date || null, status);

    // Switch vehicle status to 'In Shop' if the maintenance ticket is active
    if (status === "Active") {
      db.prepare("UPDATE vehicles SET status = 'In Shop' WHERE registration_number = ?").run(vehicle_id);
    }

    const created = db.prepare("SELECT * FROM maintenance_logs WHERE id = ?").get(id);
    res.status(201).json(created);
  } catch (err: any) {
    console.error("Failed to create maintenance log:", err);
    res.status(500).json({ error: "Failed to create maintenance log: " + err.message });
  }
});

// PUT /api/maintenance_logs/:id - Update record (Fleet Manager only)
app.put("/api/maintenance_logs/:id", authenticateToken, requireRole("Fleet Manager"), (req, res) => {
  const { vehicle_id, description, cost, start_date, end_date, status } = req.body;
  const { id } = req.params;

  try {
    const log = db.prepare("SELECT * FROM maintenance_logs WHERE id = ?").get(id) as any;
    if (!log) {
      res.status(404).json({ error: "Log not found" });
      return;
    }

    const nextStatus = status || log.status;
    const vehicleId = vehicle_id || log.vehicle_id;

    const stmt = db.prepare(`
      UPDATE maintenance_logs
      SET vehicle_id = ?, description = ?, cost = ?, start_date = ?, end_date = ?, status = ?
      WHERE id = ?
    `);
    stmt.run(
      vehicleId,
      description || log.description,
      cost !== undefined ? Number(cost) : log.cost,
      start_date || log.start_date,
      end_date !== undefined ? end_date : log.end_date,
      nextStatus,
      id
    );

    // If transitioned to Completed, release vehicle to Available
    if (nextStatus === "Completed" && log.status === "Active") {
      db.prepare("UPDATE vehicles SET status = 'Available' WHERE registration_number = ?").run(vehicleId);
    } else if (nextStatus === "Active" && log.status === "Completed") {
      // Put back in shop
      db.prepare("UPDATE vehicles SET status = 'In Shop' WHERE registration_number = ?").run(vehicleId);
    }

    const updated = db.prepare("SELECT * FROM maintenance_logs WHERE id = ?").get(id);
    res.json(updated);
  } catch (err: any) {
    console.error("Failed to update maintenance log:", err);
    res.status(500).json({ error: "Failed to update maintenance log: " + err.message });
  }
});

// DELETE /api/maintenance_logs/:id - Delete (Fleet Manager only)
app.delete("/api/maintenance_logs/:id", authenticateToken, requireRole("Fleet Manager"), (req, res) => {
  const { id } = req.params;
  try {
    const log = db.prepare("SELECT * FROM maintenance_logs WHERE id = ?").get(id) as any;
    if (!log) {
      res.status(404).json({ error: "Log not found" });
      return;
    }

    // Release vehicle if it was active
    if (log.status === "Active") {
      db.prepare("UPDATE vehicles SET status = 'Available' WHERE registration_number = ?").run(log.vehicle_id);
    }

    db.prepare("DELETE FROM maintenance_logs WHERE id = ?").run(id);
    res.json({ success: true, message: "Maintenance record deleted." });
  } catch (err: any) {
    console.error("Failed to delete log:", err);
    res.status(500).json({ error: "Failed to delete log: " + err.message });
  }
});

// --- FUEL LOGS API ENDPOINTS ---

// GET /api/fuel_logs
app.get("/api/fuel_logs", authenticateToken, (req, res) => {
  try {
    const logs = db.prepare(`
      SELECT f.*, v.name as vehicle_name
      FROM fuel_logs f
      LEFT JOIN vehicles v ON f.vehicle_id = v.registration_number
      ORDER BY f.date DESC
    `).all();
    res.json(logs);
  } catch (err: any) {
    console.error("Failed to fetch fuel logs:", err);
    res.status(500).json({ error: "Failed to retrieve fuel logs" });
  }
});

// POST /api/fuel_logs (Financial Analyst and Fleet Manager)
app.post("/api/fuel_logs", authenticateToken, requireRole("Financial Analyst", "Fleet Manager"), (req, res) => {
  const { vehicle_id, trip_id, liters, cost, date } = req.body;
  if (!vehicle_id || liters === undefined || cost === undefined || !date) {
    res.status(400).json({ error: "Required fields are missing" });
    return;
  }

  const id = "fuel_" + Math.random().toString(36).substring(2, 11);

  try {
    db.prepare(`
      INSERT INTO fuel_logs (id, vehicle_id, trip_id, liters, cost, date)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, vehicle_id, trip_id || null, Number(liters), Number(cost), date);

    const created = db.prepare("SELECT * FROM fuel_logs WHERE id = ?").get(id);
    res.status(201).json(created);
  } catch (err: any) {
    console.error("Failed to create fuel log:", err);
    res.status(500).json({ error: "Failed to create fuel log: " + err.message });
  }
});

// DELETE /api/fuel_logs/:id
app.delete("/api/fuel_logs/:id", authenticateToken, requireRole("Financial Analyst", "Fleet Manager"), (req, res) => {
  const { id } = req.params;
  try {
    db.prepare("DELETE FROM fuel_logs WHERE id = ?").run(id);
    res.json({ success: true, message: "Fuel log deleted." });
  } catch (err: any) {
    console.error("Failed to delete fuel log:", err);
    res.status(500).json({ error: "Failed to delete fuel log: " + err.message });
  }
});

// --- EXPENSES API ENDPOINTS ---

// GET /api/expenses
app.get("/api/expenses", authenticateToken, (req, res) => {
  try {
    const logs = db.prepare(`
      SELECT e.*, v.name as vehicle_name
      FROM expenses e
      LEFT JOIN vehicles v ON e.vehicle_id = v.registration_number
      ORDER BY e.date DESC
    `).all();
    res.json(logs);
  } catch (err: any) {
    console.error("Failed to fetch expenses:", err);
    res.status(500).json({ error: "Failed to retrieve expenses" });
  }
});

// POST /api/expenses (Financial Analyst only)
app.post("/api/expenses", authenticateToken, requireRole("Financial Analyst"), (req, res) => {
  const { vehicle_id, trip_id, category, cost, date, description } = req.body;
  if (!vehicle_id || !category || cost === undefined || !date) {
    res.status(400).json({ error: "Required fields are missing" });
    return;
  }

  const id = "exp_" + Math.random().toString(36).substring(2, 11);

  try {
    db.prepare(`
      INSERT INTO expenses (id, vehicle_id, trip_id, category, cost, date, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, vehicle_id, trip_id || null, category, Number(cost), date, description || null);

    const created = db.prepare("SELECT * FROM expenses WHERE id = ?").get(id);
    res.status(201).json(created);
  } catch (err: any) {
    console.error("Failed to create expense:", err);
    res.status(500).json({ error: "Failed to create expense: " + err.message });
  }
});

// DELETE /api/expenses/:id
app.delete("/api/expenses/:id", authenticateToken, requireRole("Financial Analyst"), (req, res) => {
  const { id } = req.params;
  try {
    db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
    res.json({ success: true, message: "Expense record deleted." });
  } catch (err: any) {
    console.error("Failed to delete expense:", err);
    res.status(500).json({ error: "Failed to delete expense: " + err.message });
  }
});

// --- REPORTS & ANALYTICS DATA ---
app.get("/api/reports/analytics", authenticateToken, (req, res) => {
  try {
    // 1. Fetch all vehicles to base calculations
    const vehicles = db.prepare("SELECT * FROM vehicles").all() as any[];
    
    // 2. Fetch completed trips, fuel logs, maintenance, and other expenses
    const completedTrips = db.prepare("SELECT * FROM trips WHERE status = 'Completed'").all() as any[];
    const fuelLogs = db.prepare("SELECT * FROM fuel_logs").all() as any[];
    const maintenanceLogs = db.prepare("SELECT * FROM maintenance_logs").all() as any[];
    const otherExpenses = db.prepare("SELECT * FROM expenses").all() as any[];

    // 3. Compute metrics per vehicle
    const vehicleMetrics = vehicles.map((v) => {
      const reg = v.registration_number;

      // Completed trips for this vehicle
      const vTrips = completedTrips.filter((t) => t.vehicle_id === reg);
      const totalRevenue = vTrips.reduce((sum, t) => sum + (t.revenue || 0), 0);
      const totalDistance = vTrips.reduce((sum, t) => sum + t.planned_distance, 0);

      // Fuel consumption
      const vFuelLogs = fuelLogs.filter((f) => f.vehicle_id === reg);
      const totalFuelLiters = vFuelLogs.reduce((sum, f) => sum + f.liters, 0);
      const totalFuelCost = vFuelLogs.reduce((sum, f) => sum + f.cost, 0);

      // Maintenance logs
      const vMaintLogs = maintenanceLogs.filter((m) => m.vehicle_id === reg);
      const totalMaintCost = vMaintLogs.reduce((sum, m) => sum + m.cost, 0);

      // Other expenses
      const vExpenses = otherExpenses.filter((e) => e.vehicle_id === reg);
      const totalOtherCost = vExpenses.reduce((sum, e) => sum + e.cost, 0);

      // Fuel Efficiency (Distance / Fuel)
      let fuelEfficiency = 0;
      if (totalFuelLiters > 0) {
        fuelEfficiency = totalDistance / totalFuelLiters;
      } else {
        const fallbackFuel = vTrips.reduce((sum, t) => sum + (t.fuel_consumed || 0), 0);
        if (fallbackFuel > 0) {
          fuelEfficiency = totalDistance / fallbackFuel;
        }
      }

      // Total Operational Cost (Fuel + Maintenance)
      const operationalCostFuelMaint = totalFuelCost + totalMaintCost;
      const totalAllExpenses = operationalCostFuelMaint + totalOtherCost;

      // Vehicle ROI: [ (Revenue - (Maintenance + Fuel)) / Acquisition Cost ]
      let roi = 0;
      if (v.acquisition_cost > 0) {
        roi = (totalRevenue - (totalMaintCost + totalFuelCost)) / v.acquisition_cost;
      }

      return {
        registration_number: reg,
        name: v.name,
        type: v.type,
        acquisition_cost: v.acquisition_cost,
        status: v.status,
        total_trips: vTrips.length,
        total_revenue: totalRevenue,
        total_distance: totalDistance,
        total_fuel_liters: totalFuelLiters,
        fuel_cost: totalFuelCost,
        maintenance_cost: totalMaintCost,
        other_expenses_cost: totalOtherCost,
        fuel_efficiency: Number(fuelEfficiency.toFixed(2)),
        operational_cost: Number(operationalCostFuelMaint.toFixed(2)),
        total_all_expenses: Number(totalAllExpenses.toFixed(2)),
        roi: Number((roi * 100).toFixed(2)) // express as percentage
      };
    });

    // 4. Fleet-wide summary
    const totalFleetVehicles = vehicles.length;
    const onTripVehicles = vehicles.filter((v) => v.status === "On Trip").length;
    const inShopVehicles = vehicles.filter((v) => v.status === "In Shop").length;
    const retiredVehicles = vehicles.filter((v) => v.status === "Retired").length;
    const availableVehicles = vehicles.filter((v) => v.status === "Available").length;

    // Fleet Utilization: (On Trip Vehicles / Total Operational Vehicles) * 100
    const totalOperationalVehicles = totalFleetVehicles - retiredVehicles;
    const fleetUtilization = totalOperationalVehicles > 0 
      ? (onTripVehicles / totalOperationalVehicles) * 100 
      : 0;

    const totalFleetRevenue = completedTrips.reduce((sum, t) => sum + (t.revenue || 0), 0);
    const totalFleetFuelCost = fuelLogs.reduce((sum, f) => sum + f.cost, 0);
    const totalFleetMaintCost = maintenanceLogs.reduce((sum, m) => sum + m.cost, 0);
    const totalFleetOtherCost = otherExpenses.reduce((sum, e) => sum + e.cost, 0);
    const totalFleetOperationalCost = totalFleetFuelCost + totalFleetMaintCost;

    res.json({
      fleet: {
        total_vehicles: totalFleetVehicles,
        available_vehicles: availableVehicles,
        on_trip_vehicles: onTripVehicles,
        in_shop_vehicles: inShopVehicles,
        retired_vehicles: retiredVehicles,
        utilization_rate: Number(fleetUtilization.toFixed(1)),
        total_revenue: totalFleetRevenue,
        total_fuel_cost: totalFleetFuelCost,
        total_maintenance_cost: totalFleetMaintCost,
        total_other_cost: totalFleetOtherCost,
        total_operational_cost: totalFleetOperationalCost
      },
      vehicles: vehicleMetrics
    });
  } catch (err: any) {
    console.error("Failed to compute reports & analytics:", err);
    res.status(500).json({ error: "Failed to generate analytics data: " + err.message });
  }
});

// POST /api/dev/seed: Manual seed reset endpoint
app.post("/api/dev/seed", (req, res) => {
  try {
    const logs = seedDatabase();
    res.json({ success: true, log: logs });
  } catch (err: any) {
    console.error("Manual seeding failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/health
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Vite Middleware/Asset Configuration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
