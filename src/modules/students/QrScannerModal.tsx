import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, CheckCircle2, QrCode, X } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

function extractNis(raw: string): string {
  const txt = raw.trim();
  // Format URL: .../verifikasi-santri/202608001
  const match = txt.match(/verifikasi-santri\/([^/?#]+)/i);
  if (match?.[1]) return decodeURIComponent(match[1]);
  // Format JSON lama
  if (txt.startsWith("{")) {
    try {
      const parsed = JSON.parse(txt) as { nis?: string };
      if (parsed.nis) return String(parsed.nis).trim();
    } catch {
      // Abaikan
    }
  }
  return txt;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function QrScannerModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastScanRef = useRef<{ nis: string; ts: number }>({ nis: "", ts: 0 });
  const decodedRef = useRef<(raw: string) => Promise<void>>(async () => {});

  const [mode, setMode] = useState<"absen" | "profil">("absen");
  const [activityOptions, setActivityOptions] = useState<string[]>([
    "Sholat Subuh",
    "Sholat Dzuhur",
    "Sholat Ashar",
    "Sholat Maghrib",
    "Sholat Isya",
    "Halaqah / Mengaji",
    "Kelas Pagi",
  ]);
  const [activityType, setActivityType] = useState("Sholat Subuh");
  const [attendanceStatus, setAttendanceStatus] = useState<"hadir" | "izin" | "sakit" | "alpha">("hadir");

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
          setActivityType((prev) => (list.includes(prev) ? prev : list[0]));
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const [manualInput, setManualInput] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleDecoded = async (raw: string) => {
    const nis = extractNis(raw);
    if (!nis) return;

    const now = Date.now();
    if (lastScanRef.current.nis === nis && now - lastScanRef.current.ts < 3000) {
      return;
    }
    lastScanRef.current = { nis, ts: now };

    if (mode === "profil") {
      onClose();
      navigate(`/verifikasi-santri/${encodeURIComponent(nis)}`);
      return;
    }

    if (!supabase || !user) return;
    const { data: std } = await supabase
      .from("students")
      .select("id, full_name, nis")
      .eq("nis", nis)
      .maybeSingle();

    if (!std) {
      setFeedback({ type: "err", text: `NIS "${nis}" tidak ditemukan.` });
      return;
    }

    const dateStr = todayIso();
    const { data: existing } = await supabase
      .from("attendance")
      .select("id")
      .eq("student_id", std.id)
      .eq("activity_type", activityType)
      .eq("attendance_date", dateStr)
      .maybeSingle();

    if (existing?.id) {
      await supabase
        .from("attendance")
        .update({ status: attendanceStatus, recorded_by: user.id })
        .eq("id", existing.id);
    } else {
      await supabase.from("attendance").insert({
        student_id: std.id,
        activity_type: activityType,
        status: attendanceStatus,
        attendance_date: dateStr,
        recorded_by: user.id,
      });
    }

    setFeedback({
      type: "ok",
      text: `${attendanceStatus.toUpperCase()} tercatat: ${std.full_name} (${std.nis}) • ${activityType}`,
    });
  };

  decodedRef.current = handleDecoded;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let rafId = 0;
    let active = true;

    const startCamera = async () => {
      setCameraError(null);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError("Kamera tidak didukung di perangkat ini. Gunakan input/scanner USB di bawah.");
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BarcodeDetectorCtor = (window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
          };
        }).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setCameraError(
            "Browser belum mendukung deteksi QR kamera otomatis. Gunakan kamera HP bawaan untuk scan QR kartu atau ketik/scan lewat scanner USB di bawah."
          );
          return;
        }

        const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
        const tick = async () => {
          if (!active || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes[0]?.rawValue) {
              void decodedRef.current(codes[0].rawValue);
            }
          } catch {
            // Abaikan frame yang belum terbaca
          }
          rafId = window.requestAnimationFrame(() => void tick());
        };
        rafId = window.requestAnimationFrame(() => void tick());
      } catch (err) {
        const errName = err instanceof Error ? err.name : "";
        if (errName === "AbortError" || !active) return;
        if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
          setCameraError("Izin kamera ditolak di pengaturan HP/browser. Aktifkan izin Kamera untuk aplikasi ini.");
        } else {
          setCameraError("Kamera tidak dapat dibuka. Gunakan input/scanner USB di bawah.");
        }
      }
    };

    void startCamera();
    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    void handleDecoded(manualInput);
    setManualInput("");
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
        <div className="bg-primary text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-accent" />
            <h2 className="text-sm font-bold font-heading">Scan QR Kartu Santri</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/15"
            aria-label="Tutup scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode("absen")}
              className={`py-1.5 rounded-lg ${mode === "absen" ? "bg-white text-primary shadow-sm" : "text-slate-500"}`}
            >
              Absensi Otomatis
            </button>
            <button
              type="button"
              onClick={() => setMode("profil")}
              className={`py-1.5 rounded-lg ${mode === "profil" ? "bg-white text-primary shadow-sm" : "text-slate-500"}`}
            >
              Lihat Profil Live
            </button>
          </div>

          {mode === "absen" && (
            <>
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

          <div className="space-y-1.5 mt-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span>Status Kehadiran yang Dicatat</span>
              <span className="text-[10px] text-slate-400">1 ketuk</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: "hadir", label: "Hadir", active: "bg-[#16866A] border-[#16866A] text-white shadow-sm", dot: "bg-[#16866A]", dotActive: "bg-emerald-200" },
                  { id: "izin", label: "Izin", active: "bg-amber-600 border-amber-600 text-white shadow-sm", dot: "bg-amber-500", dotActive: "bg-amber-200" },
                  { id: "sakit", label: "Sakit", active: "bg-sky-600 border-sky-600 text-white shadow-sm", dot: "bg-sky-500", dotActive: "bg-sky-200" },
                  { id: "alpha", label: "Alpha", active: "bg-red-600 border-red-600 text-white shadow-sm", dot: "bg-red-500", dotActive: "bg-red-200" },
                ] as const
              ).map((item) => {
                const isActive = attendanceStatus === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAttendanceStatus(item.id)}
                    className={"py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition " + (isActive ? item.active : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50")}
                  >
                    <span className={"w-2 h-2 rounded-full " + (isActive ? item.dotActive : item.dot)} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
            </>
          )}

          <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-square max-h-60 mx-auto flex items-center justify-center">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div className="absolute inset-8 border-2 border-accent/90 rounded-2xl pointer-events-none" />
            <Camera className="w-6 h-6 text-white/30 absolute bottom-2 right-2 pointer-events-none" />
          </div>

          {cameraError && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {cameraError}
            </p>
          )}

          {feedback && (
            <div
              className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${
                feedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="flex gap-2 pt-1">
            <input
              type="text"
              autoFocus
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Scan alat USB / ketik NIS santri..."
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-secondary text-white text-xs font-semibold shrink-0"
            >
              Proses
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
