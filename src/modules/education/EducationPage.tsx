import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, BookOpen, Loader2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type TabKey = "master" | "schedules" | "attendance" | "grades";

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

interface AttendanceRow {
  id: string;
  attendance_date: string;
  status: string;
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

export function EducationPage() {
  const { user, hasRole } = useAuth();
  const canManageMaster = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "kepala_bagian",
  ]);
  const canRecord = !hasRole("wali_santri");

  const [tab, setTab] = useState<TabKey>("master");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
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

  const [attStudentId, setAttStudentId] = useState("");
  const [attClassId, setAttClassId] = useState("");
  const [attStatus, setAttStatus] = useState("hadir");

  const [grdStudentId, setGrdStudentId] = useState("");
  const [grdSubjectId, setGrdSubjectId] = useState("");
  const [grdScore, setGrdScore] = useState("85");

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const [clsRes, subRes, stdRes, schRes, attRes, grdRes] = await Promise.all([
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
        .from("attendance")
        .select("id, attendance_date, status, students(full_name), classes(name)")
        .order("attendance_date", { ascending: false })
        .limit(30),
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

  const handleAddAttendance = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !attStudentId) return;
    await supabase.from("attendance").insert({
      student_id: attStudentId,
      class_id: attClassId || null,
      status: attStatus,
      recorded_by: user.id,
    });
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

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-primary font-heading">
          M07 • Pendidikan & Akademik
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Kelas, mata pelajaran, jadwal, absensi, dan nilai santri.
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
            ["master", "Kelas & Mapel"],
            ["schedules", "Jadwal"],
            ["attendance", "Kehadiran"],
            ["grades", "Nilai"],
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
            <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
              <h2 className="text-sm font-bold text-primary font-heading">
                Catatan Kehadiran
              </h2>
              {canRecord && students.length > 0 && (
                <form
                  onSubmit={handleAddAttendance}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2"
                >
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
                    value={attClassId}
                    onChange={(e) => setAttClassId(e.target.value)}
                    className="px-2.5 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">Tanpa Kelas</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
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
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
                  >
                    Catat Absensi
                  </button>
                </form>
              )}
              <ul className="divide-y divide-slate-100 text-xs">
                {attendance.map((a) => (
                  <li key={a.id} className="py-2 flex justify-between">
                    <span>
                      <strong>{a.students?.full_name ?? "-"}</strong> (
                      {a.classes?.name ?? "-"}) •{" "}
                      {new Date(a.attendance_date).toLocaleDateString("id-ID")}
                    </span>
                    <span className="uppercase font-semibold text-secondary">
                      {a.status}
                    </span>
                  </li>
                ))}
              </ul>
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
