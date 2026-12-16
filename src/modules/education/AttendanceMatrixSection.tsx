import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Loader2,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

export interface MatrixAttendanceRow {
  id: string;
  student_id: string;
  attendance_date: string;
  status: string;
  activity_type: string;
  notes: string | null;
}

export interface MatrixStudentOption {
  id: string;
  nis?: string | null;
  full_name: string;
}

interface AttendanceMatrixSectionProps {
  students: MatrixStudentOption[];
  attStudentId: string;
  setAttStudentId: (id: string) => void;
  attMonth: string;
  setAttMonth: (month: string) => void;
  attendance: MatrixAttendanceRow[];
  onReloadMonth: () => Promise<void>;
  onError: (msg: string | null) => void;
}

const DEFAULT_DAILY_HABITS = [
  "Sholat Subuh",
  "Sholat Dzuhur",
  "Sholat Ashar",
  "Sholat Maghrib",
  "Sholat Isya",
  "KBM Pagi",
  "Tahfidz / Setoran",
  "Kajian Kitab",
];

const STORAGE_KEY = "pesantren_os_custom_daily_habits_v1";

const DAY_NAMES_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function loadSavedHabits(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DAILY_HABITS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
    }
  } catch {
    // abaikan jika localStorage tidak tersedia
  }
  return DEFAULT_DAILY_HABITS;
}

