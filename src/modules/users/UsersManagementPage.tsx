import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  UserPlus,
  Search,
  Shield,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  KeyRound,
  Eye,
  EyeOff,
  GraduationCap,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "./AuthContext";
import { ProfileBiodataModal } from "./ProfileBiodataModal";

interface RoleOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

interface DepartmentOption {
  id: string;
  code: string;
  name: string;
}

interface StudentOption {
  id: string;
  nis: string;
  full_name: string;
}

interface LinkedChild {
  linkId: string;
  studentId: string;
  studentName: string;
  nis: string;
  relationship: string;
}

interface AssignedRole {
  id: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  departmentId: string | null;
  departmentName: string | null;
}

interface AccountItem {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  photoPath: string | null;
  nip: string | null;
  gender: string | null;
  birthPlace: string | null;
  birthDate: string | null;
  address: string | null;
  education: string | null;
  specialty: string | null;
  joinYear: number | null;
  bioNotes: string | null;
  roles: AssignedRole[];
  linkedChildren: LinkedChild[];
}

interface RawUserRoleRow {
  id: string;
  user_id: string;
  role_id: string;
  department_id: string | null;
  roles: { id: string; code: string; name: string } | null;
  departments: { id: string; code: string; name: string } | null;
}

interface RawGuardianLinkRow {
  id: string;
  relationship: string;
  guardians: { user_id: string | null } | null;
  students: { id: string; nis: string; full_name: string } | null;
}

