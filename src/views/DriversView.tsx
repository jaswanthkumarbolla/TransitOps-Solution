import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Users, Search, Plus, Edit2, Trash2, X, AlertCircle, CheckCircle2, Mail } from "lucide-react";

interface DBDriver {
  id: string;
  name: string;
  license_number: string;
  license_category: string;
  license_expiry_date: string;
  contact_number: string;
  safety_score: number;
  status: string;
  created_at?: string;
}

export default function DriversView() {
  const { role, token } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const canEdit = role === "Fleet Manager" || role === "Safety Officer";

  const [drivers, setDrivers] = useState<DBDriver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Email sending states
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);
  const [sendingAllEmails, setSendingAllEmails] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<DBDriver | null>(null);

  // Form Fields
  const [name, setName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseCategory, setLicenseCategory] = useState("Heavy Transport");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [safetyScore, setSafetyScore] = useState("100");
  const [status, setStatus] = useState("Available");

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchDrivers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/drivers", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error("Failed to retrieve drivers list");
      }
      const data = await res.json();
      setDrivers(data);
    } catch (err: any) {
      setError(err.message || "Error fetching drivers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchDrivers();
    }
  }, [token]);

  const handleOpenAddModal = () => {
    setEditingDriver(null);
    setName("");
    setLicenseNumber("");
    setLicenseCategory("Heavy Transport");
    setLicenseExpiryDate("");
    setContactNumber("");
    setSafetyScore("100");
    setStatus("Available");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (d: DBDriver) => {
    setEditingDriver(d);
    setName(d.name);
    setLicenseNumber(d.license_number);
    setLicenseCategory(d.license_category);
    setLicenseExpiryDate(d.license_expiry_date);
    setContactNumber(d.contact_number);
    setSafetyScore(String(d.safety_score));
    setStatus(d.status);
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

    if (!name || !licenseNumber || !licenseCategory || !licenseExpiryDate || !contactNumber || !safetyScore || !status) {
      setFormError("All fields are required");
      setSubmitting(false);
      return;
    }

    const payload = {
      name,
      license_number: licenseNumber.trim(),
      license_category: licenseCategory,
      license_expiry_date: licenseExpiryDate,
      contact_number: contactNumber.trim(),
      safety_score: Number(safetyScore),
      status,
    };

    const url = editingDriver 
      ? `/api/drivers/${editingDriver.id}`
      : "/api/drivers";
    const method = editingDriver ? "PUT" : "POST";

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

      setSuccess(`Driver ${name} saved successfully.`);
      setTimeout(() => setSuccess(null), 4000);
      setIsModalOpen(false);
      fetchDrivers();
    } catch (err: any) {
      setFormError(err.message || "Failed to save driver");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, driverName: string) => {
    if (!window.confirm(`Are you sure you want to remove driver ${driverName}?`)) {
      return;
    }

    setError(null);
    try {
      const res = await fetch(`/api/drivers/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const responseData = await res.json();
      if (!res.ok) {
        throw new Error(responseData.error || "Removal failed");
      }

      setSuccess(`Driver ${driverName} removed.`);
      setTimeout(() => setSuccess(null), 4000);
      fetchDrivers();
    } catch (err: any) {
      setError(err.message || "Failed to delete driver");
    }
  };

  const handleSendExpiryEmail = async (driverId: string, driverName: string) => {
    setSendingEmailId(driverId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/drivers/${driverId}/send-expiry-email`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Email delivery failed");
      }
      setSuccess(`License renewal alert sent to ${driverName}! Recipient: ${data.recipient}`);
      setTimeout(() => setSuccess(null), 6000);
    } catch (err: any) {
      setError(err.message || "Email server communication failure");
    } finally {
      setSendingEmailId(null);
    }
  };

  const handleEmailAllExpired = async () => {
    if (!window.confirm("Send automated license renewal notices to all operators with expired credentials?")) {
      return;
    }
    setSendingAllEmails(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/drivers/send-expired-emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Broadcast delivery failed");
      }
      if (data.count === 0) {
        setSuccess("Compliance audit complete: No expired licenses found in the database.");
      } else {
        setSuccess(`Automated license alerts sent to ${data.count} operator(s): ${data.operators.join(", ")}`);
      }
      setTimeout(() => setSuccess(null), 8000);
    } catch (err: any) {
      setError(err.message || "Mass broadcast communication failure");
    } finally {
      setSendingAllEmails(false);
    }
  };

  // Search & Filter Logic
  const filteredDrivers = drivers.filter((d) => {
    const matchesSearch = 
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.license_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.contact_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.license_category.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || d.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  return (
    <div id="drivers-view" className="space-y-6">
      <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 transition-colors ${
        isLight ? "border-slate-200" : "border-[#232326]"
      }`}>
        <div>
          <h1 className={`text-3xl font-black tracking-tight font-[family:var(--font-display)] transition-colors ${
            isLight ? "text-slate-900" : "text-[#F3F4F6]"
          }`}>Driver Directory</h1>
          <p className={`text-xs tracking-wider uppercase font-mono mt-0.5 transition-colors ${
            isLight ? "text-slate-500" : "text-[#9CA3AF]"
          }`}>Manage operator profiles, licenses, and safety scores</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-colors ${
            isLight ? "bg-slate-50 border-slate-200" : "bg-[#1C1C21] border-[#232326]"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${canEdit ? "bg-[#F59E0B]" : "bg-[#4B5563]"}`}></span>
            <span className={`text-xs font-mono uppercase transition-colors ${isLight ? "text-slate-600" : "text-[#F3F4F6]"}`}>
              {canEdit ? "Compliance Read/Write" : "Read-Only Compliance"}
            </span>
          </div>
          {canEdit && (
            <>
              <button 
                onClick={handleEmailAllExpired}
                disabled={sendingAllEmails}
                className={`px-4 py-2 text-xs font-mono font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer ${
                  sendingAllEmails
                    ? "bg-red-950/40 text-red-400 border border-red-900/40 animate-pulse"
                    : "bg-red-700 hover:bg-red-800 text-white shadow-sm"
                }`}
                title="Trigger SMTP broadcast alert to all drivers whose commercial licenses have expired"
              >
                <Mail className={`w-4 h-4 ${sendingAllEmails ? "animate-spin" : ""}`} />
                {sendingAllEmails ? "SENDING ALERTS..." : "EMAIL ALL EXPIRED"}
              </button>
              <button 
                onClick={handleOpenAddModal}
                className="px-4 py-2 text-xs font-mono font-bold rounded-xl bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Plus className="w-4 h-4" />
                ADD OPERATOR
              </button>
            </>
          )}
        </div>
      </div>

      {/* Success / Error Alerts */}
      {success && (
        <div className={`p-3.5 rounded-xl border flex items-center gap-2 font-mono text-xs ${
          isLight ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-emerald-950/40 bg-[#0E1611]/40 text-emerald-400"
        }`}>
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className={`p-3.5 rounded-xl border flex items-center gap-2 font-mono text-xs ${
          isLight ? "border-red-200 bg-red-50 text-red-800" : "border-red-950/40 bg-[#1A0C0C]/40 text-red-400"
        }`}>
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className={`flex flex-col md:flex-row gap-3 items-center justify-between p-4 border rounded-xl transition-colors ${
        isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232326]"
      }`}>
        <div className="relative w-full md:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#4B5563]" />
          <input
            type="text"
            placeholder="Search driver, license#, phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
              isLight ? "bg-slate-50 border-slate-200 text-slate-800 focus:border-slate-400 focus:bg-white" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6] focus:border-[#4B5563]"
            }`}
          />
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
          <label className={`text-[10px] font-mono uppercase shrink-0 ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`px-3 py-1.5 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
              isLight ? "bg-slate-50 border-slate-200 text-slate-800" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6]"
            }`}
          >
            <option value="all">ALL OPERATORS</option>
            <option value="Available">AVAILABLE</option>
            <option value="Active">ACTIVE / ON TRIP</option>
            <option value="Off Duty">OFF DUTY</option>
            <option value="Suspended">SUSPENDED</option>
          </select>
        </div>
      </div>

      {/* Drivers Compliance Data Table */}
      {loading ? (
        <div className={`p-12 text-center border rounded-xl ${isLight ? "bg-white border-slate-200" : "bg-[#111114] border-[#232326]"}`}>
          <div className={`w-6 h-6 border-2 border-r-transparent border-l-transparent rounded-full animate-spin mx-auto mb-2 ${isLight ? "border-t-slate-800 border-b-slate-800" : "border-t-[#F3F4F6] border-b-[#F3F4F6]"}`}></div>
          <p className={`font-mono text-xs uppercase ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Querying Compliance Database...</p>
        </div>
      ) : filteredDrivers.length === 0 ? (
        <div className={`p-12 text-center border border-dashed rounded-xl ${isLight ? "bg-white border-slate-200" : "bg-[#111114] border-[#232326]"}`}>
          <p className={`font-mono text-xs uppercase ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>&gt; NO DRIVER COMPLIANCE RECORDS MATCH PARAMETERS</p>
        </div>
      ) : (
        <div className={`border rounded-xl overflow-hidden transition-all duration-300 shadow-sm ${
          isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#151518] border-[#232326]"
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b text-[10px] font-mono uppercase tracking-wider transition-colors ${
                  isLight ? "border-slate-200 bg-slate-50 text-slate-500" : "border-[#232326] bg-[#111114] text-[#9CA3AF]"
                }`}>
                  <th className="p-4 font-semibold">OPERATOR</th>
                  <th className="p-4 font-semibold">LICENSE METRICS</th>
                  <th className="p-4 font-semibold">CATEGORY</th>
                  <th className="p-4 font-semibold">EXPIRY DATE</th>
                  <th className="p-4 font-semibold">CONTACT PHONE</th>
                  <th className="p-4 font-semibold text-center">SAFETY SCORE</th>
                  <th className="p-4 font-semibold text-center">STATUS</th>
                  {canEdit && <th className="p-4 font-semibold text-center">ACTIONS</th>}
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? "divide-slate-200" : "divide-[#232326]"}`}>
                {filteredDrivers.map((d) => {
                  const isExpired = (() => {
                    if (!d.license_expiry_date) return false;
                    const expiry = new Date(d.license_expiry_date);
                    const nowBasis = new Date("2026-07-12");
                    return expiry < nowBasis;
                  })();

                  const isExpiringSoon = (() => {
                    if (!d.license_expiry_date) return false;
                    const expiry = new Date(d.license_expiry_date);
                    const nowBasis = new Date("2026-07-12");
                    const diffDays = Math.ceil((expiry.getTime() - nowBasis.getTime()) / (1000 * 60 * 60 * 24));
                    return diffDays >= 0 && diffDays < 90; // Less than 90 days warning but not yet expired
                  })();

                  return (
                    <tr key={d.id} className={`transition-colors ${isLight ? "hover:bg-slate-50/80" : "hover:bg-[#1C1C21]/60"}`}>
                      <td className="p-4">
                        <div className={`text-xs font-bold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{d.name}</div>
                        <div className={`text-[9px] font-mono uppercase tracking-wider ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>{d.id}</div>
                      </td>
                      <td className={`p-4 font-mono text-xs ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{d.license_number}</td>
                      <td className={`p-4 text-xs font-mono ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>{d.license_category}</td>
                      <td className="p-4 font-mono text-xs">
                        <span className={isExpired ? "text-red-500 font-black animate-pulse" : isExpiringSoon ? "text-amber-500 font-bold" : (isLight ? "text-slate-800" : "text-[#F3F4F6]")}>
                          {d.license_expiry_date}
                          {isExpired && <span className="text-[8px] border border-red-950 bg-red-950/20 text-red-500 px-1.5 py-0.5 rounded-[2px] ml-1.5 font-sans font-black">EXPIRED</span>}
                          {!isExpired && isExpiringSoon && <span className="text-[8px] border border-amber-950 bg-amber-950/20 text-amber-500 px-1.5 py-0.5 rounded-[2px] ml-1.5 font-sans font-medium">EXPIRING</span>}
                        </span>
                      </td>
                      <td className={`p-4 font-mono text-xs ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{d.contact_number}</td>
                      <td className="p-4 text-center">
                        <span className={`font-mono text-xs font-black tracking-tight px-2 py-0.5 rounded-lg ${
                          d.safety_score >= 90
                            ? isLight ? "bg-emerald-100 text-emerald-800" : "bg-emerald-950/20 text-emerald-400"
                            : d.safety_score >= 80
                            ? isLight ? "bg-amber-100 text-amber-800" : "bg-amber-950/20 text-amber-500"
                            : isLight ? "bg-red-100 text-red-800" : "bg-red-950/20 text-red-400"
                        }`}>
                          {d.safety_score}%
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-mono uppercase font-bold border ${
                          d.status === "Available"
                            ? isLight ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-emerald-950/20 text-emerald-400 border-emerald-900/40"
                            : d.status === "Active"
                            ? isLight ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-amber-950/20 text-amber-500 border-amber-900/40"
                            : d.status === "Suspended"
                            ? isLight ? "bg-red-50 text-red-700 border-red-200" : "bg-red-950/20 text-red-400 border-red-900/40"
                            : isLight ? "bg-slate-50 text-slate-700 border-slate-200" : "bg-gray-950/20 text-gray-400 border-gray-900/40"
                        }`}>
                          <span className={`w-1 h-1 rounded-full ${
                            d.status === "Available"
                              ? "bg-emerald-500"
                              : d.status === "Active"
                              ? "bg-[#F59E0B] animate-pulse"
                              : d.status === "Suspended"
                              ? "bg-red-500"
                              : "bg-gray-500"
                          }`}></span>
                          {d.status}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {isExpired && (
                              <button
                                onClick={() => handleSendExpiryEmail(d.id, d.name)}
                                disabled={sendingEmailId !== null}
                                className={`p-1.5 rounded-xl border font-bold transition-all flex items-center justify-center cursor-pointer ${
                                  sendingEmailId === d.id
                                    ? "bg-red-950/40 text-red-400 border border-red-900/40 animate-pulse"
                                    : "bg-red-900/20 border border-red-900/50 text-red-400 hover:bg-red-900/40 hover:text-red-300"
                                }`}
                                title="Send SMTP Expiry Alert Email"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenEditModal(d)}
                              className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
                                isLight 
                                  ? "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800 hover:border-slate-300" 
                                  : "bg-[#111114] border-[#232326] text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-[#4B5563]"
                              }`}
                              title="Edit Profile"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(d.id, d.name)}
                              className="p-1.5 rounded-xl bg-red-900/10 border border-red-900/30 text-red-500 hover:bg-red-900/20 cursor-pointer transition-colors"
                              title="Delete Driver"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className={`w-full max-w-lg border rounded-xl shadow-2xl relative flex flex-col max-h-[90vh] transition-colors duration-300 ${
            isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#151518] border-[#232326] text-white"
          }`}>
            <div className={`p-4 border-b flex items-center justify-between rounded-t-xl ${
              isLight ? "border-slate-100 bg-slate-50 text-slate-800" : "border-[#232326] bg-[#111114]"
            }`}>
              <h2 className={`text-sm font-mono font-bold uppercase tracking-wider ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>
                {editingDriver ? `MODIFY OPERATOR: ${editingDriver.name}` : "ADD NEW OPERATOR"}
              </h2>
              <button 
                onClick={handleCloseModal}
                className={`p-1 transition-colors ${isLight ? "text-slate-400 hover:text-slate-700" : "text-[#9CA3AF] hover:text-[#F3F4F6]"}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 flex-1 text-left">
              {formError && (
                <div className={`p-3.5 rounded-xl border flex items-center gap-2 font-mono text-xs ${
                  isLight ? "border-red-200 bg-red-50 text-red-800" : "border-red-950/40 bg-[#1A0C0C]/40 text-red-400"
                }`}>
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2">
                  <label className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                    FULL LEGAL NAME
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-xl font-sans text-xs focus:outline-none transition-colors ${
                      isLight ? "bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-slate-400" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6] focus:border-[#4B5563]"
                    }`}
                    placeholder="E.G. RAJESH KUMAR"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                    LICENSE NUMBER
                  </label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
                      isLight ? "bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-slate-400" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6] focus:border-[#4B5563]"
                    }`}
                    placeholder="DL-1234567890"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                    CLASSIFICATION / CATEGORY
                  </label>
                  <select
                    value={licenseCategory}
                    onChange={(e) => setLicenseCategory(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
                      isLight ? "bg-white border-slate-200 text-slate-800 focus:border-slate-400" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6]"
                    }`}
                  >
                    <option value="Heavy Transport">HEAVY TRANSPORT</option>
                    <option value="Medium Transport">MEDIUM TRANSPORT</option>
                    <option value="Light Commercial">LIGHT COMMERCIAL</option>
                    <option value="Passenger">PASSENGER CAR</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                    LICENSE EXPIRY DATE
                  </label>
                  <input
                    type="date"
                    value={licenseExpiryDate}
                    onChange={(e) => setLicenseExpiryDate(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
                      isLight ? "bg-white border-slate-200 text-slate-800 focus:border-slate-400" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6] focus:border-[#4B5563]"
                    }`}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                    CONTACT PHONE
                  </label>
                  <input
                    type="text"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
                      isLight ? "bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-slate-400" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6] focus:border-[#4B5563]"
                    }`}
                    placeholder="+91 98765 43210"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                    INITIAL COMPLIANCE SAFETY SCORE (%)
                  </label>
                  <input
                    type="number"
                    value={safetyScore}
                    onChange={(e) => setSafetyScore(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
                      isLight ? "bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-slate-400" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6] focus:border-[#4B5563]"
                    }`}
                    placeholder="100"
                    min="0"
                    max="100"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className={`text-[10px] font-mono uppercase tracking-wider ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                    ACTIVE DISPATCH STATUS
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-xl font-mono text-xs focus:outline-none transition-colors ${
                      isLight ? "bg-white border-slate-200 text-slate-800 focus:border-slate-400" : "bg-[#0D0D10] border-[#232326] text-[#F3F4F6]"
                    }`}
                  >
                    <option value="Available">AVAILABLE</option>
                    <option value="Active">ACTIVE / ON TRIP</option>
                    <option value="Off Duty">OFF DUTY</option>
                    <option value="Suspended">SUSPENDED</option>
                  </select>
                </div>
              </div>

              <div className={`pt-4 border-t flex items-center justify-end gap-2 ${isLight ? "border-slate-100" : "border-[#232326]"}`}>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className={`px-4 py-2 text-xs font-mono rounded-xl border transition-all cursor-pointer ${
                    isLight 
                      ? "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800" 
                      : "border border-[#232326] bg-[#111114] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1C1C21]"
                  }`}
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-mono font-bold rounded-xl bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  {submitting ? "RECORDING..." : "COMMIT COMPLIANCE"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
