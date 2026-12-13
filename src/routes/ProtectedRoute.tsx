import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Loader2, ShieldAlert } from "lucide-react";
import { useAuth } from "../modules/users/AuthContext";
import type { RoleCode } from "../types/auth";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: RoleCode[];
}

export function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const { user, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col items-center justify-center gap-3 text-primary">
        <Loader2 className="w-7 h-7 animate-spin text-secondary" />
        <p className="text-xs font-medium text-slate-500">
          Memeriksa sesi pengguna...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !hasRole(allowedRoles)) {
    return (
      <div className="bg-surface rounded-2xl border border-slate-200 p-6 text-center space-y-3">
        <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-base font-bold text-primary font-heading">
          Akses Dibatasi
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Peran akun Anda saat ini tidak memiliki izin untuk membuka halaman ini.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
