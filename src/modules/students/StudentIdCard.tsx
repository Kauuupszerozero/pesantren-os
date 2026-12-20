import { useEffect, useState, type ChangeEvent } from "react";
import {
  CreditCard,
  Download,
  ImagePlus,
  Printer,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

export interface StudentIdCardData {
  id: string;
  nis: string;
  full_name: string;
  class_name: string | null;
  dormitory_room: string | null;
  address: string | null;
  origin_city: string | null;
  entry_year: number;
  status: string;
  photoUrl: string | null;
  guardianName: string | null;
  guardianRelation: string | null;
  guardianPhone: string | null;
}

export type LogoFrameMode = "transparent" | "white" | "navy";

export interface IdCardDesignConfig {
  institutionTitle: string;
  subtitle: string;
  badgeText: string;
  validUntil: string;
  footerRules: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  emeraldColor: string;
  logoUrl: string | null;
  logoFrame: LogoFrameMode;
  showLogoOnBack: boolean;
  showOrnament: boolean;
  showQrCode: boolean;
  showBarcode: boolean;
  showClass: boolean;
  showDorm: boolean;
  showGuardian: boolean;
}

const DEFAULT_CONFIG: IdCardDesignConfig = {
  institutionTitle: "PESANTREN OS",
  subtitle: "KARTU SANTRI • M08",
  badgeText: "KARTU SANTRI DIGITAL",
  validUntil: "Juni 2029",
  footerRules:
    "1. Kartu ini adalah identitas resmi santri PESANTREN OS.\n2. Wajib dibawa selama berada di lingkungan pesantren.\n3. Jika hilang, segera lapor ke bagian administrasi.",
  primaryColor: "#142B45",
  secondaryColor: "#0B192C",
  accentColor: "#D6AE55",
  emeraldColor: "#16866A",
  logoUrl: null,
  logoFrame: "transparent",
  showLogoOnBack: true,
  showOrnament: true,
  showQrCode: true,
  showBarcode: true,
  showClass: true,
  showDorm: true,
  showGuardian: true,
};

const COLOR_PRESETS: Array<{
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  emerald: string;
}> = [
  {
    label: "Navy & Gold",
    primary: "#142B45",
    secondary: "#0B192C",
    accent: "#D6AE55",
    emerald: "#16866A",
  },
  {
    label: "Emerald Pondok",
    primary: "#0F4C3A",
    secondary: "#072A20",
    accent: "#D6AE55",
    emerald: "#1B9E77",
  },
  {
    label: "Maroon Klasik",
    primary: "#4A1C24",
    secondary: "#2A0F14",
    accent: "#E0B967",
    emerald: "#16866A",
  },
  {
    label: "Slate Modern",
    primary: "#1E293B",
    secondary: "#0F172A",
    accent: "#38BDF8",
    emerald: "#10B981",
  },
];

const STORAGE_KEY = "pesantren_os_student_id_card_design_v2";
const DB_SETTING_KEY = "student_id_card_design";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function buildBarcodeBars(seed: string): number[] {
  const bars: number[] = [];
  for (let i = 0; i < 40; i++) {
    const code = seed.charCodeAt(i % Math.max(seed.length, 1)) || 49;
    bars.push(((code * (i + 7)) % 3) + 1);
  }
  return bars;
}

function normalizeHex(input: string, fallback: string): string {
  const cleaned = input.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(cleaned) ? cleaned : fallback;
}

function LogoImage({
  src,
  frame,
  sizeClass,
}: {
  src: string;
  frame: LogoFrameMode;
  sizeClass: string;
}) {
  const frameClass =
    frame === "white"
      ? "bg-white rounded-lg p-0.5 shadow-sm"
      : frame === "navy"
        ? "bg-[#0E2036] rounded-lg p-0.5 border border-white/20"
        : "";
  return (
    <div className={`${sizeClass} shrink-0 flex items-center justify-center ${frameClass}`}>
      <img
        src={src}
        alt="Logo Lembaga"
        className="w-full h-full object-contain rounded-md"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).src = "/icons/icon-splash.svg";
        }}
      />
    </div>
  );
}

