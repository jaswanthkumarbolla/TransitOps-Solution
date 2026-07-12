/**
 * TransitOps - Global Client-Side API Interceptor / Local Storage Fallback
 * 
 * Automatically detects if the backend server is unreachable (or if we are running 
 * in a serverless, static hosting environment like Vercel or GitHub Pages).
 * 
 * In those environments, it intercepts all requests to "/api/*" and routes them 
 * to a client-side state machine using localStorage. This provides a 100% functional, 
 * persistent, high-fidelity experience with no extra database configuration!
 */

// Static hosting environment detection
let useOfflineMock = false;

if (
  typeof window !== "undefined" &&
  (window.location.hostname.includes("vercel.app") ||
    window.location.hostname.includes("github.io") ||
    window.location.hostname.includes("amplifyapp.com") ||
    window.location.hostname.includes("pages.dev") ||
    window.location.port !== "3000") // Local server always binds to 3000
) {
  useOfflineMock = true;
}

// Store original fetch to call the backend when it IS available
const _originalFetch = window.fetch;

// Verify backend availability asynchronously on startup if we are on localhost but not port 3000
const initPromise = (async () => {
  if (useOfflineMock) return;
  try {
    const res = await _originalFetch("/api/health");
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) {
      useOfflineMock = true;
    }
  } catch (err) {
    useOfflineMock = true;
  }
})();

// Re-expose standard seeds in client space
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

const seedTrips = [
  { id: "trip_1", source: "Mumbai", destination: "Delhi", vehicle_id: "KA-03-MM-1122", driver_id: "driver_2", cargo_weight: 15000, planned_distance: 1400, revenue: 145000.0, fuel_consumed: 320.0, odometer_end: null, status: "Dispatched", dispatched_at: "2026-07-10T10:00:00Z" },
  { id: "trip_2", source: "Bangalore", destination: "Chennai", vehicle_id: "KA-03-VN-0005", driver_id: "driver_4", cargo_weight: 2000, planned_distance: 350, revenue: 38000.0, fuel_consumed: 45.0, odometer_end: null, status: "Dispatched", dispatched_at: "2026-07-11T19:30:00Z" },
  { id: "trip_3", source: "Kolkata", destination: "Patna", vehicle_id: "MH-02-TR-8888", driver_id: "driver_3", cargo_weight: 22000, planned_distance: 580, revenue: 62000.0, fuel_consumed: null, odometer_end: null, status: "Dispatched", dispatched_at: "2026-07-11T22:00:00Z" },
  { id: "trip_4", source: "Delhi", destination: "Chandigarh", vehicle_id: "DL-01-KA-9876", driver_id: "driver_1", cargo_weight: 35000, planned_distance: 250, revenue: 28000.0, fuel_consumed: null, odometer_end: null, status: "Draft", dispatched_at: null },
  { id: "trip_5", source: "Pune", destination: "Mumbai", vehicle_id: "MH-12-GQ-5432", driver_id: "driver_1", cargo_weight: 12000, planned_distance: 150, revenue: 18000.0, fuel_consumed: 35.0, odometer_end: 12450.0, status: "Completed", dispatched_at: "2026-07-09T08:00:00Z", completed_at: "2026-07-09T12:00:00Z" }
];

const seedMaintenance = [
  { id: "maint_1", vehicle_id: "WB-02-TR-4567", description: "Engine overhaul & oil replacement", cost: 85000.0, start_date: "2026-07-08", end_date: null, status: "Active" },
  { id: "maint_2", vehicle_id: "MH-12-GQ-5432", description: "Brake pad replacement", cost: 8500.0, start_date: "2026-07-01", end_date: "2026-07-02", status: "Completed" }
];

const seedFuel = [
  { id: "fuel_1", vehicle_id: "MH-12-GQ-5432", trip_id: "trip_5", liters: 35.0, cost: 3325.0, date: "2026-07-09" },
  { id: "fuel_2", vehicle_id: "KA-03-MM-1122", trip_id: "trip_1", liters: 150.0, cost: 14250.0, date: "2026-07-10" },
  { id: "fuel_3", vehicle_id: "KA-03-VN-0005", trip_id: "trip_2", liters: 45.0, cost: 4275.0, date: "2026-07-11" }
];

