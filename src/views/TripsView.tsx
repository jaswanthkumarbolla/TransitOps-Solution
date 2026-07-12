import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { 
  Navigation, Search, Plus, Play, CheckCircle2, XCircle, 
  Trash2, FileText, AlertCircle, Check, Info, Calendar, 
  MapPin, ShieldAlert, ArrowRight, DollarSign, Weight, Compass 
} from "lucide-react";

interface DBTrip {
  id: string;
  source: string;
  destination: string;
  vehicle_id: string;
  driver_id: string;
  cargo_weight: number;
  planned_distance: number;
  revenue: number | null;
  fuel_consumed: number | null;
  odometer_end: number | null;
  status: "Draft" | "Dispatched" | "Completed" | "Cancelled";
  dispatched_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  vehicle_name?: string;
  vehicle_type?: string;
  driver_name?: string;
  driver_contact?: string;
}

interface DBVehicle {
  registration_number: string;
  name: string;
  type: string;
  max_load_capacity: number;
  odometer: number;
  status: string;
}

interface DBDriver {
  id: string;
  name: string;
  license_number: string;
  status: string;
}

export default function TripsView() {
  const { role, token } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const canDispatch = role === "Fleet Manager" || role === "Driver";

  const [trips, setTrips] = useState<DBTrip[]>([]);
  const [vehicles, setVehicles] = useState<DBVehicle[]>([]);
  const [drivers, setDrivers] = useState<DBDriver[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Create / Dispatch Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Trip Form fields
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [cargoWeight, setCargoWeight] = useState("");
  const [plannedDistance, setPlannedDistance] = useState("");
  const [revenue, setRevenue] = useState("");
  const [tripStatus, setTripStatus] = useState<"Draft" | "Dispatched">("Draft");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Completion Modal
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [completingTrip, setCompletingTrip] = useState<DBTrip | null>(null);
  const [odometerEnd, setOdometerEnd] = useState("");
  const [fuelConsumed, setFuelConsumed] = useState("");
  const [completeError, setCompleteError] = useState<string | null>(null);

  const fetchTrips = async () => {
    try {
      const res = await fetch("/api/trips", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to retrieve trips");
      const data = await res.json();
      setTrips(data);
    } catch (err: any) {
      setError(err.message || "Failed to load trips list");
    }
  };

  const fetchAssets = async () => {
    try {
      const [vRes, dRes] = await Promise.all([
        fetch("/api/vehicles", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/drivers", { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (vRes.ok) setVehicles(await vRes.json());
      if (dRes.ok) setDrivers(await dRes.json());
    } catch (err) {
      console.error("Failed to fetch assets for dropdowns:", err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    await Promise.all([fetchTrips(), fetchAssets()]);
    setLoading(false);
  };

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  // Selected vehicle metadata for weight capacity warning
  const selectedVehicle = vehicles.find(v => v.registration_number === selectedVehicleId);
  const capacityExceeded = selectedVehicle && cargoWeight && Number(cargoWeight) > selectedVehicle.max_load_capacity;

  const handleOpenAddModal = () => {
    setSource("");
    setDestination("");
    setSelectedVehicleId("");
    setSelectedDriverId("");
    setCargoWeight("");
    setPlannedDistance("");
    setRevenue("");
    setTripStatus("Draft");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!source.trim() || !destination.trim() || !selectedVehicleId || !selectedDriverId || !cargoWeight || !plannedDistance) {
      setFormError("All required fields must be filled out.");
      return;
    }

    if (capacityExceeded) {
      setFormError(`Cargo weight (${cargoWeight} kg) exceeds maximum payload limit of selected vehicle (${selectedVehicle.max_load_capacity} kg).`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/trips", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          source: source.trim(),
          destination: destination.trim(),
          vehicle_id: selectedVehicleId,
          driver_id: selectedDriverId,
          cargo_weight: Number(cargoWeight),
          planned_distance: Number(plannedDistance),
          revenue: revenue ? Number(revenue) : null,
          status: tripStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create trip dispatch");
      }

      setSuccess(`Trip dispatch successfully saved as ${tripStatus}!`);
      setIsModalOpen(false);
      await loadData();
      
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setFormError(err.message || "Failed to submit trip");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDispatchDraft = async (trip: DBTrip) => {
    // Before dispatching, double check if vehicle and driver are still available
    const v = vehicles.find(veh => veh.registration_number === trip.vehicle_id);
    const d = drivers.find(drv => drv.id === trip.driver_id);

    if (v?.status !== "Available") {
      setError(`Cannot dispatch. Selected vehicle ${trip.vehicle_id} is currently ${v?.status || "unavailable"}.`);
      return;
    }
    if (d?.status !== "Available") {
      setError(`Cannot dispatch. Selected driver ${trip.driver_name} is currently ${d?.status || "unavailable"}.`);
      return;
    }

    if (!confirm(`Are you sure you want to DISPATCH trip ${trip.id}? This locks the vehicle and driver as active.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: "Dispatched" }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to dispatch trip");
      }
      setSuccess(`Trip ${trip.id} dispatched!`);
      await loadData();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setError(err.message || "Dispatch failed");
    }
  };

  const handleOpenCompleteModal = (trip: DBTrip) => {
    setCompletingTrip(trip);
    setOdometerEnd("");
    setFuelConsumed("");
    setCompleteError(null);
    setIsCompleteModalOpen(true);
  };

  const handleCompleteTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingTrip) return;
    setCompleteError(null);

    const vehicleRef = vehicles.find(v => v.registration_number === completingTrip.vehicle_id);
    const minOdo = vehicleRef ? vehicleRef.odometer : 0;

    if (!odometerEnd.trim()) {
      setCompleteError("Odometer end reading is required to complete the trip.");
      return;
    }

    if (Number(odometerEnd) < minOdo) {
      setCompleteError(`New odometer reading must be greater than or equal to the current odometer: ${minOdo} km.`);
      return;
    }

    try {
      const res = await fetch(`/api/trips/${completingTrip.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: "Completed",
          odometer_end: Number(odometerEnd),
          fuel_consumed: fuelConsumed ? Number(fuelConsumed) : null
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to complete trip");
      }

      setSuccess(`Trip ${completingTrip.id} completed successfully. Vehicle odometer updated.`);
      setIsCompleteModalOpen(false);
      setCompletingTrip(null);
      await loadData();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setCompleteError(err.message || "Failed to complete trip");
    }
  };

  const handleCancelTrip = async (trip: DBTrip) => {
    if (!confirm(`Are you sure you want to CANCEL trip ${trip.id}? This releases the vehicle and driver back to available.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/trips/${trip.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: "Cancelled" }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to cancel trip");
      }
      setSuccess(`Trip ${trip.id} cancelled.`);
      await loadData();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err: any) {
      setError(err.message || "Failed to cancel trip");
    }
  };

  const handleDeleteTrip = async (id: string) => {
    if (!confirm("Are you sure you want to delete this trip draft? This action is irreversible.")) {
      return;
    }
    try {
      const res = await fetch(`/api/trips/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete trip record");
      setSuccess("Trip deleted successfully.");
      await loadData();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message || "Failed to delete trip");
    }
  };

  // Filter & Search calculation
  const filteredTrips = trips.filter(trip => {
    const statusMatches = statusFilter === "all" || trip.status === statusFilter;
    
    const query = searchQuery.toLowerCase();
    const textMatches = 
      trip.id.toLowerCase().includes(query) ||
      trip.source.toLowerCase().includes(query) ||
      trip.destination.toLowerCase().includes(query) ||
      (trip.vehicle_name || "").toLowerCase().includes(query) ||
      (trip.vehicle_id || "").toLowerCase().includes(query) ||
      (trip.driver_name || "").toLowerCase().includes(query);

    return statusMatches && textMatches;
  });

  return (
    <div id="trips-view" className="space-y-6">
      
      {/* HEADER SECTION */}
      <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 ${isLight ? "border-slate-200" : "border-[#2A2A30]"}`}>
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>Trip Dispatches</h1>
          <p className={`text-sm ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Plan cargo weights, coordinate drivers, and dispatch active routes</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#1C1C21] border border-[#2A2A30]">
            <span className={`w-2 h-2 rounded-full ${canDispatch ? "bg-[#10B981]" : "bg-blue-500"}`}></span>
            <span className="text-xs font-mono uppercase text-[#F3F4F6]">
              {role} {canDispatch ? "(Dispatch Active)" : "(Read-Only)"}
            </span>
          </div>
          {canDispatch && (
            <button 
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-colors font-mono"
            >
              <Plus className="h-4 w-4" /> CREATE TRIP
            </button>
          )}
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {error && (
        <div className="flex items-center gap-3 p-4 rounded-md bg-red-950/40 border border-red-900/60 text-red-200 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-200">
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-3 p-4 rounded-md bg-emerald-950/40 border border-emerald-900/60 text-emerald-200 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          <span>{success}</span>
        </div>
      )}

      {/* SEARCH AND FILTERS */}
      <div className="flex flex-col md:flex-row gap-3 bg-[#151518] p-4 rounded-lg border border-[#232329]">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
          <input
            type="text"
            placeholder="Search city, driver, vehicle, or dispatch ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded-md pl-10 pr-4 py-2 text-sm text-[#F3F4F6] placeholder-[#9CA3AF] outline-none"
          />
        </div>
        <div className="flex gap-2 shrink-0">
          {["all", "Draft", "Dispatched", "Completed", "Cancelled"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded font-mono border uppercase transition-all ${
                statusFilter === st
                  ? "bg-[#F59E0B] text-[#0A0A0C] border-[#F59E0B]"
                  : "bg-[#0A0A0C] text-[#9CA3AF] border-[#232329] hover:bg-[#151518]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* TRIP DIRECTORY LISTINGS */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F59E0B]"></div>
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="p-16 rounded-lg bg-[#151518] border border-[#232329] border-dashed text-center space-y-3">
          <Navigation className="mx-auto h-12 w-12 text-[#9CA3AF] opacity-40" />
          <h3 className="text-base font-semibold text-[#F3F4F6]">No Trip Dispatches Found</h3>
          <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
            Create a new dispatch record, or change your status filters to explore historic deliveries.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredTrips.map((trip) => {
            const isDraft = trip.status === "Draft";
            const isDispatched = trip.status === "Dispatched";
            const isCompleted = trip.status === "Completed";
            const isCancelled = trip.status === "Cancelled";

            // Status Badge Classes
            let statusBadge = "bg-blue-950/50 text-blue-300 border-blue-900/60";
            if (isDraft) statusBadge = "bg-zinc-950/50 text-zinc-300 border-zinc-800";
            if (isDispatched) statusBadge = "bg-amber-950/50 text-amber-300 border-amber-900/60";
            if (isCompleted) statusBadge = "bg-emerald-950/50 text-emerald-300 border-emerald-900/60";
            if (isCancelled) statusBadge = "bg-red-950/50 text-red-300 border-red-900/60";

            return (
              <div 
                key={trip.id}
                id={`trip-card-${trip.id}`} 
                className={`p-5 rounded-lg border bg-[#151518] flex flex-col justify-between hover:border-[#3E3E47] transition-all relative ${
                  isDispatched ? "ring-1 ring-[#F59E0B]/30" : ""
                }`}
              >
                {/* Upper row: ID and Status */}
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <span className="text-xs font-mono font-bold tracking-wider text-[#9CA3AF] block uppercase">
                      ID: {trip.id}
                    </span>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-sm font-semibold text-[#F3F4F6]">{trip.source}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#F59E0B]" />
                      <span className="text-sm font-semibold text-[#F3F4F6]">{trip.destination}</span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 text-xs font-mono font-bold rounded-full border uppercase ${statusBadge}`}>
                    {trip.status}
                  </span>
                </div>

                {/* Logistics details */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0A0A0C]/50 p-3 rounded border border-[#232329]/60 text-xs font-mono mb-4">
                  <div>
                    <span className="text-[#9CA3AF] block text-[10px] uppercase">Vehicle</span>
                    <span className="text-[#F3F4F6] font-semibold truncate block">
                      {trip.vehicle_name || trip.vehicle_id}
                    </span>
                    <span className="text-[#9CA3AF] text-[9px] block">({trip.vehicle_id})</span>
                  </div>
                  <div>
                    <span className="text-[#9CA3AF] block text-[10px] uppercase">Driver</span>
                    <span className="text-[#F3F4F6] font-semibold truncate block">
                      {trip.driver_name || "Unassigned"}
                    </span>
                    <span className="text-[#9CA3AF] text-[9px] block">{trip.driver_contact || "No Contact"}</span>
                  </div>
                  <div>
                    <span className="text-[#9CA3AF] block text-[10px] uppercase">Distance</span>
                    <span className="text-[#F3F4F6] font-semibold block">{trip.planned_distance} km</span>
                  </div>
                  <div>
                    <span className="text-[#9CA3AF] block text-[10px] uppercase">Cargo load</span>
                    <span className="text-[#F3F4F6] font-semibold block">{trip.cargo_weight} kg</span>
                  </div>
                </div>

                {/* Additional metrics line: Odometer, Fuel and Revenue */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs border-t border-[#232329] pt-3 text-[#9CA3AF] font-mono mb-4">
                  {trip.revenue && (
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Revenue: <strong className={isLight ? "text-slate-800" : "text-[#F3F4F6]"}>₹{trip.revenue}</strong></span>
                    </div>
                  )}
                  {trip.fuel_consumed && (
                    <div className="flex items-center gap-1">
                      <Compass className="h-3.5 w-3.5 text-amber-500" />
                      <span>Fuel: <strong className="text-[#F3F4F6]">{trip.fuel_consumed} L</strong></span>
                    </div>
                  )}
                  {trip.odometer_end && (
                    <div className="flex items-center gap-1">
                      <Info className="h-3.5 w-3.5 text-blue-400" />
                      <span>End Odo: <strong className="text-[#F3F4F6]">{trip.odometer_end} km</strong></span>
                    </div>
                  )}
                  {trip.dispatched_at && (
                    <div className="flex items-center gap-1 ml-auto text-[10px]">
                      <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                      <span>Sent: {new Date(trip.dispatched_at).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                {/* Trip Manager Controls */}
                {canDispatch && (
                  <div className="flex items-center justify-end gap-2 border-t border-[#232329]/60 pt-3">
                    {isDraft && (
                      <>
                        <button
                          onClick={() => handleDispatchDraft(trip)}
                          className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded bg-[#10B981] text-[#0A0A0C] hover:bg-[#059669] transition-all font-mono"
                        >
                          <Play className="h-3 w-3 fill-current" /> DISPATCH
                        </button>
                        <button
                          onClick={() => handleDeleteTrip(trip.id)}
                          className="flex items-center gap-1 px-2 py-1 text-xs font-bold rounded bg-red-950/50 text-red-400 border border-red-900/40 hover:bg-red-900 hover:text-white transition-all font-mono"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    {isDispatched && (
                      <>
                        <button
                          onClick={() => handleOpenCompleteModal(trip)}
                          className="flex items-center gap-1 px-3 py-1 text-xs font-bold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-all font-mono"
                        >
                          <CheckCircle2 className="h-3 w-3" /> COMPLETE TRIP
                        </button>
                        <button
                          onClick={() => handleCancelTrip(trip)}
                          className="flex items-center gap-1 px-3 py-1 text-xs font-bold rounded bg-zinc-900 text-zinc-400 border border-zinc-800 hover:bg-zinc-800 transition-all font-mono"
                        >
                          <XCircle className="h-3 w-3" /> CANCEL
                        </button>
                      </>
                    )}

                    {(isCompleted || isCancelled) && (
                      <div className="flex items-center gap-1.5 text-[#9CA3AF] text-[11px] font-mono">
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Closed Dispatch</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / DISPATCH MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#151518] border border-[#2C2C35] rounded-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#232329] p-4 bg-[#0A0A0C]">
              <h2 className="text-lg font-bold text-[#F3F4F6] tracking-tight">Create Trip Dispatch</h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-[#9CA3AF] hover:text-[#F3F4F6] p-1 rounded hover:bg-[#1E1E24]"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTrip} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 text-xs bg-red-950/50 border border-red-900/60 rounded text-red-200 flex gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Source and Destination */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Source City *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chicago, IL"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Destination *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dallas, TX"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none"
                  />
                </div>
              </div>

              {/* Vehicle Picker & Driver Picker */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Vehicle *</label>
                  <select
                    required
                    value={selectedVehicleId}
                    onChange={(e) => {
                      setSelectedVehicleId(e.target.value);
                      // Pre-fill a standard distance guess or weight capacity advice if needed
                    }}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-2.5 py-2 text-sm text-[#F3F4F6] outline-none"
                  >
                    <option value="">-- Choose Vehicle --</option>
                    {vehicles.map((v) => {
                      const isUnavail = v.status !== "Available";
                      return (
                        <option 
                          key={v.registration_number} 
                          value={v.registration_number}
                          disabled={isUnavail && tripStatus === "Dispatched"}
                        >
                          {v.name} ({v.registration_number}) - {v.status}
                        </option>
                      );
                    })}
                  </select>
                  {selectedVehicle && (
                    <span className="text-[10px] font-mono text-[#9CA3AF] block">
                      Max Payload Limit: {selectedVehicle.max_load_capacity} kg
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Driver *</label>
                  <select
                    required
                    value={selectedDriverId}
                    onChange={(e) => setSelectedDriverId(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-2.5 py-2 text-sm text-[#F3F4F6] outline-none"
                  >
                    <option value="">-- Choose Driver --</option>
                    {drivers.map((d) => {
                      const isUnavail = d.status !== "Available";
                      return (
                        <option 
                          key={d.id} 
                          value={d.id}
                          disabled={isUnavail && tripStatus === "Dispatched"}
                        >
                          {d.name} ({d.license_number}) - {d.status}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Cargo Load & Planned Distance */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5 col-span-1">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Cargo Weight (kg)*</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 8500"
                    value={cargoWeight}
                    onChange={(e) => setCargoWeight(e.target.value)}
                    className={`w-full bg-[#0A0A0C] border focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none ${
                      capacityExceeded ? "border-red-500 bg-red-950/20" : "border-[#232329]"
                    }`}
                  />
                  {capacityExceeded && (
                    <span className="text-[9px] font-mono text-red-400 block font-bold">
                      EXCEEDS CAPACITY!
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 col-span-1">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Distance (km)*</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 450"
                    value={plannedDistance}
                    onChange={(e) => setPlannedDistance(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none"
                  />
                </div>

                <div className="space-y-1.5 col-span-1">
                  <label className="text-xs font-mono text-[#9CA3AF] block uppercase">Revenue (₹)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 1500"
                    value={revenue}
                    onChange={(e) => setRevenue(e.target.value)}
                    className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none"
                  />
                </div>
              </div>

              {/* Status Radio Choice */}
              <div className="p-3 bg-[#0A0A0C] border border-[#232329] rounded-lg">
                <span className="text-xs font-mono text-[#9CA3AF] block mb-2 uppercase">Initial Status</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTripStatus("Draft")}
                    className={`p-2.5 rounded text-xs font-mono font-bold border transition-all ${
                      tripStatus === "Draft"
                        ? "bg-[#1E1E24] text-[#F3F4F6] border-[#3E3E47]"
                        : "bg-transparent text-[#9CA3AF] border-transparent hover:bg-[#0A0A0C]/50"
                    }`}
                  >
                    SAVE AS DRAFT (Draft)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTripStatus("Dispatched");
                      // Clear non-available vehicle choice if selecting immediate dispatch
                      if (selectedVehicle && selectedVehicle.status !== "Available") {
                        setSelectedVehicleId("");
                      }
                      if (drivers.find(d => d.id === selectedDriverId)?.status !== "Available") {
                        setSelectedDriverId("");
                      }
                    }}
                    className={`p-2.5 rounded text-xs font-mono font-bold border transition-all ${
                      tripStatus === "Dispatched"
                        ? "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30"
                        : "bg-transparent text-[#9CA3AF] border-transparent hover:bg-[#0A0A0C]/50"
                    }`}
                  >
                    DISPATCH NOW (Active)
                  </button>
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex gap-2 justify-end border-t border-[#232329] pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold rounded border border-[#232329] text-[#9CA3AF] hover:bg-[#1C1C21] transition-all font-mono"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={submitting || !!capacityExceeded}
                  className="px-5 py-2 text-xs font-bold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-all font-mono disabled:opacity-40"
                >
                  {submitting ? "SUBMITTING..." : tripStatus === "Dispatched" ? "DISPATCH DISK LOAD" : "SAVE TRIP"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TRIP COMPLETION MODAL */}
      {isCompleteModalOpen && completingTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-[#151518] border border-[#2C2C35] rounded-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#232329] p-4 bg-[#0A0A0C]">
              <h2 className="text-sm font-bold text-[#F3F4F6] tracking-wider uppercase font-mono">
                Log Trip Completion
              </h2>
              <button 
                onClick={() => {
                  setIsCompleteModalOpen(false);
                  setCompletingTrip(null);
                }}
                className="text-[#9CA3AF] hover:text-[#F3F4F6] p-1 rounded"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCompleteTrip} className="p-5 space-y-4">
              {completeError && (
                <div className="p-3 text-xs bg-red-950/50 border border-red-900/60 rounded text-red-200 flex gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>{completeError}</span>
                </div>
              )}

              <div className="p-3 bg-[#0A0A0C] border border-[#232329]/60 rounded text-xs space-y-1 font-mono">
                <span className="text-[#9CA3AF] block text-[10px] uppercase">Active Dispatch Summary</span>
                <div>Trip ID: <span className="text-[#F3F4F6]">{completingTrip.id}</span></div>
                <div>Vehicle: <span className="text-[#F3F4F6]">{completingTrip.vehicle_name}</span></div>
                <div>Driver: <span className="text-[#F3F4F6]">{completingTrip.driver_name}</span></div>
                <div>Planned Distance: <span className="text-[#F3F4F6]">{completingTrip.planned_distance} km</span></div>
                <div>
                  Current Vehicle Odo:{" "}
                  <strong className="text-[#F59E0B]">
                    {vehicles.find(v => v.registration_number === completingTrip.vehicle_id)?.odometer || 0} km
                  </strong>
                </div>
              </div>

              {/* End Odometer Reading */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-[#9CA3AF] block uppercase">
                  Odometer End Reading (km) *
                </label>
                <input
                  type="number"
                  required
                  min={vehicles.find(v => v.registration_number === completingTrip.vehicle_id)?.odometer || 1}
                  placeholder={`e.g. ${(vehicles.find(v => v.registration_number === completingTrip.vehicle_id)?.odometer || 0) + completingTrip.planned_distance}`}
                  value={odometerEnd}
                  onChange={(e) => setOdometerEnd(e.target.value)}
                  className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                />
              </div>

              {/* Fuel Consumed during trip */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono text-[#9CA3AF] block uppercase">
                  Actual Fuel Consumed (Liters)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="e.g. 120"
                  value={fuelConsumed}
                  onChange={(e) => setFuelConsumed(e.target.value)}
                  className="w-full bg-[#0A0A0C] border border-[#232329] focus:border-[#F59E0B] rounded px-3 py-2 text-sm text-[#F3F4F6] outline-none font-mono"
                />
                <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                  Logging the actual fuel consumed automatically spawns a corresponding financial fuel record in the ledger.
                </p>
              </div>

              {/* Modal Buttons */}
              <div className="flex gap-2 justify-end border-t border-[#232329] pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCompleteModalOpen(false);
                    setCompletingTrip(null);
                  }}
                  className="px-4 py-2 text-xs font-bold rounded border border-[#232329] text-[#9CA3AF] hover:bg-[#1C1C21] transition-all font-mono"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold rounded bg-[#10B981] text-[#0A0A0C] hover:bg-[#059669] transition-all font-mono"
                >
                  COMPLETE & SAVE LEDGER
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
