import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { 
  BarChart3, ShieldX, Download, AlertCircle, TrendingUp, 
  Fuel, DollarSign, PieChart, Activity, HelpCircle, Check, ArrowUpRight 
} from "lucide-react";

interface FleetMetrics {
  total_vehicles: number;
  available_vehicles: number;
  on_trip_vehicles: number;
  in_shop_vehicles: number;
  retired_vehicles: number;
  utilization_rate: number;
  total_revenue: number;
  total_fuel_cost: number;
  total_maintenance_cost: number;
  total_other_cost: number;
  total_operational_cost: number;
}

interface VehicleAnalytics {
  registration_number: string;
  name: string;
  type: string;
  acquisition_cost: number;
  status: string;
  total_trips: number;
  total_revenue: number;
  total_distance: number;
  total_fuel_liters: number;
  fuel_cost: number;
  maintenance_cost: number;
  other_expenses_cost: number;
  fuel_efficiency: number;
  operational_cost: number;
  total_all_expenses: number;
  roi: number;
}

interface AnalyticsData {
  fleet: FleetMetrics;
  vehicles: VehicleAnalytics[];
}

export default function AnalyticsView() {
  const { role, token } = useAuth();
  const { theme } = useTheme();
  const isLight = theme === "light";

  // Strict check: Drivers cannot view analytics reports
  if (role === "Driver") {
    return (
      <div className={`p-8 rounded-lg text-center space-y-3 border ${
        isLight ? "bg-white border-red-200" : "bg-[#151518] border-red-950/40"
      }`}>
        <ShieldX className="mx-auto h-12 w-12 text-red-500" />
        <h3 className="text-lg font-semibold text-red-500">Access Denied</h3>
        <p className={`text-sm max-w-md mx-auto ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
          As a Driver, you do not have permission to view performance reports or analytics.
        </p>
      </div>
    );
  }

  const isFinance = role === "Financial Analyst";

  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Hover state for interactive SVG charts
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [hoveredChart, setHoveredChart] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reports/analytics", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to compile analytics metrics");
      const result = await res.json();
      setData(result);
    } catch (err: any) {
      setError(err.message || "Failed to contact reporting server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAnalytics();
    }
  }, [token]);

  // Export full ledger analysis to standard CSV download
  const handleExportCSV = () => {
    if (!data || data.vehicles.length === 0) return;

    // CSV Headers
    const headers = [
      "Registration Number",
      "Vehicle Name",
      "Type",
      "Acquisition Cost (₹)",
      "Status",
      "Total Completed Trips",
      "Total Distance (km)",
      "Total Revenue (₹)",
      "Fuel Volume (L)",
      "Fuel Costs (₹)",
      "Maintenance Costs (₹)",
      "Other Expenses (₹)",
      "Operational Costs (₹)",
      "Total Costs (₹)",
      "Fuel Efficiency (km/L)",
      "ROI (%)"
    ];

    // CSV Rows
    const rows = data.vehicles.map((v) => [
      v.registration_number,
      v.name,
      v.type,
      v.acquisition_cost,
      v.status,
      v.total_trips,
      v.total_distance,
      v.total_revenue,
      v.total_fuel_liters,
      v.fuel_cost,
      v.maintenance_cost,
      v.other_expenses_cost,
      v.operational_cost,
      v.total_all_expenses,
      v.fuel_efficiency,
      `${v.roi}%`
    ]);

    // Build string
    const csvContent = 
      "data:text/csv;charset=utf-8," + 
      [headers.join(","), ...rows.map(e => e.map(val => `"${val}"`).join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `fleet_analytics_report_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link); // Required for FF
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#F59E0B]"></div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-red-950/20 border border-red-900/60 rounded-lg text-center space-y-3">
        <AlertCircle className="mx-auto h-12 w-12 text-red-400" />
        <h3 className="text-base font-semibold text-red-200">Failed to Retrieve Reporting Insights</h3>
        <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">{error || "Ensure backend ledger databases are online."}</p>
        <button onClick={fetchAnalytics} className="px-4 py-2 rounded bg-zinc-900 hover:bg-zinc-800 text-xs font-mono font-bold text-[#F3F4F6] border border-zinc-800">
          RETRY COMPILING
        </button>
      </div>
    );
  }

  const { fleet, vehicles: vehicleList } = data;

  return (
    <div id="analytics-view" className="space-y-6">

      {/* HEADER SECTION */}
      <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4 ${
        isLight ? "border-slate-200" : "border-[#2A2A30]"
      }`}>
        <div>
          <h1 className={`text-2xl font-bold tracking-tight ${
            isLight ? "text-slate-800" : "text-[#F3F4F6]"
          }`}>Reports & Analytics</h1>
          <p className={`text-sm ${
            isLight ? "text-slate-500" : "text-[#9CA3AF]"
          }`}>Fuel Efficiency, Fleet Utilization, and Vehicle ROI analytics</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded border ${
            isLight ? "bg-slate-100 border-slate-200" : "bg-[#1C1C21] border-[#2A2A30]"
          }`}>
            <span className={`w-2 h-2 rounded-full ${isFinance ? "bg-[#10B981]" : "bg-blue-500"}`}></span>
            <span className={`text-xs font-mono uppercase ${
              isLight ? "text-slate-700" : "text-[#F3F4F6]"
            }`}>
              {role} {isFinance ? "(Financial Analyst)" : "(Viewer)"}
            </span>
          </div>
          <button 
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded bg-[#F59E0B] text-[#0A0A0C] hover:bg-[#D97706] transition-colors font-mono"
          >
            <Download className="w-3.5 h-3.5" /> EXPORT CSV
          </button>
        </div>
      </div>

      {/* FLEET PERFORMANCE METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Utilization Rate */}
        <div className={`p-4 rounded-lg border space-y-1 ${
          isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
        }`}>
          <div className={`flex items-center justify-between ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
            <span className="text-xs font-mono uppercase">Fleet Utilization</span>
            <Activity className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <div className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{fleet.utilization_rate}%</div>
          <p className={`text-[10px] font-mono leading-relaxed ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>
            {fleet.on_trip_vehicles} of {fleet.total_vehicles - fleet.retired_vehicles} operational trucks en route
          </p>
        </div>

        {/* Total Financial Revenue */}
        <div className={`p-4 rounded-lg border space-y-1 ${
          isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
        }`}>
          <div className={`flex items-center justify-between ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
            <span className="text-xs font-mono uppercase">Gross Revenue</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>₹{fleet.total_revenue.toLocaleString()}</div>
          <p className="text-[10px] text-emerald-500 font-mono leading-relaxed flex items-center gap-1">
            <ArrowUpRight className="h-3 w-3" /> Ledger inflow closed
          </p>
        </div>

        {/* Total Operational Outflow */}
        <div className={`p-4 rounded-lg border space-y-1 ${
          isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
        }`}>
          <div className={`flex items-center justify-between ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
            <span className="text-xs font-mono uppercase">OpEx (Fuel + Maint)</span>
            <DollarSign className="h-4 w-4 text-red-400" />
          </div>
          <div className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>₹{fleet.total_operational_cost.toLocaleString()}</div>
          <p className={`text-[10px] font-mono leading-relaxed ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>
            Fuel: ₹{fleet.total_fuel_cost.toLocaleString()} | Maint: ₹{fleet.total_maintenance_cost.toLocaleString()}
          </p>
        </div>

        {/* Overall Profit Margin */}
        {(() => {
          const profit = fleet.total_revenue - (fleet.total_operational_cost + fleet.total_other_cost);
          const margin = fleet.total_revenue > 0 ? (profit / fleet.total_revenue) * 100 : 0;
          return (
            <div className={`p-4 rounded-lg border space-y-1 ${
              isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
            }`}>
              <div className={`flex items-center justify-between ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>
                <span className="text-xs font-mono uppercase">Est Net Margin</span>
                <PieChart className="h-4 w-4 text-blue-400" />
              </div>
              <div className={`text-2xl font-bold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{margin.toFixed(1)}%</div>
              <p className={`text-[10px] font-mono leading-relaxed ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>
                Profit: ₹{profit.toLocaleString()} (Excluding asset dep.)
              </p>
            </div>
          );
        })()}
      </div>

      {/* INTERACTIVE DATA VISUALIZATIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* CHART 1: FUEL EFFICIENCY COMPARISON */}
        <div className={`p-5 rounded-lg border space-y-4 ${
          isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
        }`}>
          <div>
            <h3 className={`text-sm font-semibold flex items-center gap-2 ${
              isLight ? "text-slate-800" : "text-[#F3F4F6]"
            }`}>
              <Fuel className="h-4 w-4 text-[#F59E0B]" /> Fuel Efficiency Comparison (km / Liter)
            </h3>
            <p className={`text-xs ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Distance-to-liter ratios across active fleet vehicles</p>
          </div>

          <div className={`h-64 flex items-end justify-between gap-2 pt-6 border-b px-2 relative ${
            isLight ? "border-slate-200" : "border-[#232329]"
          }`}>
            {/* Grid lines */}
            <div className="absolute inset-x-0 bottom-0 top-6 flex flex-col justify-between pointer-events-none opacity-20">
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
            </div>

            {/* Trend line removed */}

            {vehicleList.map((veh, idx) => {
              // Scale calculation (Max benchmark 12 km/L)
              const maxL = 12;
              const val = veh.fuel_efficiency || 0;
              const heightPct = Math.min((val / maxL) * 100, 100);

              const isHovered = hoveredChart === "fuel" && hoveredIndex === idx;

              return (
                <div 
                  key={veh.registration_number} 
                  className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer relative z-10"
                  onMouseEnter={() => {
                    setHoveredChart("fuel");
                    setHoveredIndex(idx);
                  }}
                  onMouseLeave={() => {
                    setHoveredChart(null);
                    setHoveredIndex(null);
                  }}
                >
                  {/* Tooltip */}
                  {isHovered && (
                    <div className={`absolute bottom-full mb-2 border p-2.5 rounded shadow-xl text-[10px] font-mono z-10 w-28 text-center animate-in fade-in slide-in-from-bottom-1 duration-100 ${
                      isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#0A0A0C] border-[#3E3E47] text-[#F3F4F6]"
                    }`}>
                      <strong>{veh.name}</strong>
                      <div className="text-amber-500 mt-1 font-bold">{val} km/L</div>
                      <div className={`text-[9px] ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>{veh.total_distance} km total</div>
                    </div>
                  )}

                  {/* Bar */}
                  <div 
                    style={{ height: `${heightPct || 4}%` }}
                    className={`w-6 sm:w-8 max-w-[24px] min-w-[12px] rounded-t transition-all duration-300 ${
                      isHovered 
                        ? "bg-[#F59E0B]" 
                        : isLight 
                          ? "bg-amber-500/30 group-hover:bg-amber-500/60" 
                          : "bg-amber-500/40 group-hover:bg-amber-500/70"
                    }`}
                  />
                  
                  {/* Small label */}
                  <span className={`text-[9px] font-mono truncate max-w-[50px] mt-2 block ${
                    isLight ? "text-slate-500" : "text-[#9CA3AF]"
                  }`}>
                    {veh.name.split("-")[1] || veh.name}
                  </span>
                </div>
              );
            })}
          </div>
          <div className={`flex justify-between items-center text-[10px] font-mono ${
            isLight ? "text-slate-500" : "text-[#9CA3AF]"
          }`}>
            <span>Low (Heavy Cargo)</span>
            <span>Optimal (8+ km/L)</span>
          </div>
        </div>

        {/* CHART 2: VEHICLE RETURN ON INVESTMENT (ROI %) */}
        <div className={`p-5 rounded-lg border space-y-4 ${
          isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
        }`}>
          <div>
            <h3 className={`text-sm font-semibold flex items-center gap-2 ${
              isLight ? "text-slate-800" : "text-[#F3F4F6]"
            }`}>
              <TrendingUp className="h-4 w-4 text-emerald-400" /> Vehicle Return On Investment (ROI %)
            </h3>
            <p className={`text-xs ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Formula: [ (Revenue - (Fuel + Maint)) / Acquisition Cost ]</p>
          </div>

          <div className={`h-64 flex items-end justify-between gap-2 pt-6 border-b px-2 relative ${
            isLight ? "border-slate-200" : "border-[#232329]"
          }`}>
            {/* Grid lines */}
            <div className="absolute inset-x-0 bottom-0 top-6 flex flex-col justify-between pointer-events-none opacity-20">
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
              <div className={`border-b w-full ${isLight ? "border-slate-300" : "border-[#232329]"}`} />
            </div>

            {/* Trend line removed */}

            {vehicleList.map((veh, idx) => {
              // Scale calculation (Max benchmark 15% return)
              const maxROI = 15;
              const val = veh.roi || 0;
              // Handle negative ROI safely
              const heightPct = Math.max(Math.min((val / maxROI) * 100, 100), 0);

              const isHovered = hoveredChart === "roi" && hoveredIndex === idx;

              return (
                <div 
                  key={veh.registration_number} 
                  className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer relative z-10"
                  onMouseEnter={() => {
                    setHoveredChart("roi");
                    setHoveredIndex(idx);
                  }}
                  onMouseLeave={() => {
                    setHoveredChart(null);
                    setHoveredIndex(null);
                  }}
                >
                  {/* Tooltip */}
                  {isHovered && (
                    <div className={`absolute bottom-full mb-2 border p-2.5 rounded shadow-xl text-[10px] font-mono z-10 w-28 text-center animate-in fade-in slide-in-from-bottom-1 duration-100 ${
                      isLight ? "bg-white border-slate-200 text-slate-800" : "bg-[#0A0A0C] border-[#3E3E47] text-[#F3F4F6]"
                    }`}>
                      <strong>{veh.name}</strong>
                      <div className="text-emerald-500 mt-1 font-bold">{val}% ROI</div>
                      <div className={`text-[9px] ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Rev: ₹{veh.total_revenue}</div>
                    </div>
                  )}

                  {/* Bar */}
                  <div 
                    style={{ height: `${heightPct || 3}%` }}
                    className={`w-6 sm:w-8 max-w-[24px] min-w-[12px] rounded-t transition-all duration-300 ${
                      isHovered 
                        ? "bg-[#10B981]" 
                        : isLight 
                          ? "bg-emerald-500/30 group-hover:bg-emerald-500/60" 
                          : "bg-emerald-500/30 group-hover:bg-emerald-500/60"
                    }`}
                  />
                  
                  {/* Label */}
                  <span className={`text-[9px] font-mono truncate max-w-[50px] mt-2 block ${
                    isLight ? "text-slate-500" : "text-[#9CA3AF]"
                  }`}>
                    {veh.name.split("-")[1] || veh.name}
                  </span>
                </div>
              );
            })}
          </div>
          <div className={`flex justify-between items-center text-[10px] font-mono ${
            isLight ? "text-slate-500" : "text-[#9CA3AF]"
          }`}>
            <span>0% (New / Inactive)</span>
            <span>High Return (10%+)</span>
          </div>
        </div>

      </div>

      {/* SECTION 3: DETAILED VEHICLE FINANCIAL AUDIT LEDGER */}
      <div className={`p-5 rounded-lg border space-y-4 ${
        isLight ? "bg-white border-slate-200" : "bg-[#151518] border-[#232329]"
      }`}>
        <div>
          <h3 className={`text-sm font-semibold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>Individual Vehicle Profit & Efficiency Audit</h3>
          <p className={`text-xs ${isLight ? "text-slate-500" : "text-[#9CA3AF]"}`}>Full ledger breakdown of operations, maintenance, fuel efficiency, and ROI ratios</p>
        </div>

        <div className={`overflow-x-auto rounded border ${isLight ? "border-slate-200" : "border-[#232329]"}`}>
          <table className="w-full text-left text-xs font-mono">
            <thead className={`border-b text-xs font-mono uppercase ${
              isLight ? "bg-slate-50 border-slate-200 text-slate-500" : "bg-[#0A0A0C] border-[#232329] text-[#9CA3AF]"
            }`}>
              <tr>
                <th className="p-3">VEHICLE</th>
                <th className="p-3">STATUS</th>
                <th className="p-3 text-center">TRIPS</th>
                <th className="p-3 text-right">REVENUE</th>
                <th className="p-3 text-right">FUEL OUT</th>
                <th className="p-3 text-right">MAINT OUT</th>
                <th className="p-3 text-right font-semibold">TOTAL OPEX</th>
                <th className="p-3 text-right text-amber-500">EFFICIENCY</th>
                <th className="p-3 text-right text-emerald-500">ROI %</th>
              </tr>
            </thead>
            <tbody className={`divide-y text-xs ${
              isLight ? "divide-slate-200 text-slate-700 bg-white" : "divide-[#232329] text-[#E5E7EB]"
            }`}>
              {vehicleList.map((v) => (
                <tr key={v.registration_number} className={`transition-colors ${
                  isLight ? "hover:bg-slate-50" : "hover:bg-[#1E1E24]/20"
                }`}>
                  <td className="p-3">
                    <span className={`font-sans font-semibold block ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>{v.name}</span>
                    <span className={`text-[9px] ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>{v.registration_number}</span>
                  </td>
                  <td className="p-3 text-[10px]">
                    <span className={`px-2 py-0.5 rounded-full border text-[9px] uppercase ${
                      v.status === "Available" 
                        ? isLight ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-emerald-950/40 text-emerald-400 border-emerald-900/40" 
                        : v.status === "On Trip" 
                        ? isLight ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-amber-950/40 text-amber-400 border-amber-900/40" 
                        : isLight ? "bg-red-50 text-red-700 border-red-200" : "bg-red-950/40 text-red-400 border-red-900/40"
                    }`}>
                      {v.status}
                    </span>
                  </td>
                  <td className={`p-3 text-center font-semibold ${isLight ? "text-slate-600" : "text-zinc-300"}`}>{v.total_trips}</td>
                  <td className={`p-3 text-right font-semibold ${isLight ? "text-slate-800" : "text-[#F3F4F6]"}`}>₹{v.total_revenue.toLocaleString()}</td>
                  <td className={`p-3 text-right ${isLight ? "text-slate-500" : "text-zinc-400"}`}>₹{v.fuel_cost.toLocaleString()}</td>
                  <td className={`p-3 text-right ${isLight ? "text-slate-500" : "text-zinc-400"}`}>₹{v.maintenance_cost.toLocaleString()}</td>
                  <td className={`p-3 text-right font-semibold ${isLight ? "text-red-600" : "text-red-300"}`}>₹{v.operational_cost.toLocaleString()}</td>
                  <td className="p-3 text-right font-bold text-amber-500">{v.fuel_efficiency} km/L</td>
                  <td className={`p-3 text-right font-bold ${isLight ? "text-emerald-600" : "text-emerald-400"}`}>{v.roi}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