export function UsersManagementPage() {
  const { user: currentUser, refreshProfile } = useAuth();

  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [deptOptions, setDeptOptions] = useState<DepartmentOption[]>([]);
  const [studentOptions, setStudentOptions] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Form tambah anggota baru
  const [showAddForm, setShowAddForm] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRoleId, setNewRoleId] = useState("");
  const [newDeptId, setNewDeptId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // State tambah/ubah jabatan pada user tertentu
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [assignRoleId, setAssignRoleId] = useState("");
  const [assignDeptId, setAssignDeptId] = useState("");

  // State tautkan anak (santri) untuk akun Wali Santri
  const [linkUserId, setLinkUserId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [relationship, setRelationship] = useState("Wali");
  const [linking, setLinking] = useState(false);

  // State reset kata sandi oleh Admin
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(true);
  const [resetting, setResetting] = useState(false);

  // State konfirmasi hapus akun
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [biodataUserId, setBiodataUserId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);

    const [profilesRes, userRolesRes, rolesRes, deptsRes, studentsRes, linksRes] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, phone, is_active, photo_path, nip, gender, birth_place, birth_date, address, education, specialty, join_year, bio_notes")
          .order("full_name", { ascending: true }),
        supabase
          .from("user_roles")
          .select(
            "id, user_id, role_id, department_id, roles(id, code, name), departments(id, code, name)"
          ),
        supabase
          .from("roles")
          .select("id, code, name, description")
          .order("name", { ascending: true }),
        supabase
          .from("departments")
          .select("id, code, name")
          .order("name", { ascending: true }),
        supabase
          .from("students")
          .select("id, nis, full_name")
          .order("full_name", { ascending: true }),
        supabase
          .from("student_guardians")
          .select(
            "id, relationship, guardians(user_id), students(id, nis, full_name)"
          ),
      ]);

    if (rolesRes.data) {
      setRoleOptions(rolesRes.data);
      if (!newRoleId && rolesRes.data.length > 0) {
        setNewRoleId(rolesRes.data[0].id);
      }
      if (!assignRoleId && rolesRes.data.length > 0) {
        setAssignRoleId(rolesRes.data[0].id);
      }
    }

    if (deptsRes.data) {
      setDeptOptions(deptsRes.data);
    }

    if (studentsRes.data) {
      setStudentOptions(studentsRes.data);
      if (!selectedStudentId && studentsRes.data.length > 0) {
        setSelectedStudentId(studentsRes.data[0].id);
      }
    }

    const roleMap = new Map<string, AssignedRole[]>();
    if (userRolesRes.data) {
      for (const row of userRolesRes.data as unknown as RawUserRoleRow[]) {
        if (!row.roles) continue;
        const list = roleMap.get(row.user_id) ?? [];
        list.push({
          id: row.id,
          roleId: row.role_id,
          roleCode: row.roles.code,
          roleName: row.roles.name,
          departmentId: row.department_id,
          departmentName: row.departments?.name ?? null,
        });
        roleMap.set(row.user_id, list);
      }
    }

    const childMap = new Map<string, LinkedChild[]>();
    if (linksRes.data) {
      for (const row of linksRes.data as unknown as RawGuardianLinkRow[]) {
        const uid = row.guardians?.user_id;
        if (!uid || !row.students) continue;
        const list = childMap.get(uid) ?? [];
        list.push({
          linkId: row.id,
          studentId: row.students.id,
          studentName: row.students.full_name,
          nis: row.students.nis,
          relationship: row.relationship,
        });
        childMap.set(uid, list);
      }
    }

    if (profilesRes.data) {
      const mapped: AccountItem[] = profilesRes.data.map((p) => ({
        id: p.id,
        fullName: p.full_name || "(Tanpa Nama)",
        email: p.email,
        phone: p.phone,
        isActive: Boolean(p.is_active),
        photoPath: p.photo_path ?? null,
        nip: p.nip ?? null,
        gender: p.gender ?? null,
        birthPlace: p.birth_place ?? null,
        birthDate: p.birth_date ?? null,
        address: p.address ?? null,
        education: p.education ?? null,
        specialty: p.specialty ?? null,
        joinYear: p.join_year ?? null,
        bioNotes: p.bio_notes ?? null,
        roles: roleMap.get(p.id) ?? [],
        linkedChildren: childMap.get(p.id) ?? [],
      }));
      setAccounts(mapped);
      const photoPaths = mapped
        .map((m) => m.photoPath)
        .filter((x): x is string => Boolean(x));
      if (photoPaths.length > 0 && supabase) {
        const { data: signedData } = await supabase.storage
          .from("pesantren-media")
          .createSignedUrls(photoPaths, 3600);
        if (signedData) {
          const map: Record<string, string> = {};
          signedData.forEach((item) => {
            if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
          });
          setPhotoUrls(map);
        }
      } else {
        setPhotoUrls({});
      }
    }

    setLoading(false);
  }, [assignRoleId, newRoleId, selectedStudentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
    if (!supabaseUrl || !supabaseAnonKey) {
      setMessage({ type: "error", text: "Konfigurasi Supabase tidak ditemukan." });
      return;
    }

    setSubmitting(true);
    setMessage(null);

    try {
      const tempClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });

      const { data: signUpData, error: signUpError } =
        await tempClient.auth.signUp({
          email: newEmail.trim(),
          password: newPassword,
          options: {
            data: {
              full_name: newFullName.trim(),
              phone: newPhone.trim(),
            },
          },
        });

      if (signUpError || !signUpData.user) {
        setMessage({
          type: "error",
          text: signUpError?.message || "Gagal membuat akun baru.",
        });
        setSubmitting(false);
        return;
      }

      const createdUserId = signUpData.user.id;

      await supabase.from("profiles").upsert({
        id: createdUserId,
        full_name: newFullName.trim(),
        email: newEmail.trim(),
        phone: newPhone.trim() || null,
        is_active: true,
      });

      if (newRoleId) {
        await supabase.from("user_roles").insert({
          user_id: createdUserId,
          role_id: newRoleId,
          department_id: newDeptId || null,
        });
      }

      setMessage({
        type: "success",
        text: `Akun ${newFullName.trim()} berhasil dibuat dan siap digunakan.`,
      });
      setNewFullName("");
      setNewEmail("");
      setNewPassword("");
      setNewPhone("");
      setNewDeptId("");
      setShowAddForm(false);
      await loadData();
    } catch {
      setMessage({
        type: "error",
        text: "Terjadi kesalahan saat membuat akun baru.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignRole = async (userId: string) => {
    if (!supabase || !assignRoleId) return;
    setMessage(null);

    const { error } = await supabase.from("user_roles").upsert(
      {
        user_id: userId,
        role_id: assignRoleId,
        department_id: assignDeptId || null,
      },
      { onConflict: "user_id,role_id" }
    );

    if (error) {
      setMessage({ type: "error", text: `Gagal menetapkan jabatan: ${error.message}` });
      return;
    }

    setMessage({ type: "success", text: "Jabatan anggota berhasil diperbarui." });
    setSelectedUserId(null);
    await loadData();
    if (userId === currentUser?.id) {
      await refreshProfile();
    }
  };

  const handleRemoveRole = async (userRoleId: string, userId: string) => {
    if (!supabase) return;
    setMessage(null);

    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("id", userRoleId);

    if (error) {
      setMessage({ type: "error", text: `Gagal menghapus jabatan: ${error.message}` });
      return;
    }

    setMessage({ type: "success", text: "Jabatan berhasil dihapus dari akun." });
    await loadData();
    if (userId === currentUser?.id) {
      await refreshProfile();
    }
  };

  const handleLinkStudent = async (account: AccountItem) => {
    if (!supabase || !selectedStudentId) return;
    setLinking(true);
    setMessage(null);

    try {
      // 1. Cari atau buat data guardian untuk user_id ini
      const { data: existingGuardian } = await supabase
        .from("guardians")
        .select("id")
        .eq("user_id", account.id)
        .maybeSingle();

      let guardianId = existingGuardian?.id;

      if (!guardianId) {
        const { data: newGuardian, error: gErr } = await supabase
          .from("guardians")
          .insert({
            full_name: account.fullName,
            email: account.email,
            phone: account.phone,
            user_id: account.id,
          })
          .select("id")
          .single();

        if (gErr || !newGuardian) {
          setMessage({
            type: "error",
            text: `Gagal membuat profil wali: ${gErr?.message ?? ""}`,
          });
          setLinking(false);
          return;
        }
        guardianId = newGuardian.id;
      }

      // 2. Pastikan fokus 1 anak per akun wali (hapus tautan lama jika ada, lalu pasang yang baru)
      await supabase
        .from("student_guardians")
        .delete()
        .eq("guardian_id", guardianId);

      const { error: linkErr } = await supabase
        .from("student_guardians")
        .insert({
          student_id: selectedStudentId,
          guardian_id: guardianId,
          relationship: relationship.trim() || "Wali",
        });

      if (linkErr) {
        setMessage({
          type: "error",
          text: `Gagal menautkan santri: ${linkErr.message}`,
        });
        setLinking(false);
        return;
      }

      setMessage({
        type: "success",
        text: `Santri berhasil ditautkan ke akun orang tua ${account.fullName}.`,
      });
      setLinkUserId(null);
      await loadData();
    } finally {
      setLinking(false);
    }
  };

  const handleUnlinkStudent = async (linkId: string) => {
    if (!supabase) return;
    setMessage(null);

    const { error } = await supabase
      .from("student_guardians")
      .delete()
      .eq("id", linkId);

    if (error) {
      setMessage({
        type: "error",
        text: `Gagal melepas tautan santri: ${error.message}`,
      });
      return;
    }

    setMessage({ type: "success", text: "Tautan santri berhasil dilepas." });
    await loadData();
  };

  const handleToggleActive = async (account: AccountItem) => {
    if (!supabase) return;
    if (account.id === currentUser?.id) {
      setMessage({
        type: "error",
        text: "Tidak dapat menonaktifkan akun yang sedang Anda gunakan.",
      });
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ is_active: !account.isActive })
      .eq("id", account.id);

    if (error) {
      setMessage({ type: "error", text: `Gagal mengubah status: ${error.message}` });
      return;
    }

    setMessage({
      type: "success",
      text: `Akun ${account.fullName} kini ${!account.isActive ? "Aktif" : "Nonaktif"}.`,
    });
    await loadData();
  };

  const handleResetPassword = async (account: AccountItem) => {
    if (!supabase) return;
    if (resetPasswordValue.trim().length < 6) {
      setMessage({
        type: "error",
        text: "Kata sandi baru minimal 6 karakter.",
      });
      return;
    }

    setResetting(true);
    setMessage(null);

    const { error } = await supabase.rpc("admin_reset_user_password", {
      target_user_id: account.id,
      new_password: resetPasswordValue.trim(),
    });

    if (error) {
      setMessage({
        type: "error",
        text: `Gagal mereset kata sandi: ${error.message}`,
      });
      setResetting(false);
      return;
    }

    setMessage({
      type: "success",
      text: `Kata sandi baru untuk ${account.fullName} berhasil disimpan: "${resetPasswordValue.trim()}". Silakan bagikan ke pengguna terkait.`,
    });
    setResetting(false);
    setResetUserId(null);
    setResetPasswordValue("");
  };

  const handleDeleteAccount = async (account: AccountItem) => {
    if (!supabase) return;
    if (account.id === currentUser?.id) {
      setMessage({
        type: "error",
        text: "Tidak dapat menghapus akun yang sedang Anda gunakan.",
      });
      return;
    }

    setDeletingId(account.id);
    setMessage(null);

    const { error } = await supabase.rpc("admin_delete_user", {
      target_user_id: account.id,
    });

    if (error) {
      const isFkError =
        error.message.toLowerCase().includes("foreign key") ||
        error.message.toLowerCase().includes("violates");
      setMessage({
        type: "error",
        text: isFkError
          ? `Akun ${account.fullName} sudah memiliki riwayat data (surat/transaksi) sehingga tidak dapat dihapus permanen. Gunakan tombol Nonaktifkan saja.`
          : `Gagal menghapus akun: ${error.message}`,
      });
      setDeletingId(null);
      setConfirmDeleteId(null);
      return;
    }

    setMessage({
      type: "success",
      text: `Akun ${account.fullName} berhasil dihapus permanen.`,
    });
    setDeletingId(null);
    setConfirmDeleteId(null);
    await loadData();
  };

  const filteredAccounts = accounts.filter((acc) => {
    const q = search.toLowerCase();
    const matchSearch =
      acc.fullName.toLowerCase().includes(q) ||
      (acc.email ?? "").toLowerCase().includes(q);
    const matchRole =
      filterRole === "all" ||
      acc.roles.some((r) => r.roleCode === filterRole);
    return matchSearch && matchRole;
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            Kelola Akun & Jabatan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tambahkan akun, atur jabatan, tautkan anak untuk Wali Santri, atau reset sandi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-surface text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-secondary text-white hover:bg-secondary/90"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {showAddForm ? "Tutup Form" : "Tambah Anggota"}
          </button>
        </div>
      </div>

      {/* Info Keamanan Kata Sandi */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-[11px] text-slate-600">
        Demi keamanan, kata sandi lama terenkripsi satu arah dan tidak dapat dilihat. Gunakan tombol{" "}
        <strong>Reset Sandi</strong> jika anggota lupa kata sandi.
      </div>

      {/* Notifikasi Status */}
      {message && (
        <div
          className={`rounded-xl px-4 py-3 text-xs border ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Form Tambah Anggota */}
      {showAddForm && (
        <form
          onSubmit={handleCreateAccount}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            Buat Akun Anggota Baru
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Contoh: Ustadz Ahmad"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-secondary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Email Login *
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="ahmad@pesantren.id"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-secondary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Kata Sandi Awal * (min. 6 karakter)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-secondary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                No. HP / WhatsApp
              </label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0812..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:border-secondary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jabatan / Role *
              </label>
              <select
                value={newRoleId}
                onChange={(e) => setNewRoleId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
              >
                {roleOptions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Bagian / Divisi (Opsional)
              </label>
              <select
                value={newDeptId}
                onChange={(e) => setNewDeptId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
              >
                <option value="">-- Pilih Bagian --</option>
                {deptOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary text-white hover:bg-primary/90 disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan Akun"}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Pencarian */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau email anggota..."
            className="w-full rounded-xl border border-slate-200 bg-surface pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-secondary"
          />
        </div>
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="rounded-xl border border-slate-200 bg-surface px-3 py-2 text-xs focus:outline-none focus:border-secondary"
        >
          <option value="all">Semua Jabatan</option>
          {roleOptions.map((r) => (
            <option key={r.id} value={r.code}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {/* Daftar Akun */}
      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
          Memuat daftar akun...
        </div>
      ) : filteredAccounts.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
          Tidak ada anggota yang cocok dengan pencarian.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredAccounts.map((acc) => {
            const isSelf = acc.id === currentUser?.id;
            const isWali = acc.roles.some((r) => r.roleCode === "wali_santri");
            return (
              <div
                key={acc.id}
                className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setBiodataUserId(acc.id)}
                      className="w-12 h-12 rounded-2xl bg-primary text-white font-bold text-sm flex items-center justify-center overflow-hidden shrink-0 border border-slate-200"
                      title="Lihat / edit biodata & foto"
                    >
                      {acc.photoPath && photoUrls[acc.photoPath] ? (
                        <img
                          src={photoUrls[acc.photoPath]}
                          alt={acc.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{acc.fullName.trim().slice(0, 2).toUpperCase()}</span>
                      )}
                    </button>
                    <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-primary font-heading">
                        {acc.fullName}
                      </h3>
                      {isSelf && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          Akun Anda
                        </span>
                      )}
                      {acc.isActive ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          <XCircle className="w-3 h-3" />
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {acc.email || "-"} {acc.phone ? `• ${acc.phone}` : ""}
                      {acc.specialty ? ` • ${acc.specialty}` : ""}
                    </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBiodataUserId(acc.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                    >
                      Biodata & Foto
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedUserId((prev) =>
                          prev === acc.id ? null : acc.id
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-primary/5 text-primary hover:bg-primary/10"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      Jabatan
                    </button>

                    {isWali && (
                      <button
                        type="button"
                        onClick={() =>
                          setLinkUserId((prev) =>
                            prev === acc.id ? null : acc.id
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                      >
                        <GraduationCap className="w-3.5 h-3.5" />
                        Tautkan Anak
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setResetUserId((prev) =>
                          prev === acc.id ? null : acc.id
                        );
                        setResetPasswordValue("");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Reset Sandi
                    </button>

                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(acc)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          {acc.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId((prev) =>
                              prev === acc.id ? null : acc.id
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Panel Tautkan Anak untuk Wali Santri */}
                {linkUserId === acc.id && (
                  <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3 space-y-2">
                    <p className="text-[11px] font-semibold text-emerald-900">
                      Pilih 1 Santri (Anak) untuk Akun Orang Tua Ini:
                    </p>
                    {studentOptions.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        Belum ada data santri di Modul M08 Manajemen Santri.
                      </p>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <select
                          value={selectedStudentId}
                          onChange={(e) => setSelectedStudentId(e.target.value)}
                          className="flex-1 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs"
                        >
                          {studentOptions.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.nis} — {st.full_name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={relationship}
                          onChange={(e) => setRelationship(e.target.value)}
                          className="rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs"
                        >
                          <option value="Ayah">Ayah</option>
                          <option value="Ibu">Ibu</option>
                          <option value="Wali">Wali</option>
                        </select>
                        <button
                          type="button"
                          disabled={linking}
                          onClick={() => handleLinkStudent(acc)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-secondary text-white hover:bg-secondary/90 disabled:opacity-60"
                        >
                          {linking ? "Menyimpan..." : "Simpan Tautan"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Panel Reset Kata Sandi */}
                {resetUserId === acc.id && (
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                    <div className="relative flex-1">
                      <input
                        type={showResetPassword ? "text" : "password"}
                        value={resetPasswordValue}
                        onChange={(e) => setResetPasswordValue(e.target.value)}
                        placeholder="Ketik kata sandi baru (min. 6 karakter)"
                        className="w-full rounded-xl border border-amber-300 bg-white px-3 pr-9 py-1.5 text-xs focus:outline-none focus:border-secondary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showResetPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setResetUserId(null);
                          setResetPasswordValue("");
                        }}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white border border-slate-200 text-slate-600"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={resetting}
                        onClick={() => handleResetPassword(acc)}
                        className="px-3.5 py-1.5 rounded-xl text-[11px] font-semibold bg-primary text-white hover:bg-primary/90 disabled:opacity-60"
                      >
                        {resetting ? "Menyimpan..." : "Simpan Sandi Baru"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Konfirmasi Hapus Akun */}
                {confirmDeleteId === acc.id && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <p className="text-xs text-red-800">
                      Yakin ingin menghapus akun <strong>{acc.fullName}</strong> secara permanen?
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-600"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === acc.id}
                        onClick={() => handleDeleteAccount(acc)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        {deletingId === acc.id ? "Menghapus..." : "Ya, Hapus Permanen"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Badge Jabatan & Anak Tertaut */}
                <div className="flex flex-wrap gap-1.5">
                  {acc.roles.length === 0 ? (
                    <span className="text-[11px] text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                      Belum memiliki jabatan / hak akses
                    </span>
                  ) : (
                    acc.roles.map((r) => (
                      <span
                        key={r.id}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-secondary/10 text-secondary border border-secondary/20"
                      >
                        <span>
                          {r.roleName}
                          {r.departmentName ? ` (${r.departmentName})` : ""}
                        </span>
                        <button
                          type="button"
                          title="Hapus jabatan ini"
                          onClick={() => handleRemoveRole(r.id, acc.id)}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}

                  {isWali &&
                    (acc.linkedChildren.length === 0 ? (
                      <span className="text-[11px] text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                        Belum ditautkan ke santri
                      </span>
                    ) : (
                      acc.linkedChildren.map((ch) => (
                        <span
                          key={ch.linkId}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-primary/10 text-primary"
                        >
                          <GraduationCap className="w-3.5 h-3.5" />
                          <span>
                            Anak: {ch.studentName} ({ch.nis}) • {ch.relationship}
                          </span>
                          <button
                            type="button"
                            title="Lepas tautan santri"
                            onClick={() => handleUnlinkStudent(ch.linkId)}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    ))}
                </div>

                {/* Panel Pilih Jabatan Baru */}
                {selectedUserId === acc.id && (
                  <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                    <select
                      value={assignRoleId}
                      onChange={(e) => setAssignRoleId(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-white"
                    >
                      {roleOptions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={assignDeptId}
                      onChange={(e) => setAssignDeptId(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="">-- Tanpa Bagian Khusus --</option>
                      {deptOptions.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAssignRole(acc.id)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-secondary text-white hover:bg-secondary/90"
                    >
                      Simpan Jabatan
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <ProfileBiodataModal
        account={accounts.find((a) => a.id === biodataUserId) ?? null}
        photoUrl={
          (() => {
            const target = accounts.find((a) => a.id === biodataUserId);
            return target?.photoPath ? photoUrls[target.photoPath] ?? null : null;
          })()
        }
        onClose={() => setBiodataUserId(null)}
        onUpdated={async () => { await loadData(); await refreshProfile(); }}
        onError={(msg) => setMessage({ type: "error", text: msg })}
      />
    </div>
  );
}
