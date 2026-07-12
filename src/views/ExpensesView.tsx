import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { 
  DollarSign, Search, Plus, Trash2, X, AlertCircle, 
  CheckCircle2, Calendar, Fuel, CreditCard, ShieldX, Info, ListFilter
} from "lucide-react";

interface DBFuelLog {
  id: string;
  vehicle_id: string;
  trip_id: string | null;
  liters: number;
  cost: number;
  date: string;
  vehicle_name?: string;
}

interface DBExpense {
  id: string;
  vehicle_id: string;
  trip_id: string | null;
  category: string;
  cost: number;
  date: string;
  description: string | null;
  vehicle_name?: string;
}

interface DBVehicle {
  registration_number: string;
  name: string;
  status: string;
}

export default function ExpensesView() {
  const { role, token } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === "light";

  // Drivers do not have permission to view or manage fleet finances
  if (role === "Driver") {
    return (
      <div className="p-8 rounded-lg bg-[#151518] border border-red-950/40 text-center space-y-3">
        <ShieldX className="mx-auto h-12 w-12 text-red-500" />
        <h3 className="text-lg font-semibold text-red-400">Access Denied</h3>
        <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
          As a Driver, you do not have permission to view or manage fleet expenses.
        </p>
      </div>
    );
  }

  // Financial Analyst has full CRUD on both ledgers
  // Fleet Manager can CRUD fuel logs, but read-only on other general expenses
  const isAnalyst = role === "Financial Analyst";
  const isManager = role === "Fleet Manager";
  const canModifyFuel = isAnalyst || isManager;
  const canModifyExpenses = isAnalyst;

  // Active view tab: "fuel" or "expenses"
  const [activeTab, setActiveTab] = useState<"fuel" | "expenses">("fuel");

  const [fuelLogs, setFuelLogs] = useState<DBFuelLog[]>([]);
  const [expenses, setExpenses] = useState<DBExpense[]>([]);
  const [vehicles, setVehicles] = useState<DBVehicle[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");

  // Modal / Form state
  const [isFuelModalOpen, setIsFuelModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);

  // Fuel Form Fields
  const [fuelVehicleId, setFuelVehicleId] = useState("");
  const [fuelTripId, setFuelTripId] = useState("");
  const [fuelLiters, setFuelLiters] = useState("");
  const [fuelCost, setFuelCost] = useState("");
  const [fuelDate, setFuelDate] = useState("");

  // Expense Form Fields
  const [expVehicleId, setExpVehicleId] = useState("");
  const [expTripId, setExpTripId] = useState("");
  const [expCategory, setExpCategory] = useState("Tolls");
  const [expCost, setExpCost] = useState("");
  const [expDate, setExpDate] = useState("");
  const [expDesc, setExpDesc] = useState("");

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchFuelLogs = async () => {
    try {
      const res = await fetch("/api/fuel_logs", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setFuelLogs(await res.json());
    } catch (err) {
      console.error("Failed to fetch fuel logs:", err);
    }
  };

  const fetchExpenses = async () => {
    try {
      const res = await fetch("/api/expenses", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setExpenses(await res.json());
    } catch (err) {
      console.error("Failed to fetch expenses:", err);
    }
  };

  const fetchVehicles = async () => {
    try {
      const res = await fetch("/api/vehicles", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setVehicles(await res.json());
    } catch (err) {
      console.error("Failed to fetch vehicles list:", err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    await Promise.all([fetchFuelLogs(), fetchExpenses(), fetchVehicles()]);
    setLoading(false);
  };

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  // Total Aggregates for at-a-glance KPIs
  const totalFuelVolume = fuelLogs.reduce((sum, item) => sum + item.liters, 0);
  const totalFuelCost = fuelLogs.reduce((sum, item) => sum + item.cost, 0);
  const totalMiscCost = expenses.reduce((sum, item) => sum + item.cost, 0);
  const totalFinancialCost = totalFuelCost + totalMiscCost;

  // Add Fuel Log submit
  const handleAddFuel = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fuelVehicleId || !fuelLiters || !fuelCost || !fuelDate) {
      setFormError("All required fields must be supplied.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/fuel_logs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          vehicle_id: fuelVehicleId,
          trip_id: fuelTripId.trim() || null,
          liters: Number(fuelLiters),
          cost: Number(fuelCost),
          date: fuelDate,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record fuel log");

      setSuccess("Fuel purchase logged successfully.");
      setIsFuelModalOpen(false);
      await fetchFuelLogs();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setFormError(err.message || "Failed to submit fuel log");
    } finally {
      setSubmitting(false);
    }
  };

  // Add Expense submit
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!expVehicleId || !expCategory || !expCost || !expDate) {
      setFormError("All required fields must be supplied.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          vehicle_id: expVehicleId,
          trip_id: expTripId.trim() || null,
          category: expCategory,
          cost: Number(expCost),
          date: expDate,
          description: expDesc.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record expense");

      setSuccess("Operational expense recorded in the ledger.");
      setIsExpenseModalOpen(false);
      await fetchExpenses();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setFormError(err.message || "Failed to submit expense record");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Fuel Log
  const handleDeleteFuel = async (id: string) => {
    if (!confirm("Are you sure you want to delete this fuel purchase record?")) {
      return;
    }
    try {
      const res = await fetch(`/api/fuel_logs/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete fuel record");
      setSuccess("Fuel purchase record deleted.");
      await fetchFuelLogs();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message || "Delete failed");
    }
  };

  // Delete General Expense
  const handleDeleteExpense = async (id: string) => {
    if (!confirm("Are you sure you want to delete this general expense?")) {
      return;
    }
    try {
      const res = await fetch(`/api/expenses/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete expense record");
      setSuccess("General expense deleted.");
      await fetchExpenses();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message || "Delete failed");
    }
  };

  // Filter lists based on search
  const query = searchQuery.toLowerCase();
  const filteredFuel = fuelLogs.filter(
    (item) =>
      item.id.toLowerCase().includes(query) ||
      item.vehicle_id.toLowerCase().includes(query) ||
      (item.vehicle_name || "").toLowerCase().includes(query) ||
      (item.trip_id || "").toLowerCase().includes(query)
  );

  const filteredExpenses = expenses.filter(
    (item) =>
      item.id.toLowerCase().includes(query) ||
      item.vehicle_id.toLowerCase().includes(query) ||
      (item.vehicle_name || "").toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      (item.description || "").toLowerCase().includes(query) ||
      (item.trip_id || "").toLowerCase().includes(query)
  );

  return (
    <div id="expenses-view" className="space-y-6">

      {/* HEADER SECTION */}
      <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 ${isLight ? "border-slate-200" : "border-[#2A2A30]"}`}>
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>Fuel & Expenses</h1>
          <p className={`text-sm ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Record fuel volume, track operational tolls, and audit fleet expenditures</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#1C1C21] border border-[#2A2A30]">
            <span className={`w-2 h-2 rounded-full ${isAnalyst ? "bg-[#10B981]" : "bg-amber-500"}`}></span>
            <span className="text-xs font-mono uppercase text-[#F3F4F6]">
              {role} {isAnalyst ? "(Finance Manager)" : "(Limited)"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {canModifyFuel && (
              <button 
                onClick={() => {
                  setFuelVehicleId("");
                  setFuelTripId("");
                  setFuelLiters("");
                  setFuelCost("");
                  setFuelDate(new Date().toISOString().split("T")[0]);
                  setFormError(null);
                  setIsFuelModalOpen(true);
                }}
                className="flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded bg-[#1C1C21] border border-[#2A2A30] text-[#F3F4F6] hover:bg-[#232329] transition-all font-mono"
              >
                <Plus className="h-3.5 w-3.5 text-amber-500" /> LOG FUEL
              </button>
            )}
            {canModifyExpenses && (
              <button 
                onClick={() => {
                  setExpVehicleId("");
                  setExpTripId("");
                  setExpCategory("Tolls");
                  setExpCost("");
                  setExpDate(new Date().toISOString().split("T")[0]);
                  setExpDesc("");
                  setFormError(null);
                  setIsExpenseModalOpen(true);
                }}
                className="flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-all font-mono"
              >
                <Plus className="h-3.5 w-3.5" /> ADD EXPENSE
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ERROR / SUCCESS BANNER */}
      {error && (
        <div className="flex items-center gap-3 p-4 rounded-md bg-red-950/40 border border-red-900/60 text-red-200 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-3 p-4 rounded-md bg-emerald-950/40 border border-emerald-900/60 text-emerald-200 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {/* FINANCIAL STATS PANEL */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-lg bg-[#151518] border border-[#232329] space-y-1">
          <div className="flex items-center justify-between text-[#9CA3AF]">
            <span className="text-xs font-mono uppercase">Fuel Cost ledger</span>
            <Fuel className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-xl font-bold text-[#F3F4F6]">₹{totalFuelCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div className="text-[10px] font-mono text-[#9CA3AF]">{totalFuelVolume.toLocaleString()} Liters purchased</div>
        </div>

        <div className="p-4 rounded-lg bg-[#151518] border border-[#232329] space-y-1">
          <div className="flex items-center justify-between text-[#9CA3AF]">
            <span className="text-xs font-mono uppercase">Misc expenses</span>
            <CreditCard className="h-4 w-4 text-blue-400" />
          </div>
          <div className="text-xl font-bold text-[#F3F4F6]">₹{totalMiscCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div className="text-[10px] font-mono text-[#9CA3AF]">{expenses.length} general ledger line-items</div>
        </div>

        <div className="p-4 rounded-lg bg-[#151518] border border-[#F59E0B]/10 space-y-1 ring-1 ring-[#F59E0B]/10">
          <div className="flex items-center justify-between text-[#9CA3AF]">
            <span className="text-xs font-mono uppercase">Combined outflow</span>
            <DollarSign className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <div className="text-xl font-bold text-[#F59E0B]">₹{totalFinancialCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div className="text-[10px] font-mono text-[#9CA3AF]">Fuel + Maintenance + Toll expenses</div>
        </div>
      </div>

      {/* FILTER TABS & SEARCH */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#151518] p-3 rounded-lg border border-[#232329]">
        <div className="flex gap-2 font-mono text-xs">
          <button
            onClick={() => setActiveTab("fuel")}
            className={`px-4 py-2 rounded font-bold transition-all ${
              activeTab === "fuel" 
                ? "bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/30" 
                : "text-[#9CA3AF] border border-transparent hover:bg-[#1C1C21]"
            }`}
          >
            FUEL LOGS ({filteredFuel.length})
          </button>
          <button
            onClick={() => setActiveTab("expenses")}
            className={`px-4 py-2 rounded font-bold transition-all ${
              activeTab === "expenses" 
                ? "bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/30" 
                : "text-[#9CA3AF] border border-transparent hover:bg-[#1C1C21]"
            }`}
          >
            GENERAL EXPENSES ({filteredExpenses.length})
          </button>
        </div>

        <div className="relative flex-1 md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9CA3AF]" />
          <input
            type="text"
            placeholder={`Search ${activeTab === "fuel" ? "fuel purchases..." : "expense categories or descriptions..."}`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-9 py-1.5 text-xs text-[#F3F4F6] placeholder-[#9CA3AF] outline-none"
          />
        </div>
      </div>

      {/* LEDGER TABLES */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F59E0B]"></div>
        </div>
      ) : activeTab === "fuel" ? (
        /* FUEL LOGS VIEW */
        filteredFuel.length === 0 ? (
          <div className="p-16 rounded-lg bg-[#151518] border border-[#232329] border-dashed text-center">
            <Fuel className="mx-auto h-12 w-12 text-[#9CA3AF] opacity-30 mb-3" />
            <h3 className="text-sm font-semibold text-[#F3F4F6]">No Fuel Purchases Found</h3>
            <p className="text-xs text-[#9CA3AF]">Fuel logs submitted during trip closures or recorded manually appear here.</p>
          </div>
        ) : (
          <div className="bg-[#151518] border border-[#232329] rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0A0A0C] text-[#9CA3AF] border-b border-[#232329]">
                <tr>
                  <th className="p-3">LOG ID</th>
                  <th className="p-3">DATE</th>
                  <th className="p-3">VEHICLE</th>
                  <th className="p-3">TRIP REF</th>
                  <th className="p-3 text-right">VOLUME</th>
                  <th className="p-3 text-right">TOTAL COST</th>
                  <th className="p-3 text-right">UNIT PRICE</th>
                  {canModifyFuel && <th className="p-3 text-center">ACTION</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232329] text-[#E5E7EB]">
                {filteredFuel.map((log) => (
                  <tr key={log.id} className="hover:bg-[#1E1E24]/30 transition-colors">
                    <td className="p-3 font-semibold text-[#F59E0B]">{log.id}</td>
                    <td className="p-3 text-zinc-400">{log.date}</td>
                    <td className="p-3 font-sans font-medium text-[#F3F4F6]">
                      {log.vehicle_name || log.vehicle_id} <span className="text-[10px] text-[#9CA3AF] font-mono">({log.vehicle_id})</span>
                    </td>
                    <td className="p-3 text-zinc-500">{log.trip_id || "Manual Ledger"}</td>
                    <td className="p-3 text-right">{log.liters} L</td>
                    <td className="p-3 text-right font-semibold text-emerald-400">₹{log.cost.toFixed(2)}</td>
                    <td className="p-3 text-right text-zinc-400">₹{(log.cost / log.liters).toFixed(3)}/L</td>
                    {canModifyFuel && (
                      <td className="p-3 text-center">
                        <button
                          onClick={() => handleDeleteFuel(log.id)}
                          className="p-1 rounded text-red-400 hover:bg-red-950/40 hover:text-red-300 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        /* GENERAL EXPENSES VIEW */
        filteredExpenses.length === 0 ? (
          <div className="p-16 rounded-lg bg-[#151518] border border-[#232329] border-dashed text-center">
            <CreditCard className="mx-auto h-12 w-12 text-[#9CA3AF] opacity-30 mb-3" />
            <h3 className="text-sm font-semibold text-[#F3F4F6]">No General Expenses Found</h3>
            <p className="text-xs text-[#9CA3AF]">Record toll fares, driver food subsidies, or fleet permit fees in the ledger.</p>
          </div>
        ) : (
          <div className="bg-[#151518] border border-[#232329] rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0A0A0C] text-[#9CA3AF] border-b border-[#232329]">
                <tr>
                  <th className="p-3">EXP ID</th>
                  <th className="p-3">DATE</th>
                  <th className="p-3">CATEGORY</th>
                  <th className="p-3">VEHICLE</th>
                  <th className="p-3">DESCRIPTION</th>
                  <th className="p-3">TRIP REF</th>
                  <th className="p-3 text-right">COST</th>
                  {canModifyExpenses && <th className="p-3 text-center">ACTION</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232329] text-[#E5E7EB]">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#1E1E24]/30 transition-colors">
                    <td className="p-3 font-semibold text-[#3B82F6]">{exp.id}</td>
                    <td className="p-3 text-zinc-400">{exp.date}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950/40 text-blue-300 border border-blue-900/40 uppercase">
                        {exp.category}
                      </span>
                    </td>
                    <td className="p-3 font-sans font-medium text-[#F3F4F6]">
                      {exp.vehicle_name || exp.vehicle_id} <span className="text-[10px] text-[#9CA3AF] font-mono">({exp.vehicle_id})</span>
                    </td>
                    <td className="p-3 text-zinc-400 truncate max-w-xs">{exp.description || "--"}</td>
                    <td className="p-3 text-zinc-500">{exp.trip_id || "None"}</td>
                    <td className="p-3 text-right font-semibold text-emerald-400">₹{exp.cost.toFixed(2)}</td>
                    {canModifyExpenses && (
                      <td className="p-3 text-center">
                        <button
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="p-1 rounded text-red-400 hover:bg-red-950/40 hover:text-red-300 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* FUEL MODAL */}
      {isFuelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#151518] border border-[#2C2C35] rounded-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#232329] p-4 bg-[#0A0A0C]">
              <h2 className="text-sm font-bold text-[#F3F4F6] tracking-wider font-mono uppercase flex items-center gap-2">
                <Fuel className="h-4 w-4 text-amber-500" /> Log Fuel Purchase
              </h2>
              <button onClick={() => setIsFuelModalOpen(false)} className="text-[#9CA3AF] hover:text-[#F3F4F6]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddFuel} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 text-xs bg-red-950/50 border border-red-900/60 rounded text-red-200 flex gap-2">
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Vehicle selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Vehicle *</label>
                <select
                  required
                  value={fuelVehicleId}
                  onChange={(e) => setFuelVehicleId(e.target.value)}
                  className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-2.5 py-2 text-sm text-[#F3F4F6] outline-none"
                >
                  <option value="">-- Choose Vehicle --</option>
                  {vehicles.map((v) => (
                    <option key={v.registration_number} value={v.registration_number}>
                      {v.name} ({v.registration_number})
                    </option>
                  ))}
                </select>
              </div>

              {/* Trip ID (Optional) */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Associated Trip ID (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. trip_xxxx"
                  value={fuelTripId}
                  onChange={(e) => setFuelTripId(e.target.value)}
                  className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                />
              </div>

              {/* Liters & Cost */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Fuel Volume (Liters) *</label>
                  <input
                    type="number"
                    required
                    min="0.1"
                    step="0.01"
                    placeholder="e.g. 150.5"
                    value={fuelLiters}
                    onChange={(e) => setFuelLiters(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Total Cost (₹) *</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="e.g. 320.40"
                    value={fuelCost}
                    onChange={(e) => setFuelCost(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                  />
                </div>
              </div>

              {/* Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Purchase Date *</label>
                <input
                  type="date"
                  required
                  value={fuelDate}
                  onChange={(e) => setFuelDate(e.target.value)}
                  className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                />
              </div>

              {/* Modal controls */}
              <div className="flex gap-2 justify-end border-t border-[#232329] pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsFuelModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold rounded border border-[#232329] text-[#9CA3AF] hover:bg-[#1C1C21] transition-all font-mono"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-bold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-all font-mono"
                >
                  {submitting ? "SAVING..." : "COMMIT FUEL PURCHASE"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXPENSE MODAL */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#151518] border border-[#2C2C35] rounded-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#232329] p-4 bg-[#0A0A0C]">
              <h2 className="text-sm font-bold text-[#F3F4F6] tracking-wider font-mono uppercase flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#F59E0B]" /> Record Miscellaneous Expense
              </h2>
              <button onClick={() => setIsExpenseModalOpen(false)} className="text-[#9CA3AF] hover:text-[#F3F4F6]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddExpense} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 text-xs bg-red-950/50 border border-red-900/60 rounded text-red-200 flex gap-2">
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Vehicle Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Vehicle *</label>
                <select
                  required
                  value={expVehicleId}
                  onChange={(e) => setExpVehicleId(e.target.value)}
                  className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-2.5 py-2 text-sm text-[#F3F4F6] outline-none"
                >
                  <option value="">-- Choose Vehicle --</option>
                  {vehicles.map((v) => (
                    <option key={v.registration_number} value={v.registration_number}>
                      {v.name} ({v.registration_number})
                    </option>
                  ))}
                </select>
              </div>

              {/* Category & Cost */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Category *</label>
                  <select
                    required
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-2.5 py-2 text-sm text-[#F3F4F6] outline-none"
                  >
                    <option value="Tolls">Tolls</option>
                    <option value="Insurance">Insurance</option>
                    <option value="Permits">Permits</option>
                    <option value="Driver Food">Driver Food</option>
                    <option value="Fines">Fines</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Cost (₹) *</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    placeholder="e.g. 45.00"
                    value={expCost}
                    onChange={(e) => setExpCost(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                  />
                </div>
              </div>

              {/* Date & Trip ID (Optional) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Expense Date *</label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Trip ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. trip_xxxx"
                    value={expTripId}
                    onChange={(e) => setExpTripId(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Description / Memo</label>
                <input
                  type="text"
                  placeholder="e.g. Highway I-80 toll booths"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none"
                />
              </div>

              {/* Modal controls */}
              <div className="flex gap-2 justify-end border-t border-[#232329] pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold rounded border border-[#232329] text-[#9CA3AF] hover:bg-[#1C1C21] transition-all font-mono"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-bold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-all font-mono"
                >
                  {submitting ? "RECORDING..." : "COMMIT GENERAL EXPENSE"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
