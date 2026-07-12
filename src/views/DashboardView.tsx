import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { 
  Truck, Navigation, Users, Wrench, Search, Phone, 
  ShieldAlert, CheckCircle2, MapPin, AlertTriangle, 
  TrendingUp, Globe, SlidersHorizontal, RefreshCw, X, Activity, Info,
  Fuel, Gauge, ShieldCheck, Clock, Layers
} from "lucide-react";
import LiveTrackingMap from "../components/LiveTrackingMap";
import { resolveMultiLegRoute, getDeterministicRouteProgress } from "../lib/routing";
// @ts-ignore
import wingerImg from "../components/winger.jpeg";

interface DBVehicle {
  registration_number: string;
  name: string;
  type: string;
  max_load_capacity: number;
  odometer: number;
  acquisition_cost: number;
  status: string;
}

interface DBDriver {
  id: string;
  name: string;
  license_number: string;
  license_category: string;
  license_expiry_date: string;
  contact_number: string;
  safety_score: number;
  status: string;
}

interface DBTrip {
  id: string;
  source: string;
  destination: string;
  vehicle_id: string;
  driver_id: string;
  cargo_weight: number;
  planned_distance: number;
  revenue: number;
  fuel_consumed: number | null;
  odometer_end: number | null;
  status: string;
  dispatched_at: string | null;
  completed_at: string | null;
  vehicle_name?: string;
  vehicle_type?: string;
  driver_name?: string;
  driver_contact?: string;
}

// In-universe logistics coordinate map
const HUB_COORDINATES: Record<string, { x: number; y: number; label: string; region: string }> = {
  Delhi: { x: 230, y: 130, label: "Delhi (North)", region: "North" },
  Chandigarh: { x: 220, y: 80, label: "Chandigarh (North)", region: "North" },
  Mumbai: { x: 130, y: 350, label: "Mumbai (West)", region: "West" },
  Pune: { x: 155, y: 380, label: "Pune (West)", region: "West" },
  Bangalore: { x: 200, y: 460, label: "Bangalore (South)", region: "South" },
  Chennai: { x: 240, y: 470, label: "Chennai (South)", region: "South" },
  Kolkata: { x: 410, y: 290, label: "Kolkata (East)", region: "East" },
  Patna: { x: 340, y: 210, label: "Patna (East)", region: "East" },
  Hyderabad: { x: 210, y: 390, label: "Hyderabad (South)", region: "South" },
  Warangal: { x: 230, y: 380, label: "Warangal (South)", region: "South" },
  Nagpur: { x: 230, y: 300, label: "Nagpur (Central)", region: "Central" },
};

// Helper to determine region of a vehicle based on registration number
const getRegionFromReg = (reg: string): string => {
  if (!reg) return "Central";
  const prefix = reg.trim().substring(0, 2).toUpperCase();
  if (prefix === "MH" || prefix === "GJ") return "West";
  if (prefix === "DL" || prefix === "UP" || prefix === "RJ" || prefix === "HR" || prefix === "PB") return "North";
  if (prefix === "KA" || prefix === "TN" || prefix === "AP" || prefix === "KL" || prefix === "TS") return "South";
  if (prefix === "WB" || prefix === "OR" || prefix === "JH" || prefix === "BR") return "East";
  return "Central";
};

