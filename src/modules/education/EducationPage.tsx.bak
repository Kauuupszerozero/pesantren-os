import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  Check,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type TabKey = "master" | "schedules" | "activities" | "attendance" | "grades";
type PeriodType = "harian" | "bulanan" | "tahunan";

interface ClassRow {
  id: string;
  name: string;
  level: string;
}

interface SubjectRow {
  id: string;
  code: string;
  name: string;
}

interface StudentOption {
  id: string;
  nis: string;
  full_name: string;
}

interface ScheduleRow {
  id: string;
  day_of_week: string;
  time_slot: string;
  room: string | null;
  classes: { name: string } | null;
  subjects: { name: string } | null;
}

interface AcademicActivityRow {
  id: string;
  period_type: PeriodType;
  title: string;
  schedule_label: string;
  location: string | null;
  pic_name: string | null;
  description: string | null;
}

interface AttendanceRow {
  id: string;
  student_id: string;
  attendance_date: string;
  status: string;
  activity_type: string;
  notes: string | null;
}

interface GradeRow {
  id: string;
  semester: string;
  score: number;
  students: { full_name: string } | null;
  subjects: { name: string } | null;
}

const PERIOD_BADGE: Record<PeriodType, string> = {
  harian: "bg-emerald-50 text-emerald-700 border-emerald-200",
  bulanan: "bg-blue-50 text-blue-700 border-blue-200",
  tahunan: "bg-amber-50 text-amber-800 border-amber-200",
};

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

