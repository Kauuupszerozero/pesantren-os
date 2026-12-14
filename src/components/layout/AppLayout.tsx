import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Home,
  LayoutGrid,
  CheckSquare,
  Bell,
  User,
  Users,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { PESANTREN_MODULES } from "../../types/navigation";
import { useAuth } from "../../modules/users/AuthContext";

export function AppLayout() {
  const location = useLocation();
  const { roles, hasRole } = useAuth();

  const isWaliOnly =
    hasRole("wali_santri") &&
    !hasRole([
      "pimpinan_pondok",
      "admin_it",
      "admin_sekretariat",
      "bendahara",
      "kepala_bagian",
      "ustaz_pengurus",
    ]);

  const canManageAccounts = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "admin_it",
  ]);

  const navItems = [
    { label: "Beranda", path: "/", icon: Home },
    { label: "Modul", path: "/modul", icon: LayoutGrid },
    ...(!isWaliOnly
      ? [{ label: "Tugas", path: "/tugas", icon: CheckSquare }]
      : []),
    { label: "Notifikasi", path: "/notifikasi", icon: Bell },
    { label: "Profil", path: "/profil", icon: User },
  ];

  const visibleModules = PESANTREN_MODULES.filter((m) => {
    if (m.id === "dashboard") return false;
    return hasRole(m.allowedRoles);
  });

  const activeRoleLabel = roles[0]?.roleName ?? "Pengguna";

  return (
    <div className="min-h-screen bg-canvas text-slate-800 flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-primary text-white border-r border-primary-light">
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold tracking-tight font-heading truncate">
              PESANTREN OS
            </h1>
            <p className="text-[11px] text-accent truncate">
              Integrated Management
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Navigasi Utama
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-secondary text-white"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {canManageAccounts && (
            <NavLink
              to="/kelola-akun"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-secondary text-white"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Kelola Akun</span>
            </NavLink>
          )}

          <p className="px-3 pt-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Modul Sistem
          </p>
          {visibleModules.map((mod) => (
            <NavLink
              key={mod.id}
              to={mod.path}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors ${
                  isActive
                    ? "bg-white/15 text-accent font-semibold"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <span className="truncate">
                <span className="text-slate-400 mr-1.5">{mod.code}</span>
                {mod.title}
              </span>
              <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Konten Utama */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5 md:hidden">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-accent" />
            </div>
            <div>
              <span className="text-sm font-bold text-primary font-heading block leading-none">
                PESANTREN OS
              </span>
              <span className="text-[11px] text-slate-500">
                Sistem Manajemen Terpadu
              </span>
            </div>
          </div>

          <div className="hidden md:block">
            <span className="text-xs font-medium text-slate-500">
              Path aktif:{" "}
              <code className="text-primary font-semibold">
                {location.pathname}
              </code>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-secondary/10 text-secondary border border-secondary/20">
              {activeRoleLabel}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Bottom Navigation Mobile */}
      <nav
        aria-label="Navigasi Bawah"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-slate-200 px-1 py-1.5"
      >
        <div
          className={`grid gap-1 ${
            navItems.length === 4 ? "grid-cols-4" : "grid-cols-5"
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[11px] font-medium transition-colors ${
                    isActive
                      ? "text-secondary bg-secondary/10 font-semibold"
                      : "text-slate-500 hover:text-primary"
                  }`
                }
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="truncate max-w-full">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
