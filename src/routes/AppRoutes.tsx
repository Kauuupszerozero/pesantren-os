import { Routes, Route, Link, Navigate } from "react-router-dom";
import { ShieldAlert, ArrowRight } from "lucide-react";
import { AppLayout } from "../components/layout/AppLayout";
import { AuthProvider, useAuth } from "../modules/users/AuthContext";
import { LoginPage } from "../modules/users/LoginPage";
import { ProfilePage } from "../modules/users/ProfilePage";
import { DashboardPage } from "../modules/dashboard/DashboardPage";
import { TasksPage } from "../modules/dashboard/TasksPage";
import { NotificationsPage } from "../modules/dashboard/NotificationsPage";
import { AdministrationPage } from "../modules/administration/AdministrationPage";
import { ProgramsPage } from "../modules/programs/ProgramsPage";
import { FinancePage } from "../modules/finance/FinancePage";
import { ReportsPage } from "../modules/reports/ReportsPage";
import { AnnouncementsPage } from "../modules/announcements/AnnouncementsPage";
import { StudentsPage } from "../modules/students/StudentsPage";
import { EducationPage } from "../modules/education/EducationPage";
import { InventoryPage } from "../modules/inventory/InventoryPage";
import { HrPage } from "../modules/hr/HrPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { PESANTREN_MODULES } from "../types/navigation";

function ModuleDirectoryPage() {
  const { hasRole } = useAuth();
  const canViewFinance = hasRole([
    "pimpinan_pondok",
    "bendahara",
    "admin_sekretariat",
  ]);

  const modules = PESANTREN_MODULES.filter(
    (mod) => mod.path !== "/modul/keuangan" || canViewFinance
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-primary font-heading">
          Direktori Modul PESANTREN OS
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Pilih modul operasional pesantren di bawah ini.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {modules.map((mod) => (
          <Link
            key={mod.code}
            to={mod.path}
            className="bg-surface rounded-2xl border border-slate-200 p-4 hover:border-secondary transition flex items-start justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-secondary">
                  {mod.code}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    mod.status === "mvp"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {mod.status === "mvp" ? "Prioritas MVP" : "Tahap Lanjutan"}
                </span>
              </div>
              <h2 className="text-sm font-bold text-primary font-heading mt-1">
                {mod.title}
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {mod.description}
              </p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-canvas flex items-center justify-center text-primary shrink-0">
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/modul" element={<ModuleDirectoryPage />} />
          <Route path="/tugas" element={<TasksPage />} />
          <Route path="/notifikasi" element={<NotificationsPage />} />
          <Route path="/profil" element={<ProfilePage />} />

          <Route
            path="/modul/administrasi"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "ustaz_pengurus",
                  "bendahara",
                ]}
              >
                <AdministrationPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/modul/program"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "ustaz_pengurus",
                  "bendahara",
                ]}
              >
                <ProgramsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/modul/keuangan"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "bendahara",
                  "admin_sekretariat",
                ]}
              >
                <FinancePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/modul/laporan"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "bendahara",
                  "ustaz_pengurus",
                ]}
              >
                <ReportsPage />
              </ProtectedRoute>
            }
          />

          <Route path="/modul/komunikasi" element={<AnnouncementsPage />} />
          <Route path="/modul/akademik" element={<EducationPage />} />
          <Route path="/modul/santri" element={<StudentsPage />} />

          <Route
            path="/modul/inventaris"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "ustaz_pengurus",
                  "bendahara",
                ]}
              >
                <InventoryPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/modul/sdm"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "ustaz_pengurus",
                  "bendahara",
                ]}
              >
                <HrPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="*"
            element={
              <div className="bg-surface rounded-2xl border border-slate-200 p-6 text-center space-y-2">
                <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
                <h2 className="text-base font-bold text-primary font-heading">
                  Halaman Tidak Ditemukan
                </h2>
                <Navigate to="/" replace />
              </div>
            }
          />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