export function AttendanceMatrixSection({
  students,
  attStudentId,
  setAttStudentId,
  attMonth,
  setAttMonth,
  attendance,
  onReloadMonth,
  onError,
}: AttendanceMatrixSectionProps) {
  const { user, hasRole } = useAuth();
  const canEdit = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "kepala_bagian",
    "ustaz_pengurus",
  ]);

  const [habits, setHabits] = useState<string[]>(() => loadSavedHabits());
  const [customizeMode, setCustomizeMode] = useState(false);
  const [newHabitInput, setNewHabitInput] = useState("");
  const [editingHabitIdx, setEditingHabitIdx] = useState<number | null>(null);
  const [editingHabitName, setEditingHabitName] = useState("");
  const [savingCellKey, setSavingCellKey] = useState<string | null>(null);

  // Panel ubah status saat mengetuk kotak yang sudah terisi
  const [selectedCell, setSelectedCell] = useState<{
    habitName: string;
    dateStr: string;
    dayNum: number;
    existing: MatrixAttendanceRow | null;
  } | null>(null);
  const [editStatus, setEditStatus] = useState<string>("hadir");
  const [editNotes, setEditNotes] = useState<string>("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Muat daftar kegiatan terpusat dari Supabase agar sinkron di semua akun
  useEffect(() => {
    if (!supabase) return;
    void supabase
      .from("app_shared_settings")
      .select("value")
      .eq("key", "daily_attendance_habits")
      .maybeSingle()
      .then(({ data }) => {
        if (data && Array.isArray(data.value) && data.value.length > 0) {
          setHabits(data.value.filter((x): x is string => typeof x === "string" && x.trim().length > 0));
        }
      });
  }, []);

  const persistHabitsToCloud = async (nextHabits: string[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextHabits));
    } catch {
      // abaikan
    }
    if (!supabase || !canEdit || !user) return;
    await supabase.from("app_shared_settings").upsert({
      key: "daily_attendance_habits",
      value: nextHabits,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    });
  };

  const monthMeta = useMemo(() => {
    const [yStr, mStr] = attMonth.split("-");
    const year = Number(yStr) || new Date().getFullYear();
    const month = Number(mStr) || new Date().getMonth() + 1;
    const daysInMonth = new Date(year, month, 0).getDate();

    const days = Array.from({ length: daysInMonth }, (_, idx) => {
      const dayNum = idx + 1;
      const dateObj = new Date(year, month - 1, dayNum);
      const dow = dateObj.getDay();
      const mm = String(month).padStart(2, "0");
      const dd = String(dayNum).padStart(2, "0");
      return {
        dayNum,
        dayName: DAY_NAMES_ID[dow],
        isFriday: dow === 5,
        isSunday: dow === 0,
        dateStr: `${year}-${mm}-${dd}`,
        weekIndex: Math.floor(idx / 7),
      };
    });

    const weeks: { weekNum: number; count: number }[] = [];
    days.forEach((d) => {
      const w = d.weekIndex + 1;
      const last = weeks[weeks.length - 1];
      if (last && last.weekNum === w) {
        last.count += 1;
      } else {
        weeks.push({ weekNum: w, count: 1 });
      }
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    const monthLabel = `${MONTH_NAMES_ID[month - 1] ?? ""} ${year}`;

    return { days, weeks, todayStr, monthLabel };
  }, [attMonth]);

  const displayedHabits = habits;

  // Hitung ringkasan total Hadir, Izin, Sakit, Alpha seluruh kegiatan yang tampil
  const monthlyTotals = useMemo(() => {
    const seen = new Map<string, string>();
    attendance.forEach((a) => {
      if (displayedHabits.includes(a.activity_type)) {
        seen.set(`${a.activity_type}__${a.attendance_date}`, a.status);
      }
    });
    let hadir = 0;
    let izin = 0;
    let sakit = 0;
    let alpha = 0;
    seen.forEach((st) => {
      if (st === "hadir") hadir += 1;
      else if (st === "izin") izin += 1;
      else if (st === "sakit") sakit += 1;
      else if (st === "alpha") alpha += 1;
    });
    return { hadir, izin, sakit, alpha };
  }, [attendance, displayedHabits]);

  const monthOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    const now = new Date();
    for (let offset = -6; offset <= 6; offset += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const lbl = `${MONTH_NAMES_ID[d.getMonth()]} ${d.getFullYear()}`;
      opts.push({ value: val, label: lbl });
    }
    return opts;
  }, []);

  const handleCellClick = async (
    habitName: string,
    dateStr: string,
    dayNum: number,
    existing: MatrixAttendanceRow | undefined
  ) => {
    if (!canEdit || !supabase || !user || !attStudentId) return;
    onError(null);

    if (existing) {
      setSelectedCell({
        habitName,
        dateStr,
        dayNum,
        existing,
      });
      setEditStatus(existing.status);
      setEditNotes(existing.notes ?? "");
      return;
    }

    const key = `${habitName}__${dateStr}`;
    setSavingCellKey(key);
    try {
      const { error: insErr } = await supabase.from("attendance").insert({
        student_id: attStudentId,
        activity_type: habitName,
        status: "hadir",
        attendance_date: dateStr,
        recorded_by: user.id,
      });
      if (insErr) {
        onError(`Gagal menyimpan absensi: ${insErr.message}`);
        return;
      }
      await onReloadMonth();
    } finally {
      setSavingCellKey(null);
    }
  };

  const handleSaveCellChange = async (newStatus: string) => {
    if (!selectedCell || !supabase || !user || !attStudentId) return;
    setSavingEdit(true);
    onError(null);

    try {
      if (newStatus === "hapus") {
        const { data: deletedRows, error: delErr } = await supabase
          .from("attendance")
          .delete()
          .eq("student_id", attStudentId)
          .eq("activity_type", selectedCell.habitName)
          .eq("attendance_date", selectedCell.dateStr)
          .select("id");
        if (delErr) {
          onError(`Gagal menghapus absensi: ${delErr.message}`);
          return;
        }
        if (!deletedRows || deletedRows.length === 0) {
          onError("Data absensi tidak terhapus. Pastikan SQL policy DELETE pada tabel attendance sudah dijalankan.");
          return;
        }
      } else if (selectedCell.existing) {
        const { error: updErr } = await supabase
          .from("attendance")
          .update({
            status: newStatus,
            notes: editNotes.trim() || null,
          })
          .eq("id", selectedCell.existing.id);
        if (updErr) {
          onError(`Gagal mengubah absensi: ${updErr.message}`);
          return;
        }
      } else {
        const { error: insErr } = await supabase.from("attendance").insert({
          student_id: attStudentId,
          activity_type: selectedCell.habitName,
          status: newStatus,
          attendance_date: selectedCell.dateStr,
          notes: editNotes.trim() || null,
          recorded_by: user.id,
        });
        if (insErr) {
          onError(`Gagal menyimpan absensi: ${insErr.message}`);
          return;
        }
      }

      setSelectedCell(null);
      await onReloadMonth();
    } finally {
      setSavingEdit(false);
    }
  };

  const updateAndSyncHabits = (updater: (prev: string[]) => string[]) => {
    setHabits((prev) => {
      const next = updater(prev);
      void persistHabitsToCloud(next);
      return next;
    });
  };

  const handleAddHabit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newHabitInput.trim();
    if (!trimmed) return;
    if (!habits.includes(trimmed)) {
      updateAndSyncHabits((prev) => [...prev, trimmed]);
    }
    setNewHabitInput("");
  };

  const handleMoveHabit = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= habits.length) return;
    updateAndSyncHabits((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleDeleteHabit = (index: number) => {
    if (habits.length <= 1) return;
    updateAndSyncHabits((prev) => prev.filter((_, i) => i !== index));
    if (editingHabitIdx === index) {
      setEditingHabitIdx(null);
      setEditingHabitName("");
    }
  };

  const handleSaveRename = (index: number) => {
    const trimmed = editingHabitName.trim();
    if (!trimmed) return;
    updateAndSyncHabits((prev) => prev.map((h, i) => (i === index ? trimmed : h)));
    setEditingHabitIdx(null);
    setEditingHabitName("");
  };

  const handleResetDefault = () => {
    updateAndSyncHabits(() => DEFAULT_DAILY_HABITS);
    setEditingHabitIdx(null);
  };

  return (
    <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-4 shadow-sm">
      {/* Header Judul & Tombol Kustomisasi */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-primary font-heading">
            Matriks Absensi Harian Santri
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ketuk kotak kosong untuk menandai <strong>Hadir</strong>. Ketuk kotak yang sudah terisi untuk <strong>mengubah status</strong> atau catatan.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setCustomizeMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
              customizeMode
                ? "bg-primary text-white border-primary"
                : "bg-slate-50 text-primary border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            {customizeMode ? "Selesai Kustomisasi" : "Kustomisasi Tabel"}
          </button>
        )}
      </div>

      {/* Filter Santri & Bulan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          value={attStudentId}
          onChange={(e) => {
            setAttStudentId(e.target.value);
            setSelectedCell(null);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800"
        >
          {students.length === 0 ? (
            <option value="">Belum ada data santri</option>
          ) : (
            students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nis ? `${s.nis} — ` : ""}
                {s.full_name}
              </option>
            ))
          )}
        </select>

        <select
          value={attMonth}
          onChange={(e) => {
            setAttMonth(e.target.value);
            setSelectedCell(null);
          }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800"
        >
          {monthOptions.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Ringkasan Total Absensi Bulanan (Hadir, Izin, Sakit, Alpha) */}
      <div className="grid grid-cols-4 gap-2">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
            Hadir
          </p>
          <p className="text-base font-bold text-emerald-800 mt-0.5">
            {monthlyTotals.hadir}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-2 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">
            Izin
          </p>
          <p className="text-base font-bold text-amber-800 mt-0.5">
            {monthlyTotals.izin}
          </p>
        </div>
        <div className="rounded-xl border border-orange-200 bg-orange-50/70 px-2.5 py-2 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-orange-700">
            Sakit
          </p>
          <p className="text-base font-bold text-orange-800 mt-0.5">
            {monthlyTotals.sakit}
          </p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 px-2.5 py-2 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-red-700">
            Alpha
          </p>
          <p className="text-base font-bold text-red-800 mt-0.5">
            {monthlyTotals.alpha}
          </p>
        </div>
      </div>

      {/* Panel Kustomisasi Tabel */}
      {customizeMode && canEdit && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-primary">
              Mode Kustomisasi Aktif — Ubah nama, geser urutan, atau hapus baris kegiatan di tabel.
            </p>
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Default
            </button>
          </div>
        </div>
      )}

      {/* Panel Ubah Status Sel yang Sudah Terceklis */}
      {selectedCell && canEdit && (
        <div className="rounded-xl border border-secondary/30 bg-emerald-50/60 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-secondary">
                Ubah Status Kehadiran
              </p>
              <p className="text-xs font-bold text-primary mt-0.5">
                {selectedCell.habitName} • {selectedCell.dayNum} {monthMeta.monthLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCell(null)}
              className="p-1 rounded-lg text-slate-500 hover:bg-white"
              aria-label="Tutup panel ubah status"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {[
              { code: "hadir", label: "Hadir", cls: "bg-emerald-600 text-white border-emerald-600" },
              { code: "izin", label: "Izin", cls: "bg-amber-500 text-white border-amber-500" },
              { code: "sakit", label: "Sakit", cls: "bg-orange-500 text-white border-orange-500" },
              { code: "alpha", label: "Alpha", cls: "bg-red-600 text-white border-red-600" },
            ].map((opt) => (
              <button
                key={opt.code}
                type="button"
                disabled={savingEdit}
                onClick={() => setEditStatus(opt.code)}
                className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  editStatus === opt.code
                    ? opt.cls
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              disabled={savingEdit}
              onClick={() => void handleSaveCellChange("hapus")}
              className="px-2.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 col-span-2 sm:col-span-1"
            >
              Hapus Centang
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Catatan opsional (mis. Izin pulang / Sakit demam)..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
            />
            <button
              type="button"
              disabled={savingEdit}
              onClick={() => void handleSaveCellChange(editStatus)}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Simpan Perubahan
            </button>
          </div>
        </div>
      )}

      {/* Tabel Matriks Bulanan */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full border-collapse text-xs">
          <thead>
            {/* Baris 1: Kegiatan Harian, Total Absensi (4 kolom), Minggu 1-5 */}
            <tr>
              <th className="sticky left-0 z-20 bg-primary text-white text-left px-3 py-2.5 font-semibold border-b border-r border-white/15 min-w-[170px]">
                Kegiatan Harian
              </th>
              <th
                colSpan={4}
                className="bg-primary text-white text-center px-2 py-2.5 font-semibold border-b border-r border-white/15"
              >
                Total Absensi
              </th>
              {monthMeta.weeks.map((w) => (
                <th
                  key={w.weekNum}
                  colSpan={w.count}
                  className={`text-center py-2 font-semibold border-b border-r border-white/15 text-white ${
                    w.weekNum % 2 === 1 ? "bg-[#1B3757]" : "bg-[#142B45]"
                  }`}
                >
                  Minggu {w.weekNum}
                </th>
              ))}
            </tr>

            {/* Baris 2: Jumlah Kegiatan, Sub-kolom H/I/S/A, dan Tanggal 1..31 */}
            <tr>
              <th className="sticky left-0 z-20 bg-[#1B3757] text-slate-100 text-left px-3 py-1.5 text-[11px] font-medium border-b border-r border-white/15">
                Jumlah Kegiatan: {displayedHabits.length}
              </th>
              <th
                title="Hadir"
                className="bg-[#1B3757] text-emerald-300 text-center px-1.5 py-1.5 text-[11px] font-bold border-b border-r border-white/15 min-w-[28px]"
              >
                H
              </th>
              <th
                title="Izin"
                className="bg-[#1B3757] text-amber-300 text-center px-1.5 py-1.5 text-[11px] font-bold border-b border-r border-white/15 min-w-[28px]"
              >
                I
              </th>
              <th
                title="Sakit"
                className="bg-[#1B3757] text-orange-300 text-center px-1.5 py-1.5 text-[11px] font-bold border-b border-r border-white/15 min-w-[28px]"
              >
                S
              </th>
              <th
                title="Alpha"
                className="bg-[#1B3757] text-red-300 text-center px-1.5 py-1.5 text-[11px] font-bold border-b border-r border-white/15 min-w-[28px]"
              >
                A
              </th>
              {monthMeta.days.map((d) => {
                const isToday = d.dateStr === monthMeta.todayStr;
                return (
                  <th
                    key={d.dateStr}
                    className={`text-center px-1 py-1.5 text-[11px] font-semibold border-b border-r border-white/10 min-w-[30px] ${
                      isToday
                        ? "bg-secondary text-white"
                        : "bg-[#1E3F63] text-slate-100"
                    }`}
                  >
                    {d.dayNum}
                  </th>
                );
              })}
            </tr>

            {/* Baris 3: Bulan, Sub-keterangan Total, dan Nama Hari */}
            <tr>
              <th className="sticky left-0 z-20 bg-[#244970] text-slate-200 text-left px-3 py-1.5 text-[11px] font-medium border-b border-r border-white/15">
                Bulan {attMonth}
              </th>
              <th className="bg-[#244970] text-slate-200 text-center px-1 py-1 text-[10px] border-b border-r border-white/10">
                Hdr
              </th>
              <th className="bg-[#244970] text-slate-200 text-center px-1 py-1 text-[10px] border-b border-r border-white/10">
                Izn
              </th>
              <th className="bg-[#244970] text-slate-200 text-center px-1 py-1 text-[10px] border-b border-r border-white/10">
                Skt
              </th>
              <th className="bg-[#244970] text-slate-200 text-center px-1 py-1 text-[10px] border-b border-r border-white/15">
                Alp
              </th>
              {monthMeta.days.map((d) => (
                <th
                  key={`day-${d.dateStr}`}
                  className={`text-center px-1 py-1 text-[10px] font-medium border-b border-r border-white/10 bg-[#244970] ${
                    d.isFriday
                      ? "text-accent font-semibold"
                      : d.isSunday
                      ? "text-amber-200"
                      : "text-slate-200"
                  }`}
                >
                  {d.dayName}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {displayedHabits.map((habitName, rowIdx) => {
              const statusByDate = new Map<string, string>();
              attendance
                .filter((a) => a.activity_type === habitName)
                .forEach((a) => {
                  statusByDate.set(a.attendance_date, a.status);
                });

              let countH = 0;
              let countI = 0;
              let countS = 0;
              let countA = 0;
              statusByDate.forEach((st) => {
                if (st === "hadir") countH += 1;
                else if (st === "izin") countI += 1;
                else if (st === "sakit") countS += 1;
                else if (st === "alpha") countA += 1;
              });

              return (
                <tr
                  key={`${habitName}-${rowIdx}`}
                  className="hover:bg-slate-50/70 transition-colors"
                >
                  {/* Kolom Nama Kegiatan + Kontrol Kustomisasi */}
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 font-medium text-slate-800 border-b border-r border-slate-200">
                    {customizeMode && editingHabitIdx === rowIdx ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={editingHabitName}
                          onChange={(e) => setEditingHabitName(e.target.value)}
                          className="w-full px-2 py-1 rounded-lg border border-primary text-xs"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(rowIdx)}
                          className="p-1 rounded-lg bg-secondary text-white"
                          title="Simpan nama"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate">{habitName}</span>
                        {customizeMode && canEdit && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingHabitIdx(rowIdx);
                                setEditingHabitName(habitName);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-primary hover:bg-slate-100"
                              title="Ubah nama"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={rowIdx === 0}
                              onClick={() => handleMoveHabit(rowIdx, -1)}
                              className="p-1 rounded text-slate-500 hover:text-primary hover:bg-slate-100 disabled:opacity-30"
                              title="Geser naik"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={rowIdx === displayedHabits.length - 1}
                              onClick={() => handleMoveHabit(rowIdx, 1)}
                              className="p-1 rounded text-slate-500 hover:text-primary hover:bg-slate-100 disabled:opacity-30"
                              title="Geser turun"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={displayedHabits.length <= 1}
                              onClick={() => handleDeleteHabit(rowIdx)}
                              className="p-1 rounded text-red-500 hover:bg-red-50 disabled:opacity-30"
                              title="Hapus baris"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </td>

                  {/* 4 Kolom Total per Kegiatan: H, I, S, A */}
                  <td className="text-center px-1.5 py-2 font-bold text-emerald-700 border-b border-r border-slate-200 bg-emerald-50/30">
                    {countH}
                  </td>
                  <td className="text-center px-1.5 py-2 font-bold text-amber-600 border-b border-r border-slate-200 bg-amber-50/30">
                    {countI}
                  </td>
                  <td className="text-center px-1.5 py-2 font-bold text-orange-600 border-b border-r border-slate-200 bg-orange-50/30">
                    {countS}
                  </td>
                  <td className="text-center px-1.5 py-2 font-bold text-red-600 border-b border-r border-slate-200 bg-red-50/30">
                    {countA}
                  </td>

                  {/* Sel Tanggal 1..31 */}
                  {monthMeta.days.map((d) => {
                    const record = attendance.find(
                      (a) =>
                        a.activity_type === habitName &&
                        a.attendance_date === d.dateStr
                    );
                    const cellKey = `${habitName}__${d.dateStr}`;
                    const isSaving = savingCellKey === cellKey;
                    const isSelected =
                      selectedCell?.habitName === habitName &&
                      selectedCell?.dateStr === d.dateStr;

                    return (
                      <td
                        key={d.dateStr}
                        className={`text-center p-1 border-b border-r border-slate-100 ${
                          isSelected ? "bg-emerald-50" : ""
                        }`}
                      >
                        <button
                          type="button"
                          disabled={!canEdit || isSaving}
                          onClick={() =>
                            void handleCellClick(habitName, d.dateStr, d.dayNum, record)
                          }
                          title={
                            record
                              ? `${habitName} (${d.dateStr}): ${record.status}${
                                  record.notes ? ` — ${record.notes}` : ""
                                } (Ketuk untuk ubah)`
                              : `${habitName} (${d.dateStr}): Ketuk untuk tandai Hadir`
                          }
                          className={`w-6 h-6 rounded-md inline-flex items-center justify-center border transition ${
                            isSaving
                              ? "border-slate-300 bg-slate-100"
                              : record?.status === "hadir"
                              ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                              : record?.status === "izin"
                              ? "bg-amber-400 border-amber-500 text-white font-bold text-[10px] hover:bg-amber-500"
                              : record?.status === "sakit"
                              ? "bg-orange-500 border-orange-600 text-white font-bold text-[10px] hover:bg-orange-600"
                              : record?.status === "alpha"
                              ? "bg-red-500 border-red-600 text-white hover:bg-red-600"
                              : "bg-white border-slate-300 hover:border-primary/60"
                          } ${isSelected ? "ring-2 ring-primary ring-offset-1" : ""}`}
                        >
                          {isSaving ? (
                            <Loader2 className="w-3 h-3 animate-spin text-slate-500" />
                          ) : record?.status === "hadir" ? (
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          ) : record?.status === "izin" ? (
                            "I"
                          ) : record?.status === "sakit" ? (
                            "S"
                          ) : record?.status === "alpha" ? (
                            <X className="w-3.5 h-3.5 stroke-[2.5]" />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Legenda Status */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-emerald-600 text-white inline-flex items-center justify-center">
            <Check className="w-3 h-3 stroke-[2.5]" />
          </span>
          Hadir (H)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-amber-400 text-white font-bold text-[10px] inline-flex items-center justify-center">
            I
          </span>
          Izin (I)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-orange-500 text-white font-bold text-[10px] inline-flex items-center justify-center">
            S
          </span>
          Sakit (S)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded bg-red-500 text-white inline-flex items-center justify-center">
            <X className="w-3 h-3 stroke-[2.5]" />
          </span>
          Alpha (A)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-4 rounded border border-slate-300 bg-white inline-block" />
          Belum dicatat
        </span>
      </div>

      {/* Form Tambah Baris Kegiatan Baru */}
      {canEdit && (
        <form onSubmit={handleAddHabit} className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            value={newHabitInput}
            onChange={(e) => setNewHabitInput(e.target.value)}
            placeholder="Tambah baris kegiatan baru (mis: Sholat Dhuha / Piket Asrama)..."
            className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Baris Kegiatan
          </button>
        </form>
      )}
    </div>
  );
}
