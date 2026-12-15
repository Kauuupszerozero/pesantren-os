import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, BookOpen, CalendarDays, Loader2, Trash2 } from "lucide-react";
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
  attendance_date: string;
  status: string;
  activity_type: string;
  notes: string | null;
  students: { full_name: string } | null;
  classes: { name: string } | null;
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

const ATTENDANCE_ACTIVITIES = [
  "Sholat Berjamaah",
  "KBM",
  "Tahfidz / Setoran",
  "Kajian Kitab",
  "Kegiatan Lainnya",
];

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

  // State Kehadiran per Kegiatan
  const [attStudentId, setAttStudentId] = useState("");
  const [attClassId, setAttClassId] = useState("");
  const [attActivityType, setAttActivityType] = useState("Sholat Berjamaah");
  const [attStatus, setAttStatus] = useState("hadir");
  const [attDate, setAttDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [attNotes, setAttNotes] = useState("");
  const [attFilterActivity, setAttFilterActivity] = useState("all");

  const [grdStudentId, setGrdStudentId] = useState("");
  const [grdSubjectId, setGrdSubjectId] = useState("");
  const [grdScore, setGrdScore] = useState("85");

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const [clsRes, subRes, stdRes, schRes, actRes, attRes, grdRes] =
      await Promise.all([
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
          .from("attendance")
          .select(
            "id, attendance_date, status, activity_type, notes, students(full_name), classes(name)"
          )
          .order("attendance_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(50),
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
      setAttendance((attRes.data as unknown as AttendanceRow[]) ?? []);
      setGrades((grdRes.data as unknown as GradeRow[]) ?? []);

      if (cList.length > 0) {
        setSchClassId((v) => v || cList[0].id);
        setAttClassId((v) => v || cList[0].id);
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

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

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

  const handleAddAttendance = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !attStudentId) return;
    const { error: attErr } = await supabase.from("attendance").insert({
      student_id: attStudentId,
      class_id: attClassId || null,
      activity_type: attActivityType,
      status: attStatus,
      attendance_date: attDate || new Date().toISOString().slice(0, 10),
      notes: attNotes.trim() || null,
      recorded_by: user.id,
    });
    if (attErr) {
      setError("Gagal mencatat absensi kehadiran.");
      return;
    }
    setAttNotes("");
    await loadAll();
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

  const filteredAttendance = attendance.filter(
    (a) =>
      attFilterActivity === "all" ||
      (a.activity_type || "KBM") === attFilterActivity
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-primary font-heading">
          M07 • Pendidikan & Akademik
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Jadwal kegiatan pesantren, kelas, mata pelajaran, absensi, dan nilai santri.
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-primary font-heading">
                    Catatan Kehadiran per Kegiatan
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Absensi Sholat Berjamaah, KBM, Tahfidz, Kajian Kitab, dan kegiatan lainnya.
                  </p>
                </div>

                <select
                  value={attFilterActivity}
                  onChange={(e) => setAttFilterActivity(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-canvas font-semibold text-primary"
                >
                  <option value="all">Semua Kegiatan</option>
                  {ATTENDANCE_ACTIVITIES.map((act) => (
                    <option key={act} value={act}>
                      {act}
                    </option>
                  ))}
                </select>
              </div>

              {canRecord && students.length > 0 && (
                <form
                  onSubmit={handleAddAttendance}
                  className="rounded-xl bg-canvas border border-slate-200 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={attStudentId}
                      onChange={(e) => setAttStudentId(e.target.value)}
                      className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                    >
                      {students.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.nis} - {st.full_name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={attActivityType}
                      onChange={(e) => setAttActivityType(e.target.value)}
                      className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold text-primary"
                    >
                      {ATTENDANCE_ACTIVITIES.map((act) => (
                        <option key={act} value={act}>
                          {act}
                        </option>
                      ))}
                    </select>

                    <select
                      value={attClassId}
                      onChange={(e) => setAttClassId(e.target.value)}
                      className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="">Tanpa Kelas (Umum)</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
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
                      <option value="hadir">Hadir</option>
                      <option value="izin">Izin</option>
                      <option value="sakit">Sakit</option>
                      <option value="alpha">Alpha</option>
                    </select>

                    <input
                      type="text"
                      value={attNotes}
                      onChange={(e) => setAttNotes(e.target.value)}
                      placeholder="Detail (mis: Sholat Subuh / KBM Fiqih)"
                      className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                    />

                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                    >
                      Catat Absensi
                    </button>
                  </div>
                </form>
              )}

              {filteredAttendance.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  Belum ada catatan kehadiran untuk kategori ini.
                </p>
              ) : (
                <div className="space-y-3">
                  {/* Ringkasan Statistik Kehadiran */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { key: "hadir", label: "Hadir", cls: "bg-emerald-50 border-emerald-200 text-emerald-800" },
                        { key: "izin", label: "Izin", cls: "bg-blue-50 border-blue-200 text-blue-800" },
                        { key: "sakit", label: "Sakit", cls: "bg-amber-50 border-amber-200 text-amber-800" },
                        { key: "alpha", label: "Alpha", cls: "bg-red-50 border-red-200 text-red-800" },
                      ] as const
                    ).map((st) => {
                      const count = filteredAttendance.filter(
                        (a) => a.status === st.key
                      ).length;
                      return (
                        <div
                          key={st.key}
                          className={`rounded-xl border px-3 py-2 ${st.cls}`}
                        >
                          <span className="text-[10px] font-semibold uppercase block">
                            {st.label}
                          </span>
                          <span className="text-base font-bold font-heading">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tabel Kolom Kehadiran */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-canvas border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                          <th className="py-2.5 px-3 whitespace-nowrap">Tanggal</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Kegiatan</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Santri</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Kelas</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Keterangan</th>
                          <th className="py-2.5 px-3 whitespace-nowrap text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-surface">
                        {filteredAttendance.map((a) => (
                          <tr key={a.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                              {new Date(a.attendance_date).toLocaleDateString("id-ID", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/5 text-primary">
                                {a.activity_type || "KBM"}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-primary whitespace-nowrap">
                              {a.students?.full_name ?? "-"}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                              {a.classes?.name ?? "Umum"}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 max-w-[200px] truncate">
                              {a.notes || "—"}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap text-right">
                              <span
                                className={`uppercase text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  a.status === "hadir"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : a.status === "alpha"
                                      ? "bg-red-50 text-red-700"
                                      : a.status === "sakit"
                                        ? "bg-amber-50 text-amber-800"
                                        : "bg-blue-50 text-blue-700"
                                }`}
                              >
                                {a.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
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
