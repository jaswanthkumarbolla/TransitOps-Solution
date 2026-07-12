import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { 
  Wrench, Search, Plus, Edit2, Trash2, X, AlertCircle, 
  CheckCircle2, Calendar, DollarSign, ShieldX, Clock, ShieldCheck
} from "lucide-react";

interface DBMaintenanceLog {
  id: string;
  vehicle_id: string;
  description: string;
  cost: number;
  start_date: string;
  end_date: string | null;
  status: "Active" | "Completed";
  created_at?: string;
  vehicle_name?: string;
}

interface DBVehicle {
  registration_number: string;
  name: string;
  type: string;
  status: string;
  odometer: number;
}

export default function MaintenanceView() {
  const { role, token } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === "light";
  
  // Strict check: Drivers have no permission to view/manage maintenance
  if (role === "Driver") {
    return (
      <div className={`p-8 rounded-lg text-center space-y-3 border ${
        isLight ? "bg-white border-red-200" : "bg-[#151518] border-red-950/40"
      }`}>
        <ShieldX className="mx-auto h-12 w-12 text-red-500" />
        <h3 className="text-lg font-semibold text-red-500">Access Denied</h3>
        <p className={`text-sm max-w-md mx-auto ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
          As a Driver, you do not have permission to view or manage vehicle maintenance logs.
        </p>
      </div>
    );
  }

  const canEdit = role === "Fleet Manager";

  const [logs, setLogs] = useState<DBMaintenanceLog[]>([]);
  const [vehicles, setVehicles] = useState<DBVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<DBMaintenanceLog | null>(null);

  // Form Fields
  const [vehicleId, setVehicleId] = useState("");
  const [description, setDescription] = useState("");
  const [cost, setCost] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [ticketStatus, setTicketStatus] = useState<"Active" | "Completed">("Active");

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/maintenance_logs", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to retrieve maintenance logs");
      const data = await res.json();
      setLogs(data);
    } catch (err: any) {
      setError(err.message || "Failed to load maintenance records");
    }
  };

  const fetchVehicles = async () => {
    try {
      const res = await fetch("/api/vehicles", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setVehicles(data);
      }
    } catch (err) {
      console.error("Failed to load vehicles checklist:", err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    await Promise.all([fetchLogs(), fetchVehicles()]);
    setLoading(false);
  };

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  const handleOpenAddModal = () => {
    setEditingLog(null);
    setVehicleId("");
    setDescription("");
    setCost("");
    setStartDate(new Date().toISOString().split("T")[0]);
    setEndDate("");
    setTicketStatus("Active");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (log: DBMaintenanceLog) => {
    setEditingLog(log);
    setVehicleId(log.vehicle_id);
    setDescription(log.description);
    setCost(String(log.cost));
    setStartDate(log.start_date);
    setEndDate(log.end_date || "");
    setTicketStatus(log.status);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!vehicleId || !description.trim() || cost === "" || !startDate) {
      setFormError("All required fields must be supplied.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingLog ? `/api/maintenance_logs/${editingLog.id}` : "/api/maintenance_logs";
      const method = editingLog ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          vehicle_id: vehicleId,
          description: description.trim(),
          cost: Number(cost),
          start_date: startDate,
          end_date: endDate || null,
          status: ticketStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save maintenance ticket");
      }

      setSuccess(
        editingLog 
          ? `Service record ${editingLog.id} updated successfully.` 
          : "New maintenance record logged. Vehicle status automatically updated to 'In Shop'."
      );
      setIsModalOpen(false);
      await loadData();
      setTimeout(() => setSuccess(null), 5000);
    } catch (err: any) {
      setFormError(err.message || "Failed to submit maintenance log");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickComplete = async (log: DBMaintenanceLog) => {
    if (!confirm(`Are you sure you want to mark maintenance ${log.id} as completed? This automatically releases the vehicle to "Available" status.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/maintenance_logs/${log.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: "Completed",
          end_date: new Date().toISOString().split("T")[0]
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to complete log");
      }

      setSuccess(`Maintenance ${log.id} completed. Vehicle released.`);
      await loadData();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setError(err.message || "Failed to complete maintenance");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this maintenance record? If active, the associated vehicle status will reset to Available.")) {
      return;
    }
    try {
      const res = await fetch(`/api/maintenance_logs/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete record");
      
      setSuccess("Maintenance log deleted successfully.");
      await loadData();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message || "Failed to delete log");
    }
  };

  // Filter and Search calculation
  const filteredLogs = logs.filter((log) => {
    const statusMatches = statusFilter === "all" || log.status === statusFilter;
    
    const query = searchQuery.toLowerCase();
    const textMatches = 
      log.id.toLowerCase().includes(query) ||
      log.description.toLowerCase().includes(query) ||
      (log.vehicle_name || "").toLowerCase().includes(query) ||
      log.vehicle_id.toLowerCase().includes(query);

    return statusMatches && textMatches;
  });

  return (
    <div id="maintenance-view" className="space-y-6">
      
      {/* HEADER SECTION */}
      <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 ${
        isLight ? "border-slate-200" : "border-[#2A2A30]"
      }`}>
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${
            isLight ? "text-slate-800" : "text-[#F3F4F6]"
          }`}>Maintenance Log</h1>
          <p className={`text-sm ${
            isLight ? "text-slate-500" : "text-[#9CA3AF]"
          }`}>Record repairs, handle scheduled inspections, and track garage servicing</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded border ${
            isLight ? "bg-slate-100 border-slate-200" : "bg-[#1C1C21] border-[#2A2A30]"
          }`}>
            <span className={`w-2 h-2 rounded-full ${canEdit ? "bg-[#10B981]" : "bg-blue-500"}`}></span>
            <span className={`text-xs font-mono uppercase ${
              isLight ? "text-slate-700" : "text-[#F3F4F6]"
            }`}>
              {role} {canEdit ? "(Service Admin)" : "(Read-Only)"}
            </span>
          </div>
          {canEdit && (
            <button 
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-colors font-mono"
            >
              <Plus className="h-4 w-4" /> CREATE SERVICE LOG
            </button>
          )}
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {error && (
        <div className={`flex items-center gap-3 p-4 rounded-md border text-sm ${
          isLight ? "bg-red-50 border-red-200 text-red-800" : "bg-red-950/40 border-red-900/60 text-red-200"
        }`}>
          <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className={`ml-auto ${isLight ? "text-red-500 hover:text-red-700" : "text-red-400 hover:text-red-200"}`}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className={`flex items-center gap-3 p-4 rounded-md border text-sm ${
          isLight ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-emerald-950/40 border-emerald-900/60 text-emerald-200"
        }`}>
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
          <span>{success}</span>
        </div>
      )}

      {/* SEARCH AND FILTERS */}
      <div className={`flex flex-col md:flex-row gap-3 p-4 rounded-lg border ${
        isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
      }`}>
        <div className="relative flex-1">
          <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${
            isLight ? "text-slate-400" : "text-[#9CA3AF]"
          }`} />
          <input
            type="text"
            placeholder="Search by log ID, vehicle name, or fault description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full border rounded-md pl-10 pr-4 py-2 text-sm outline-none transition-all ${
              isLight 
                ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-400 focus:bg-white placeholder-slate-400" 
                : "bg-[#0A0A0C] border-[#232329] focus:border-[#F59E0B] text-[#F3F4F6] placeholder-[#9CA3AF]"
            }`}
          />
        </div>
        <div className="flex gap-2 shrink-0">
          {["all", "Active", "Completed"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded font-mono border uppercase transition-all ${
                statusFilter === st
                  ? "bg-[#F59E0B] text-[#0A0A0C] border-[#F59E0B]"
                  : isLight
                    ? "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    : "bg-[#0A0A0C] text-[#9CA3AF] border-[#232329] hover:bg-[#151518]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* MAINTENANCE CARDS / LIST */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F59E0B]"></div>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className={`p-16 rounded-lg border border-dashed text-center space-y-3 ${
          isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
        }`}>
          <Wrench className="mx-auto h-12 w-12 text-[#9CA3AF] opacity-40" />
          <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>No Service Logs Found</h3>
          <p className={`text-sm max-w-md mx-auto ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
            All vehicles are in premium working order. Open a service ticket if a vehicle requires tuning or garage inspections.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLogs.map((log) => {
            const isActive = log.status === "Active";
            return (
              <div 
                key={log.id} 
                className={`p-5 rounded-lg border flex flex-col justify-between hover:border-[#3E3E47] transition-all relative ${
                  isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
                } ${
                  isActive ? "ring-1 ring-red-500/20" : ""
                }`}
              >
                <div>
                  {/* Title and Status Badge */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <span className={`text-xs font-mono font-bold uppercase block ${
                        isLight ? "text-slate-400" : "text-[#9CA3AF]"
                      }`}>
                        TICKET: {log.id}
                      </span>
                      <h3 className={`text-sm font-semibold mt-1 ${
                        isLight ? "text-slate-800" : "text-[#F3F4F6]"
                      }`}>
                        {log.vehicle_name || log.vehicle_id}
                      </h3>
                      <span className={`text-[10px] font-mono block ${
                        isLight ? "text-slate-500" : "text-[#9CA3AF]"
                      }`}>Reg: {log.vehicle_id}</span>
                    </div>
                    <span 
                      className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-full border uppercase ${
                        isActive 
                          ? isLight ? "bg-red-50 text-red-700 border-red-200" : "bg-red-950/40 text-red-400 border-red-900/60" 
                          : isLight ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-emerald-950/40 text-emerald-400 border-emerald-900/60"
                      }`}
                    >
                      {isActive ? "In Shop" : "Completed"}
                    </span>
                  </div>

                  {/* Fault / Service Description */}
                  <div className={`p-3 rounded border text-xs mb-4 min-h-[60px] leading-relaxed ${
                    isLight 
                      ? "bg-slate-50 border-slate-100 text-slate-700" 
                      : "bg-[#0A0A0C]/50 border-[#232329]/60 text-[#E5E7EB]"
                  }`}>
                    {log.description}
                  </div>

                  {/* Pricing and Dates */}
                  <div className={`grid grid-cols-2 gap-3 text-xs font-mono mb-4 border-b pb-3 ${
                    isLight ? "border-slate-100" : "border-[#232329]"
                  }`}>
                    <div className="flex items-center gap-1.5">
                      <DollarSign className="h-4 w-4 text-emerald-500" />
                      <div>
                        <span className={`text-[10px] block leading-none uppercase ${
                          isLight ? "text-slate-400" : "text-[#9CA3AF]"
                        }`}>Cost</span>
                        <strong className={isLight ? "text-slate-800" : "text-[#F3F4F6]"}>₹{log.cost}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-[#F59E0B]" />
                      <div>
                        <span className={`text-[10px] block leading-none uppercase ${
                          isLight ? "text-slate-400" : "text-[#9CA3AF]"
                        }`}>Service Window</span>
                        <span className={`text-[10px] ${
                          isLight ? "text-slate-600" : "text-[#E5E7EB]"
                        }`}>
                          {log.start_date} {log.end_date ? `to ${log.end_date}` : "(Ongoing)"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CRUD Controls */}
                {canEdit && (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {isActive && (
                      <button
                        onClick={() => handleQuickComplete(log)}
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-emerald-600/10 text-emerald-600 border border-emerald-200 hover:bg-emerald-600/20 dark:bg-emerald-900/60 dark:text-emerald-300 dark:border-emerald-700/40 dark:hover:bg-emerald-800 transition-all font-mono"
                      >
                        <ShieldCheck className="h-3 w-3" /> MARK COMPLETE
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenEditModal(log)}
                      className="flex items-center gap-1 px-2 py-1 text-xs font-bold rounded bg-zinc-100 text-zinc-700 border border-zinc-200 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800 dark:hover:bg-zinc-850 transition-all font-mono"
                    >
                      <Edit2 className="h-3 w-3" /> EDIT
                    </button>
                    <button
                      onClick={() => handleDelete(log.id)}
                      className="flex items-center gap-1 px-2 py-1 text-xs font-bold rounded bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/40 dark:hover:bg-red-900 dark:hover:text-white transition-all font-mono"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* FORM MODAL (ADD / EDIT) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className={`border rounded-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
            isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#2C2C35]"
          }`}>
            <div className={`flex items-center justify-between border-b p-4 ${
              isLight ? "bg-slate-50 border-slate-200" : "bg-[#0A0A0C] border-[#232329]"
            }`}>
              <h2 className={`text-sm font-bold tracking-wider font-mono uppercase ${
                isLight ? "text-slate-800" : "text-[#F3F4F6]"
              }`}>
                {editingLog ? "Edit Maintenance Ticket" : "Log Maintenance Work"}
              </h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className={`p-1 rounded transition-colors ${
                  isLight ? "text-slate-500 hover:text-slate-800 hover:bg-slate-200" : "text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1E1E24]"
                }`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className={`p-3 text-xs border rounded flex gap-2 ${
                  isLight ? "bg-red-50 border-red-200 text-red-800" : "bg-red-950/50 border-red-900/60 rounded text-red-200"
                }`}>
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Vehicle Selection */}
              <div className="space-y-1.5">
                <label className={`text-xs font-mono block uppercase ${
                  isLight ? "text-slate-500" : "text-[#9CA3AF]"
                }`}>Select Vehicle *</label>
                <select
                  required
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className={`w-full border rounded px-2.5 py-2 text-sm outline-none transition-all ${
                    isLight 
                      ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-400" 
                      : "bg-[#0A0A0C] border-[#232329] focus:border-[#F59E0B] text-[#F3F4F6]"
                  }`}
                >
                  <option value="">-- Choose Vehicle --</option>
                  {vehicles.map((v) => (
                    <option key={v.registration_number} value={v.registration_number}>
                      {v.name} ({v.registration_number}) - current: {v.status}
                    </option>
                  ))}
                </select>
                <p className={`text-[10px] font-mono leading-none ${
                  isLight ? "text-slate-400" : "text-[#9CA3AF]"
                }`}>
                  Setting ticket to 'Active' locks the vehicle to 'In Shop' state immediately.
                </p>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className={`text-xs font-mono block uppercase ${
                  isLight ? "text-slate-500" : "text-[#9CA3AF]"
                }`}>Description / Fault *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Regular 50,000 km engine service, replacing oil filters and fuel pump gasket."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={`w-full border rounded px-3 py-2 text-sm outline-none resize-none leading-normal transition-all ${
                    isLight 
                      ? "bg-slate-50 border-slate-200 text-slate-800 placeholder-slate-400 focus:border-slate-400" 
                      : "bg-[#0A0A0C] border-[#232329] focus:border-[#F59E0B] text-[#F3F4F6] placeholder-[#9CA3AF]"
                  }`}
                />
              </div>

              {/* Cost & Start Date */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className={`text-xs font-mono block uppercase ${
                    isLight ? "text-slate-500" : "text-[#9CA3AF]"
                  }`}>Cost (₹) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="e.g. 750"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    className={`w-full border rounded px-3 py-2 text-sm outline-none font-mono transition-all ${
                      isLight 
                        ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-400" 
                        : "bg-[#0A0A0C] border-[#232329] focus:border-[#F59E0B] text-[#F3F4F6]"
                    }`}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className={`text-xs font-mono block uppercase ${
                    isLight ? "text-slate-500" : "text-[#9CA3AF]"
                  }`}>Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={`w-full border rounded px-3 py-2 text-sm outline-none font-mono transition-all ${
                      isLight 
                        ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-400" 
                        : "bg-[#0A0A0C] border-[#232329] focus:border-[#F59E0B] text-[#F3F4F6]"
                    }`}
                  />
                </div>
              </div>

              {/* End Date & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className={`text-xs font-mono block uppercase ${
                    isLight ? "text-slate-500" : "text-[#9CA3AF]"
                  }`}>End Date (optional)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={`w-full border rounded px-3 py-2 text-sm outline-none font-mono transition-all ${
                      isLight 
                        ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-400" 
                        : "bg-[#0A0A0C] border-[#232329] focus:border-[#F59E0B] text-[#F3F4F6]"
                    }`}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className={`text-xs font-mono block uppercase ${
                    isLight ? "text-slate-500" : "text-[#9CA3AF]"
                  }`}>Ticket Status *</label>
                  <select
                    value={ticketStatus}
                    onChange={(e) => setTicketStatus(e.target.value as any)}
                    className={`w-full border rounded px-2.5 py-2 text-sm outline-none transition-all ${
                      isLight 
                        ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-400" 
                        : "bg-[#0A0A0C] border-[#232329] focus:border-[#F59E0B] text-[#F3F4F6]"
                    }`}
                  >
                    <option value="Active">Active (In Shop)</option>
                    <option value="Completed">Completed (Available)</option>
                  </select>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className={`flex gap-2 justify-end border-t pt-4 mt-2 ${
                isLight ? "border-slate-200" : "border-[#232329]"
              }`}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={`px-4 py-2 text-xs font-bold rounded border transition-all font-mono ${
                    isLight 
                      ? "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100" 
                      : "border-[#232329] text-[#9CA3AF] hover:bg-[#1C1C21]"
                  }`}
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-bold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-all font-mono"
                >
                  {submitting ? "SAVING..." : editingLog ? "SAVE CHANGES" : "ADD TO LOG"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