const SHORT_DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function EducationPage() {
  const { user, hasRole } = useAuth();
  const canManageMaster = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "kepala_bagian",
  ]);
  const canRecord = !hasRole("wali_santri");

  const [tab, setTab] = useState<TabKey>("activities");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [activities, setActivities] = useState<AcademicActivityRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [grades, setGrades] = useState<GradeRow[]>([]);

  const [className, setClassName] = useState("");
  const [classLevel, setClassLevel] = useState("Wustho");
  const [subjectCode, setSubjectCode] = useState("");
  const [subjectName, setSubjectName] = useState("");

  const [schClassId, setSchClassId] = useState("");
  const [schSubjectId, setSchSubjectId] = useState("");
  const [schDay, setSchDay] = useState("Senin");
  const [schTime, setSchTime] = useState("08:00 - 09:30");

  // State Jadwal Kegiatan (Harian, Bulanan, Tahunan)
  const [actPeriodFilter, setActPeriodFilter] = useState<PeriodType | "all">(
    "all"
  );
  const [actPeriod, setActPeriod] = useState<PeriodType>("harian");
  const [actTitle, setActTitle] = useState("");
  const [actScheduleLabel, setActScheduleLabel] = useState("");
  const [actLocation, setActLocation] = useState("");
  const [actPic, setActPic] = useState("");
  const [actDesc, setActDesc] = useState("");

  // State Matriks Kehadiran Harian
  const [attStudentId, setAttStudentId] = useState("");
  const [attMonth, setAttMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [customHabitInput, setCustomHabitInput] = useState("");
  const [customHabits, setCustomHabits] = useState<string[]>([]);
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [attActivityType, setAttActivityType] = useState("Sholat Subuh");
  const [attStatus, setAttStatus] = useState("izin");
  const [attDate, setAttDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [attNotes, setAttNotes] = useState("");

  const [grdStudentId, setGrdStudentId] = useState("");
  const [grdSubjectId, setGrdSubjectId] = useState("");
  const [grdScore, setGrdScore] = useState("85");

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const [clsRes, subRes, stdRes, schRes, actRes, grdRes] = await Promise.all([
      supabase.from("classes").select("id, name, level").order("name"),
      supabase.from("subjects").select("id, code, name").order("name"),
      supabase
        .from("students")
        .select("id, nis, full_name")
        .eq("status", "aktif")
        .order("full_name"),
      supabase
        .from("schedules")
        .select("id, day_of_week, time_slot, room, classes(name), subjects(name)")
        .order("created_at", { ascending: false }),
      supabase
        .from("academic_activities")
        .select(
          "id, period_type, title, schedule_label, location, pic_name, description"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("grades")
        .select("id, semester, score, students(full_name), subjects(name)")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    if (clsRes.error || subRes.error) {
      setError("Gagal memuat data akademik.");
    } else {
      const cList = (clsRes.data as ClassRow[]) ?? [];
      const sList = (subRes.data as SubjectRow[]) ?? [];
      const stList = (stdRes.data as StudentOption[]) ?? [];
      setClasses(cList);
      setSubjects(sList);
      setStudents(stList);
      setSchedules((schRes.data as unknown as ScheduleRow[]) ?? []);
      setActivities((actRes.data as AcademicActivityRow[]) ?? []);
      setGrades((grdRes.data as unknown as GradeRow[]) ?? []);

      if (cList.length > 0) {
        setSchClassId((v) => v || cList[0].id);
      }
      if (sList.length > 0) {
        setSchSubjectId((v) => v || sList[0].id);
        setGrdSubjectId((v) => v || sList[0].id);
      }
      if (stList.length > 0) {
        setAttStudentId((v) => v || stList[0].id);
        setGrdStudentId((v) => v || stList[0].id);
      }
    }
    setLoading(false);
  }, []);

  const loadMonthAttendance = useCallback(async () => {
    if (!supabase || !attStudentId || !attMonth) {
      setAttendance([]);
      return;
    }
    const [yrStr, moStr] = attMonth.split("-");
    const year = Number(yrStr);
    const month = Number(moStr);
    if (!year || !month) return;

    const daysInMonth = new Date(year, month, 0).getDate();
    const startDate = `${attMonth}-01`;
    const endDate = `${attMonth}-${String(daysInMonth).padStart(2, "0")}`;

    const { data } = await supabase
      .from("attendance")
      .select("id, student_id, attendance_date, status, activity_type, notes")
      .eq("student_id", attStudentId)
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate);

    setAttendance((data as AttendanceRow[]) ?? []);
  }, [attMonth, attStudentId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    void loadMonthAttendance();
  }, [loadMonthAttendance]);

  const handleAddClass = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !className.trim()) return;
    await supabase.from("classes").insert({
      name: className.trim(),
      level: classLevel,
    });
    setClassName("");
    await loadAll();
  };

  const handleAddSubject = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !subjectCode.trim() || !subjectName.trim()) return;
    await supabase.from("subjects").insert({
      code: subjectCode.trim().toUpperCase(),
      name: subjectName.trim(),
    });
    setSubjectCode("");
    setSubjectName("");
    await loadAll();
  };

  const handleAddSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !schClassId || !schSubjectId) return;
    await supabase.from("schedules").insert({
      class_id: schClassId,
      subject_id: schSubjectId,
      day_of_week: schDay,
      time_slot: schTime,
    });
    await loadAll();
  };

  const handleAddActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !actTitle.trim() || !actScheduleLabel.trim())
      return;
    const { error: actErr } = await supabase.from("academic_activities").insert({
      period_type: actPeriod,
      title: actTitle.trim(),
      schedule_label: actScheduleLabel.trim(),
      location: actLocation.trim() || null,
      pic_name: actPic.trim() || null,
      description: actDesc.trim() || null,
      created_by: user.id,
    });
    if (actErr) {
      setError("Gagal menambah jadwal kegiatan.");
      return;
    }
    setActTitle("");
    setActScheduleLabel("");
    setActLocation("");
    setActPic("");
    setActDesc("");
    await loadAll();
  };

  const handleDeleteActivity = async (id: string) => {
    if (!supabase) return;
    await supabase.from("academic_activities").delete().eq("id", id);
    await loadAll();
  };

  const handleToggleHabitCheck = async (habitName: string, dateStr: string) => {
    if (!supabase || !canRecord || !user || !attStudentId) return;
    setError(null);

    const existing = attendance.find(
      (a) => a.activity_type === habitName && a.attendance_date === dateStr
    );

    if (existing) {
      const { error: delErr } = await supabase
        .from("attendance")
        .delete()
        .eq("id", existing.id);
      if (delErr) {
        setError(`Gagal memperbarui absensi: ${delErr.message}`);
        return;
      }
    } else {
      const { error: insErr } = await supabase.from("attendance").insert({
        student_id: attStudentId,
        activity_type: habitName,
        status: "hadir",
        attendance_date: dateStr,
        recorded_by: user.id,
      });
      if (insErr) {
        setError(`Gagal menyimpan absensi: ${insErr.message}`);
        return;
      }
    }

    await loadMonthAttendance();
  };

  const handleAddDetailedAttendance = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !attStudentId) return;
    setError(null);

    const existing = attendance.find(
      (a) =>
        a.activity_type === attActivityType && a.attendance_date === attDate
    );

    if (existing) {
      await supabase
        .from("attendance")
        .update({ status: attStatus, notes: attNotes.trim() || null })
        .eq("id", existing.id);
    } else {
      await supabase.from("attendance").insert({
        student_id: attStudentId,
        activity_type: attActivityType,
        status: attStatus,
        attendance_date: attDate,
        notes: attNotes.trim() || null,
        recorded_by: user.id,
      });
    }

    setAttNotes("");
    setShowNoteForm(false);
    await loadMonthAttendance();
  };

  const handleAddCustomHabit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customHabitInput.trim();
    if (!trimmed) return;
    if (
      !DEFAULT_DAILY_HABITS.includes(trimmed) &&
      !customHabits.includes(trimmed)
    ) {
      setCustomHabits((prev) => [...prev, trimmed]);
    }
    setCustomHabitInput("");
  };

  const handleAddGrade = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !grdStudentId || !grdSubjectId) return;
    await supabase.from("grades").insert({
      student_id: grdStudentId,
      subject_id: grdSubjectId,
      score: Number(grdScore) || 0,
      recorded_by: user.id,
    });
    await loadAll();
  };

  const filteredActivities = activities.filter(
    (a) => actPeriodFilter === "all" || a.period_type === actPeriodFilter
  );

  // Hitung struktur hari & minggu untuk bulan terpilih
  const [selYearStr, selMonthStr] = attMonth.split("-");
  const selYear = Number(selYearStr) || new Date().getFullYear();
  const selMonth = Number(selMonthStr) || new Date().getMonth() + 1;
  const totalDays = new Date(selYear, selMonth, 0).getDate();

  const daysList = Array.from({ length: totalDays }, (_, i) => {
    const dayNum = i + 1;
    const d = new Date(selYear, selMonth - 1, dayNum);
    const dateStr = `${selYear}-${String(selMonth).padStart(2, "0")}-${String(
      dayNum
    ).padStart(2, "0")}`;
    return {
      dayNum,
      dateStr,
      dayLabel: SHORT_DAYS[d.getDay()],
    };
  });

  const weekGroups: Array<{ label: string; count: number }> = [];
  for (let i = 0; i < daysList.length; i += 7) {
    weekGroups.push({
      label: `Minggu ${Math.floor(i / 7) + 1}`,
      count: Math.min(7, daysList.length - i),
    });
  }

  const allHabits = Array.from(
    new Set([
      ...DEFAULT_DAILY_HABITS,
      ...customHabits,
      ...attendance.map((a) => a.activity_type).filter(Boolean),
    ])
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-primary font-heading">
          M07 • Pendidikan & Akademik
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Jadwal kegiatan pesantren, kelas, mata pelajaran, absensi harian, dan nilai santri.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["activities", "Jadwal Kegiatan"],
            ["schedules", "Jadwal Pelajaran"],
            ["attendance", "Kehadiran"],
            ["grades", "Nilai"],
            ["master", "Kelas & Mapel"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold ${
              tab === key
                ? "bg-primary text-white"
                : "bg-surface border border-slate-200 text-slate-600"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat data akademik...</span>
        </div>
      ) : (
        <>
          {tab === "activities" && (
            <section className="space-y-4">
              {canRecord && (
                <form
                  onSubmit={handleAddActivity}
                  className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
                >
                  <h2 className="text-sm font-bold text-primary font-heading">
                    Buat Jadwal Kegiatan Baru
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Jenis Jadwal *
                      </label>
                      <select
                        value={actPeriod}
                        onChange={(e) =>
                          setActPeriod(e.target.value as PeriodType)
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="harian">Harian</option>
                        <option value="bulanan">Bulanan</option>
                        <option value="tahunan">Tahunan</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Nama Kegiatan *
                      </label>
                      <input
                        type="text"
                        required
                        value={actTitle}
                        onChange={(e) => setActTitle(e.target.value)}
                        placeholder="Contoh: Setoran Tahfidz Subuh / Haflah Akhirussanah"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Waktu / Tanggal *
                      </label>
                      <input
                        type="text"
                        required
                        value={actScheduleLabel}
                        onChange={(e) => setActScheduleLabel(e.target.value)}
                        placeholder="Setiap hari 04:30 - 05:30"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Lokasi
                      </label>
                      <input
                        type="text"
                        value={actLocation}
                        onChange={(e) => setActLocation(e.target.value)}
                        placeholder="Masjid / Aula Pondok"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Penanggung Jawab
                      </label>
                      <input
                        type="text"
                        value={actPic}
                        onChange={(e) => setActPic(e.target.value)}
                        placeholder="Ustadz Ahmad"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Keterangan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={actDesc}
                      onChange={(e) => setActDesc(e.target.value)}
                      placeholder="Catatan singkat pelaksanaan kegiatan..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                  >
                    Simpan Jadwal Kegiatan
                  </button>
                </form>
              )}

              <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-primary font-heading">
                    Daftar Jadwal Kegiatan ({filteredActivities.length})
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(["all", "harian", "bulanan", "tahunan"] as const).map(
                      (p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setActPeriodFilter(p)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize ${
                            actPeriodFilter === p
                              ? "bg-primary text-white"
                              : "bg-canvas text-slate-600"
                          }`}
                        >
                          {p === "all" ? "Semua" : p}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {filteredActivities.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Belum ada jadwal kegiatan untuk kategori ini.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {filteredActivities.map((act) => (
                      <li
                        key={act.id}
                        className="py-3 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize ${
                                PERIOD_BADGE[act.period_type]
                              }`}
                            >
                              {act.period_type}
                            </span>
                            <span className="text-xs font-bold text-primary">
                              {act.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 flex items-center gap-1.5">
                            <CalendarDays className="w-3.5 h-3.5 text-secondary shrink-0" />
                            <span>
                              {act.schedule_label}
                              {act.location ? ` • ${act.location}` : ""}
                              {act.pic_name ? ` • PJ: ${act.pic_name}` : ""}
                            </span>
                          </p>
                          {act.description && (
                            <p className="text-[11px] text-slate-500">
                              {act.description}
                            </p>
                          )}
                        </div>

                        {canRecord && (
                          <button
                            type="button"
                            title="Hapus jadwal"
                            onClick={() => void handleDeleteActivity(act.id)}
                            className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {tab === "master" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
                <h2 className="text-sm font-bold text-primary font-heading">
                  Daftar Kelas ({classes.length})
                </h2>
                {canManageMaster && (
                  <form onSubmit={handleAddClass} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      placeholder="Kelas VII A"
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                    <select
                      value={classLevel}
                      onChange={(e) => setClassLevel(e.target.value)}
                      className="px-2 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="Ula">Ula</option>
                      <option value="Wustho">Wustho</option>
                      <option value="Ulya">Ulya</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                    >
                      +
                    </button>
                  </form>
                )}
                <ul className="divide-y divide-slate-100 text-xs">
                  {classes.map((c) => (
                    <li key={c.id} className="py-2 flex justify-between">
                      <span className="font-semibold text-primary">{c.name}</span>
                      <span className="text-slate-500">{c.level}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
                <h2 className="text-sm font-bold text-primary font-heading">
                  Mata Pelajaran ({subjects.length})
                </h2>
                {canManageMaster && (
                  <form onSubmit={handleAddSubject} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={subjectCode}
                      onChange={(e) => setSubjectCode(e.target.value)}
                      placeholder="FQH"
                      className="w-20 px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                    <input
                      type="text"
                      required
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                      placeholder="Fiqih Ibadah"
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                    >
                      +
                    </button>
                  </form>
                )}
                <ul className="divide-y divide-slate-100 text-xs">
                  {subjects.map((s) => (
                    <li key={s.id} className="py-2 flex justify-between">
                      <span className="font-semibold text-primary">{s.name}</span>
                      <span className="font-mono text-slate-500">{s.code}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {tab === "schedules" && (
            <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
              <h2 className="text-sm font-bold text-primary font-heading">
                Jadwal Pelajaran
              </h2>
              {canManageMaster && classes.length > 0 && subjects.length > 0 && (
                <form
                  onSubmit={handleAddSchedule}
                  className="grid grid-cols-2 sm:grid-cols-5 gap-2"
                >
                  <select
                    value={schClassId}
                    onChange={(e) => setSchClassId(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={schSubjectId}
                    onChange={(e) => setSchSubjectId(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={schDay}
                    onChange={(e) => setSchDay(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                  >
                    {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"].map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    type="text"
                    value={schTime}
                    onChange={(e) => setSchTime(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300"
                  />
                  <button
                    type="submit"
                    className="col-span-2 sm:col-span-1 px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                  >
                    Tambah
                  </button>
                </form>
              )}
              <ul className="divide-y divide-slate-100 text-xs">
                {schedules.length === 0 ? (
                  <li className="py-4 text-center text-slate-400">
                    Belum ada jadwal.
                  </li>
                ) : (
                  schedules.map((sc) => (
                    <li key={sc.id} className="py-2.5 flex justify-between gap-2">
                      <div>
                        <p className="font-semibold text-primary">
                          {sc.subjects?.name ?? "-"} • {sc.classes?.name ?? "-"}
                        </p>
                        <p className="text-slate-500">
                          {sc.day_of_week}, {sc.time_slot}
                        </p>
                      </div>
                      <BookOpen className="w-4 h-4 text-secondary shrink-0" />
                    </li>
                  ))
                )}
              </ul>
            </section>
          )}

          {tab === "attendance" && (
            <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-primary font-heading">
                    Matriks Absensi Harian Santri
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {canRecord
                      ? "Ketuk kotak tanggal untuk mencentang kehadiran Sholat Berjamaah, KBM, Tahfidz, dan kegiatan lainnya."
                      : "Rekap kehadiran harian anak per kegiatan dalam satu bulan."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(canRecord || students.length > 1) && (
                    <select
                      value={attStudentId}
                      onChange={(e) => setAttStudentId(e.target.value)}
                      className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-semibold text-primary"
                    >
                      {students.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.nis} — {st.full_name}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    type="month"
                    value={attMonth}
                    onChange={(e) => setAttMonth(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-semibold text-primary"
                  />
                </div>
              </div>

              {students.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  Belum ada data santri yang dapat ditampilkan.
                </p>
              ) : (
                <>
                  {/* Matriks Absensi Bulanan Bergaya Habit Tracker */}
                  <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-sm">
                    <table className="border-collapse text-xs w-max min-w-full">
                      <thead>
                        {/* Baris 1: Judul Kiri + Grup Minggu 1..5 */}
                        <tr className="bg-primary text-white">
                          <th className="sticky left-0 z-20 bg-primary px-3 py-2 text-left font-bold border-r border-white/15 min-w-[160px]">
                            Kegiatan Harian
                          </th>
                          <th className="sticky left-[160px] z-20 bg-primary px-2.5 py-2 text-center font-bold border-r border-white/20 min-w-[56px]">
                            Total
                          </th>
                          {weekGroups.map((wg) => (
                            <th
                              key={wg.label}
                              colSpan={wg.count}
                              className="bg-[#6ea8d3] text-slate-900 font-bold text-center py-1.5 px-2 border-r border-white/50"
                            >
                              {wg.label}
                            </th>
                          ))}
                        </tr>

                        {/* Baris 2: Jumlah Kegiatan + Tanggal 1..31 */}
                        <tr className="bg-[#2a4a6a] text-white text-[11px]">
                          <th className="sticky left-0 z-20 bg-[#2a4a6a] px-3 py-1.5 text-left font-medium border-r border-white/15">
                            Jumlah Kegiatan: {allHabits.length}
                          </th>
                          <th className="sticky left-[160px] z-20 bg-[#2a4a6a] px-2.5 py-1.5 text-center font-medium border-r border-white/20">
                            Hadir
                          </th>
                          {daysList.map((d) => (
                            <th
                              key={`num-${d.dayNum}`}
                              className="bg-[#93c1e3] text-slate-900 font-bold text-center py-1 w-8 min-w-[32px] border-r border-white/40"
                            >
                              {d.dayNum}
                            </th>
                          ))}
                        </tr>

                        {/* Baris 3: Nama Hari (Sen..Min) */}
                        <tr className="bg-[#1e3a56] text-white text-[10px]">
                          <th className="sticky left-0 z-20 bg-[#1e3a56] px-3 py-1 text-left font-normal text-slate-300 border-r border-white/15">
                            Bulan {attMonth}
                          </th>
                          <th className="sticky left-[160px] z-20 bg-[#1e3a56] px-2 py-1 border-r border-white/20" />
                          {daysList.map((d) => (
                            <th
                              key={`day-${d.dayNum}`}
                              className="bg-[#a8cfeb] text-slate-800 font-semibold text-center py-1 border-r border-white/40"
                            >
                              {d.dayLabel}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-200 bg-white">
                        {allHabits.map((habit) => {
                          const hadirCount = attendance.filter(
                            (a) =>
                              a.activity_type === habit && a.status === "hadir"
                          ).length;

                          return (
                            <tr key={habit} className="hover:bg-slate-50">
                              <td className="sticky left-0 z-10 bg-white px-3 py-2 font-semibold text-primary border-r border-slate-200 whitespace-nowrap">
                                {habit}
                              </td>
                              <td className="sticky left-[160px] z-10 bg-slate-50 px-2.5 py-2 text-center font-bold text-secondary border-r border-slate-200">
                                {hadirCount}
                              </td>

                              {daysList.map((d) => {
                                const record = attendance.find(
                                  (a) =>
                                    a.activity_type === habit &&
                                    a.attendance_date === d.dateStr
                                );
                                const status = record?.status;

                                return (
                                  <td
                                    key={`${habit}-${d.dayNum}`}
                                    className="p-1 text-center border-r border-slate-100"
                                  >
                                    <button
                                      type="button"
                                      disabled={!canRecord}
                                      title={
                                        record?.notes
                                          ? `${habit} (${d.dateStr}): ${status} — ${record.notes}`
                                          : `${habit} (${d.dateStr}): ${
                                              status ?? "Belum dicatat"
                                            }`
                                      }
                                      onClick={() =>
                                        void handleToggleHabitCheck(
                                          habit,
                                          d.dateStr
                                        )
                                      }
                                      className={`w-6 h-6 rounded border inline-flex items-center justify-center transition ${
                                        status === "hadir"
                                          ? "bg-emerald-500 border-emerald-600 text-white"
                                          : status === "alpha"
                                            ? "bg-red-500 border-red-600 text-white"
                                            : status === "izin" ||
                                                status === "sakit"
                                              ? "bg-amber-400 border-amber-500 text-white font-bold text-[10px]"
                                              : "bg-white border-[#8bbce0] hover:bg-sky-50"
                                      } ${
                                        canRecord
                                          ? "cursor-pointer"
                                          : "cursor-default"
                                      }`}
                                    >
                                      {status === "hadir" && (
                                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                                      )}
                                      {status === "alpha" && (
                                        <X className="w-3.5 h-3.5 stroke-[3]" />
                                      )}
                                      {status === "izin" && "I"}
                                      {status === "sakit" && "S"}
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

                  {/* Legenda & Aksi Tambahan */}
                  <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-4 h-4 rounded bg-emerald-500 text-white inline-flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                        Hadir
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-4 h-4 rounded bg-amber-400 text-white font-bold text-[9px] inline-flex items-center justify-center">
                          I/S
                        </span>
                        Izin / Sakit
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-4 h-4 rounded bg-red-500 text-white inline-flex items-center justify-center">
                          <X className="w-3 h-3" />
                        </span>
                        Alpha
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-4 h-4 rounded bg-white border border-[#8bbce0] inline-block" />
                        Belum dicatat
                      </span>
                    </div>

                    {canRecord && (
                      <button
                        type="button"
                        onClick={() => setShowNoteForm((v) => !v)}
                        className="text-xs font-semibold text-secondary hover:underline"
                      >
                        {showNoteForm
                          ? "Tutup Input Izin/Sakit/Alpha"
                          : "+ Catat Izin / Sakit / Alpha"}
                      </button>
                    )}
                  </div>

                  {/* Tambah Baris Kegiatan Baru + Form Izin/Sakit/Alpha untuk Pengurus */}
                  {canRecord && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <form
                        onSubmit={handleAddCustomHabit}
                        className="flex flex-col sm:flex-row gap-2"
                      >
                        <input
                          type="text"
                          value={customHabitInput}
                          onChange={(e) => setCustomHabitInput(e.target.value)}
                          placeholder="Tambah baris kegiatan baru (mis: Sholat Dhuha / Piket Asrama)..."
                          className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold"
                        >
                          + Tambah Baris Kegiatan
                        </button>
                      </form>

                      {showNoteForm && (
                        <form
                          onSubmit={handleAddDetailedAttendance}
                          className="rounded-xl bg-canvas border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-5 gap-2"
                        >
                          <select
                            value={attActivityType}
                            onChange={(e) => setAttActivityType(e.target.value)}
                            className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                          >
                            {allHabits.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            value={attDate}
                            onChange={(e) => setAttDate(e.target.value)}
                            className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                          />
                          <select
                            value={attStatus}
                            onChange={(e) => setAttStatus(e.target.value)}
                            className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                          >
                            <option value="izin">Izin</option>
                            <option value="sakit">Sakit</option>
                            <option value="alpha">Alpha</option>
                            <option value="hadir">Hadir</option>
                          </select>
                          <input
                            type="text"
                            value={attNotes}
                            onChange={(e) => setAttNotes(e.target.value)}
                            placeholder="Alasan / Keterangan..."
                            className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                          />
                          <button
                            type="submit"
                            className="px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                          >
                            Simpan Status
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {tab === "grades" && (
            <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
              <h2 className="text-sm font-bold text-primary font-heading">
                Rekap Nilai Santri
              </h2>
              {canRecord && students.length > 0 && subjects.length > 0 && (
                <form
                  onSubmit={handleAddGrade}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2"
                >
                  <select
                    value={grdStudentId}
                    onChange={(e) => setGrdStudentId(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                  >
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.full_name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={grdSubjectId}
                    onChange={(e) => setGrdSubjectId(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={grdScore}
                    onChange={(e) => setGrdScore(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                  >
                    Simpan Nilai
                  </button>
                </form>
              )}
              <ul className="divide-y divide-slate-100 text-xs">
                {grades.map((g) => (
                  <li key={g.id} className="py-2 flex justify-between">
                    <span>
                      <strong>{g.students?.full_name ?? "-"}</strong> •{" "}
                      {g.subjects?.name ?? "-"}
                    </span>
                    <span className="font-bold text-primary">{g.score}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
