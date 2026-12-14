import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type StudentStatus = "aktif" | "cuti" | "lulus" | "keluar";

interface StudentRow {
  id: string;
  nis: string;
  full_name: string;
  gender: "L" | "P";
  entry_year: number;
  dormitory_room: string | null;
  status: StudentStatus;
  student_guardians?: Array<{
    relationship: string;
    guardians: { full_name: string; phone: string | null } | null;
  }>;
}

export function StudentsPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "kepala_bagian",
  ]);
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

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StudentStatus | "all">("all");
  const [showForm, setShowForm] = useState(false);

  const [nis, setNis] = useState("");
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"L" | "P">("L");
  const [entryYear, setEntryYear] = useState(String(new Date().getFullYear()));
  const [dormitoryRoom, setDormitoryRoom] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadStudents = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    let query = supabase
      .from("students")
      .select(
        "id, nis, full_name, gender, entry_year, dormitory_room, status, student_guardians(relationship, guardians(full_name, phone))"
      )
      .order("full_name");

    if (statusFilter !== "all") {
      query = query.eq("status", statusFilter);
    }

    if (search.trim()) {
      const q = search.trim();
      query = query.or(`full_name.ilike.%${q}%,nis.ilike.%${q}%`);
    }

    const { data, error: err } = await query;
    if (err) {
      setError("Gagal memuat data santri.");
    } else {
      setStudents((data as unknown as StudentRow[]) ?? []);
    }
    setLoading(false);
  }, [search, statusFilter]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !nis.trim() || !fullName.trim()) return;
    setSubmitting(true);
    setError(null);

    const { data: studentData, error: studentErr } = await supabase
      .from("students")
      .insert({
        nis: nis.trim(),
        full_name: fullName.trim(),
        gender,
        entry_year: Number(entryYear) || new Date().getFullYear(),
        dormitory_room: dormitoryRoom.trim() || null,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (studentErr || !studentData) {
      setError("Gagal menambah santri. Pastikan NIS belum terdaftar.");
      setSubmitting(false);
      return;
    }

    if (guardianName.trim()) {
      const { data: guardianData } = await supabase
        .from("guardians")
        .insert({
          full_name: guardianName.trim(),
          phone: guardianPhone.trim() || null,
        })
        .select("id")
        .single();

      if (guardianData) {
        await supabase.from("student_guardians").insert({
          student_id: studentData.id,
          guardian_id: guardianData.id,
          relationship: "Wali",
        });
      }
    }

    setNis("");
    setFullName("");
    setDormitoryRoom("");
    setGuardianName("");
    setGuardianPhone("");
    setShowForm(false);
    setSubmitting(false);
    await loadStudents();
  };

  const handleStatusChange = async (id: string, nextStatus: StudentStatus) => {
    if (!supabase) return;
    await supabase.from("students").update({ status: nextStatus }).eq("id", id);
    await loadStudents();
  };

  const activeCount = students.filter((s) => s.status === "aktif").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            {isWaliOnly ? "Data Santri / Anak Anda" : "M08 • Manajemen Santri"}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isWaliOnly
              ? "Informasi identitas, asrama, dan status pendidikan santri Anda."
              : "Buku induk santri, asrama, status, dan data wali santri."}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
          >
            {showForm ? (
              <>
                <X className="w-4 h-4" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Tambah Santri</span>
              </>
            )}
          </button>
        )}
      </div>

      {!isWaliOnly && (
        <div className="bg-primary text-white rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-300">Total Santri Ditampilkan</p>
            <p className="text-2xl font-bold font-heading mt-0.5">
              {students.length}{" "}
              <span className="text-xs font-normal text-accent">
                ({activeCount} aktif)
              </span>
            </p>
          </div>
          <GraduationCap className="w-7 h-7 text-accent" />
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && canManage && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            Registrasi Santri Baru
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor Induk (NIS)
              </label>
              <input
                type="text"
                required
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="2026001"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap Santri
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Muhammad Zayd"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Kelamin
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as "L" | "P")}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                <option value="L">Laki-laki (Putra)</option>
                <option value="P">Perempuan (Putri)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Masuk
              </label>
              <input
                type="number"
                value={entryYear}
                onChange={(e) => setEntryYear(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kamar / Asrama
              </label>
              <input
                type="text"
                value={dormitoryRoom}
                onChange={(e) => setDormitoryRoom(e.target.value)}
                placeholder="Asrama Al-Fatih 01"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Wali Santri
              </label>
              <input
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Bpk. Abdullah"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                No. HP / WA Wali
              </label>
              <input
                type="tel"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto bg-secondary hover:bg-secondary-dark disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? "Menyimpan..." : "Simpan Data Santri"}</span>
          </button>
        </form>
      )}

      {!isWaliOnly && (
        <div className="bg-surface rounded-2xl border border-slate-200 p-3 flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NIS santri..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["all", "aktif", "cuti", "lulus"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize ${
                  statusFilter === st
                    ? "bg-primary text-white"
                    : "bg-canvas text-slate-600"
                }`}
              >
                {st === "all" ? "Semua" : st}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat data santri...</span>
        </div>
      ) : students.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <Users className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-xs text-slate-500">
            {isWaliOnly
              ? "Akun Anda belum ditautkan ke data santri. Silakan hubungi Admin IT atau Sekretariat Pesantren."
              : "Belum ada data santri."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {students.map((st) => {
            const guardian = st.student_guardians?.[0]?.guardians;
            return (
              <div
                key={st.id}
                className="bg-surface rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-primary/5 text-primary">
                      {st.nis}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 capitalize">
                      {st.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-primary font-heading mt-1">
                    {st.full_name} ({st.gender})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Angkatan {st.entry_year}
                    {st.dormitory_room ? ` • ${st.dormitory_room}` : ""}
                    {guardian ? ` • Wali: ${guardian.full_name}` : ""}
                  </p>
                </div>

                {canManage && (
                  <select
                    value={st.status}
                    onChange={(e) =>
                      void handleStatusChange(
                        st.id,
                        e.target.value as StudentStatus
                      )
                    }
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-canvas font-semibold text-primary"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="cuti">Cuti</option>
                    <option value="lulus">Lulus</option>
                    <option value="keluar">Keluar</option>
                  </select>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
