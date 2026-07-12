import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { UserRole } from "../types";
import TransitOpsLogo from "./TransitOpsLogo";
import { 
  LayoutGrid, 
  Truck, 
  Users, 
  Navigation, 
  Wrench, 
  DollarSign, 
  BarChart3, 
  LogOut, 
  Clock, 
  User as UserIcon,
  HardHat,
  Sun,
  Moon
} from "lucide-react";

// Views
import DashboardView from "../views/DashboardView";
import VehiclesView from "../views/VehiclesView";
import DriversView from "../views/DriversView";
import TripsView from "../views/TripsView";
import MaintenanceView from "../views/MaintenanceView";
import ExpensesView from "../views/ExpensesView";
import AnalyticsView from "../views/AnalyticsView";

type ActiveTab = "dashboard" | "vehicles" | "drivers" | "trips" | "maintenance" | "expenses" | "analytics";

interface NavItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<any>;
}

export default function Layout() {
  const { user, role, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [timeStr, setTimeStr] = useState("");

  // Running clock for industrial/data-dense look
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toISOString().replace("T", " ").substring(0, 19) + " UTC");
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Filter links by role
  const getNavItems = (): NavItem[] => {
    const allItems: NavItem[] = [
      { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
      { id: "vehicles", label: "Vehicles", icon: Truck },
      { id: "drivers", label: "Drivers", icon: Users },
      { id: "trips", label: "Trips", icon: Navigation },
      { id: "maintenance", label: "Maintenance", icon: Wrench },
      { id: "expenses", label: "Expenses", icon: DollarSign },
      { id: "analytics", label: "Analytics", icon: BarChart3 },
    ];

    if (role === "Driver") {
      return allItems.filter(item => ["dashboard", "trips", "vehicles", "drivers"].includes(item.id));
    }

    if (role === "Financial Analyst") {
      const primary = allItems.filter(item => ["dashboard", "expenses", "analytics"].includes(item.id));
      const readOnly = allItems.filter(item => !["dashboard", "expenses", "analytics"].includes(item.id));
      return [...primary, ...readOnly];
    }

    if (role === "Safety Officer") {
      const primary = allItems.filter(item => ["dashboard", "drivers"].includes(item.id));
      const rest = allItems.filter(item => !["dashboard", "drivers"].includes(item.id));
      return [...primary, ...rest];
    }

    return allItems;
  };

  const navItems = getNavItems();

  const renderActiveView = () => {
    switch (activeTab) {
      case "dashboard":
        return <DashboardView />;
      case "vehicles":
        return <VehiclesView />;
      case "drivers":
        return <DriversView />;
      case "trips":
        return <TripsView />;
      case "maintenance":
        return <MaintenanceView />;
      case "expenses":
        return <ExpensesView />;
      case "analytics":
        return <AnalyticsView />;
      default:
        return <DashboardView />;
    }
  };

  const isLight = theme === "light";

  return (
    <div className={`flex min-h-screen transition-colors duration-300 font-sans antialiased ${
      isLight ? "bg-slate-100 text-slate-900" : "bg-[#000000] text-[#F3F4F6]"
    }`}>
      {/* Sidebar */}
      <aside className={`w-64 flex flex-col shrink-0 transition-all duration-300 ${
        isLight 
          ? "bg-[#0f172a] text-white border-r border-[#1e293b] shadow-[5px_0_25px_rgba(0,0,0,0.15)]" 
          : "bg-[#000000] text-[#E2E8F0] border-r border-[#111115] shadow-[5px_0_30px_rgba(0,0,0,0.8)]"
      }`}>
        <div className={`p-6 border-b transition-colors duration-300 ${isLight ? "border-[#1e293b]" : "border-[#111115]"}`}>
          <div className="flex items-center gap-3">
            <div>
              <TransitOpsLogo className="w-8 h-8 shrink-0" />
            </div>
            <div>
              <span className="font-[family:var(--font-display)] font-black tracking-tight text-lg block text-white">
                TRANSIT<span className="text-amber-400">OPS</span>
              </span>
              <span className={`text-[10px] tracking-widest font-mono uppercase block ${
                isLight ? "text-slate-400" : "text-[#9CA3AF]"
              }`}>
                Fleet Management
              </span>
            </div>
          </div>
        </div>

        {/* Sidebar Nav */}
        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 font-mono ${
                  isLight
                    ? isActive
                      ? "bg-white/10 text-white border-l-4 border-amber-400 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] font-bold scale-[1.02] shadow-md"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                    : isActive
                      ? "bg-white/5 text-white border-l-4 border-[#F59E0B] shadow-[inset_0_1px_1px_rgba(255,255,255,0.03)] font-bold scale-[1.02] shadow-md"
                      : "text-slate-500 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 ${
                  isActive 
                    ? (isLight ? "text-amber-400" : "text-[#F59E0B]") 
                    : (isLight ? "text-slate-400" : "text-slate-500")
                }`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className={`p-4 border-t transition-colors duration-300 space-y-3 ${
          isLight ? "border-[#1e293b] bg-[#0c1322]" : "border-[#111115] bg-[#050508]"
        }`}>
          <div className="flex items-start gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
              isLight ? "bg-slate-800 border-[#1e293b]" : "bg-[#121620] border-zinc-900"
            }`}>
              <HardHat className="w-4.5 h-4.5 text-slate-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate text-white">{user?.email}</p>
              <p className={`text-[10px] font-mono uppercase tracking-wider truncate ${
                isLight ? "text-slate-400" : "text-slate-500"
              }`}>
                {role}
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-mono font-medium rounded-xl border transition-all border-red-950 bg-red-950/20 text-red-400 hover:bg-red-900/30 hover:text-red-300"
          >
            <LogOut className="w-3.5 h-3.5" />
            DISCONNECT
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className={`h-16 flex items-center justify-between px-8 shrink-0 transition-all duration-300 ${
          isLight 
            ? "bg-[#0f172a] text-white border-b border-[#1e293b] shadow-md" 
            : "bg-[#000000] text-[#E2E8F0] border-b border-[#111115] shadow-lg"
        }`}>
          <div className="flex items-center gap-4">
            <h1 className="text-base font-bold tracking-tight">
              Dispatch Control Center
            </h1>
          </div>

          <div className="flex items-center gap-6">
            {/* Elegant Theme Switch */}
            <div className="flex items-center gap-2">
              <span className={`text-xs font-mono uppercase tracking-wider ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>Theme:</span>
              <button
                onClick={toggleTheme}
                className="relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-200 focus:outline-none bg-black/40 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)] p-0.5 cursor-pointer border border-white/5"
              >
                <span className="sr-only">Toggle Theme</span>
                <span
                  className={`${
                    isLight ? "translate-x-5 bg-amber-400" : "translate-x-0 bg-indigo-500"
                  } pointer-events-none flex h-5 w-5 items-center justify-center rounded-full shadow-md transition duration-200 ease-in-out transform`}
                >
                  {isLight ? (
                    <Sun className="h-3 w-3 text-zinc-950 stroke-[2.5]" />
                  ) : (
                    <Moon className="h-3 w-3 text-white stroke-[2.5]" />
                  )}
                </span>
              </button>
            </div>

            <div className={`h-4 w-px ${isLight ? "bg-slate-850" : "bg-zinc-800"}`}></div>

            <div className={`flex items-center gap-2 text-xs font-mono ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`}>
              <Clock className={`w-3.5 h-3.5 ${isLight ? "text-slate-400" : "text-[#9CA3AF]"}`} />
              <span>{timeStr}</span>
            </div>
          </div>
        </header>

        {/* Dynamic Screen Content */}
        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            {renderActiveView()}
          </div>
        </main>
      </div>
    </div>
  );
}
