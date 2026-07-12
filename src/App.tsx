import React, { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import TransitOpsLogo from "./components/TransitOpsLogo";
import { Lock, Mail, Server, RefreshCw, HardHat, Check, AlertCircle, Eye, EyeOff } from "lucide-react";

function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [seedLoading, setSeedLoading] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState<string[] | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Quick select helper
  const handleQuickSelect = (selectedEmail: string) => {
    setEmail(selectedEmail);
    setPassword("Demo@1234");
    setError(null);
  };

  // Seed DB handler
  const handleSeedDB = async () => {
    setSeedLoading(true);
    setError(null);
    setSeedSuccess(null);
    try {
      const response = await fetch("/api/dev/seed", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setSeedSuccess(data.log);
      } else {
        setError(data.error || "Seeding failed. Verify server log.");
      }
    } catch (err: any) {
      setError(`Failed to connect to backend seed route: ${err.message}`);
    } finally {
      setSeedLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please specify email and password");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to authenticate. Verify credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-black text-[#F3F4F6] relative overflow-hidden font-sans antialiased">
      
      {/* Left side: Immersive Logistics Background & Branding */}
      <div className="hidden md:flex md:w-1/2 lg:w-7/12 relative flex-col justify-between p-12 overflow-hidden border-r border-zinc-900">
        {/* Background Image of automated smart logistics hub */}
        <div 
          className="absolute inset-0 bg-cover bg-center scale-105 filter brightness-75 saturate-[0.85] transition-all duration-700"
          style={{ 
            backgroundImage: `url('https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1250&q=80')` 
          }}
        />
        {/* Deep dark & amber industrial tech gradient wash */}
        <div className="absolute inset-0 bg-gradient-to-br from-black/95 via-black/70 to-transparent" />
        
        {/* Top brand bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <TransitOpsLogo className="w-10 h-10 shrink-0" />
            <div className="text-left">
              <span className="font-[family:var(--font-display)] font-black tracking-tight text-md text-[#F3F4F6] block">
                TRANSIT<span className="text-[#F59E0B]">OPS</span>
              </span>
              <span className="text-[9px] text-[#F59E0B]/80 tracking-wider font-mono uppercase block">
                LOGISTICS ENGINE
              </span>
            </div>
          </div>
        </div>

        {/* Big displaying middle text with high-tech details */}
        <div className="relative z-10 max-w-xl space-y-5 my-auto text-left">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-mono uppercase font-black bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/25 backdrop-blur-sm">
            SECURE CONTAINER GATEWAY
          </span>
          <h2 className="text-4xl lg:text-5xl font-black tracking-tight font-[family:var(--font-display)] leading-none text-white drop-shadow">
            Real-Time Fleet <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F59E0B] to-amber-200">
              Operations & Tracking
            </span>
          </h2>
          <p className="text-sm text-zinc-300 leading-relaxed max-w-md">
            Connect to the regional dispatch network. Monitor real-time cargo routes, safety compliance audits, and fleet availability indicators seamlessly.
          </p>

          {/* Telemetry indicators */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-zinc-800/50 max-w-sm font-mono">
            <div>
              <span className="text-[9px] text-zinc-500 uppercase block tracking-wider">SYS_LATENCY</span>
              <span className="text-xs font-bold text-amber-500">14.2 ms</span>
            </div>
            <div>
              <span className="text-[9px] text-zinc-500 uppercase block tracking-wider">SAT_COUNT</span>
              <span className="text-xs font-bold text-amber-500">24 ACTIVE</span>
            </div>
            <div>
              <span className="text-[9px] text-zinc-500 uppercase block tracking-wider">ISO_COMPLIANT</span>
              <span className="text-xs font-bold text-amber-500">9001 / 27001</span>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="relative z-10 text-[10px] font-mono text-zinc-500 uppercase tracking-widest flex items-center justify-between">
          <span>TransitOps Tactical Core &copy; 2026</span>
        </div>
      </div>

      {/* Right side: Floating Login Card */}
      <div className="w-full md:w-1/2 lg:w-5/12 relative flex items-center justify-center p-6 lg:p-12 min-h-screen md:min-h-0">
        {/* Background Image of city trails at night for the right side backdrop (borders/jpg requirement) */}
        <div 
          className="absolute inset-0 bg-cover bg-center filter brightness-50 saturate-[0.8] transition-all duration-700"
          style={{ 
            backgroundImage: `url('https://images.unsplash.com/photo-1516576880880-0082ec15e0a6?auto=format&fit=crop&w=1250&q=80')` 
          }}
        />
        {/* Heavy backdrop blur overlay to make the floating login card POP */}
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

        <div className="w-full max-w-md z-10 space-y-6">
          {/* Branding header shown on mobile ONLY */}
          <div className="text-center space-y-2 md:hidden">
            <TransitOpsLogo className="w-11 h-11 mx-auto" />
            <h1 className="text-2xl font-black tracking-tight text-[#F3F4F6] font-[family:var(--font-display)]">
              TRANSIT<span className="text-[#F59E0B]">OPS</span>
            </h1>
            <p className="text-[10px] text-[#9CA3AF] tracking-widest font-mono uppercase">
              FLEET MANAGEMENT SYSTEM
            </p>
          </div>

          {/* Floating Login form box with rich modern glassmorphism, 3D borders, and deep shadow */}
          <div className="bg-black border-2 border-[#F59E0B]/30 rounded-3xl p-6 lg:p-8 space-y-6 shadow-[0_30px_70px_rgba(0,0,0,0.95)] relative backdrop-blur-xl text-left transform md:translate-x-4 transition-all duration-300">
            <div className="space-y-1.5 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black tracking-tight text-white font-[family:var(--font-display)]">Operator Console</h3>
                <p className="text-xs text-zinc-400 font-sans">Sign in to access your dispatch center.</p>
              </div>
              <div className="hidden sm:block text-[9px] px-2 py-1 bg-amber-500/10 text-[#F59E0B] border border-amber-500/20 font-mono rounded-lg">
                ● SYSTEM-LIVE
              </div>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {error && (
                <div className="p-3.5 rounded-xl border border-red-950/40 bg-[#1A0C0C]/40 text-red-400 text-xs flex items-start gap-2 animate-pulse">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span className="font-mono">{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF] font-bold block">
                  OPERATOR ID (EMAIL)
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-[#02040a]/90 border border-slate-800 rounded-xl font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] transition-all placeholder-zinc-600 focus:ring-1 focus:ring-[#F59E0B] shadow-inner"
                    placeholder="name@transitops.demo"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF] font-bold block">
                  ACCESS KEY (PASSWORD)
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-500" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-10 py-3 bg-[#02040a]/90 border border-slate-800 rounded-xl font-mono text-xs text-[#F3F4F6] focus:outline-none focus:border-[#F59E0B] transition-all placeholder-zinc-600 focus:ring-1 focus:ring-[#F59E0B] shadow-inner"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3.5 text-slate-500 hover:text-amber-500 transition-colors focus:outline-none cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4.5 w-4.5" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 text-xs font-mono font-bold tracking-wider rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-black hover:from-amber-400 hover:to-amber-500 disabled:from-slate-800 disabled:to-slate-700 disabled:text-zinc-500 transition-all flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(245,158,11,0.25)] active:scale-[0.98] border border-amber-500/20 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    CONNECTING MODULES...
                  </>
                ) : (
                  "CONNECT WORKSPACE"
                )}
              </button>
            </form>

            {/* Quick seeded roles credentials selector */}
            <div className="pt-4 border-t border-zinc-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[9px] font-mono uppercase tracking-wider text-[#9CA3AF] font-bold">
                  DEMO CREDENTIAL SELECTORS
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Fleet Manager", email: "fleetmanager@transitops.demo" },
                  { label: "Driver", email: "driver@transitops.demo" },
                  { label: "Safety Officer", email: "safety@transitops.demo" },
                  { label: "Financial Analyst", email: "finance@transitops.demo" },
                ].map((rolePreset, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => handleQuickSelect(rolePreset.email)}
                    className="p-2.5 rounded-xl text-left border border-zinc-800 bg-zinc-900/60 hover:border-[#F59E0B] hover:bg-zinc-900 transition-all group shadow-sm active:scale-[0.97] cursor-pointer"
                  >
                    <p className="text-[10px] font-black text-white font-mono truncate group-hover:text-amber-500 transition-colors">
                      {rolePreset.label}
                    </p>
                    <p className="text-[9px] font-mono text-zinc-400 truncate mt-0.5">
                      {rolePreset.email.split("@")[0]}
                    </p>
                  </button>
                ))}
              </div>
              <p className="text-[9px] font-mono text-zinc-400 text-center pt-1 leading-relaxed">
                * Password is <span className="text-zinc-200 font-bold">Demo@1234</span> for all roles.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MainWorkspace() {
  return (
    <ProtectedRoute>
      <Layout />
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0A0A0C]">
        <div className="scanlines" />
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-t-[#F3F4F6] border-r-transparent border-b-[#F3F4F6] border-l-transparent rounded-full animate-spin"></div>
          <p className="font-mono text-xs text-[#9CA3AF] uppercase tracking-widest">BOOTSTRAPPING MAIN CORE...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="scanlines" />
      {user ? <MainWorkspace /> : <LoginScreen />}
    </>
  );
}