const seedExpenses = [
  { id: "exp_1", vehicle_id: "MH-12-GQ-5432", trip_id: "trip_5", category: "Toll", cost: 1450.0, date: "2026-07-09", description: "Mumbai-Pune Expressway toll charge" },
  { id: "exp_2", vehicle_id: "KA-03-MM-1122", trip_id: "trip_1", category: "Toll", cost: 4800.0, date: "2026-07-10", description: "National Highway toll gate fees" }
];

function seedMockDB() {
  localStorage.setItem("transitops_mock_vehicles", JSON.stringify(seedVehicles));
  localStorage.setItem("transitops_mock_drivers", JSON.stringify(seedDrivers));
  localStorage.setItem("transitops_mock_trips", JSON.stringify(seedTrips));
  localStorage.setItem("transitops_mock_maintenance", JSON.stringify(seedMaintenance));
  localStorage.setItem("transitops_mock_fuel", JSON.stringify(seedFuel));
  localStorage.setItem("transitops_mock_expenses", JSON.stringify(seedExpenses));
  return [
    `Seeded ${seedVehicles.length} vehicles.`,
    `Seeded ${seedDrivers.length} drivers.`,
    `Seeded ${seedTrips.length} trips.`,
    `Seeded ${seedMaintenance.length} maintenance logs.`,
    `Seeded ${seedFuel.length} fuel logs.`,
    `Seeded ${seedExpenses.length} expenses.`
  ];
}

// Client Storage Handlers
const getTable = (name: string, defaultVal: any) => {
  const data = localStorage.getItem(`transitops_mock_${name}`);
  if (!data) {
    localStorage.setItem(`transitops_mock_${name}`, JSON.stringify(defaultVal));
    return defaultVal;
  }
  return JSON.parse(data);
};

const saveTable = (name: string, data: any) => {
  localStorage.setItem(`transitops_mock_${name}`, JSON.stringify(data));
};

// Response helper
const createResponse = (body: any, status: number = 200) => {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
};

