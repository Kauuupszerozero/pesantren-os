import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";
import { StudentIdCard } from "./StudentIdCard";

interface VerifyStudent {
  id: string;
  nis: string;
  full_name: string;
  gender: "L" | "P";
  entry_year: number;
  class_name: string | null;
  dormitory_room: string | null;
  address: string | null;
  origin_city: string | null;
  photo_path: string | null;
  status: string;
  student_guardians?: Array<{
    relationship: string;
    guardians: { full_name: string; phone: string | null } | null;
  }>;
}

interface PointRecord {
  id: string;
  rule_title: string;
  category: string;
  points: number;
  incident_date: string;
  notes: string | null;
}

interface GeneralRule {
  id: string;
  title: string;
  rule_type: string;
  sk_number: string | null;
  content: string;
}

interface AttendanceLog {
  id: string;
  activity_type: string;
  status: string;
  attendance_date: string;
}

const ACTIVITY_OPTIONS = [
  "Presensi QR Harian",
  "Sholat Subuh",
  "Sholat Dzuhur",
  "Sholat Ashar",
  "Sholat Maghrib",
  "Sholat Isya",
  "Halaqah / Mengaji",
  "Kelas Pagi",
  "Gerbang Keluar/Masuk",
];

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function StudentQrVerifyPage() {
  const { nis } = useParams<{ nis: string }>();
  const [searchParams] = useSearchParams();
  const { user, hasRole } = useAuth();
  const canAttend = Boolean(user) && !hasRole("wali_santri");
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "kepala_bagian",
  ]);

  const [student, setStudent] = useState<VerifyStudent | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [points, setPoints] = useState<PointRecord[]>([]);
  const [rules, setRules] = useState<GeneralRule[]>([]);
  const [todayAtt, setTodayAtt] = useState<AttendanceLog[]>([]);
  const [activityOptions, setActivityOptions] = useState<string[]>(ACTIVITY_OPTIONS);
  const [activityType, setActivityType] = useState<string>(
    searchParams.get("kegiatan") || "Sholat Subuh"
  );
  const [loading, setLoading] = useState(true);
  const [savingAtt, setSavingAtt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attMessage, setAttMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [autoDone, setAutoDone] = useState(false);

  const loadAll = useCallback(async () => {
    if (!supabase || !nis) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const decodedNis = decodeURIComponent(nis).trim();
      const { data: std, error: stdErr } = await supabase
        .from("students")
        .select(
          "id, nis, full_name, gender, entry_year, class_name, dormitory_room, address, origin_city, photo_path, status, student_guardians(relationship, guardians(full_name, phone))"
        )
        .eq("nis", decodedNis)
        .maybeSingle();

      if (stdErr) {
        setError(stdErr.message);
        setLoading(false);
        return;
      }
      if (!std) {
        // Fallback aman lewat RPC SECURITY DEFINER untuk perangkat yang belum login (scan Google Lens / HP lain)
        const { data: pubData, error: pubErr } = await supabase.rpc(
          "get_public_student_verification",
          { p_nis: decodedNis }
        );
        if (pubErr || !pubData || !pubData.student) {
          setError(`Data santri dengan NIS "${decodedNis}" tidak ditemukan.`);
          setLoading(false);
          return;
        }
        const pub = pubData as {
          student: VerifyStudent;
          points: PointRecord[];
          rules: GeneralRule[];
          today_att: AttendanceLog[];
          card_design?: Record<string, unknown> | null;
        };
        if (pub.card_design) {
          try {
            localStorage.setItem(
              "pesantren_os_student_id_card_design_v2",
              JSON.stringify(pub.card_design)
            );
          } catch {
            // Abaikan
          }
        }
        setStudent(pub.student);
        setPoints(pub.points ?? []);
        setRules(pub.rules ?? []);
        setTodayAtt(pub.today_att ?? []);
        if (pub.student.photo_path) {
          const { data: signed } = await supabase.storage
            .from("pesantren-media")
            .createSignedUrl(pub.student.photo_path, 3600);
          setPhotoUrl(signed?.signedUrl ?? null);
        } else {
          setPhotoUrl(null);
        }
        setLoading(false);
        return;
      }

      const st = std as unknown as VerifyStudent;
      setStudent(st);

      if (st.photo_path) {
        const { data: signed } = await supabase.storage
          .from("pesantren-media")
          .createSignedUrl(st.photo_path, 3600);
        setPhotoUrl(signed?.signedUrl ?? null);
      } else {
        setPhotoUrl(null);
      }

      const [ptRes, ruleRes, attRes] = await Promise.all([
        supabase
          .from("student_point_records")
          .select("id, rule_title, category, points, incident_date, notes")
          .eq("student_id", st.id)
          .order("incident_date", { ascending: false })
          .limit(20),
        supabase
          .from("pondok_general_rules")
          .select("id, title, rule_type, sk_number, content")
          .order("sort_order")
          .limit(15),
        supabase
          .from("attendance")
          .select("id, activity_type, status, attendance_date")
          .eq("student_id", st.id)
          .eq("attendance_date", todayIso()),
      ]);

      setPoints((ptRes.data ?? []) as PointRecord[]);
      setRules((ruleRes.data ?? []) as GeneralRule[]);
      setTodayAtt((attRes.data ?? []) as AttendanceLog[]);
    } catch {
      setError("Gagal memuat data verifikasi santri.");
    } finally {
      setLoading(false);
    }
  }, [nis]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);
  // Sinkronkan daftar kegiatan dengan matriks kehadiran M07 Pendidikan Akademik
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase
      .from("app_shared_settings")
      .select("value")
      .eq("key", "daily_attendance_habits")
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data || !Array.isArray(data.value)) return;
        const list = data.value.filter(
          (x): x is string => typeof x === "string" && x.trim().length > 0
        );
        if (list.length > 0) {
          setActivityOptions(list);
          const fromParam = searchParams.get("kegiatan");
          setActivityType((prev) =>
            fromParam && list.includes(fromParam)
              ? fromParam
              : list.includes(prev)
                ? prev
                : list[0]
          );
        }
      });
    return () => {
      active = false;
    };
  }, [searchParams]);


  const recordAttendance = useCallback(
    async (status: "hadir" | "izin" | "sakit" | "alpha") => {
      if (!supabase || !user || !student || !canAttend) return;
      setSavingAtt(true);
      setAttMessage(null);
      const dateStr = todayIso();
      try {
        const exists = todayAtt.find(
          (a) => a.activity_type === activityType && a.attendance_date === dateStr
        );
        if (exists) {
          const { error: upErr } = await supabase
            .from("attendance")
            .update({ status, recorded_by: user.id })
            .eq("id", exists.id);
          if (upErr) {
            setAttMessage({ type: "err", text: upErr.message });
            return;
          }
        } else {
          const { error: insErr } = await supabase.from("attendance").insert({
            student_id: student.id,
            activity_type: activityType,
            status,
            attendance_date: dateStr,
            recorded_by: user.id,
          });
          if (insErr) {
            setAttMessage({ type: "err", text: insErr.message });
            return;
          }
        }
        setAttMessage({
          type: "ok",
          text: `Absensi "${activityType}" tercatat: ${status.toUpperCase()} (${dateStr}).`,
        });
        await loadAll();
      } finally {
        setSavingAtt(false);
      }
    },
    [activityType, canAttend, loadAll, student, todayAtt, user]
  );

  // Auto-absen jika dibuka dengan ?auto=hadir oleh admin/ustaz
  useEffect(() => {
    if (
      !autoDone &&
      searchParams.get("auto") === "hadir" &&
      student &&
      canAttend &&
      !loading
    ) {
      setAutoDone(true);
      void recordAttendance("hadir");
    }
  }, [autoDone, canAttend, loading, recordAttendance, searchParams, student]);

  const totalPoints = points.reduce((acc, p) => acc + (Number(p.points) || 0), 0);
  const guardian = student?.student_guardians?.[0];

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/modul/santri"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-secondary"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke M08 Santri</span>
        </Link>
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          <ShieldCheck className="w-3.5 h-3.5" />
          VERIFIKASI QR LIVE
        </span>
      </div>

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat data live santri...</span>
        </div>
      ) : error || !student ? (
        <div className="bg-red-50 rounded-2xl border border-red-200 p-4 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error || "Data santri tidak ditemukan."}</span>
        </div>
      ) : (
        <>
          {/* Kartu ID Live */}
          <StudentIdCard
            canManage={canManage}
            student={{
              id: student.id,
              nis: student.nis,
              full_name: student.full_name,
              class_name: student.class_name,
              dormitory_room: student.dormitory_room,
              address: student.address,
              origin_city: student.origin_city,
              entry_year: student.entry_year,
              status: student.status,
              photoUrl,
              guardianName: guardian?.guardians?.full_name ?? null,
              guardianRelation: guardian?.relationship ?? null,
              guardianPhone: guardian?.guardians?.phone ?? null,
            }}
          />

          {/* Absensi Digital Otomatis Hari Ini */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-primary font-heading flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-secondary" />
                <span>Absensi Digital Hari Ini</span>
              </h2>
              <span className="text-[11px] font-mono text-slate-500">{todayIso()}</span>
            </div>

            {attMessage && (
              <div
                className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${
                  attMessage.type === "ok"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{attMessage.text}</span>
              </div>
            )}

            {canAttend && (
              <div className="space-y-2">
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-semibold text-primary"
                >
                  {activityOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ["hadir", "Hadir", "bg-emerald-600 text-white"],
                      ["izin", "Izin", "bg-sky-500 text-white"],
                      ["sakit", "Sakit", "bg-amber-500 text-white"],
                      ["alpha", "Alpha", "bg-red-600 text-white"],
                    ] as const
                  ).map(([val, label, cls]) => (
                    <button
                      key={val}
                      type="button"
                      disabled={savingAtt}
                      onClick={() => void recordAttendance(val)}
                      className={`py-2 rounded-xl text-xs font-bold disabled:opacity-60 ${cls}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {todayAtt.length > 0 ? (
              <div className="divide-y divide-slate-100 text-xs pt-1">
                {todayAtt.map((a) => (
                  <div key={a.id} className="py-1.5 flex items-center justify-between">
                    <span className="font-medium text-primary">{a.activity_type}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Belum ada catatan absensi hari ini.</p>
            )}
          </section>

          {/* Kontak Darurat Wali */}
          {guardian?.guardians && (
            <section className="bg-surface rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-slate-500">
                  Kontak Darurat Wali ({guardian.relationship})
                </p>
                <p className="text-sm font-bold text-primary">
                  {guardian.guardians.full_name}
                </p>
                {guardian.guardians.phone && (
                  <p className="text-xs font-mono text-slate-600">
                    {guardian.guardians.phone}
                  </p>
                )}
              </div>
              {guardian.guardians.phone && (
                <a
                  href={`tel:${guardian.guardians.phone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold shrink-0"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Hubungi</span>
                </a>
              )}
            </section>
          )}

          {/* Ringkasan Poin & Adab */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-primary font-heading">
                Poin & Catatan Adab Santri
              </h2>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  totalPoints > 0
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                }`}
              >
                {totalPoints} Poin
              </span>
            </div>
            {points.length === 0 ? (
              <p className="text-xs text-slate-400">
                Belum ada catatan poin atau pelanggaran.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {points.map((p) => (
                  <li key={p.id} className="py-2 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-primary">{p.rule_title}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.category} • {new Date(p.incident_date).toLocaleDateString("id-ID")}
                        {p.notes ? ` — ${p.notes}` : ""}
                      </p>
                    </div>
                    <span className="font-bold text-amber-700 shrink-0">
                      {p.points > 0 ? `+${p.points}` : p.points}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Adab, SK & Tata Tertib */}
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-primary font-heading flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-secondary" />
                <span>Adab, SK & Tata Tertib</span>
              </h2>
              <Link
                to="/modul/tata-tertib"
                className="text-[11px] font-semibold text-secondary hover:underline"
              >
                Lihat Semua
              </Link>
            </div>
            {rules.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada aturan tertulis.</p>
            ) : (
              <div className="space-y-2">
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl bg-canvas border border-slate-200 p-3 text-xs space-y-0.5"
                  >
                    <p className="font-bold text-primary">
                      {r.title}
                      {r.sk_number ? (
                        <span className="ml-1.5 text-[10px] font-mono text-secondary">
                          ({r.sk_number})
                        </span>
                      ) : null}
                    </p>
                    <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                      {r.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