function LatticeSvg({ color, className }: { color: string; className: string }) {
  return (
    <svg className={className} viewBox="0 0 180 180" fill="none">
      {[0, 45, 90, 135].map((x) =>
        [0, 45, 90, 135].map((y) => (
          <g key={`${x}-${y}`} transform={`translate(${x},${y})`}>
            <rect x="8" y="8" width="28" height="28" stroke={color} strokeWidth="1.2" />
            <rect
              x="8"
              y="8"
              width="28"
              height="28"
              stroke={color}
              strokeWidth="1.2"
              transform="rotate(45 22 22)"
            />
          </g>
        ))
      )}
    </svg>
  );
}

function GoldSeal({ color, logoSrc }: { color: string; logoSrc: string }) {
  return (
    <div
      className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 border-2 border-dashed p-0.5"
      style={{ borderColor: color }}
    >
      <div
        className="w-full h-full rounded-full flex items-center justify-center border p-1.5"
        style={{ borderColor: color, backgroundColor: `${color}15` }}
      >
        <img
          src={logoSrc}
          alt="Segel"
          className="w-full h-full object-contain opacity-85"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
      </div>
    </div>
  );
}

export function StudentIdCard({
  student,
  canManage,
}: {
  student: StudentIdCardData;
  canManage: boolean;
}) {
  const [side, setSide] = useState<"front" | "back">("front");
  const [showEditor, setShowEditor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [config, setConfig] = useState<IdCardDesignConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
      // Abaikan
    }
    return DEFAULT_CONFIG;
  });

  useEffect(() => {
    let active = true;
    const loadSharedConfig = async () => {
      if (!supabase) return;
      const { data } = await supabase
        .from("app_shared_settings")
        .select("value")
        .eq("key", DB_SETTING_KEY)
        .maybeSingle();
      if (active && data?.value && typeof data.value === "object") {
        const merged = { ...DEFAULT_CONFIG, ...(data.value as Partial<IdCardDesignConfig>) };
        setConfig(merged);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Abaikan
        }
      }
    };
    void loadSharedConfig();
    return () => {
      active = false;
    };
  }, []);

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNotice("Ukuran logo maksimal 2 MB.");
      return;
    }

    setUploadingLogo(true);
    setNotice(null);

    try {
      // Coba unggah ke Supabase Storage dulu agar sinkron di semua perangkat
      if (supabase) {
        const ext = (file.name.split(".").pop() || "png").toLowerCase();
        const path = `id-cards/institution-logo-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("pesantren-media")
          .upload(path, file, { upsert: true, contentType: file.type });
        if (!upErr) {
          const { data: pub } = supabase.storage
            .from("pesantren-media")
            .getPublicUrl(path);
          if (pub?.publicUrl) {
            setConfig((c) => ({ ...c, logoUrl: pub.publicUrl }));
            setNotice("Logo berhasil diunggah. Klik Simpan Desain untuk menerapkan.");
            return;
          }
        }
      }

      // Fallback data URL lokal jika Storage menolak
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setConfig((c) => ({ ...c, logoUrl: reader.result as string }));
          setNotice("Logo dimuat secara lokal. Klik Simpan Desain untuk menerapkan.");
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setNotice("Gagal mengunggah logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    setNotice(null);
    const cleaned: IdCardDesignConfig = {
      ...config,
      primaryColor: normalizeHex(config.primaryColor, DEFAULT_CONFIG.primaryColor),
      secondaryColor: normalizeHex(config.secondaryColor, DEFAULT_CONFIG.secondaryColor),
      accentColor: normalizeHex(config.accentColor, DEFAULT_CONFIG.accentColor),
      emeraldColor: normalizeHex(config.emeraldColor, DEFAULT_CONFIG.emeraldColor),
    };
    setConfig(cleaned);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    } catch {
      // Abaikan
    }

    try {
      if (supabase) {
        const { error } = await supabase.from("app_shared_settings").upsert(
          { key: DB_SETTING_KEY, value: cleaned },
          { onConflict: "key" }
        );
        if (error) {
          setNotice("Tersimpan lokal di perangkat ini.");
        } else {
          setNotice("Desain & logo kartu berhasil disimpan untuk semua santri.");
        }
      } else {
        setNotice("Tersimpan lokal di perangkat ini.");
      }
    } catch {
      setNotice("Tersimpan lokal di perangkat ini.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setConfig(DEFAULT_CONFIG);
    setNotice("Desain dikembalikan ke standar. Klik Simpan Desain untuk menerapkan.");
  };

  const handleDownloadQr = async () => {
    setDownloadingQr(true);
    const highResUrl = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=16&data=${encodeURIComponent(qrPayload)}`;
    const safeName = student.full_name.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_|_$/g, "");
    const fileName = `QR-${student.nis}-${safeName || "santri"}.png`;
    try {
      const res = await fetch(highResUrl);
      if (!res.ok) throw new Error("Gagal mengambil gambar QR");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(highResUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloadingQr(false);
    }
  };

  const activeLogo = config.logoUrl || "/icons/icon-splash.svg";
  const ruleLines = config.footerRules
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const qrOrigin = typeof window !== "undefined" ? window.location.origin : "https://pesantren-os.jidane023.workers.dev";
  const qrPayload = `${qrOrigin}/verifikasi-santri/${encodeURIComponent(student.nis)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=4&data=${encodeURIComponent(qrPayload)}`;
  const bars = buildBarcodeBars(student.nis || student.id);
  const statusUpper = student.status.toUpperCase();
  const statusColor =
    student.status === "aktif"
      ? config.emeraldColor
      : student.status === "cuti"
        ? "#D97706"
        : student.status === "lulus"
          ? "#0284C7"
          : "#DC2626";

  const renderFrontCard = (compact = false) => (
    <div
      className={`relative overflow-hidden text-white select-none ${
        compact ? "id-card-sheet" : "rounded-2xl shadow-lg"
      }`}
      style={{
        background: `linear-gradient(135deg, ${config.primaryColor} 0%, ${config.secondaryColor} 100%)`,
      }}
    >
      {config.showOrnament && (
        <LatticeSvg
          color={config.accentColor}
          className={`absolute right-0 top-0 pointer-events-none opacity-15 ${
            compact ? "w-28 h-28" : "w-44 h-44"
          }`}
        />
      )}

      {/* Header Navy + Garis Emas */}
      <div
        className={`relative flex items-center justify-between gap-2 ${
          compact ? "px-3 pt-2.5 pb-2" : "px-4 pt-3.5 pb-2.5"
        }`}
        style={{
          backgroundColor: `${config.secondaryColor}CC`,
          borderBottom: `1.5px solid ${config.accentColor}`,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <LogoImage
            src={activeLogo}
            frame={config.logoFrame}
            sizeClass={compact ? "w-6 h-6" : "w-9 h-9"}
          />
          <div className="min-w-0">
            <p
              className={`font-bold tracking-wide truncate leading-tight ${
                compact ? "text-[10.5px]" : "text-sm sm:text-base"
              }`}
              style={{ color: config.accentColor }}
            >
              {config.institutionTitle || "PESANTREN OS"}
            </p>
            <p
              className={`text-white/80 font-semibold tracking-wider uppercase truncate ${
                compact ? "text-[6.5px]" : "text-[10px]"
              }`}
            >
              {config.subtitle || "KARTU SANTRI • M08"}
            </p>
          </div>
        </div>
        {config.badgeText && (
          <span
            className={`font-semibold rounded-full bg-white/10 border border-white/25 shrink-0 inline-flex items-center gap-1 ${
              compact ? "text-[6px] px-1.5 py-0.5" : "text-[9px] px-2.5 py-1"
            }`}
          >
            <CreditCard className={compact ? "w-2 h-2" : "w-3 h-3"} />
            {config.badgeText}
          </span>
        )}
      </div>

      {/* Isi Depan */}
      <div
        className={`relative flex items-center ${
          compact ? "px-3 py-2.5 gap-2.5" : "p-4 sm:p-5 gap-3 sm:gap-4"
        }`}
      >
        {/* Bingkai Foto Ganda Putih + Emas */}
        <div
          className={`shrink-0 rounded-xl p-[2px] shadow-md ${
            compact ? "w-16 h-20" : "w-20 h-24 sm:w-24 sm:h-28"
          }`}
          style={{ backgroundColor: config.accentColor }}
        >
          <div className="w-full h-full rounded-[10px] overflow-hidden bg-white flex items-center justify-center border-2 border-white">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.full_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span
                className={`font-bold text-slate-400 ${compact ? "text-xs" : "text-xl"}`}
              >
                {getInitials(student.full_name)}
              </span>
            )}
          </div>
        </div>

        {/* Info Santri */}
        <div className={`flex-1 min-w-0 ${compact ? "space-y-0.5" : "space-y-1"}`}>
          <p
            className={`uppercase tracking-wider text-white/65 font-semibold ${
              compact ? "text-[6.5px]" : "text-[9px]"
            }`}
          >
            Nama Santri
          </p>
          <p
            className={`font-bold leading-tight truncate ${
              compact ? "text-[11px]" : "text-sm sm:text-lg"
            }`}
          >
            {student.full_name}
          </p>
          <p className={`font-mono text-white/95 ${compact ? "text-[8px]" : "text-xs"}`}>
            <span className="text-white/65 font-sans">NIS: </span>
            <strong>{student.nis}</strong>
          </p>
          {(config.showClass || config.showDorm) && (
            <div
              className={`flex flex-wrap text-white/90 ${
                compact ? "gap-x-2 text-[7.5px]" : "gap-x-3 text-[11px]"
              }`}
            >
              {config.showClass && (
                <span>
                  <span className="text-white/65">Kelas: </span>
                  <strong>{student.class_name || "-"}</strong>
                </span>
              )}
              {config.showDorm && (
                <span>
                  <span className="text-white/65">Asrama: </span>
                  <strong>{student.dormitory_room || "-"}</strong>
                </span>
              )}
            </div>
          )}
          <div className={compact ? "pt-0.5" : "pt-1"}>
            <span
              className={`inline-flex items-center gap-1 rounded-full font-bold text-white shadow-sm ${
                compact ? "px-1.5 py-0.5 text-[6.5px]" : "px-2.5 py-0.5 text-[10px]"
              }`}
              style={{ backgroundColor: statusColor }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
              STATUS: {statusUpper}
            </span>
          </div>
        </div>

        {/* QR Code */}
        {config.showQrCode && (
          <div
            className={`bg-white rounded-xl shadow-sm shrink-0 self-end ${
              compact ? "p-1" : "p-1.5"
            }`}
          >
            <img
              src={qrUrl}
              alt={`QR ${student.nis}`}
              className={`object-contain rounded ${
                compact ? "w-12 h-12" : "w-16 h-16 sm:w-[74px] sm:h-[74px]"
              }`}
            />
          </div>
        )}
      </div>
    </div>
  );

  const renderBackCard = (compact = false) => (
    <div
      className={`relative overflow-hidden bg-white select-none flex flex-col justify-between ${
        compact ? "id-card-sheet border border-slate-200" : "rounded-2xl border border-slate-200 shadow-lg"
      }`}
    >
      {config.showOrnament && (
        <LatticeSvg
          color={config.accentColor}
          className={`absolute right-0 top-0 pointer-events-none opacity-20 ${
            compact ? "w-24 h-24" : "w-36 h-36"
          }`}
        />
      )}

      {/* Pita Navy Atas + Garis Emas */}
      <div className={compact ? "pt-2" : "pt-3"}>
        <div
          className={`relative flex items-center gap-2 text-white ${
            compact ? "px-3 py-1.5" : "px-4 py-2"
          }`}
          style={{
            backgroundColor: config.primaryColor,
            borderBottom: `2px solid ${config.accentColor}`,
          }}
        >
          {config.showLogoOnBack && (
            <LogoImage
              src={activeLogo}
              frame={config.logoFrame}
              sizeClass={compact ? "w-5 h-5" : "w-6 h-6"}
            />
          )}
          <p
            className={`font-bold tracking-wider uppercase truncate ${
              compact ? "text-[7.5px]" : "text-[11px]"
            }`}
          >
            {config.badgeText || "KARTU SANTRI DIGITAL"} -{" "}
            <span style={{ color: config.accentColor }}>
              {config.institutionTitle || "PESANTREN OS"}
            </span>
          </p>
        </div>
      </div>

      {/* Isi Belakang */}
      <div className={`relative space-y-2 ${compact ? "px-3 py-2" : "px-4 py-3"}`}>
        {config.showGuardian && (
          <div>
            <p
              className={`font-bold text-primary uppercase tracking-wide ${
                compact ? "text-[7.5px]" : "text-[11px]"
              }`}
            >
              Data Wali & Kontak Darurat
            </p>
            <div
              className="w-8 h-[2px] rounded-full mt-0.5"
              style={{ backgroundColor: config.emeraldColor }}
            />
            <div
              className={`grid grid-cols-3 pt-1.5 ${
                compact ? "gap-1.5 text-[7.5px]" : "gap-2 text-xs"
              }`}
            >
              <div>
                <p className={`text-slate-400 ${compact ? "text-[6px]" : "text-[10px]"}`}>
                  Nama Wali Santri
                </p>
                <p className="font-semibold text-primary truncate">
                  {student.guardianName || "-"}
                </p>
              </div>
              <div>
                <p className={`text-slate-400 ${compact ? "text-[6px]" : "text-[10px]"}`}>
                  Hubungan
                </p>
                <p className="font-semibold text-primary truncate">
                  {student.guardianRelation || "-"}
                </p>
              </div>
              <div>
                <p className={`text-slate-400 ${compact ? "text-[6px]" : "text-[10px]"}`}>
                  Berlaku s/d
                </p>
                <p className="font-semibold text-primary truncate">
                  {config.validUntil || "-"}
                </p>
              </div>
              <div>
                <p className={`text-slate-400 ${compact ? "text-[6px]" : "text-[10px]"}`}>
                  Telepon Darurat
                </p>
                <p className="font-semibold text-primary truncate">
                  {student.guardianPhone || "-"}
                </p>
              </div>
              <div className="col-span-2">
                <p className={`text-slate-400 ${compact ? "text-[6px]" : "text-[10px]"}`}>
                  Alamat / Kota Asal
                </p>
                <p className="font-semibold text-primary truncate">
                  {student.origin_city || student.address || "-"}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-end justify-between gap-2 pt-1.5 border-t border-slate-100">
          <div className="space-y-1 min-w-0">
            <div
              className={`text-slate-500 leading-snug ${
                compact ? "text-[6px]" : "text-[10px]"
              }`}
            >
              {ruleLines.map((line, i) => (
                <p key={i} className="truncate">
                  {line}
                </p>
              ))}
            </div>
            {config.showBarcode && (
              <div className="pt-0.5">
                <div className={`flex items-end gap-[1.5px] ${compact ? "h-3.5" : "h-5"}`}>
                  {bars.map((w, idx) => (
                    <span
                      key={idx}
                      className="bg-slate-800 inline-block h-full"
                      style={{ width: `${compact ? Math.max(0.8, w * 0.65) : w}px` }}
                    />
                  ))}
                </div>
                <p
                  className={`font-mono text-slate-500 mt-0.5 ${
                    compact ? "text-[5.5px]" : "text-[9px]"
                  }`}
                >
                  {student.guardianPhone || student.nis}
                </p>
              </div>
            )}
          </div>
          <GoldSeal color={config.accentColor} logoSrc={activeLogo} />
        </div>
      </div>

      {/* Garis Aksen Bawah Navy + Emerald */}
      <div className={`flex w-full ${compact ? "h-1.5" : "h-2"}`}>
        <div className="flex-1" style={{ backgroundColor: config.primaryColor }} />
        <div className="w-1/4" style={{ backgroundColor: config.emeraldColor }} />
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* CSS Khusus Cetak: Hanya tampilkan Kartu ID Depan & Belakang */}
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          body * { visibility: hidden !important; }
          #id-card-print-only,
          #id-card-print-only * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #id-card-print-only {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            gap: 10mm !important;
            background: #ffffff !important;
            padding: 12mm 0 !important;
            z-index: 999999 !important;
          }
          .id-card-cut-guide {
            padding: 2mm !important;
            border: 1px dashed #cbd5e1 !important;
            border-radius: 4.5mm !important;
            background: #ffffff !important;
            page-break-inside: avoid !important;
          }
          .id-card-sheet {
            width: 85.6mm !important;
            min-height: 54mm !important;
            box-sizing: border-box !important;
            box-shadow: none !important;
            border-radius: 3.5mm !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Area Cetak Khusus (Hanya Depan & Belakang CR80) */}
      <div id="id-card-print-only" className="hidden print:flex">
        <div className="id-card-cut-guide">{renderFrontCard(true)}</div>
        <div className="id-card-cut-guide">{renderBackCard(true)}</div>
      </div>

      {/* Bar Kontrol */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSide("front")}
            className={`px-3 py-1.5 rounded-lg transition ${
              side === "front" ? "bg-white text-primary shadow-sm" : "text-slate-500"
            }`}
          >
            Depan
          </button>
          <button
            type="button"
            onClick={() => setSide("back")}
            className={`px-3 py-1.5 rounded-lg transition ${
              side === "back" ? "bg-white text-primary shadow-sm" : "text-slate-500"
            }`}
          >
            Belakang
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {canManage && (
            <button
              type="button"
              onClick={() => setShowEditor((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>{showEditor ? "Tutup Editor" : "Edit Desain"}</span>
            </button>
          )}
          <button
            type="button"
            disabled={downloadingQr}
            onClick={() => void handleDownloadQr()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold disabled:opacity-60"
            title="Unduh gambar QR Code (PNG 512x512)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloadingQr ? "Mengunduh..." : "Unduh QR"}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-secondary hover:bg-secondary/90 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Preview Kartu di Layar */}
      <div className="print:hidden">
        {side === "front" ? renderFrontCard(false) : renderBackCard(false)}
      </div>

      {/* Panel Editor Desain (Logo + Hex Warna + Teks + Toggle) */}
      {showEditor && canManage && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-3.5 text-xs print:hidden">
          <div className="flex items-center justify-between">
            <p className="font-bold text-primary">Kustomisasi Desain & Logo Kartu</p>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="p-1 rounded-lg text-slate-400 hover:bg-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Pengaturan Logo Lembaga */}
          <div className="rounded-xl bg-white border border-amber-200/80 p-3 space-y-2.5">
            <p className="text-[11px] font-bold text-primary">Logo Lembaga</p>
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center border border-slate-200 p-1.5 shrink-0"
                style={{
                  backgroundColor:
                    config.logoFrame === "navy"
                      ? config.primaryColor
                      : config.logoFrame === "white"
                        ? "#FFFFFF"
                        : "#F1F5F9",
                }}
              >
                <img
                  src={activeLogo}
                  alt="Preview Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-white text-[11px] font-semibold cursor-pointer hover:bg-primary/90">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingLogo ? "Mengunggah..." : "Unggah Logo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingLogo}
                    onChange={(e) => void handleUploadLogo(e)}
                    className="hidden"
                  />
                </label>
                {config.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, logoUrl: null }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[11px] font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Logo</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-[10px] font-semibold text-slate-500">Latar Logo:</span>
              {(
                [
                  ["transparent", "Transparan"],
                  ["white", "Putih"],
                  ["navy", "Gelap"],
                ] as Array<[LogoFrameMode, string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, logoFrame: mode }))}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                    config.logoFrame === mode
                      ? "bg-primary text-white border-primary"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Warna */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-600">Preset Tema Warna</p>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() =>
                    setConfig((c) => ({
                      ...c,
                      primaryColor: p.primary,
                      secondaryColor: p.secondary,
                      accentColor: p.accent,
                      emeraldColor: p.emerald,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold hover:border-primary"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: p.primary }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white shadow-sm -ml-2"
                    style={{ backgroundColor: p.accent }}
                  />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Kode HEX Warna Kustom */}
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                ["primaryColor", "Utama (Navy)"],
                ["secondaryColor", "Gradasi Gelap"],
                ["accentColor", "Aksen (Emas)"],
                ["emeraldColor", "Status (Emerald)"],
              ] as Array<[keyof IdCardDesignConfig, string]>
            ).map(([field, label]) => {
              const val = String(config[field] ?? "#142B45");
              return (
                <label key={field} className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-600 block">
                    {label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(val) ? val : "#142B45"}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, [field]: e.target.value.toUpperCase() }))
                      }
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-white cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={val}
                      maxLength={7}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, [field]: e.target.value.toUpperCase() }))
                      }
                      placeholder="#142B45"
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-[11px] uppercase"
                    />
                  </div>
                </label>
              );
            })}
          </div>

          {/* Teks Kustom */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">
                Judul Lembaga
              </span>
              <input
                type="text"
                value={config.institutionTitle}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, institutionTitle: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">Subjudul</span>
              <input
                type="text"
                value={config.subtitle}
                onChange={(e) => setConfig((c) => ({ ...c, subtitle: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">
                Badge Kanan Atas
              </span>
              <input
                type="text"
                value={config.badgeText}
                onChange={(e) => setConfig((c) => ({ ...c, badgeText: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">
                Berlaku s/d
              </span>
              <input
                type="text"
                value={config.validUntil}
                onChange={(e) => setConfig((c) => ({ ...c, validUntil: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
            </label>
          </div>
          <label className="space-y-1 block">
            <span className="text-[10px] font-semibold text-slate-600 block">
              Catatan / Aturan Belakang (pisahkan dengan Enter)
            </span>
            <textarea
              rows={3}
              value={config.footerRules}
              onChange={(e) => setConfig((c) => ({ ...c, footerRules: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px]"
            />
          </label>

          {/* Toggle Elemen */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {[
              ["showLogoOnBack", "Logo Belakang"],
              ["showOrnament", "Ornamen"],
              ["showQrCode", "QR Code"],
              ["showBarcode", "Barcode"],
              ["showClass", "Kelas"],
              ["showDorm", "Asrama"],
              ["showGuardian", "Data Wali"],
            ].map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config[key as keyof IdCardDesignConfig])}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, [key]: e.target.checked }))
                  }
                />
                <span className="text-[11px] font-medium text-slate-700">{label}</span>
              </label>
            ))}
          </div>

          {notice && (
            <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
              {notice}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-600 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveConfig()}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Menyimpan..." : "Simpan Desain"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
