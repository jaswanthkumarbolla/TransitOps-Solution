import React, { ReactNode } from "react";
import { useAuth } from "../context/AuthContext";
import { UserRole } from "../types";
import { ShieldAlert } from "lucide-react";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0A0A0C]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-t-[#F59E0B] border-r-transparent border-b-[#F59E0B] border-l-transparent rounded-full animate-spin"></div>
          <p className="font-mono text-xs text-[#9CA3AF] uppercase tracking-widest">AUTHENTICATING SESSION...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    // Parent App will render Login page instead
    return null;
  }

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] p-8">
        <div className="max-w-md p-6 rounded-lg bg-[#151518] border border-red-950/40 text-center space-y-4">
          <ShieldAlert className="mx-auto h-12 w-12 text-[#F59E0B]" />
          <h2 className="text-lg font-bold text-[#F3F4F6] font-mono">ACCESS FORBIDDEN</h2>
          <p className="text-sm text-[#9CA3AF]">
            Your active role <span className="font-mono text-[#F3F4F6] underline">[{role}]</span> does not have authorization to view this operational module.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