// Mock Server Router
async function mockFetch(url: string, init?: RequestInit): Promise<Response> {
  const method = init?.method?.toUpperCase() || "GET";
  const path = url.replace(/^\/api/, "");
  const body = init?.body ? JSON.parse(init.body as string) : null;

  console.log(`[Offline API Interceptor] ${method} ${path}`, body);

  // 1. Authentication
  if (path === "/auth/login") {
    const { email } = body || {};
    if (!email) {
      return createResponse({ error: "Email is required" }, 400);
    }

    let role: "Fleet Manager" | "Driver" | "Safety Officer" | "Financial Analyst" = "Fleet Manager";
    let name = "System Administrator";

    if (email.startsWith("driver")) {
      role = "Driver";
      name = "Suresh Sharma (Driver)";
    } else if (email.startsWith("safety")) {
      role = "Safety Officer";
      name = "Vikram Rathore (Safety)";
    } else if (email.startsWith("finance")) {
      role = "Financial Analyst";
      name = "Amit Patel (Financial)";
    } else if (email.startsWith("fleetmanager")) {
      role = "Fleet Manager";
      name = "Rajesh Kumar (Manager)";
    }

    const mockUser = { id: "mock_user_1", email, role, name };
    return createResponse({
      token: "mock_jwt_token_12345",
      user: mockUser
    });
  }

  if (path === "/me") {
    const userStr = localStorage.getItem("transitops_user");
    if (!userStr) {
      return createResponse({ error: "Unauthorized" }, 401);
    }
    return createResponse({ user: JSON.parse(userStr) });
  }

  if (path === "/health") {
    return createResponse({ status: "ok", mode: "offline-mock" });
  }

  if (path === "/dev/seed") {
    const logs = seedMockDB();
    return createResponse({ success: true, log: logs });
  }

  // Ensure mock database is initialized
  getTable("vehicles", seedVehicles);
  getTable("drivers", seedDrivers);
  getTable("trips", seedTrips);
  getTable("maintenance", seedMaintenance);
  getTable("fuel", seedFuel);
  getTable("expenses", seedExpenses);

  // 2. VEHICLES
  if (path === "/vehicles") {
    const list = getTable("vehicles", seedVehicles);
    if (method === "GET") {
      return createResponse(list);
    }
    if (method === "POST") {
      const exists = list.find((v: any) => v.registration_number === body.registration_number);
      if (exists) {
        return createResponse({ error: "Vehicle with this registration already exists." }, 400);
      }
      const newV = {
        registration_number: body.registration_number,
        name: body.name,
        type: body.type,
        max_load_capacity: Number(body.max_load_capacity || 0),
        odometer: Number(body.odometer || 0),
        acquisition_cost: Number(body.acquisition_cost || 0),
        status: body.status || "Available"
      };
      list.push(newV);
      saveTable("vehicles", list);
      return createResponse(newV);
    }
  }

  if (path.startsWith("/vehicles/")) {
    const reg = decodeURIComponent(path.replace("/vehicles/", ""));
    const list = getTable("vehicles", seedVehicles);
    const index = list.findIndex((v: any) => v.registration_number === reg);

    if (method === "GET") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      return createResponse(list[index]);
    }
    if (method === "PUT") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const updatedV = { ...list[index], ...body };
      list[index] = updatedV;
      saveTable("vehicles", list);
      return createResponse(updatedV);
    }
    if (method === "DELETE") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const filtered = list.filter((v: any) => v.registration_number !== reg);
      saveTable("vehicles", filtered);
      return createResponse({ success: true });
    }
  }

  // 3. DRIVERS
  if (path === "/drivers") {
    const list = getTable("drivers", seedDrivers);
    if (method === "GET") {
      return createResponse(list);
    }
    if (method === "POST") {
      const newD = {
        id: "driver_" + Math.random().toString(36).substring(2, 9),
        ...body,
        safety_score: Number(body.safety_score || 90.0)
      };
      list.push(newD);
      saveTable("drivers", list);
      return createResponse(newD);
    }
  }

  if (path.startsWith("/drivers/")) {
    const rawId = path.replace("/drivers/", "");
    const list = getTable("drivers", seedDrivers);

    if (rawId.endsWith("/send-expiry-email")) {
      return createResponse({ success: true });
    }
    if (rawId === "send-expired-emails") {
      return createResponse({ success: true, count: 1 });
    }

    const dId = decodeURIComponent(rawId);
    const index = list.findIndex((d: any) => d.id === dId);

    if (method === "GET") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      return createResponse(list[index]);
    }
    if (method === "PUT") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const updatedD = { ...list[index], ...body };
      list[index] = updatedD;
      saveTable("drivers", list);
      return createResponse(updatedD);
    }
    if (method === "DELETE") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const filtered = list.filter((d: any) => d.id !== dId);
      saveTable("drivers", filtered);
      return createResponse({ success: true });
    }
  }

  // 4. TRIPS
  if (path === "/trips") {
    const list = getTable("trips", seedTrips);
    if (method === "GET") {
      return createResponse(list);
    }
    if (method === "POST") {
      const newT = {
        id: "trip_" + Math.random().toString(36).substring(2, 9),
        source: body.source,
        destination: body.destination,
        vehicle_id: body.vehicle_id,
        driver_id: body.driver_id,
        cargo_weight: Number(body.cargo_weight || 0),
        planned_distance: Number(body.planned_distance || 0),
        revenue: Number(body.revenue || 0),
        fuel_consumed: null,
        odometer_end: null,
        status: body.status || "Draft",
        dispatched_at: body.status === "Dispatched" ? new Date().toISOString() : null,
        completed_at: null
      };

      list.push(newT);
      saveTable("trips", list);

      // Lock vehicle & driver if dispatched on creation
      if (newT.status === "Dispatched") {
        const vList = getTable("vehicles", seedVehicles);
        const vIdx = vList.findIndex((v: any) => v.registration_number === newT.vehicle_id);
        if (vIdx !== -1) {
          vList[vIdx].status = "On Trip";
          saveTable("vehicles", vList);
        }

        const dList = getTable("drivers", seedDrivers);
        const dIdx = dList.findIndex((d: any) => d.id === newT.driver_id);
        if (dIdx !== -1) {
          dList[dIdx].status = "On Trip";
          saveTable("drivers", dList);
        }
      }

      return createResponse(newT);
    }
  }

  if (path.startsWith("/trips/")) {
    const tId = decodeURIComponent(path.replace("/trips/", ""));
    const list = getTable("trips", seedTrips);
    const index = list.findIndex((t: any) => t.id === tId);

    if (method === "GET") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      return createResponse(list[index]);
    }

    if (method === "PUT") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const original = list[index];
      const originalStatus = original.status;
      const nextStatus = body.status || originalStatus;

      const updatedT = { ...original, ...body };

      if (nextStatus === "Dispatched" && originalStatus !== "Dispatched") {
        updatedT.dispatched_at = new Date().toISOString();
      } else if (nextStatus === "Completed" && originalStatus !== "Completed") {
        updatedT.completed_at = new Date().toISOString();
      } else if (nextStatus === "Cancelled" && originalStatus !== "Cancelled") {
        updatedT.cancelled_at = new Date().toISOString();
      }

      list[index] = updatedT;
      saveTable("trips", list);

      // Transition Side-effects
      if (nextStatus === "Dispatched" && originalStatus === "Draft") {
        // Lock vehicle & driver
        const vList = getTable("vehicles", seedVehicles);
        const vIdx = vList.findIndex((v: any) => v.registration_number === updatedT.vehicle_id);
        if (vIdx !== -1) {
          vList[vIdx].status = "On Trip";
          saveTable("vehicles", vList);
        }

        const dList = getTable("drivers", seedDrivers);
        const dIdx = dList.findIndex((d: any) => d.id === updatedT.driver_id);
        if (dIdx !== -1) {
          dList[dIdx].status = "On Trip";
          saveTable("drivers", dList);
        }
      } else if (
        (nextStatus === "Completed" || nextStatus === "Cancelled") &&
        (originalStatus === "Dispatched" || originalStatus === "En Route")
      ) {
        // Unlock vehicle & driver
        const vList = getTable("vehicles", seedVehicles);
        const vIdx = vList.findIndex((v: any) => v.registration_number === original.vehicle_id);
        if (vIdx !== -1) {
          vList[vIdx].status = "Available";

          if (nextStatus === "Completed") {
            const finalOdometer = body.odometer_end ? Number(body.odometer_end) : null;
            if (finalOdometer) {
              vList[vIdx].odometer = finalOdometer;
            } else {
              vList[vIdx].odometer += Number(original.planned_distance || 0);
            }
          }
          saveTable("vehicles", vList);
        }

        const dList = getTable("drivers", seedDrivers);
        const dIdx = dList.findIndex((d: any) => d.id === original.driver_id);
        if (dIdx !== -1) {
          dList[dIdx].status = "Available";
          saveTable("drivers", dList);
        }

        // Auto log fuel
        if (nextStatus === "Completed" && body.fuel_consumed && Number(body.fuel_consumed) > 0) {
          const fList = getTable("fuel", seedFuel);
          const fLog = {
            id: "fuel_" + Math.random().toString(36).substring(2, 9),
            vehicle_id: original.vehicle_id,
            trip_id: tId,
            liters: Number(body.fuel_consumed),
            cost: Number(body.fuel_consumed) * 95.0,
            date: new Date().toISOString().split("T")[0]
          };
          fList.push(fLog);
          saveTable("fuel", fList);
        }
      }

      return createResponse(updatedT);
    }

    if (method === "DELETE") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const filtered = list.filter((t: any) => t.id !== tId);
      saveTable("trips", filtered);
      return createResponse({ success: true });
    }
  }

  // 5. MAINTENANCE LOGS
  if (path === "/maintenance_logs") {
    const list = getTable("maintenance", seedMaintenance);
    if (method === "GET") {
      return createResponse(list);
    }
    if (method === "POST") {
      const newM = {
        id: "maint_" + Math.random().toString(36).substring(2, 9),
        vehicle_id: body.vehicle_id,
        description: body.description,
        cost: Number(body.cost || 0),
        start_date: body.start_date || new Date().toISOString().split("T")[0],
        end_date: body.end_date || null,
        status: body.status || "Active"
      };
      list.push(newM);
      saveTable("maintenance", list);

      // Lock vehicle to "In Shop" if maintenance status is "Active"
      if (newM.status === "Active") {
        const vList = getTable("vehicles", seedVehicles);
        const vIdx = vList.findIndex((v: any) => v.registration_number === newM.vehicle_id);
        if (vIdx !== -1) {
          vList[vIdx].status = "In Shop";
          saveTable("vehicles", vList);
        }
      }

      return createResponse(newM);
    }
  }

  if (path.startsWith("/maintenance_logs/")) {
    const mId = decodeURIComponent(path.replace("/maintenance_logs/", ""));
    const list = getTable("maintenance", seedMaintenance);
    const index = list.findIndex((m: any) => m.id === mId);

    if (method === "PUT") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const original = list[index];
      const updatedM = { ...original, ...body };
      list[index] = updatedM;
      saveTable("maintenance", list);

      // Unshop vehicle if maintenance moves to Completed
      if (updatedM.status === "Completed" && original.status === "Active") {
        const vList = getTable("vehicles", seedVehicles);
        const vIdx = vList.findIndex((v: any) => v.registration_number === updatedM.vehicle_id);
        if (vIdx !== -1) {
          vList[vIdx].status = "Available";
          saveTable("vehicles", vList);
        }
      }

      return createResponse(updatedM);
    }

    if (method === "DELETE") {
      if (index === -1) return createResponse({ error: "Not found" }, 404);
      const filtered = list.filter((m: any) => m.id !== mId);
      saveTable("maintenance", filtered);
      return createResponse({ success: true });
    }
  }

  // 6. FUEL LOGS
  if (path === "/fuel_logs") {
    const list = getTable("fuel", seedFuel);
    if (method === "GET") {
      return createResponse(list);
    }
    if (method === "POST") {
      const newF = {
        id: "fuel_" + Math.random().toString(36).substring(2, 9),
        vehicle_id: body.vehicle_id,
        trip_id: body.trip_id || null,
        liters: Number(body.liters || 0),
        cost: Number(body.cost || 0),
        date: body.date || new Date().toISOString().split("T")[0]
      };
      list.push(newF);
      saveTable("fuel", list);
      return createResponse(newF);
    }
  }

  if (path.startsWith("/fuel_logs/")) {
    const fId = decodeURIComponent(path.replace("/fuel_logs/", ""));
    const list = getTable("fuel", seedFuel);
    if (method === "DELETE") {
      const filtered = list.filter((f: any) => f.id !== fId);
      saveTable("fuel", filtered);
      return createResponse({ success: true });
    }
  }

  // 7. EXPENSES
  if (path === "/expenses") {
    const list = getTable("expenses", seedExpenses);
    if (method === "GET") {
      return createResponse(list);
    }
    if (method === "POST") {
      const newE = {
        id: "exp_" + Math.random().toString(36).substring(2, 9),
        vehicle_id: body.vehicle_id,
        trip_id: body.trip_id || null,
        category: body.category,
        cost: Number(body.cost || 0),
        date: body.date || new Date().toISOString().split("T")[0],
        description: body.description || ""
      };
      list.push(newE);
      saveTable("expenses", list);
      return createResponse(newE);
    }
  }

  if (path.startsWith("/expenses/")) {
    const eId = decodeURIComponent(path.replace("/expenses/", ""));
    const list = getTable("expenses", seedExpenses);
    if (method === "DELETE") {
      const filtered = list.filter((e: any) => e.id !== eId);
      saveTable("expenses", filtered);
      return createResponse({ success: true });
    }
  }

  // 8. REPORTS & ANALYTICS
  if (path === "/reports/analytics") {
    const vehicles = getTable("vehicles", seedVehicles);
    const trips = getTable("trips", seedTrips);
    const maintenance = getTable("maintenance", seedMaintenance);
    const fuel = getTable("fuel", seedFuel);
    const expenses = getTable("expenses", seedExpenses);

    const completedTrips = trips.filter((t: any) => t.status === "Completed");

    // Compute metrics per vehicle
    const vehicleMetrics = vehicles.map((v: any) => {
      const reg = v.registration_number;

      const vTrips = completedTrips.filter((t: any) => t.vehicle_id === reg);
      const totalRevenue = vTrips.reduce((sum: number, t: any) => sum + (t.revenue || 0), 0);
      const totalDistance = vTrips.reduce((sum: number, t: any) => sum + (t.planned_distance || 0), 0);

      const vFuelLogs = fuel.filter((f: any) => f.vehicle_id === reg);
      const totalFuelLiters = vFuelLogs.reduce((sum: number, f: any) => sum + (f.liters || 0), 0);
      const totalFuelCost = vFuelLogs.reduce((sum: number, f: any) => sum + (f.cost || 0), 0);

      const vMaintLogs = maintenance.filter((m: any) => m.vehicle_id === reg);
      const totalMaintCost = vMaintLogs.reduce((sum: number, m: any) => sum + (m.cost || 0), 0);

      const vExpenses = expenses.filter((e: any) => e.vehicle_id === reg);
      const totalOtherCost = vExpenses.reduce((sum: number, e: any) => sum + (e.cost || 0), 0);

      let fuelEfficiency = 0;
      if (totalFuelLiters > 0) {
        fuelEfficiency = totalDistance / totalFuelLiters;
      } else {
        const fallbackFuel = vTrips.reduce((sum: number, t: any) => sum + (t.fuel_consumed || 0), 0);
        if (fallbackFuel > 0) {
          fuelEfficiency = totalDistance / fallbackFuel;
        }
      }

      const operationalCostFuelMaint = totalFuelCost + totalMaintCost;
      const totalAllExpenses = operationalCostFuelMaint + totalOtherCost;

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
        roi: Number((roi * 100).toFixed(2))
      };
    });

    const totalFleetVehicles = vehicles.length;
    const onTripVehicles = vehicles.filter((v: any) => v.status === "On Trip").length;
    const inShopVehicles = vehicles.filter((v: any) => v.status === "In Shop").length;
    const retiredVehicles = vehicles.filter((v: any) => v.status === "Retired").length;
    const availableVehicles = vehicles.filter((v: any) => v.status === "Available").length;

    const totalOperationalVehicles = totalFleetVehicles - retiredVehicles;
    const fleetUtilization = totalOperationalVehicles > 0 
      ? (onTripVehicles / totalOperationalVehicles) * 100 
      : 0;

    const totalFleetRevenue = completedTrips.reduce((sum: number, t: any) => sum + (t.revenue || 0), 0);
    const totalFleetFuelCost = fuel.reduce((sum: number, f: any) => sum + (f.cost || 0), 0);
    const totalFleetMaintCost = maintenance.reduce((sum: number, m: any) => sum + (m.cost || 0), 0);
    const totalFleetOtherCost = expenses.reduce((sum: number, e: any) => sum + (e.cost || 0), 0);
    const totalFleetOperationalCost = totalFleetFuelCost + totalFleetMaintCost;

    return createResponse({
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
  }

  return createResponse({ error: "Endpoint mock not implemented" }, 404);
}

// Override window.fetch
if (typeof window !== "undefined") {
  window.fetch = async function (input, init) {
    await initPromise;
    if (useOfflineMock && typeof input === "string" && input.startsWith("/api/")) {
      return mockFetch(input, init);
    }
    return _originalFetch.apply(this, arguments);
  };
}
