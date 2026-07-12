import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Truck, Search, Plus, Edit2, Trash2, X, AlertCircle, CheckCircle2 } from "lucide-react";

interface DBVehicle {
  registration_number: string;
  name: string;
  type: string;
  max_load_capacity: number;
  odometer: number;
  acquisition_cost: number;
  status: string;
  created_at?: string;
}

export default function VehiclesView() {
  const { role, token } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const canEdit = role === "Fleet Manager";

  const [vehicles, setVehicles] = useState<DBVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<DBVehicle | null>(null);

  // Form Fields
  const [regNumber, setRegNumber] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("Heavy Truck");
  const [maxLoad, setMaxLoad] = useState("");
  const [odometer, setOdometer] = useState("");
  const [acqCost, setAcqCost] = useState("");
  const [status, setStatus] = useState("Available");

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchVehicles = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/vehicles", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error("Failed to retrieve vehicles list");
      }
      const data = await res.json();
      setVehicles(data);
    } catch (err: any) {
      setError(err.message || "Error fetching vehicles");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchVehicles();
    }
  }, [token]);

  const handleOpenAddModal = () => {
    setEditingVehicle(null);
    setRegNumber("");
    setName("");
    setType("Heavy Truck");
    setMaxLoad("");
    setOdometer("");
    setAcqCost("");
    setStatus("Available");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (v: DBVehicle) => {
    setEditingVehicle(v);
    setRegNumber(v.registration_number);
    setName(v.name);
    setType(v.type);
    setMaxLoad(String(v.max_load_capacity));
    setOdometer(String(v.odometer));
    setAcqCost(String(v.acquisition_cost));
    setStatus(v.status);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    if (!regNumber || !name || !type || !maxLoad || !odometer || !acqCost || !status) {
      setFormError("All fields are required");
      setSubmitting(false);
      return;
    }

    // Strip slashes & other characters that can cause issues, convert to upper
    const cleanReg = regNumber.replace(/[\/\\?#%*:"<>|]/g, "").trim().toUpperCase();
    if (!cleanReg) {
      setFormError("Invalid registration number");
      setSubmitting(false);
      return;
    }

    const payload = {
      registration_number: cleanReg,
      name,
      type,
      max_load_capacity: Number(maxLoad),
      odometer: Number(odometer),
      acquisition_cost: Number(acqCost),
      status,
    };

    const url = editingVehicle 
      ? `/api/vehicles/${encodeURIComponent(editingVehicle.registration_number)}`
      : "/api/vehicles";
    const method = editingVehicle ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const responseData = await res.json();

      if (!res.ok) {
        throw new Error(responseData.error || "Save operation failed");
      }

      setSuccess(`Vehicle ${cleanReg} saved successfully.`);
      setTimeout(() => setSuccess(null), 4000);
      setIsModalOpen(false);
      fetchVehicles();
    } catch (err: any) {
      setFormError(err.message || "Failed to save vehicle");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (regNum: string) => {
    if (!window.confirm(`Are you sure you want to de-register vehicle ${regNum}?`)) {
      return;
    }

    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${encodeURIComponent(regNum)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const responseData = await res.json();
      if (!res.ok) {
        throw new Error(responseData.error || "De-registration failed");
      }

      setSuccess(`Vehicle ${regNum} de-registered.`);
      setTimeout(() => setSuccess(null), 4000);
      fetchVehicles();
    } catch (err: any) {
      setError(err.message || "Failed to delete vehicle");
    }
  };

  // Search & Filter Logic
  const filteredVehicles = vehicles.filter((v) => {
    const matchesSearch = 
      v.registration_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.type.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || v.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  return (
    <div id="vehicles-view" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#232326] pb-4">
        <div>
          <h1 className={`text-3xl font-black tracking-tight font-[family:var(--font-display)] ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>Vehicle Registry</h1>
          <p className={`text-xs tracking-wider uppercase font-mono mt-0.5 ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Manage and view vehicle assets in the transit fleet</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[2px] bg-[#1C1C21] border border-[#232326]">
            <span className={`w-1.5 h-1.5 rounded-full ${canEdit ? "bg-[#F59E0B]" : "bg-[#4B5563]"}`}></span>
            <span className="text-xs font-mono uppercase text-[#F3F4F6]">
              {canEdit ? "Full CRUD Control" : "Read-Only View"}
            </span>
          </div>
          {canEdit && (
            <button 
              onClick={handleOpenAddModal}
              className="px-4 py-2 text-xs font-mono font-bold rounded-[2px] bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              REGISTER VEHICLE
            </button>
          )}
        </div>
      </div>

      {/* Success / Error Alerts */}
      {success && (
        <div className="p-3.5 rounded-[2px] border border-emerald-950/40 bg-[#0E1611]/40 text-emerald-400 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-[2px] border border-red-950/40 bg-[#1A0C0C]/40 text-red-400 text-xs flex items-center gap-2 font-mono">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between p-4 bg-[#151518] border border-[#232326] rounded-[2px]">
        <div className="relative w-full md:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#4B5563]" />
          <input
            type="text"
            placeholder="Search reg#, name, or type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#4B5563]"
          />
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <label className="text-[10px] font-mono uppercase text-[#9CA3AF] shrink-0">Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full md:w-40 px-3 py-1.5 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] focus:outline-none"
          >
            <option value="all">ALL STATUSES</option>
            <option value="Available">AVAILABLE</option>
            <option value="Active">ACTIVE / ON TRIP</option>
            <option value="Maintenance">MAINTENANCE</option>
            <option value="Retired">RETIRED</option>
          </select>
        </div>
      </div>

      {/* Vehicles Density Data Table */}
      {loading ? (
        <div className="p-12 text-center border border-[#232326] bg-[#111114] rounded-[2px]">
          <div className="w-6 h-6 border-2 border-t-[#F3F4F6] border-r-transparent border-b-[#F3F4F6] border-l-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="font-mono text-xs text-[#9CA3AF] uppercase">Querying Vehicle Core...</p>
        </div>
      ) : filteredVehicles.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-[#232326] bg-[#111114] rounded-[2px]">
          <p className="font-mono text-xs text-[#9CA3AF] uppercase">&gt; NO ACTIVE RECORD MATCHES SPECIFIED PARAMETERS</p>
        </div>
      ) : (
        <div className="border border-[#232326] rounded-[2px] overflow-hidden bg-[#151518]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232326] bg-[#111114] text-[10px] font-mono uppercase text-[#9CA3AF] tracking-wider">
                  <th className="p-4 font-semibold">REGISTRATION NUMBER</th>
                  <th className="p-4 font-semibold">VEHICLE DETAILS</th>
                  <th className="p-4 font-semibold">CLASSIFICATION</th>
                  <th className="p-4 font-semibold text-right">CAPACITY</th>
                  <th className="p-4 font-semibold text-right">ODOMETER</th>
                  <th className="p-4 font-semibold text-right">ACQUISITION COST</th>
                  <th className="p-4 font-semibold text-center">STATUS</th>
                  {canEdit && <th className="p-4 font-semibold text-center">ACTIONS</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232326]">
                {filteredVehicles.map((v) => (
                  <tr key={v.registration_number} className="hover:bg-[#1C1C21]/60 transition-colors">
                    <td className="p-4 font-mono text-xs font-bold text-[#F3F4F6]">{v.registration_number}</td>
                    <td className="p-4">
                      <div className="text-xs font-semibold text-[#F3F4F6]">{v.name}</div>
                    </td>
                    <td className="p-4 text-xs text-[#9CA3AF] font-mono">{v.type}</td>
                    <td className="p-4 text-right font-mono text-xs text-[#F3F4F6]">
                      {v.max_load_capacity.toLocaleString()} kg
                    </td>
                    <td className="p-4 text-right font-mono text-xs text-[#F3F4F6]">
                      {v.odometer.toLocaleString()} km
                    </td>
                    <td className="p-4 text-right font-mono text-xs text-[#F3F4F6]">
                      <span className={isLight ? "text-slate-800 font-semibold" : "text-[#F3F4F6]"}>
                        ₹{v.acquisition_cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[10px] font-mono uppercase font-bold border ${
                        v.status === "Available"
                          ? "bg-emerald-950/20 text-emerald-400 border-emerald-900/40"
                          : v.status === "Active"
                          ? "bg-amber-950/20 text-amber-500 border-amber-900/40"
                          : v.status === "Maintenance"
                          ? "bg-red-950/20 text-red-400 border-red-900/40"
                          : "bg-gray-950/20 text-gray-400 border-gray-900/40"
                      }`}>
                        <span className={`w-1 h-1 rounded-full ${
                          v.status === "Available"
                            ? "bg-emerald-400"
                            : v.status === "Active"
                            ? "bg-[#F59E0B] animate-pulse"
                            : v.status === "Maintenance"
                            ? "bg-red-500"
                            : "bg-gray-500"
                        }`}></span>
                        {v.status}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenEditModal(v)}
                            className="p-1.5 rounded-[2px] bg-[#111114] border border-[#232326] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#4B5563]"
                            title="Edit Vehicle"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(v.registration_number)}
                            className="p-1.5 rounded-[2px] bg-[#1A0C0C]/40 border border-red-950/50 text-red-400 hover:text-red-300 hover:bg-red-950/30"
                            title="De-register"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0C]/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-[#151518] border border-[#232326] rounded-[2px] shadow-2xl relative flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-[#232326] flex items-center justify-between bg-[#111114]">
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#F3F4F6]">
                {editingVehicle ? `MODIFY VEHICLE: ${editingVehicle.registration_number}` : "REGISTER NEW ASSET"}
              </h2>
              <button 
                onClick={handleCloseModal}
                className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 flex-1">
              {formError && (
                <div className="p-3.5 rounded-[2px] border border-red-950/40 bg-[#1A0C0C]/40 text-red-400 text-xs flex items-center gap-2 font-mono">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    REGISTRATION NUMBER (UNIQUE ID)
                  </label>
                  <input
                    type="text"
                    value={regNumber}
                    onChange={(e) => setRegNumber(e.target.value)}
                    disabled={!!editingVehicle}
                    className="w-full px-3 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] disabled:opacity-50 focus:outline-none focus:border-[#4B5563]"
                    placeholder="E.G. MH-12-GQ-5432"
                    required
                  />
                </div>

                <div className="space-y-1.5 col-span-2">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    VEHICLE MODEL / NAME
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-sans text-xs text-[#F3F4F6] focus:outline-none focus:border-[#4B5563]"
                    placeholder="Volvo FM 420 Heavy"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    CLASSIFICATION
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] focus:outline-none"
                  >
                    <option value="Heavy Truck">HEAVY TRUCK</option>
                    <option value="Medium Truck">MEDIUM TRUCK</option>
                    <option value="Light Commercial">LIGHT COMMERCIAL</option>
                    <option value="Trailer">TRAILER</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    MAX LOAD CAPACITY (KG)
                  </label>
                  <input
                    type="number"
                    value={maxLoad}
                    onChange={(e) => setMaxLoad(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#4B5563]"
                    placeholder="25000"
                    min="0"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    ODOMETER (KM)
                  </label>
                  <input
                    type="number"
                    value={odometer}
                    onChange={(e) => setOdometer(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#4B5563]"
                    placeholder="12000"
                    min="0"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    ACQUISITION COST (₹)
                  </label>
                  <input
                    type="number"
                    value={acqCost}
                    onChange={(e) => setAcqCost(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#4B5563]"
                    placeholder="85000"
                    min="0"
                    required
                  />
                </div>

                <div className="space-y-1.5 col-span-2">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    OPERATIONAL STATUS
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0D0D10] border border-[#232326] rounded-[2px] font-mono text-xs text-[#F3F4F6] focus:outline-none"
                  >
                    <option value="Available">AVAILABLE</option>
                    <option value="Active">ACTIVE / ON TRIP</option>
                    <option value="Maintenance">MAINTENANCE</option>
                    <option value="Retired">RETIRED</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-[#232326] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-mono rounded-[2px] border border-[#232326] bg-[#111114] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1C1C21]"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-mono font-bold rounded-[2px] bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] disabled:opacity-50"
                >
                  {submitting ? "RECORDING..." : "COMMIT REGISTRATION"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