export default function DashboardView() {
  const { token, role } = useAuth();
  const { theme } = useTheme();

  // Core database states
  const [vehicles, setVehicles] = useState<DBVehicle[]>([]);
  const [drivers, setDrivers] = useState<DBDriver[]>([]);
  const [trips, setTrips] = useState<DBTrip[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reseeding, setReseeding] = useState(false);
  const [reseedSuccess, setReseedSuccess] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterRegion, setFilterRegion] = useState("all");

  // Selected/Focused assets
  const [focusedVehicle, setFocusedVehicle] = useState<DBVehicle | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<DBTrip | null>(null);
  const [contactCopied, setContactCopied] = useState<string | null>(null);

  // Time ticker for truck position movement
  const [timeTicker, setTimeTicker] = useState(0);

  const [wingerSrc, setWingerSrc] = useState<string>(wingerImg || "");

  const isLight = theme === "light";

  // Fetch core telemetry data from API
  const fetchTelemetryData = async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const [vRes, dRes, tRes] = await Promise.all([
        fetch("/api/vehicles", { headers }),
        fetch("/api/drivers", { headers }),
        fetch("/api/trips", { headers }),
      ]);

      if (!vRes.ok || !dRes.ok || !tRes.ok) {
        throw new Error("Failed to sync with local telemetry systems.");
      }

      const [vData, dData, tData] = await Promise.all([
        vRes.json(),
        dRes.json(),
        tRes.json(),
      ]);

      setVehicles(vData);
      setDrivers(dData);
      setTrips(tData);

      // Default focus on the Tata Winger Van-05 if it exists, or first vehicle
      const van05 = vData.find((v: DBVehicle) => 
        v.registration_number.toLowerCase().includes("van-05") || 
        v.name.toLowerCase().includes("van-05")
      );
      if (van05) {
        setFocusedVehicle(van05);
      } else if (vData.length > 0) {
        setFocusedVehicle(vData[0]);
      }
    } catch (err: any) {
      setError(err.message || "Network synchronization failure");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchTelemetryData();
    }
  }, [token]);

  // Truck position wave cycle animation
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeTicker(prev => prev + 1);
    }, 150);
    return () => clearInterval(interval);
  }, []);

  // Developer Re-seed shortcut
  const handleQuickReseed = async () => {
    setReseeding(true);
    setReseedSuccess(false);
    try {
      const res = await fetch("/api/dev/seed", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      });
      if (!res.ok) {
        throw new Error("Re-seeding command rejected by core.");
      }
      setReseedSuccess(true);
      fetchTelemetryData();
      setTimeout(() => setReseedSuccess(false), 3000);
    } catch (err: any) {
      setError("Re-seed failed: " + err.message);
    } finally {
      setReseeding(false);
    }
  };

  // Helper to copy driver contact info to clipboard
  const handleCopyContact = (phone: string, driverId: string) => {
    navigator.clipboard.writeText(phone);
    setContactCopied(driverId);
    setTimeout(() => setContactCopied(null), 2000);
  };

  // Find active/dispatched trip for clicked driver and focus that vehicle/trip
  const handleDriverClick = (driverId: string) => {
    // 1. Try active/dispatched first
    let matchedTrip = trips.find(t => 
      t.driver_id === driverId && 
      (t.status === "En Route" || t.status === "Dispatched")
    );
    // 2. Fall back to any trip
    if (!matchedTrip) {
      matchedTrip = trips.find(t => t.driver_id === driverId);
    }

    if (matchedTrip) {
      setSelectedTrip(matchedTrip);
      const matchedVehicle = vehicles.find(v => v.registration_number === matchedTrip.vehicle_id);
      if (matchedVehicle) {
        setFocusedVehicle(matchedVehicle);
      }
    } else {
      // 3. If driver is available but has no trip, focus any available vehicle
      const availableVehicle = vehicles.find(v => v.status === "Available");
      if (availableVehicle) {
        setFocusedVehicle(availableVehicle);
        setSelectedTrip(null);
      }
    }
  };

  // Synchronize search query with focused asset selection
  useEffect(() => {
    if (!searchQuery) return;
    
    // Check if searched query matches a vehicle
    const matched = vehicles.find(v => 
      v.registration_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    if (matched) {
      setFocusedVehicle(matched);
      // If the matched vehicle has an active trip, select that trip
      const trip = trips.find(t => 
        t.vehicle_id === matched.registration_number && 
        (t.status === "En Route" || t.status === "Dispatched")
      );
      if (trip) {
        setSelectedTrip(trip);
      } else {
        setSelectedTrip(null);
      }
    }
  }, [searchQuery, vehicles, trips]);

  // --- KPI CALCULATIONS (Total Real-Time Fleet Indicators) ---
  const kpiTotalVehicles = vehicles.length;
  const kpiActiveVehicles = vehicles.filter(v => v.status === "Active" || v.status === "On Trip").length;
  const kpiAvailableVehicles = vehicles.filter(v => v.status === "Available").length;
  const kpiMaintenanceVehicles = vehicles.filter(v => v.status === "Maintenance" || v.status === "In Shop" || v.status === "In Maintenance").length;

  const kpiActiveTrips = trips.filter(t => t.status === "En Route" || t.status === "Dispatched").length;
  const kpiPendingTrips = trips.filter(t => t.status === "Pending" || t.status === "Draft").length;
  const kpiDriversOnDuty = drivers.filter(d => d.status === "Available" || d.status === "Active" || d.status === "On Trip").length;

  const kpiUtilization = kpiTotalVehicles > 0 
    ? Math.round((kpiActiveVehicles / kpiTotalVehicles) * 100) 
    : 0;

  // --- LIST FILTERING LOGIC ---
  const filteredVehiclesList = vehicles.filter(v => {
    const matchesSearch = 
      v.registration_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.type.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesType = filterType === "all" || v.type === filterType;
    const matchesStatus = filterStatus === "all" || 
      (filterStatus === "Active" && (v.status === "Active" || v.status === "On Trip")) ||
      (filterStatus === "Maintenance" && (v.status === "Maintenance" || v.status === "In Shop" || v.status === "In Maintenance")) ||
      v.status === filterStatus;
    const matchesRegion = filterRegion === "all" || getRegionFromReg(v.registration_number) === filterRegion;

    return matchesSearch && matchesType && matchesStatus && matchesRegion;
  });

  const filteredTripsList = trips.filter(t => {
    const vehicle = vehicles.find(v => v.registration_number === t.vehicle_id);
    if (!vehicle) return true;

    const matchesType = filterType === "all" || vehicle.type === filterType;
    const matchesStatus = filterStatus === "all" || 
      (filterStatus === "Active" && (vehicle.status === "Active" || vehicle.status === "On Trip")) ||
      (filterStatus === "Maintenance" && (vehicle.status === "Maintenance" || vehicle.status === "In Shop" || vehicle.status === "In Maintenance")) ||
      vehicle.status === filterStatus;
    const matchesRegion = filterRegion === "all" || getRegionFromReg(vehicle.registration_number) === filterRegion;

    return matchesType && matchesStatus && matchesRegion;
  });

  const activeEnRouteTripsOnMap = filteredTripsList.filter(t => t.status === "En Route" || t.status === "Dispatched");

  const activeDriversOnDuty = drivers.filter(d => {
    const matchesSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          d.contact_number.includes(searchQuery) ||
                          d.id.toLowerCase().includes(searchQuery.toLowerCase());
    const isOnDuty = d.status === "Available" || d.status === "Active" || d.status === "On Trip";
    return isOnDuty && matchesSearch;
  });

  // Calculate live moving positions for en-route trips on the SVG map
  const getTripPosition = (sourceName: string, destName: string, status: string, tripId: string) => {
    const p1 = HUB_COORDINATES[sourceName] || { x: 100, y: 100 };
    const p2 = HUB_COORDINATES[destName] || { x: 400, y: 400 };

    let pct = 0.5;
    if (status === "Dispatched") {
      pct = 0.15;
    } else if (status === "En Route") {
      const hashSeed = (tripId.charCodeAt(tripId.length - 1) || 5) % 10;
      const wave = Math.sin((timeTicker * 0.05) + hashSeed);
      pct = 0.25 + 0.5 * (0.5 + 0.5 * wave);
    }

    const x = p1.x + (p2.x - p1.x) * pct;
    const y = p1.y + (p2.y - p1.y) * pct;
    return { x, y, pct };
  };

  return (
    <div id="dashboard-view" className="space-y-6">
      {/* Dynamic Style tags for path dashboard march effects */}
      <style>{`
        @keyframes routeMarch {
          to { stroke-dashoffset: -20; }
        }
        .map-route-dashed {
          animation: routeMarch 12s linear infinite;
        }
        .map-route-focused {
          animation: routeMarch 5s linear infinite;
        }
      `}</style>

      {/* Header telemetry hub */}
      <div className={`flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b pb-4 transition-colors duration-300 ${
        isLight ? "border-slate-200" : "border-[#232326]"
      }`}>
        <div>
          <h1 className={`text-3xl font-black tracking-tight font-[family:var(--font-display)] transition-colors ${
            isLight ? "text-slate-900" : "text-[#F3F4F6]"
          }`}>TransitOps Telemetry</h1>
          <p className={`text-xs tracking-wider uppercase font-mono mt-0.5 ${
            isLight ? "text-slate-500" : "text-[#9CA3AF]"
          }`}>Tactical fleet logistics dispatch and compliance monitor</p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-colors ${
            isLight ? "bg-blue-50 border-blue-100" : "bg-[#111114] border-zinc-800"
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className={`text-[10px] font-mono uppercase font-bold ${isLight ? "text-blue-700" : "text-[#F3F4F6]"}`}>{role} CORE ACCESS</span>
          </div>
        </div>
      </div>

      {/* Immersive 3D Lively Banner with transport illustration and stats overlay */}
      <div className={`relative overflow-hidden rounded-2xl border transition-all duration-300 shadow-[0_12px_30px_rgba(0,0,0,0.08)] ${
        isLight 
          ? "border-[#314a9b]/20 bg-gradient-to-r from-[#2B4494] via-[#3553B8] to-[#1F3578] text-white" 
          : "border-[#1b253d] bg-gradient-to-r from-[#07090f] via-[#0b0f1b] to-[#04060a] text-white"
      }`}>
        {/* Abstract cybernetic grid overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:24px_24px]" />
        
        {/* Dynamic lighting bloom */}
        <div className="absolute -left-10 -top-10 w-40 h-40 bg-blue-500 rounded-full blur-[80px] opacity-40 animate-pulse" />
        <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-amber-500 rounded-full blur-[80px] opacity-25" />

        <div className="relative flex flex-col lg:flex-row items-center justify-between p-6 lg:p-8 gap-6 z-10">
          <div className="space-y-3 max-w-xl text-left">
            <h2 className="text-2xl lg:text-3xl font-black tracking-tight font-[family:var(--font-display)] leading-tight">
              Optimize Your Operations with Fleet Telemetry
            </h2>
            <p className={`text-xs ${isLight ? "text-blue-100" : "text-slate-300"} leading-relaxed font-sans`}>
              Track cargo transits, safety scores, and maintenance schedules from a centralized console. Our predictive route planning reduces travel times across all major transport corridors.
            </p>
          </div>

          {/* Right-side Truck Image with beautiful 3D borders & curves */}
          <div className="relative w-full lg:w-[320px] h-[180px] rounded-2xl overflow-hidden shadow-2xl border-4 border-white/10 backdrop-blur-md shrink-0 transform hover:scale-[1.03] transition-all duration-300">
            <img 
              src={wingerSrc || "https://images.unsplash.com/photo-1542362567-b07eac79094d?auto=format&fit=crop&w=600&q=80"} 
              alt="Volvo FM 420 Heavy" 
              className="object-cover w-full h-full"
              referrerPolicy="no-referrer"
              onError={() => {
                const fallback = "https://images.unsplash.com/photo-1542362567-b07eac79094d?auto=format&fit=crop&w=600&q=80";
                if (wingerSrc !== fallback) {
                  setWingerSrc(fallback);
                }
              }}
            />
            {/* Soft gradient wash */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 text-left">
              <span className="text-[9px] font-mono text-amber-300 uppercase block tracking-wider">PRIMARY CONTAINER</span>
              <span className="text-xs font-bold text-white font-[family:var(--font-display)]">Volvo FM 420 Heavy</span>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters Segment */}
      <div className={`grid grid-cols-1 lg:grid-cols-4 gap-4 p-4 border transition-all duration-300 rounded-2xl ${
        isLight 
          ? "bg-white border-slate-200/80 shadow-[0_5px_15px_-3px_rgba(0,0,0,0.03)] text-slate-800" 
          : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.02)] text-white"
      }`}>
        {/* Full search query */}
        <div className="relative">
          <Search className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search assets (e.g. Van-05)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-all ${
              isLight 
                ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500" 
                : "bg-[#090d16] border-[#222c3f] text-[#F3F4F6] focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            }`}
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Classification Filter */}
        <div className="flex items-center gap-2">
          <label className={`text-[10px] font-mono uppercase font-bold shrink-0 ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Type:</label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className={`w-full px-2 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-all ${
              isLight 
                ? "bg-slate-50 border-slate-200 text-slate-800" 
                : "bg-[#090d16] border-[#222c3f] text-[#F3F4F6]"
            }`}
          >
            <option value="all">ALL CLASSIFICATIONS</option>
            <option value="Heavy Truck">HEAVY TRUCK</option>
            <option value="Medium Truck">MEDIUM TRUCK</option>
            <option value="Light Commercial">LIGHT COMMERCIAL</option>
          </select>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-2">
          <label className={`text-[10px] font-mono uppercase font-bold shrink-0 ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Status:</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className={`w-full px-2 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-all ${
              isLight 
                ? "bg-slate-50 border-slate-200 text-slate-800" 
                : "bg-[#090d16] border-[#222c3f] text-[#F3F4F6]"
            }`}
          >
            <option value="all">ALL STATUSES</option>
            <option value="Available">AVAILABLE</option>
            <option value="Active">ACTIVE</option>
            <option value="Maintenance">MAINTENANCE</option>
            <option value="Retired">RETIRED</option>
          </select>
        </div>

        {/* Region Filter */}
        <div className="flex items-center gap-2">
          <label className={`text-[10px] font-mono uppercase font-bold shrink-0 ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Region:</label>
          <select
            value={filterRegion}
            onChange={(e) => setFilterRegion(e.target.value)}
            className={`w-full px-2 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-all ${
              isLight 
                ? "bg-slate-50 border-slate-200 text-slate-800" 
                : "bg-[#090d16] border-[#222c3f] text-[#F3F4F6]"
            }`}
          >
            <option value="all">ALL REGIONS</option>
            <option value="North">NORTH REGION</option>
            <option value="West">WEST REGION</option>
            <option value="South">SOUTH REGION</option>
            <option value="East">EAST REGION</option>
          </select>
        </div>
      </div>

      {/* KPI instrument cluster grid */}
      <div>
        <h2 className={`text-[10px] font-mono uppercase tracking-wider mb-2 font-black flex items-center gap-1.5 ${
          isLight ? "text-slate-600" : "text-[#9CA3AF]"
        }`}>
          <Activity className="w-3.5 h-3.5 text-[#F59E0B]" />
          TELEMETRY INSTRUMENT PANEL
        </h2>
        
        <div className="grid grid-cols-2 lg:grid-cols-7 gap-3">
          {/* Active Vehicles */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-2 transform hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
            isLight
              ? "bg-white border-slate-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.02)]"
              : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)]"
          }`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Active Fleet</span>
            <div className="flex items-baseline justify-between">
              <span className={`text-3xl font-black font-[family:var(--font-display)] ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>{loading ? "--" : kpiActiveVehicles}</span>
              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-lg border ${
                isLight ? "bg-amber-100 border-amber-300 text-amber-800 font-bold" : "bg-amber-950/30 border border-amber-900/40 text-amber-500"
              }`}>ON ROAD</span>
            </div>
          </div>

          {/* Available Vehicles */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-2 transform hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
            isLight
              ? "bg-white border-slate-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.02)]"
              : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)]"
          }`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Available Assets</span>
            <div className="flex items-baseline justify-between">
              <span className={`text-3xl font-black font-[family:var(--font-display)] ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>{loading ? "--" : kpiAvailableVehicles}</span>
              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-lg border ${
                isLight ? "bg-emerald-100 border-emerald-300 text-emerald-800 font-bold" : "bg-emerald-950/30 border border-emerald-900/40 text-emerald-400"
              }`}>STANDBY</span>
            </div>
          </div>

          {/* Vehicles in Maintenance */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-2 transform hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
            isLight
              ? "bg-white border-slate-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.02)]"
              : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)]"
          }`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>In Maintenance</span>
            <div className="flex items-baseline justify-between">
              <span className={`text-3xl font-black font-[family:var(--font-display)] ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>{loading ? "--" : kpiMaintenanceVehicles}</span>
              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-lg border ${
                isLight ? "bg-red-100 border-red-300 text-red-800 font-bold" : "bg-red-950/30 border border-red-900/40 text-red-400"
              }`}>DEPOT</span>
            </div>
          </div>

          {/* Active Trips */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-2 transform hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
            isLight
              ? "bg-white border-slate-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.02)]"
              : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)]"
          }`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Active Trips</span>
            <div className="flex items-baseline justify-between">
              <span className={`text-3xl font-black font-[family:var(--font-display)] ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>{loading ? "--" : kpiActiveTrips}</span>
              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-lg border ${
                isLight ? "bg-blue-100 border-blue-300 text-blue-800 font-bold" : "bg-blue-950/30 border border-blue-900/40 text-blue-400"
              }`}>EN-ROUTE</span>
            </div>
          </div>

          {/* Pending Trips */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-2 transform hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
            isLight
              ? "bg-white border-slate-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.02)]"
              : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)]"
          }`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Pending Trips</span>
            <div className="flex items-baseline justify-between">
              <span className={`text-3xl font-black font-[family:var(--font-display)] ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>{loading ? "--" : kpiPendingTrips}</span>
              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-lg border ${
                isLight ? "bg-slate-200 border-slate-300 text-slate-800 font-bold" : "bg-slate-950/40 border border-slate-800 text-slate-400"
              }`}>QUEUED</span>
            </div>
          </div>

          {/* Drivers On Duty */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-2 transform hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
            isLight
              ? "bg-white border-slate-200/80 shadow-[0_4px_12px_rgba(0,0,0,0.02)]"
              : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)]"
          }`}>
            <span className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Drivers On Duty</span>
            <div className="flex items-baseline justify-between">
              <span className={`text-3xl font-black font-[family:var(--font-display)] ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>{loading ? "--" : kpiDriversOnDuty}</span>
              <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-lg border ${
                isLight ? "bg-slate-200 border-slate-300 text-slate-800 font-bold" : "bg-[#05070a] border-[#111622] text-[#F3F4F6]"
              }`}>READY</span>
            </div>
          </div>

          {/* Fleet Utilization */}
          <div className={`p-4 rounded-2xl border flex flex-col justify-between space-y-2 col-span-2 lg:col-span-1 transform hover:-translate-y-1 hover:shadow-md transition-all duration-300 ${
            isLight
              ? "bg-amber-500 border-amber-400 text-white shadow-[0_12px_24px_rgba(245,158,11,0.25)]"
              : "bg-gradient-to-br from-amber-600 to-amber-700 border-amber-500 text-white"
          }`}>
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-100 font-bold">Fleet Utilization</span>
            <div className="flex items-baseline justify-between">
              <span className="text-3xl font-black font-[family:var(--font-display)]">
                {loading ? "--" : `${kpiUtilization}%`}
              </span>
              <div className={`w-12 h-1.5 rounded-full overflow-hidden shrink-0 self-center ${isLight ? "bg-amber-700/50" : "bg-black/30"}`}>
                <div 
                  className="bg-white h-full transition-all duration-1000" 
                  style={{ width: `${kpiUtilization}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main interactive grid section */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        
        {/* Fleet Dispatch Map Column (Left) */}
        <div className="xl:col-span-8 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h3 className={`text-xs font-mono uppercase tracking-wider font-bold flex items-center gap-1.5 ${
              isLight ? "text-slate-600" : "text-[#9CA3AF]"
            }`}>
              <Globe className="w-3.5 h-3.5 text-[#F59E0B]" />
              LIVE FLEET DISPATCH MAP
            </h3>
            {filterRegion !== "all" && (
              <span className="text-[9px] font-mono bg-amber-950/20 text-amber-500 border border-amber-900/40 px-2 py-0.5 rounded-lg">
                FILTERED REGION: {filterRegion.toUpperCase()}
              </span>
            )}
          </div>

          {/* Map display box with gorgeous 3D depth */}
          <div className={`relative border rounded-2xl overflow-hidden p-3 select-none flex flex-col justify-between transition-all duration-300 ${
            isLight 
              ? "bg-white border-slate-200/80 shadow-[0_10px_30px_rgba(0,0,0,0.03)]" 
              : "bg-[#070a12] border-[#151c2e] shadow-[0_15px_35px_rgba(0,0,0,0.4)]"
          }`} style={{ minHeight: "540px" }}>
            
            {/* Legend / Status HUD overlays */}
            <div className={`absolute top-4 left-4 z-10 p-3 border rounded-xl space-y-2 max-w-xs font-mono text-[10px] shadow-lg transition-colors duration-300 ${
              isLight ? "bg-white/95 border-slate-200 text-slate-800" : "bg-[#111114]/90 border-zinc-800 text-[#F3F4F6]"
            }`}>
              <div className={`font-bold uppercase border-b pb-1 tracking-wider ${isLight ? "border-slate-100 text-slate-900" : "border-zinc-800 text-gray-400"}`}>MAP LEGEND</div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full border border-dashed border-[#F59E0B] bg-amber-500/10"></span>
                  <span>En Route Vehicle</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                  <span>Available Vehicle</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 border border-blue-400"></span>
                  <span>Distribution Hub / Port</span>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex-1 flex flex-col items-center justify-center space-y-2 p-12">
                <div className="w-8 h-8 border-2 border-t-amber-500 border-r-transparent border-b-amber-500 border-l-transparent rounded-full animate-spin"></div>
                <p className="font-mono text-xs text-[#9CA3AF] uppercase">Loading live fleet map...</p>
              </div>
            ) : (
              <div className="flex-1 w-full h-[500px] relative">
                <LiveTrackingMap
                  vehicles={vehicles}
                  activeTrips={activeEnRouteTripsOnMap}
                  selectedTrip={selectedTrip}
                  focusedVehicle={focusedVehicle}
                  onSelectTrip={(t) => setSelectedTrip(t)}
                  onSelectVehicle={(v) => setFocusedVehicle(v)}
                />
              </div>
            )}

            {/* Selected Trip Details on Map (Lower overlay) with 3D shadow and rounded edges */}
            {selectedTrip && (
              <div className={`mt-3 p-4 border rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs font-mono shadow-md transition-colors duration-300 ${
                isLight 
                  ? "bg-slate-50 border-slate-200 text-slate-800" 
                  : "bg-[#111114] border-[#232326] text-[#F3F4F6]"
              }`}>
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/30">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-2">
                      <span className={`font-black text-sm ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>
                        {selectedTrip.vehicle_name || selectedTrip.vehicle_id}
                      </span>
                      <span className="text-[10px] bg-amber-500/10 text-amber-500 px-1.5 py-0.2 rounded-lg border border-amber-500/20 font-bold">
                        {selectedTrip.status}
                      </span>
                    </div>
                    <div className={`text-[11px] mt-0.5 ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                      Route: {selectedTrip.source} &rarr; {selectedTrip.destination} | Distance: {selectedTrip.planned_distance} km
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end md:self-auto">
                  <div className="text-right">
                    <div className={`text-[9px] uppercase font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>OPERATOR CONTACT</div>
                    <div className={`font-black text-[11px] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{selectedTrip.driver_name || "Assigned Driver"}</div>
                  </div>
                  {selectedTrip.driver_contact && (
                    <button 
                      onClick={() => handleCopyContact(selectedTrip.driver_contact!, selectedTrip.driver_id)}
                      className={`px-3 py-1.5 rounded-xl border font-bold text-xs font-mono transition-all ${
                        isLight
                          ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300"
                          : "border-zinc-800 bg-[#1C1C21] text-[#F3F4F6] hover:bg-zinc-800"
                      }`}
                    >
                      {contactCopied === selectedTrip.driver_id ? "COPIED" : "COPY PHONE"}
                    </button>
                  )}
                  <button 
                    onClick={() => setSelectedTrip(null)}
                    className={`p-1.5 rounded-full transition-colors ${
                      isLight ? "text-slate-400 hover:bg-slate-150 hover:text-slate-700" : "text-[#9CA3AF] hover:bg-zinc-800 hover:text-[#F3F4F6]"
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Focus Panel and Driver lookout sidebar (Right) */}
        <div className="xl:col-span-4 flex flex-col space-y-6 text-left">
          
          {/* Vehicle Details Focus Panel */}
          <div>
            <h3 className={`text-xs font-mono uppercase tracking-wider mb-2 font-black flex items-center gap-1.5 ${
              isLight ? "text-slate-600" : "text-[#9CA3AF]"
            }`}>
              <Info className="w-3.5 h-3.5 text-[#38bdf8]" />
              VEHICLE DETAILS PANEL
            </h3>

            {focusedVehicle ? (
              <div className={`p-5 border transition-all duration-300 rounded-2xl shadow-sm transform hover:-translate-y-0.5 hover:shadow-md ${
                isLight 
                  ? "bg-white border-slate-200/80 shadow-[0_10px_25px_-5px_rgba(0,40,150,0.03)] text-slate-800" 
                  : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)] text-white"
              }`}>
                {/* Header status block */}
                <div className={`flex items-center justify-between border-b pb-3 transition-colors ${
                  isLight ? "border-slate-100" : "border-zinc-800"
                }`}>
                  <div>
                    <h4 className={`font-mono text-base font-black ${isLight ? "text-slate-900" : "text-[#F3F4F6]"}`}>{focusedVehicle.registration_number}</h4>
                    <p className={`text-[11px] font-sans font-semibold mt-0.5 ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>{focusedVehicle.name}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-black border ${
                    focusedVehicle.status === "Available"
                      ? isLight ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-emerald-950/20 text-emerald-400 border-emerald-900/40"
                      : focusedVehicle.status === "Active" || focusedVehicle.status === "On Trip"
                      ? isLight ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-amber-950/20 text-amber-500 border-amber-900/40"
                      : isLight ? "bg-red-100 text-red-800 border-red-300" : "bg-red-950/20 text-red-400 border-red-900/40"
                  }`}>
                    <span className={`w-1 h-1 rounded-full ${focusedVehicle.status === "Available" ? "bg-emerald-400" : focusedVehicle.status === "Active" || focusedVehicle.status === "On Trip" ? "bg-amber-500 animate-pulse" : "bg-red-500"}`}></span>
                    {focusedVehicle.status === "On Trip" ? "Active" : focusedVehicle.status}
                  </span>
                </div>

                {/* Grid for the 14 requested properties */}
                {(() => {
                  const activeTrip = selectedTrip && selectedTrip.vehicle_id === focusedVehicle.registration_number
                    ? selectedTrip
                    : trips.find(t => 
                        t.vehicle_id === focusedVehicle.registration_number && 
                        (t.status === "En Route" || t.status === "Dispatched")
                      );

                  // Calculate live status if active
                  let currentSegmentIndex = 0;
                  let progressOnSegment = 0;
                  let traversal: any[] = [];
                  if (activeTrip) {
                    traversal = resolveMultiLegRoute(activeTrip.source, activeTrip.destination);
                    const progress = getDeterministicRouteProgress(
                      activeTrip.id,
                      traversal.length,
                      timeTicker,
                      activeTrip.status === "Dispatched"
                    );
                    currentSegmentIndex = progress.currentSegmentIndex;
                    progressOnSegment = progress.progressOnSegment;
                  }

                  // Look up driver name dynamically
                  const matchedDriver = activeTrip
                    ? drivers.find(d => d.id === activeTrip.driver_id)
                    : drivers.find(d => d.status === "Available");

                  const driverName = activeTrip 
                    ? (activeTrip.driver_name || (matchedDriver ? matchedDriver.name : "Unassigned")) 
                    : (matchedDriver ? matchedDriver.name : "Unassigned");
                  const driverPhone = activeTrip 
                    ? (activeTrip.driver_contact || (matchedDriver ? matchedDriver.contact_number : "N/A")) 
                    : (matchedDriver ? matchedDriver.contact_number : "N/A");
                  const source = activeTrip ? activeTrip.source : "N/A";
                  const destination = activeTrip ? activeTrip.destination : "N/A";
                  const cargoType = activeTrip ? (activeTrip.cargo_weight > 15000 ? "Industrial Heavy" : activeTrip.cargo_weight > 6000 ? "General Freight" : "Express Deliveries") : "N/A";
                  const cargoWeight = activeTrip ? `${activeTrip.cargo_weight.toLocaleString()} kg` : "N/A";
                  const fuelLevel = activeTrip ? `${Math.max(15, Math.round(92 - progressOnSegment * 70))}%` : "100%";
                  const speed = activeTrip ? `${Math.round(62 + Math.sin(timeTicker * 0.1) * 4)} km/h` : "0 km/h";
                  const eta = activeTrip ? `${Math.max(1, Math.round((1 - progressOnSegment) * (activeTrip.planned_distance / 60)))}h ${Math.round(((1 - progressOnSegment) * (activeTrip.planned_distance / 60) * 60) % 60)}m` : "N/A";
                  const distanceRemaining = activeTrip ? `${Math.round(activeTrip.planned_distance * (1 - progressOnSegment))} km` : "0 km";
                  const tripStatus = activeTrip ? activeTrip.status : "Standby";
                  
                  // Deterministic health score derived from vehicle registration name hash
                  const hash = focusedVehicle.registration_number.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
                  const healthScore = `${92 + (hash % 8)}%`;

                  return (
                    <div className="space-y-4 mt-4">
                      {/* Active Route Segment Map (e.g. Bangalore -> Chennai) */}
                      {activeTrip && (
                        <div className={`p-3 border rounded-xl flex items-center justify-between ${
                          isLight ? "bg-amber-50 border-amber-200 text-slate-800" : "bg-amber-500/5 border-amber-500/20 text-zinc-100"
                        }`}>
                          <div className="flex flex-col text-left">
                            <span className="text-[9px] font-mono font-bold uppercase text-amber-500 tracking-wider">Live Route Path</span>
                            <span className="text-xs font-bold font-mono mt-0.5">{source} &rarr; {destination}</span>
                          </div>
                          <span className="text-[10px] font-mono font-black text-amber-500 animate-pulse bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/25">
                            LEG {currentSegmentIndex + 1} OF {traversal.length || 1}
                          </span>
                        </div>
                      )}

                      {/* 14 details bento-grid */}
                      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                        {/* 1. Registration */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>REGISTRATION</div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{focusedVehicle.registration_number}</div>
                        </div>

                        {/* 2. Vehicle Model */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>VEHICLE MODEL</div>
                          <div className={`font-black mt-0.5 text-[11px] truncate ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`} title={focusedVehicle.name}>{focusedVehicle.name}</div>
                        </div>

                        {/* 3. Driver Name */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>DRIVER NAME</div>
                          <div className={`font-bold mt-0.5 text-[11px] truncate ${isLight ? "text-amber-800" : "text-amber-500"}`} title={driverName}>{driverName}</div>
                        </div>

                        {/* 4. Driver Phone */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>DRIVER PHONE</div>
                          <div className={`font-bold mt-0.5 text-[11px] truncate ${isLight ? "text-slate-700" : "text-slate-300"}`} title={driverPhone}>{driverPhone}</div>
                        </div>

                        {/* 5. Source */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>ORIGIN HUB</div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{source}</div>
                        </div>

                        {/* 6. Destination */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>DESTINATION</div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{destination}</div>
                        </div>

                        {/* 7. Cargo Type */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>CARGO TYPE</div>
                          <div className={`font-bold mt-0.5 text-[11px] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{cargoType}</div>
                        </div>

                        {/* 8. Cargo Weight */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>CARGO WEIGHT</div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{cargoWeight}</div>
                        </div>

                        {/* 9. Current Fuel Level */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className="flex items-center gap-1">
                            <Fuel className={`w-3 h-3 ${isLight ? "text-emerald-700" : "text-emerald-500"}`} />
                            <span className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>FUEL LEVEL</span>
                          </div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-emerald-700" : "text-emerald-500"}`}>{fuelLevel}</div>
                        </div>

                        {/* 10. Current Speed */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className="flex items-center gap-1">
                            <Gauge className={`w-3 h-3 animate-pulse ${isLight ? "text-sky-700" : "text-sky-500"}`} />
                            <span className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>SPEED</span>
                          </div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-sky-700" : "text-sky-500"}`}>{speed}</div>
                        </div>

                        {/* 11. ETA */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className="flex items-center gap-1">
                            <Clock className={`w-3 h-3 ${isLight ? "text-amber-800" : "text-amber-500"}`} />
                            <span className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>ETA REMAINING</span>
                          </div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-amber-800" : "text-amber-500"}`}>{eta}</div>
                        </div>

                        {/* 12. Distance Remaining */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className="flex items-center gap-1">
                            <Navigation className="w-3.5 h-3.5 text-violet-500" />
                            <span className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>DISTANCE LEFT</span>
                          </div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{distanceRemaining}</div>
                        </div>

                        {/* 13. Trip Status */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>TRIP STATUS</div>
                          <div className={`font-black mt-0.5 text-[11px] uppercase ${activeTrip ? (isLight ? "text-amber-800" : "text-amber-500") : (isLight ? "text-emerald-700" : "text-emerald-500")}`}>{tripStatus}</div>
                        </div>

                        {/* 14. Health Score */}
                        <div className={`p-2.5 border rounded-xl transition-all ${
                          isLight ? "bg-slate-50 border-slate-100" : "bg-[#05070a] border-[#111622]"
                        }`}>
                          <div className="flex items-center gap-1">
                            <ShieldCheck className={`w-3 h-3 ${isLight ? "text-emerald-700" : "text-emerald-500"}`} />
                            <span className={`text-[9px] uppercase tracking-wider font-bold ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>HEALTH SCORE</span>
                          </div>
                          <div className={`font-black mt-0.5 text-[11px] ${isLight ? "text-emerald-700" : "text-emerald-500"}`}>{healthScore}</div>
                        </div>
                      </div>

                      {/* Manual reset map focus button */}
                      {activeTrip && (
                        <button
                          onClick={() => setSelectedTrip(activeTrip)}
                          className="w-full text-center py-2 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 border border-amber-500/30 text-[10px] font-mono font-bold uppercase transition-all rounded-xl mt-1 shadow-sm cursor-pointer"
                        >
                          LOCATE VEHICLE & ROAD NETWORK
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className={`p-5 border border-dashed text-center rounded-2xl font-sans text-xs transition-colors duration-300 ${
                isLight ? "bg-white border-slate-200 text-slate-400" : "bg-[#151518] border-zinc-800 text-[#9CA3AF]"
              }`}>
                No vehicle selected. Click a vehicle on the map or in the list to inspect.
              </div>
            )}
          </div>

          {/* On-Duty Drivers list */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className={`text-xs font-mono uppercase tracking-wider font-black flex items-center gap-1.5 ${
                isLight ? "text-slate-600" : "text-[#9CA3AF]"
              }`}>
                <Users className="w-3.5 h-3.5 text-[#38bdf8]" />
                ON-DUTY DRIVERS
              </h3>
              <span className="text-[10px] font-mono text-sky-500 font-bold">
                {activeDriversOnDuty.length} ACTIVE
              </span>
            </div>

            {activeDriversOnDuty.length === 0 ? (
              <div className={`p-6 text-center border border-dashed rounded-2xl font-sans text-xs transition-colors duration-300 ${
                isLight ? "bg-white border-slate-200 text-slate-400" : "bg-[#151518] border-zinc-800 text-[#9CA3AF]"
              }`}>
                No active drivers are currently on duty.
              </div>
            ) : (
              <div className="space-y-2 max-h-[310px] overflow-y-auto pr-1">
                {activeDriversOnDuty.map((d) => {
                  const isDriverActiveOnTrip = d.status === "Active" || d.status === "On Trip";
                  return (
                    <div 
                      key={d.id}
                      onClick={() => handleDriverClick(d.id)}
                      className={`p-3 border rounded-xl flex items-center justify-between gap-3 transition-all duration-300 hover:scale-[1.01] cursor-pointer ${
                        isLight 
                          ? "bg-white border-slate-200/80 shadow-[0_3px_8px_rgba(0,0,0,0.02)] text-slate-800 hover:border-blue-400" 
                          : "bg-[#0b0e17] border-[#151c2e] shadow-[inset_0_1px_1px_rgba(255,255,255,0.01)] text-white hover:border-amber-500/50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {/* Operator initials avatar */}
                        <div className={`w-8 h-8 rounded-xl border flex items-center justify-center font-bold font-mono text-xs shrink-0 transition-colors ${
                          isLight ? "bg-slate-100 border-slate-200 text-slate-700" : "bg-[#1C1C21] border-zinc-800 text-[#F3F4F6]"
                        }`}>
                          {d.name.split(" ").map(n => n[0]).join("")}
                        </div>
                        <div className="text-left">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-xs font-bold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{d.name}</span>
                            <span className={`text-[8px] font-mono font-black px-1.5 py-0.2 rounded-lg border ${
                              isDriverActiveOnTrip 
                                ? isLight ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-amber-950/20 text-amber-500 border border-amber-900/40" 
                                : isLight ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-emerald-950/20 text-emerald-400 border border-emerald-900/40"
                            }`}>
                              {d.status}
                            </span>
                          </div>
                          <div className={`text-[9px] font-mono mt-0.5 ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>
                            Safety Score: <span className={`font-bold ${isLight ? "text-slate-700" : "text-slate-200"}`}>{d.safety_score}%</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        {/* Direct direct telephone link button */}
                        <button
                          onClick={() => handleCopyContact(d.contact_number, d.id)}
                          className={`p-2 rounded-xl border transition-all ${
                            isLight
                              ? "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                              : "border-[#232326] bg-[#0D0D10] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1C1C21]"
                          }`}
                          title={`Copy direct telephone profile link (${d.contact_number})`}
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </button>
                        {contactCopied === d.id && (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 px-1.5 py-0.5 rounded-lg font-bold">
                            COPIED
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
