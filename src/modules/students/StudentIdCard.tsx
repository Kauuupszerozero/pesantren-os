import { useEffect, useState } from "react";
import {
  CreditCard,
  Printer,
  RotateCcw,
  Save,
  Settings2,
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

export interface IdCardDesignConfig {
  institutionTitle: string;
  subtitle: string;
  badgeText: string;
  validUntil: string;
  footerNote: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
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
  footerNote: "Kartu ini adalah identitas resmi santri digital PESANTREN OS.",
  primaryColor: "#142B45",
  secondaryColor: "#0E2036",
  accentColor: "#D6AE55",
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
}> = [
  { label: "Navy Klasik", primary: "#142B45", secondary: "#0E2036", accent: "#D6AE55" },
  { label: "Emerald Pondok", primary: "#115E49", secondary: "#093D2F", accent: "#D6AE55" },
  { label: "Gold Eksekutif", primary: "#2B2418", secondary: "#17120A", accent: "#D6AE55" },
  { label: "Slate Minimalis", primary: "#1E293B", secondary: "#0F172A", accent: "#38BDF8" },
];

const STORAGE_KEY = "pesantren_os_student_id_card_design_v1";
const DB_SETTING_KEY = "student_id_card_design";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function buildBarcodeBars(seed: string): number[] {
  const bars: number[] = [];
  for (let i = 0; i < 36; i++) {
    const code = seed.charCodeAt(i % Math.max(seed.length, 1)) || 49;
    bars.push(((code * (i + 7)) % 3) + 1);
  }
  return bars;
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
  const [notice, setNotice] = useState<string | null>(null);
  const [config, setConfig] = useState<IdCardDesignConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
      // Abaikan jika JSON rusak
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

  const handleSaveConfig = async () => {
    setSaving(true);
    setNotice(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Abaikan
    }
    try {
      if (supabase) {
        const { error } = await supabase.from("app_shared_settings").upsert(
          { key: DB_SETTING_KEY, value: config },
          { onConflict: "key" }
        );
        if (error) {
          setNotice("Tersimpan lokal di perangkat ini.");
        } else {
          setNotice("Desain kartu berhasil disimpan untuk semua santri.");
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
    setNotice("Desain dikembalikan ke standar PESANTREN OS. Klik Simpan untuk menerapkan.");
  };

  const qrPayload = JSON.stringify({
    app: "PESANTREN_OS",
    nis: student.nis,
    nama: student.full_name,
    kelas: student.class_name ?? "-",
    asrama: student.dormitory_room ?? "-",
    status: student.status,
  });
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=4&data=${encodeURIComponent(qrPayload)}`;
  const bars = buildBarcodeBars(student.nis || student.id);
  const statusUpper = student.status.toUpperCase();
  const statusColor =
    student.status === "aktif"
      ? "#16866A"
      : student.status === "cuti"
        ? "#D97706"
        : student.status === "lulus"
          ? "#0284C7"
          : "#DC2626";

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
        {/* Sisi Depan */}
        <div className="id-card-cut-guide">
          <div
            className="id-card-sheet relative overflow-hidden text-white p-3.5"
            style={{
              background: `linear-gradient(135deg, ${config.primaryColor} 0%, ${config.secondaryColor} 100%)`,
            }}
          >
            {config.showOrnament && (
              <svg
                className="absolute -right-6 -top-6 w-32 h-32 opacity-15 pointer-events-none"
                viewBox="0 0 120 120"
                fill="none"
              >
                <rect x="28" y="28" width="64" height="64" stroke={config.accentColor} strokeWidth="2.5" />
                <rect x="28" y="28" width="64" height="64" stroke={config.accentColor} strokeWidth="2.5" transform="rotate(45 60 60)" />
                <circle cx="60" cy="60" r="22" stroke={config.accentColor} strokeWidth="2" />
              </svg>
            )}
            <div className="relative flex items-center justify-between gap-2 pb-2 border-b border-white/15">
              <div className="flex items-center gap-2 min-w-0">
                <img src="/icons/icon-splash.svg" alt="Logo" className="w-6 h-6 object-contain shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-wide truncate leading-tight">
                    {config.institutionTitle || "PESANTREN OS"}
                  </p>
                  <p className="text-[7px] font-semibold tracking-wider uppercase truncate" style={{ color: config.accentColor }}>
                    {config.subtitle || "KARTU SANTRI • M08"}
                  </p>
                </div>
              </div>
              {config.badgeText && (
                <span className="text-[6.5px] font-semibold px-1.5 py-0.5 rounded-full bg-white/10 border border-white/20 shrink-0">
                  {config.badgeText}
                </span>
              )}
            </div>

            <div className="relative pt-2.5 flex items-center gap-2.5">
              <div
                className="w-16 h-20 rounded-lg overflow-hidden bg-white flex items-center justify-center shrink-0 border-2"
                style={{ borderColor: config.accentColor }}
              >
                {student.photoUrl ? (
                  <img src={student.photoUrl} alt={student.full_name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-sm font-bold text-slate-400">{getInitials(student.full_name)}</span>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-0.5">
                <p className="text-[7px] uppercase tracking-wider text-white/60 font-semibold">Nama Santri</p>
                <p className="text-[11px] font-bold leading-tight truncate">{student.full_name}</p>
                <p className="text-[8.5px] font-mono text-white/90">NIS: <strong>{student.nis}</strong></p>
                {(config.showClass || config.showDorm) && (
                  <div className="text-[8px] text-white/85 flex flex-wrap gap-x-2">
                    {config.showClass && <span>Kelas: <strong>{student.class_name || "-"}</strong></span>}
                    {config.showDorm && <span>Asrama: <strong>{student.dormitory_room || "-"}</strong></span>}
                  </div>
                )}
                <div className="pt-0.5">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[7px] font-bold text-white" style={{ backgroundColor: statusColor }}>
                    STATUS: {statusUpper}
                  </span>
                </div>
              </div>
              {config.showQrCode && (
                <div className="bg-white p-1 rounded-lg shrink-0 self-end">
                  <img src={qrUrl} alt={`QR ${student.nis}`} className="w-12 h-12 object-contain" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sisi Belakang */}
        <div className="id-card-cut-guide">
          <div className="id-card-sheet relative overflow-hidden bg-white border border-slate-200">
            <div
              className="h-7 flex items-center justify-between px-3 text-white text-[8px] font-semibold tracking-wider uppercase"
              style={{ backgroundColor: config.primaryColor }}
            >
              <span>{config.institutionTitle || "PESANTREN OS"}</span>
              <span style={{ color: config.accentColor }}>Berlaku s/d: {config.validUntil || "-"}</span>
            </div>
            <div className="p-3 space-y-2">
              {config.showGuardian && (
                <div>
                  <p className="text-[8px] font-bold text-primary uppercase tracking-wide border-b border-slate-200 pb-0.5">
                    Data Wali & Kontak Darurat
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 pt-1.5 text-[8.5px]">
                    <div>
                      <p className="text-[7px] text-slate-400">Nama Wali</p>
                      <p className="font-semibold text-primary truncate">{student.guardianName || "-"}</p>
                    </div>
                    <div>
                      <p className="text-[7px] text-slate-400">Hubungan</p>
                      <p className="font-semibold text-primary truncate">{student.guardianRelation || "-"}</p>
                    </div>
                    <div>
                      <p className="text-[7px] text-slate-400">Telepon Darurat</p>
                      <p className="font-semibold text-primary truncate">{student.guardianPhone || "-"}</p>
                    </div>
                    <div>
                      <p className="text-[7px] text-slate-400">Kota / Alamat</p>
                      <p className="font-semibold text-primary truncate">{student.origin_city || student.address || "-"}</p>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex items-end justify-between gap-2 pt-1.5 border-t border-slate-200">
                {config.showBarcode ? (
                  <div className="flex items-end gap-[1.5px] h-5">
                    {bars.map((w, idx) => (
                      <span key={idx} className="bg-slate-800 inline-block h-full" style={{ width: `${Math.max(1, w - 0.3)}px` }} />
                    ))}
                  </div>
                ) : (
                  <span className="text-[8px] font-mono text-slate-500">NIS {student.nis}</span>
                )}
                <p className="text-[7px] text-slate-500 text-right leading-tight max-w-[58%]">{config.footerNote}</p>
              </div>
            </div>
          </div>
        </div>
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
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-secondary hover:bg-secondary/90 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Kartu Utama */}
      {side === "front" ? (
        <div
          className="relative overflow-hidden rounded-2xl text-white shadow-md p-4 sm:p-5 select-none"
          style={{
            background: `linear-gradient(135deg, ${config.primaryColor} 0%, ${config.secondaryColor} 100%)`,
          }}
        >
          {config.showOrnament && (
            <svg
              className="absolute -right-8 -top-8 w-44 h-44 opacity-15 pointer-events-none"
              viewBox="0 0 120 120"
              fill="none"
            >
              <rect x="28" y="28" width="64" height="64" stroke={config.accentColor} strokeWidth="2.5" />
              <rect x="28" y="28" width="64" height="64" stroke={config.accentColor} strokeWidth="2.5" transform="rotate(45 60 60)" />
              <circle cx="60" cy="60" r="22" stroke={config.accentColor} strokeWidth="2" />
              <circle cx="60" cy="60" r="38" stroke={config.accentColor} strokeWidth="1" strokeDasharray="4 4" />
            </svg>
          )}

          {/* Header Kartu */}
          <div className="relative flex items-center justify-between gap-2 pb-3 border-b border-white/15">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icons/icon-splash.svg"
                alt="Logo"
                className="w-8 h-8 object-contain shrink-0"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-wide truncate leading-tight">
                  {config.institutionTitle || "PESANTREN OS"}
                </p>
                <p
                  className="text-[10px] font-semibold tracking-wider uppercase truncate"
                  style={{ color: config.accentColor }}
                >
                  {config.subtitle || "KARTU SANTRI • M08"}
                </p>
              </div>
            </div>
            {config.badgeText && (
              <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-white/10 border border-white/20 shrink-0 hidden sm:inline-flex items-center gap-1">
                <CreditCard className="w-2.5 h-2.5" />
                {config.badgeText}
              </span>
            )}
          </div>

          {/* Isi Kartu Depan */}
          <div className="relative pt-3.5 flex items-center gap-3 sm:gap-4">
            {/* Bingkai Foto */}
            <div
              className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden bg-white/95 flex items-center justify-center shrink-0 border-2 shadow-sm"
              style={{ borderColor: config.accentColor }}
            >
              {student.photoUrl ? (
                <img
                  src={student.photoUrl}
                  alt={student.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xl font-bold text-slate-400">
                  {getInitials(student.full_name)}
                </span>
              )}
            </div>

            {/* Detail Santri */}
            <div className="flex-1 min-w-0 space-y-1">
              <p className="text-[9px] uppercase tracking-wider text-white/60 font-semibold">
                Nama Santri
              </p>
              <p className="text-sm sm:text-base font-bold leading-snug truncate">
                {student.full_name}
              </p>
              <p className="text-xs font-mono text-white/90">
                NIS: <span className="font-bold">{student.nis}</span>
              </p>
              {(config.showClass || config.showDorm) && (
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-white/85 pt-0.5">
                  {config.showClass && (
                    <span>
                      Kelas: <strong>{student.class_name || "-"}</strong>
                    </span>
                  )}
                  {config.showDorm && (
                    <span>
                      Asrama: <strong>{student.dormitory_room || "-"}</strong>
                    </span>
                  )}
                </div>
              )}
              <div className="pt-1">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: statusColor }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  STATUS: {statusUpper}
                </span>
              </div>
            </div>

            {/* QR Code */}
            {config.showQrCode && (
              <div className="bg-white p-1.5 rounded-xl shadow-sm shrink-0 self-end">
                <img
                  src={qrUrl}
                  alt={`QR ${student.nis}`}
                  className="w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-md object-contain"
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Kartu Belakang */
        <div className="relative overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-md select-none">
          <div
            className="h-9 flex items-center justify-between px-4 text-white text-[10px] font-semibold tracking-wider uppercase"
            style={{ backgroundColor: config.primaryColor }}
          >
            <span>{config.institutionTitle || "PESANTREN OS"}</span>
            <span style={{ color: config.accentColor }}>Berlaku s/d: {config.validUntil || "-"}</span>
          </div>

          <div className="p-4 space-y-3">
            {config.showGuardian && (
              <div>
                <p className="text-[11px] font-bold text-primary uppercase tracking-wide border-b border-slate-100 pb-1">
                  Data Wali & Kontak Darurat
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs">
                  <div>
                    <p className="text-[10px] text-slate-400">Nama Wali</p>
                    <p className="font-semibold text-primary truncate">
                      {student.guardianName || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Hubungan</p>
                    <p className="font-semibold text-primary truncate">
                      {student.guardianRelation || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Telepon Darurat</p>
                    <p className="font-semibold text-primary truncate">
                      {student.guardianPhone || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Kota / Alamat</p>
                    <p className="font-semibold text-primary truncate">
                      {student.origin_city || student.address || "-"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-end justify-between gap-3 pt-2 border-t border-slate-100">
              {config.showBarcode ? (
                <div className="flex items-end gap-[2px] h-7">
                  {bars.map((w, idx) => (
                    <span
                      key={idx}
                      className="bg-slate-800 inline-block h-full"
                      style={{ width: `${w}px` }}
                    />
                  ))}
                </div>
              ) : (
                <span className="text-[10px] font-mono text-slate-400">
                  NIS {student.nis}
                </span>
              )}
              <p className="text-[10px] text-slate-500 text-right leading-snug max-w-[58%]">
                {config.footerNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Panel Editor Desain (Editable) */}
      {showEditor && canManage && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-3 text-xs print:hidden">
          <div className="flex items-center justify-between">
            <p className="font-bold text-primary">Kustomisasi Desain Kartu Santri</p>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="p-1 rounded-lg text-slate-400 hover:bg-white"
            >
              <X className="w-4 h-4" />
            </button>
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
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold hover:border-primary"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: p.primary }}
                  />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Warna Kustom */}
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">Utama</span>
              <input
                type="color"
                value={config.primaryColor}
                onChange={(e) => setConfig((c) => ({ ...c, primaryColor: e.target.value }))}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">Gradasi</span>
              <input
                type="color"
                value={config.secondaryColor}
                onChange={(e) => setConfig((c) => ({ ...c, secondaryColor: e.target.value }))}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">Aksen</span>
              <input
                type="color"
                value={config.accentColor}
                onChange={(e) => setConfig((c) => ({ ...c, accentColor: e.target.value }))}
                className="w-full h-8 rounded-lg border border-slate-200 bg-white cursor-pointer"
              />
            </label>
          </div>

          {/* Teks Kustom */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">Judul Lembaga</span>
              <input
                type="text"
                value={config.institutionTitle}
                onChange={(e) => setConfig((c) => ({ ...c, institutionTitle: e.target.value }))}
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
              <span className="text-[10px] font-semibold text-slate-600 block">Badge Kanan Atas</span>
              <input
                type="text"
                value={config.badgeText}
                onChange={(e) => setConfig((c) => ({ ...c, badgeText: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-slate-600 block">Berlaku s/d</span>
              <input
                type="text"
                value={config.validUntil}
                onChange={(e) => setConfig((c) => ({ ...c, validUntil: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
              />
            </label>
          </div>
          <label className="space-y-1 block">
            <span className="text-[10px] font-semibold text-slate-600 block">Catatan Kaki Belakang</span>
            <input
              type="text"
              value={config.footerNote}
              onChange={(e) => setConfig((c) => ({ ...c, footerNote: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
            />
          </label>

          {/* Toggle Elemen */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {[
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
