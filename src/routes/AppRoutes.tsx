import { Routes, Route, Link, Navigate } from "react-router-dom";
import { ShieldAlert, ArrowRight, Users } from "lucide-react";
import { AppLayout } from "../components/layout/AppLayout";
import { AuthProvider, useAuth } from "../modules/users/AuthContext";
import { LoginPage } from "../modules/users/LoginPage";
import { ProfilePage } from "../modules/users/ProfilePage";
import { UsersManagementPage } from "../modules/users/UsersManagementPage";
import { DashboardPage } from "../modules/dashboard/DashboardPage";
import { TasksPage } from "../modules/dashboard/TasksPage";
import { NotificationsPage } from "../modules/dashboard/NotificationsPage";
import { AdministrationPage } from "../modules/administration/AdministrationPage";
import { ProgramsPage } from "../modules/programs/ProgramsPage";
import { FinancePage } from "../modules/finance/FinancePage";
import { StudentPaymentsPage } from "../modules/finance/StudentPaymentsPage";
import { ReportsPage } from "../modules/reports/ReportsPage";
import { AnnouncementsPage } from "../modules/announcements/AnnouncementsPage";
import { StudentsPage } from "../modules/students/StudentsPage";
import { StudentQrVerifyPage } from "../modules/students/StudentQrVerifyPage";
import { EducationPage } from "../modules/education/EducationPage";
import { InventoryPage } from "../modules/inventory/InventoryPage";
import { HrPage } from "../modules/hr/HrPage";
import { RulesPage } from "../modules/rules/RulesPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { PESANTREN_MODULES } from "../types/navigation";

function ModuleDirectoryPage() {
  const { hasRole } = useAuth();
  const canManageAccounts = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "admin_it",
  ]);

  const modules = PESANTREN_MODULES.filter(
    (mod) => mod.id !== "dashboard" && hasRole(mod.allowedRoles)
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-primary font-heading">
          Direktori Modul PESANTREN OS
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Pilih modul yang tersedia sesuai hak akses jabatan Anda.
        </p>
      </div>

      {canManageAccounts && (
        <Link
          to="/kelola-akun"
          className="bg-primary text-white rounded-2xl p-4 hover:bg-primary/95 transition flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold font-heading">
                Kelola Akun & Jabatan
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Tambah akun, atur jabatan, reset sandi, dan tautkan anak ke Wali Santri.
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-accent shrink-0" />
        </Link>
      )}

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
          path="/verifikasi-santri/:nis"
          element={
            <div className="min-h-screen bg-canvas p-4 pb-10">
              <StudentQrVerifyPage />
            </div>
          }
        />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/modul" element={<ModuleDirectoryPage />} />
          <Route
            path="/tugas"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_it",
                  "admin_sekretariat",
                  "bendahara",
                  "kepala_bagian",
                  "ustaz_pengurus",
                ]}
              >
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route path="/notifikasi" element={<NotificationsPage />} />
          <Route path="/profil" element={<ProfilePage />} />

          <Route
            path="/kelola-akun"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_sekretariat",
                  "admin_it",
                ]}
              >
                <UsersManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/modul/administrasi"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_it",
                  "admin_sekretariat",
                  "kepala_bagian",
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
                  "admin_it",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "ustaz_pengurus",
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
                  "admin_it",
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
                  "admin_it",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "bendahara",
                ]}
              >
                <ReportsPage />
              </ProtectedRoute>
            }
          />

          <Route path="/modul/komunikasi" element={<AnnouncementsPage />} />
          <Route
            path="/modul/akademik"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_it",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "ustaz_pengurus",
                  "wali_santri",
                ]}
              >
                <EducationPage />
              </ProtectedRoute>
            }
          />
          <Route path="/modul/santri" element={<StudentsPage />} />
          <Route path="/modul/tata-tertib" element={<RulesPage />} />
          <Route
            path="/modul/pembayaran"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_it",
                  "admin_sekretariat",
                  "bendahara",
                  "wali_santri",
                ]}
              >
                <StudentPaymentsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/modul/inventaris"
            element={
              <ProtectedRoute
                allowedRoles={[
                  "pimpinan_pondok",
                  "admin_it",
                  "admin_sekretariat",
                  "kepala_bagian",
                  "ustaz_pengurus",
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
                  "admin_it",
                  "admin_sekretariat",
                  "kepala_bagian",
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
