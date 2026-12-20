import { useEffect, useState, type ChangeEvent } from "react";
import {
  CreditCard,
  Download,
  FileText,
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
  institutionTitle: "PPTQ AL MUJTABA",
  subtitle: "KALAPANUNGGAL - SUKABUMI",
  badgeText: "KARTU SANTRI DIGITAL",
  validUntil: "Selama Menjadi Santri",
  footerRules:
    "1. Kartu ini adalah identitas resmi santri PPTQ AL MUJTABA.\n2. Wajib dibawa selama berada di lingkungan pesantren.\n3. Jika hilang, segera lapor ke bagian administrasi.",
  primaryColor: "#4A1C24",
  secondaryColor: "#240C10",
  accentColor: "#E0B967",
  emeraldColor: "#16866A",
  logoUrl: null,
  logoFrame: "transparent",
  showLogoOnBack: true,
  showOrnament: true,
  showQrCode: true,
  showBarcode: true,
  showClass: false,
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
    label: "Maroon Klasik",
    primary: "#4A1C24",
    secondary: "#240C10",
    accent: "#E0B967",
    emerald: "#16866A",
  },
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
  for (let i = 0; i < 42; i++) {
    const code = seed.charCodeAt(i % Math.max(seed.length, 1)) || 49;
    bars.push(((code * (i + 7)) % 3) + 1);
  }
  return bars;
}

function normalizeHex(input: string, fallback: string): string {
  const cleaned = input.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(cleaned) ? cleaned : fallback;
}

function getStatusColor(status: string, emerald: string): string {
  const s = status.toLowerCase();
  if (s === "aktif") return emerald;
  if (s === "alumni" || s === "lulus") return "#2563EB";
  if (s === "keluar" || s === "nonaktif") return "#DC2626";
  return "#D97706";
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
      ? "bg-white rounded-md p-0.5 shadow-sm"
      : frame === "navy"
        ? "bg-[#0E2036] rounded-md p-0.5 border border-white/25"
        : "rounded-md border border-white/25 bg-white/10 p-0.5";
  return (
    <div className={`${sizeClass} shrink-0 flex items-center justify-center overflow-hidden ${frameClass}`}>
      <img
        src={src}
        alt="Logo Lembaga"
        className="w-full h-full object-contain rounded-sm"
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
      <g stroke={color} strokeWidth="1.2">
        <rect x="20" y="20" width="44" height="44" />
        <rect x="20" y="20" width="44" height="44" transform="rotate(45 42 42)" />
        <rect x="75" y="20" width="44" height="44" />
        <rect x="75" y="20" width="44" height="44" transform="rotate(45 97 42)" />
        <rect x="20" y="75" width="44" height="44" />
        <rect x="20" y="75" width="44" height="44" transform="rotate(45 42 97)" />
        <rect x="75" y="75" width="44" height="44" />
        <rect x="75" y="75" width="44" height="44" transform="rotate(45 97 97)" />
        <rect x="130" y="75" width="44" height="44" />
        <rect x="130" y="75" width="44" height="44" transform="rotate(45 152 97)" />
        <rect x="75" y="130" width="44" height="44" />
        <rect x="75" y="130" width="44" height="44" transform="rotate(45 97 152)" />
      </g>
    </svg>
  );
}

function GoldSeal({ color, logoSrc }: { color: string; logoSrc: string }) {
  return (
    <div
      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border border-dashed p-0.5"
      style={{ borderColor: color }}
    >
      <div
        className="w-full h-full rounded-full flex items-center justify-center border p-1"
        style={{ borderColor: color, backgroundColor: `${color}20` }}
      >
        <img
          src={logoSrc}
          alt="Segel"
          className="w-full h-full object-contain opacity-90"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
      </div>
    </div>
  );
}

function FrontCardView({
  student,
  config,
  qrUrl,
  logoSrc,
  isPrint = false,
}: {
  student: StudentIdCardData;
  config: IdCardDesignConfig;
  qrUrl: string;
  logoSrc: string;
  isPrint?: boolean;
}) {
  const statusUpper = (student.status || "aktif").toUpperCase();
  const statusColor = getStatusColor(student.status || "aktif", config.emeraldColor);

  return (
    <div
      className={`${isPrint ? "id-card-sheet" : "w-full max-w-[360px] aspect-[85.6/54] mx-auto rounded-2xl shadow-lg"} relative overflow-hidden text-white flex flex-col`}
      style={{
        background: `linear-gradient(140deg, ${config.primaryColor} 0%, ${config.secondaryColor} 100%)`,
      }}
    >
      {/* Garis Emas Atas */}
      <div
        className="h-[3px] shrink-0"
        style={{
          background: `linear-gradient(90deg, ${config.accentColor}99 0%, #F2D68B 50%, ${config.accentColor}99 100%)`,
        }}
      />

      {config.showOrnament && (
        <LatticeSvg
          color={config.accentColor}
          className="absolute -right-7 -bottom-6 w-40 h-40 opacity-15 pointer-events-none"
        />
      )}

      {/* Header */}
      <div
        className="relative flex items-center justify-between gap-2 px-3 py-1.5 border-b shrink-0"
        style={{
          borderColor: `${config.accentColor}66`,
          backgroundColor: "rgba(0,0,0,0.16)",
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <LogoImage src={logoSrc} frame={config.logoFrame} sizeClass="w-6 h-6" />
          <div className="min-w-0">
            <p
              className="text-[10.5px] font-extrabold tracking-wide truncate leading-tight"
              style={{ color: "#F2D68B" }}
            >
              {config.institutionTitle || "PESANTREN OS"}
            </p>
            <p className="text-[6.5px] font-semibold tracking-wider uppercase text-white/85 truncate leading-tight">
              {config.subtitle || "KARTU SANTRI"}
            </p>
          </div>
        </div>
        {config.badgeText && (
          <span
            className="text-[5.8px] font-bold tracking-wider px-2 py-0.5 rounded-full shrink-0 border"
            style={{
              color: "#F8E7B9",
              borderColor: `${config.accentColor}88`,
              backgroundColor: `${config.accentColor}22`,
            }}
          >
            {config.badgeText}
          </span>
        )}
      </div>

      {/* Isi Tengah */}
      <div className="relative flex-1 flex items-center gap-2.5 px-3 py-2 min-h-0">
        {/* Bingkai Foto Ganda Emas + Putih */}
        <div
          className="w-[64px] h-[84px] rounded-lg p-[2px] shrink-0 shadow-md"
          style={{
            background: `linear-gradient(160deg, #F5DC93 0%, ${config.accentColor} 100%)`,
          }}
        >
          <div className="w-full h-full rounded-[6px] overflow-hidden bg-white border border-white flex items-center justify-center">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.full_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-sm font-bold text-slate-400">
                {getInitials(student.full_name)}
              </span>
            )}
          </div>
        </div>

        {/* Data Santri */}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <p className="text-[6.2px] uppercase tracking-widest font-bold text-[#F2D68B]/85 leading-none mb-0.5">
            Nama Santri
          </p>
          <p className="text-[11.5px] font-extrabold leading-tight line-clamp-2 mb-1.5">
            {student.full_name}
          </p>
          <div className="grid grid-cols-[auto_1fr] gap-x-1.5 gap-y-0.5 text-[7.6px] mb-1.5">
            <span className="text-white/65">NIS</span>
            <span className="font-mono font-bold text-white truncate">{student.nis}</span>
            {config.showClass && (
              <>
                <span className="text-white/65">Kelas</span>
                <span className="font-bold text-white truncate">{student.class_name || "-"}</span>
              </>
            )}
            {config.showDorm && (
              <>
                <span className="text-white/65">Asrama</span>
                <span className="font-bold text-white truncate">
                  {student.dormitory_room || "-"}
                </span>
              </>
            )}
          </div>
          <span
            className="inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-full text-[6.6px] font-extrabold tracking-wide text-white"
            style={{ backgroundColor: statusColor }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white/85" />
            STATUS: {statusUpper}
          </span>
        </div>

        {/* QR Code */}
        {config.showQrCode && (
          <div className="flex flex-col items-center gap-0.5 shrink-0">
            <div
              className="bg-white p-1 rounded-lg border shadow-md"
              style={{ borderColor: config.accentColor }}
            >
              <img
                src={qrUrl}
                alt={`QR ${student.nis}`}
                className="w-[54px] h-[54px] object-contain"
              />
            </div>
            <span className="text-[5.2px] font-bold tracking-wider uppercase text-[#F2D68B]">
              Scan Verifikasi
            </span>
          </div>
        )}
      </div>

      {/* Footer Resmi */}
      <div
        className="relative h-[22px] px-3 flex items-center justify-between text-[6.5px] border-t shrink-0"
        style={{
          backgroundColor: "rgba(0,0,0,0.28)",
          borderColor: `${config.accentColor}66`,
        }}
      >
        <div className="flex items-center gap-2.5 text-white/90 truncate">
          <span>
            Masuk: <strong className="text-[#F2D68B]">{student.entry_year || "-"}</strong>
          </span>
          <span className="truncate">
            Berlaku: <strong className="text-[#F2D68B]">{config.validUntil || "-"}</strong>
          </span>
        </div>
        <span className="text-[6px] font-bold uppercase tracking-wider text-[#F2D68B] shrink-0">
          Identitas Resmi
        </span>
      </div>

      {/* Strip Aksen Bawah */}
      <div className="h-[3.5px] flex shrink-0">
        <div
          className="w-[68%]"
          style={{
            background: `linear-gradient(90deg, ${config.accentColor} 0%, #F2D68B 65%, ${config.accentColor} 100%)`,
          }}
        />
        <div className="w-[32%]" style={{ backgroundColor: config.emeraldColor }} />
      </div>
    </div>
  );
}

function BackCardView({
  student,
  config,
  logoSrc,
  bars,
  isPrint = false,
}: {
  student: StudentIdCardData;
  config: IdCardDesignConfig;
  logoSrc: string;
  bars: number[];
  isPrint?: boolean;
}) {
  const ruleLines = config.footerRules
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);

  return (
    <div
      className={`${isPrint ? "id-card-sheet" : "w-full max-w-[360px] aspect-[85.6/54] mx-auto rounded-2xl shadow-lg"} relative overflow-hidden border border-[#E2D9CE] flex flex-col`}
      style={{ background: "linear-gradient(180deg, #FFFFFF 0%, #FAF7F2 100%)" }}
    >
      {/* Garis Emas Atas */}
      <div
        className="h-[3px] shrink-0"
        style={{
          background: `linear-gradient(90deg, ${config.accentColor}99 0%, #F2D68B 50%, ${config.accentColor}99 100%)`,
        }}
      />

      {config.showOrnament && (
        <svg
          className="absolute -right-4 top-8 w-32 h-32 opacity-[0.06] pointer-events-none"
          viewBox="0 0 180 180"
          fill="none"
        >
          <g stroke={config.primaryColor} strokeWidth="2">
            <rect x="28" y="28" width="124" height="124" />
            <rect x="28" y="28" width="124" height="124" transform="rotate(45 90 90)" />
            <circle cx="90" cy="90" r="44" />
          </g>
        </svg>
      )}

      {/* Header Pita */}
      <div
        className="relative h-[26px] px-3 flex items-center justify-between gap-2 shrink-0 border-b"
        style={{
          background: `linear-gradient(135deg, ${config.primaryColor} 0%, ${config.secondaryColor} 100%)`,
          borderColor: config.accentColor,
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {config.showLogoOnBack && (
            <LogoImage src={logoSrc} frame={config.logoFrame} sizeClass="w-4 h-4" />
          )}
          <p className="text-[7.6px] font-extrabold tracking-wide uppercase text-white truncate">
            <span style={{ color: "#F2D68B" }}>KARTU SANTRI</span> •{" "}
            {config.institutionTitle || "PESANTREN OS"}
          </p>
        </div>
        <span className="text-[5.8px] font-bold text-[#F2D68B] shrink-0 truncate max-w-[40%]">
          Berlaku: {config.validUntil || "-"}
        </span>
      </div>

      {/* Isi Belakang */}
      <div className="relative flex-1 flex flex-col justify-between px-3 py-2 min-h-0">
        <div>
          {config.showGuardian && (
            <>
              <div className="flex items-center justify-between pb-0.5 mb-1.5 border-b border-[#E5D7C5]">
                <p
                  className="text-[6.8px] font-extrabold uppercase tracking-wider"
                  style={{ color: config.primaryColor }}
                >
                  Data Wali &amp; Kontak Darurat
                </p>
                <span
                  className="text-[5.6px] font-bold"
                  style={{ color: config.emeraldColor }}
                >
                  ● Terverifikasi
                </span>
              </div>
              <div
                className="bg-white border border-[#EAE2D7] rounded-md px-2 py-1.5 grid grid-cols-2 gap-x-2 gap-y-1"
                style={{ borderLeftWidth: "3px", borderLeftColor: config.accentColor }}
              >
                <div className="min-w-0">
                  <p className="text-[5.2px] uppercase tracking-wider text-slate-400 font-bold leading-none">
                    Nama Wali Santri
                  </p>
                  <p className="text-[7.6px] font-bold text-slate-900 truncate">
                    {student.guardianName || "-"}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[5.2px] uppercase tracking-wider text-slate-400 font-bold leading-none">
                    Hubungan
                  </p>
                  <p className="text-[7.6px] font-bold text-slate-900 truncate">
                    {student.guardianRelation || "-"}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[5.2px] uppercase tracking-wider text-slate-400 font-bold leading-none">
                    Telepon Darurat
                  </p>
                  <p className="text-[7.6px] font-bold text-slate-900 truncate">
                    {student.guardianPhone || "-"}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-[5.2px] uppercase tracking-wider text-slate-400 font-bold leading-none">
                    Kota / Asal
                  </p>
                  <p className="text-[7.6px] font-bold text-slate-900 truncate">
                    {student.origin_city || student.address || "-"}
                  </p>
                </div>
              </div>
            </>
          )}

          {ruleLines.length > 0 && (
            <div className="mt-1.5 pt-1 border-t border-dashed border-[#DFD4C6]">
              <p
                className="text-[5.6px] font-extrabold uppercase tracking-wider mb-0.5"
                style={{ color: config.primaryColor }}
              >
                Ketentuan Penggunaan Kartu
              </p>
              <div className="text-[5.8px] leading-[1.35] text-slate-600 space-y-0.5">
                {ruleLines.map((line, i) => (
                  <p key={i} className="truncate">
                    {line}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Barcode + Stempel */}
        <div className="flex items-end justify-between gap-2 pt-1">
          {config.showBarcode ? (
            <div className="flex flex-col gap-0.5">
              <div className="h-[18px] bg-white border border-slate-200 rounded px-1 py-0.5 flex items-stretch gap-[1.5px]">
                {bars.map((w, idx) => (
                  <span
                    key={idx}
                    className="bg-slate-800 inline-block h-full"
                    style={{ width: `${w}px` }}
                  />
                ))}
              </div>
              <span className="text-[5.6px] font-mono font-bold tracking-widest text-slate-600">
                NIS {student.nis}
              </span>
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="text-right leading-tight">
              <p className="text-[5px] uppercase tracking-wider text-slate-500">
                Diterbitkan Resmi
              </p>
              <p
                className="text-[5.8px] font-extrabold truncate max-w-[100px]"
                style={{ color: config.primaryColor }}
              >
                {config.institutionTitle || "PESANTREN OS"}
              </p>
            </div>
            <GoldSeal color={config.accentColor} logoSrc={logoSrc} />
          </div>
        </div>
      </div>

      {/* Strip Aksen Bawah */}
      <div className="h-[3.5px] flex shrink-0">
        <div
          className="w-[68%]"
          style={{
            background: `linear-gradient(90deg, ${config.accentColor} 0%, #F2D68B 65%, ${config.accentColor} 100%)`,
          }}
        />
        <div className="w-[32%]" style={{ backgroundColor: config.emeraldColor }} />
      </div>
    </div>
  );
}

// ===== HELPER EXPORT PNG 300 DPI (1011 x 638 px) =====
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImg(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawTruncated(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  let t = text;
  while (t.length > 0 && ctx.measureText(t).width > maxWidth) {
    t = t.slice(0, -1);
  }
  if (t.length < text.length && t.length > 3) t = `${t.slice(0, -1)}…`;
  ctx.fillText(t, x, y);
}

async function renderCardToPngDataUrl(
  target: "front" | "back",
  student: StudentIdCardData,
  config: IdCardDesignConfig,
  qrUrl: string,
  logoSrc: string,
  bars: number[]
): Promise<string> {
  const W = 1011;
  const H = 638;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung.");

  const [logoImg, photoImg, qrImg] = await Promise.all([
    loadImg(logoSrc),
    target === "front" ? loadImg(student.photoUrl) : Promise.resolve(null),
    target === "front" && config.showQrCode ? loadImg(qrUrl) : Promise.resolve(null),
  ]);

  ctx.save();
  roundRectPath(ctx, 0, 0, W, H, 36);
  ctx.clip();

  if (target === "front") {
    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, config.primaryColor);
    bg.addColorStop(1, config.secondaryColor);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric lattice
    if (config.showOrnament) {
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = config.accentColor;
      ctx.lineWidth = 2.5;
      for (let gx = 680; gx < W + 60; gx += 120) {
        for (let gy = 260; gy < H + 60; gy += 120) {
          ctx.strokeRect(gx, gy, 84, 84);
          ctx.save();
          ctx.translate(gx + 42, gy + 42);
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-42, -42, 84, 84);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Header band
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, 0, W, 128);
    ctx.fillStyle = `${config.accentColor}66`;
    ctx.fillRect(0, 128, W, 3);

    // Top gold bar
    const tg = ctx.createLinearGradient(0, 0, W, 0);
    tg.addColorStop(0, config.accentColor);
    tg.addColorStop(0.5, "#F2D68B");
    tg.addColorStop(1, config.accentColor);
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, W, 9);

    // Logo
    const lx = 38;
    const ly = 32;
    const ls = 74;
    if (config.logoFrame === "white") {
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, lx, ly, ls, ls, 14);
      ctx.fill();
    } else if (config.logoFrame === "navy") {
      ctx.fillStyle = "#0E2036";
      roundRectPath(ctx, lx, ly, ls, ls, 14);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.10)";
      roundRectPath(ctx, lx, ly, ls, ls, 14);
      ctx.fill();
    }
    ctx.strokeStyle = `${config.accentColor}99`;
    ctx.lineWidth = 2;
    roundRectPath(ctx, lx, ly, ls, ls, 14);
    ctx.stroke();
    if (logoImg) ctx.drawImage(logoImg, lx + 8, ly + 8, ls - 16, ls - 16);

    // Institution title & subtitle
    ctx.fillStyle = "#F2D68B";
    ctx.font = "800 36px system-ui, -apple-system, sans-serif";
    drawTruncated(ctx, config.institutionTitle || "PESANTREN OS", 132, 68, 560);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    drawTruncated(ctx, (config.subtitle || "KARTU SANTRI").toUpperCase(), 132, 98, 560);

    // Badge pill
    if (config.badgeText) {
      ctx.font = "700 17px system-ui, -apple-system, sans-serif";
      const bw = ctx.measureText(config.badgeText).width + 38;
      const bx = W - 38 - bw;
      ctx.fillStyle = `${config.accentColor}26`;
      roundRectPath(ctx, bx, 46, bw, 44, 22);
      ctx.fill();
      ctx.strokeStyle = `${config.accentColor}AA`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#F8E7B9";
      ctx.fillText(config.badgeText, bx + 19, 74);
    }

    // Double gold photo frame
    const px = 38;
    const py = 180;
    const pw = 212;
    const ph = 278;
    const pg = ctx.createLinearGradient(px, py, px + pw, py + ph);
    pg.addColorStop(0, "#F5DC93");
    pg.addColorStop(1, config.accentColor);
    ctx.fillStyle = pg;
    roundRectPath(ctx, px, py, pw, ph, 24);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    roundRectPath(ctx, px + 6, py + 6, pw - 12, ph - 12, 19);
    ctx.fill();

    ctx.save();
    roundRectPath(ctx, px + 11, py + 11, pw - 22, ph - 22, 15);
    ctx.clip();
    if (photoImg) {
      const ratio = Math.max((pw - 22) / photoImg.width, (ph - 22) / photoImg.height);
      const dw = photoImg.width * ratio;
      const dh = photoImg.height * ratio;
      ctx.drawImage(photoImg, px + 11 + (pw - 22 - dw) / 2, py + 11 + (ph - 22 - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(px + 11, py + 11, pw - 22, ph - 22);
      ctx.fillStyle = "#64748B";
      ctx.font = "800 56px system-ui, sans-serif";
      const ini = getInitials(student.full_name);
      ctx.fillText(ini, px + pw / 2 - ctx.measureText(ini).width / 2, py + ph / 2 + 20);
    }
    ctx.restore();

    // Info column
    const ix = 282;
    const maxInfoW = config.showQrCode ? 450 : 680;
    ctx.fillStyle = "rgba(242,214,139,0.88)";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText("NAMA SANTRI", ix, 224);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 38px system-ui, -apple-system, sans-serif";
    drawTruncated(ctx, student.full_name, ix, 272, maxInfoW);

    let cy = 324;
    ctx.font = "600 25px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.fillText("NIS", ix, cy);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 26px ui-monospace, monospace";
    drawTruncated(ctx, student.nis, ix + 118, cy, maxInfoW - 118);

    if (config.showClass) {
      cy += 38;
      ctx.font = "600 24px system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      ctx.fillText("Kelas", ix, cy);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 24px system-ui, sans-serif";
      drawTruncated(ctx, student.class_name || "-", ix + 118, cy, maxInfoW - 118);
    }
    if (config.showDorm) {
      cy += 38;
      ctx.font = "600 24px system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      ctx.fillText("Asrama", ix, cy);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 24px system-ui, sans-serif";
      drawTruncated(ctx, student.dormitory_room || "-", ix + 118, cy, maxInfoW - 118);
    }

    // Status pill
    const statusText = `STATUS: ${(student.status || "aktif").toUpperCase()}`;
    const statusColor = getStatusColor(student.status || "aktif", config.emeraldColor);
    const sy = Math.max(cy + 30, 396);
    ctx.font = "800 21px system-ui, sans-serif";
    const sw = ctx.measureText(statusText).width + 64;
    ctx.fillStyle = statusColor;
    roundRectPath(ctx, ix, sy, sw, 46, 23);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(ix + 24, sy + 23, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(statusText, ix + 42, sy + 30);

    // QR box
    if (config.showQrCode) {
      const qs = 194;
      const qx = W - 38 - qs;
      const qy = 212;
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, qx, qy, qs, qs, 22);
      ctx.fill();
      ctx.strokeStyle = config.accentColor;
      ctx.lineWidth = 4;
      ctx.stroke();
      if (qrImg) ctx.drawImage(qrImg, qx + 12, qy + 12, qs - 24, qs - 24);
      ctx.fillStyle = "#F2D68B";
      ctx.font = "700 17px system-ui, sans-serif";
      const cap = "SCAN VERIFIKASI";
      ctx.fillText(cap, qx + qs / 2 - ctx.measureText(cap).width / 2, qy + qs + 28);
    }

    // Footer bar
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(0, H - 90, W, 78);
    ctx.fillStyle = `${config.accentColor}66`;
    ctx.fillRect(0, H - 90, W, 2.5);

    ctx.font = "600 21px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.fillText("Masuk:", 38, H - 44);
    ctx.fillStyle = "#F2D68B";
    ctx.font = "700 21px system-ui, sans-serif";
    ctx.fillText(String(student.entry_year || "-"), 118, H - 44);

    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = "600 21px system-ui, sans-serif";
    ctx.fillText("Berlaku:", 210, H - 44);
    ctx.fillStyle = "#F2D68B";
    ctx.font = "700 21px system-ui, sans-serif";
    drawTruncated(ctx, config.validUntil || "-", 300, H - 44, 430);

    ctx.fillStyle = "#F2D68B";
    ctx.font = "700 19px system-ui, sans-serif";
    const idLabel = "IDENTITAS RESMI";
    ctx.fillText(idLabel, W - 38 - ctx.measureText(idLabel).width, H - 44);

    // Bottom accent bar
    const bgb = ctx.createLinearGradient(0, 0, W * 0.68, 0);
    bgb.addColorStop(0, config.accentColor);
    bgb.addColorStop(0.6, "#F2D68B");
    bgb.addColorStop(1, config.accentColor);
    ctx.fillStyle = bgb;
    ctx.fillRect(0, H - 12, W * 0.68, 12);
    ctx.fillStyle = config.emeraldColor;
    ctx.fillRect(W * 0.68, H - 12, W * 0.32, 12);
  } else {
    // ===== BACK SIDE =====
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#FFFFFF");
    bg.addColorStop(1, "#FAF7F2");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Border subtle
    ctx.strokeStyle = "#E2D9CE";
    ctx.lineWidth = 4;
    roundRectPath(ctx, 2, 2, W - 4, H - 4, 34);
    ctx.stroke();

    // Header ribbon
    const hg = ctx.createLinearGradient(0, 0, W, 0);
    hg.addColorStop(0, config.primaryColor);
    hg.addColorStop(1, config.secondaryColor);
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, W, 94);

    // Top gold line
    const tg = ctx.createLinearGradient(0, 0, W, 0);
    tg.addColorStop(0, config.accentColor);
    tg.addColorStop(0.5, "#F2D68B");
    tg.addColorStop(1, config.accentColor);
    ctx.fillStyle = tg;
    ctx.fillRect(0, 0, W, 9);
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(0, 94, W, 4);

    let bx = 36;
    if (config.showLogoOnBack && logoImg) {
      ctx.drawImage(logoImg, bx, 26, 48, 48);
      bx += 62;
    }
    ctx.fillStyle = "#F2D68B";
    ctx.font = "800 25px system-ui, sans-serif";
    ctx.fillText("KARTU SANTRI", bx, 60);
    const ksW = ctx.measureText("KARTU SANTRI").width;
    ctx.fillStyle = "#FFFFFF";
    drawTruncated(ctx, ` • ${config.institutionTitle || "PESANTREN OS"}`, bx + ksW, 60, 460);

    ctx.fillStyle = "#F2D68B";
    ctx.font = "700 19px system-ui, sans-serif";
    const vText = `Berlaku: ${config.validUntil || "-"}`;
    const vw = ctx.measureText(vText).width;
    drawTruncated(ctx, vText, W - 36 - Math.min(vw, 310), 59, 310);

    let y = 140;
    if (config.showGuardian) {
      ctx.fillStyle = config.primaryColor;
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.fillText("DATA WALI & KONTAK DARURAT", 38, y);

      ctx.fillStyle = config.emeraldColor;
      ctx.font = "700 19px system-ui, sans-serif";
      const tv = "● Terverifikasi";
      ctx.fillText(tv, W - 38 - ctx.measureText(tv).width, y);

      ctx.fillStyle = "#E5D7C5";
      ctx.fillRect(38, y + 12, W - 76, 2);

      const gx = 38;
      const gy = y + 26;
      const gw = W - 76;
      const gh = 166;
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, gx, gy, gw, gh, 16);
      ctx.fill();
      ctx.strokeStyle = "#EAE2D7";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = config.accentColor;
      roundRectPath(ctx, gx, gy, 10, gh, 8);
      ctx.fill();

      const drawField = (lbl: string, val: string, fx: number, fy: number, mw: number) => {
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 16px system-ui, sans-serif";
        ctx.fillText(lbl, fx, fy);
        ctx.fillStyle = "#1E293B";
        ctx.font = "700 24px system-ui, sans-serif";
        drawTruncated(ctx, val || "-", fx, fy + 30, mw);
      };

      drawField("NAMA WALI SANTRI", student.guardianName || "-", gx + 32, gy + 38, 420);
      drawField("HUBUNGAN", student.guardianRelation || "-", gx + 500, gy + 38, 390);
      drawField("TELEPON DARURAT", student.guardianPhone || "-", gx + 32, gy + 112, 420);
      drawField("KOTA / ASAL", student.origin_city || student.address || "-", gx + 500, gy + 112, 390);

      y = gy + gh + 32;
    }

    const ruleLines = config.footerRules
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 3);
    if (ruleLines.length > 0) {
      ctx.fillStyle = config.primaryColor;
      ctx.font = "800 18px system-ui, sans-serif";
      ctx.fillText("KETENTUAN PENGGUNAAN KARTU", 38, y);
      ctx.fillStyle = "#475569";
      ctx.font = "500 18px system-ui, sans-serif";
      ruleLines.forEach((line, i) => {
        drawTruncated(ctx, line, 38, y + 30 + i * 26, W - 76);
      });
    }

    // Barcode bottom left
    if (config.showBarcode) {
      const bcX = 38;
      const bcY = H - 122;
      const totalBarW = bars.reduce((s, w) => s + w * 3 + 4, 0) + 28;
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, bcX, bcY, totalBarW, 64, 10);
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 2;
      ctx.stroke();

      let curX = bcX + 14;
      ctx.fillStyle = "#1E293B";
      bars.forEach((w) => {
        ctx.fillRect(curX, bcY + 9, w * 3, 46);
        curX += w * 3 + 4;
      });
      ctx.fillStyle = "#475569";
      ctx.font = "700 18px ui-monospace, monospace";
      ctx.fillText(`NIS ${student.nis}`, bcX + 4, bcY + 90);
    }

    // Official seal bottom right
    const sx = W - 92;
    const sy = H - 90;
    ctx.save();
    ctx.strokeStyle = config.accentColor;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `${config.accentColor}26`;
    ctx.beginPath();
    ctx.arc(sx, sy, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (logoImg) ctx.drawImage(logoImg, sx - 25, sy - 25, 50, 50);
    ctx.restore();

    ctx.textAlign = "right";
    ctx.fillStyle = "#64748B";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText("DITERBITKAN RESMI", sx - 68, sy - 6);
    ctx.fillStyle = config.primaryColor;
    ctx.font = "800 19px system-ui, sans-serif";
    drawTruncated(ctx, config.institutionTitle || "PESANTREN OS", sx - 68, sy + 20, 320);
    ctx.textAlign = "left";

    // Bottom accent bar
    const bgb = ctx.createLinearGradient(0, 0, W * 0.68, 0);
    bgb.addColorStop(0, config.accentColor);
    bgb.addColorStop(0.6, "#F2D68B");
    bgb.addColorStop(1, config.accentColor);
    ctx.fillStyle = bgb;
    ctx.fillRect(0, H - 12, W * 0.68, 12);
    ctx.fillStyle = config.emeraldColor;
    ctx.fillRect(W * 0.68, H - 12, W * 0.32, 12);
  }

  ctx.restore();
  return canvas.toDataURL("image/png");
}


function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] || "";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function buildSinglePagePdfBlob(jpegBytes: Uint8Array, imgW: number, imgH: number): Blob {
  // Ukuran CR80 dalam satuan PDF points (1 mm = 72 / 25.4 pt)
  const ptW = 242.65; // 85.6 mm
  const ptH = 153.07; // 54.0 mm
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let cursor = 0;

  const push = (data: string | Uint8Array) => {
    const buf = typeof data === "string" ? enc.encode(data) : data;
    chunks.push(buf);
    cursor += buf.length;
  };

  push("%PDF-1.4\n");

  offsets.push(cursor);
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets.push(cursor);
  push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  offsets.push(cursor);
  push(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(cursor);
  push(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  push(jpegBytes);
  push("\nendstream\nendobj\n");

  const stream = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q`;
  offsets.push(cursor);
  push(`5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);

  const xrefPos = cursor;
  push(`xref\n0 ${offsets.length}\n`);
  push("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  push(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`
  );

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

async function pngDataUrlToJpegDataUrl(pngUrl: string): Promise<{ url: string; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas tidak tersedia"));
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      resolve({ url: c.toDataURL("image/jpeg", 0.95), w: c.width, h: c.height });
    };
    img.onerror = () => reject(new Error("Gagal mengonversi gambar ke PDF"));
    img.src = pngUrl;
  });
}

export function StudentIdCard({
  student,
  canManage,
}: {
  student: StudentIdCardData;
  canManage: boolean;
}) {
  const [side, setSide] = useState<"front" | "back">("front");
  const [printScope, setPrintScope] = useState<"both" | "front" | "back">("both");
  const [showEditor, setShowEditor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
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

  const logoSrc = config.logoUrl || "/icons/icon-splash.svg";
  const verifyUrl = `${window.location.origin}/verifikasi-santri/${encodeURIComponent(student.nis)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=1&data=${encodeURIComponent(verifyUrl)}`;
  const bars = buildBarcodeBars(student.nis || student.id);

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
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setConfig((prev) => ({ ...prev, logoUrl: reader.result as string }));
          setNotice("Logo dimuat. Klik Simpan Desain agar tersimpan ke semua perangkat.");
        }
        setUploadingLogo(false);
      };
      reader.onerror = () => {
        setNotice("Gagal membaca file logo.");
        setUploadingLogo(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setNotice("Gagal mengunggah logo.");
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
      if (supabase) {
        await supabase.from("app_shared_settings").upsert({
          key: DB_SETTING_KEY,
          value: cleaned,
          updated_at: new Date().toISOString(),
        });
      }
      setNotice("Desain ID Card berhasil disimpan & disinkronkan.");
    } catch {
      setNotice("Desain tersimpan secara lokal di perangkat ini.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetConfig = () => {
    setConfig(DEFAULT_CONFIG);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Abaikan
    }
    setNotice("Desain dikembalikan ke standar. Klik Simpan Desain untuk menerapkan ke semua akun.");
  };

  const handlePrintPdf = (scope: "both" | "front" | "back") => {
    setPrintScope(scope);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleDownloadPng = async (target: "front" | "back") => {
    setDownloading(target);
    setNotice(null);
    try {
      const dataUrl = await renderCardToPngDataUrl(target, student, config, qrUrl, logoSrc, bars);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `ID_Card_${student.nis}_${target === "front" ? "Depan" : "Belakang"}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setNotice(
        `Gambar PNG (${target === "front" ? "Depan" : "Belakang"}) berhasil diunduh.`
      );
    } catch {
      setNotice("Gagal membuat gambar PNG. Coba gunakan opsi PDF.");
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPdf = async (target: "front" | "back") => {
    const key = target === "front" ? "pdf-front" : "pdf-back";
    setDownloading(key);
    setNotice(null);
    try {
      const pngUrl = await renderCardToPngDataUrl(target, student, config, qrUrl, logoSrc, bars);
      const { url: jpegUrl, w, h } = await pngDataUrlToJpegDataUrl(pngUrl);
      const blob = buildSinglePagePdfBlob(dataUrlToBytes(jpegUrl), w, h);
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `ID_Card_${student.nis}_${target === "front" ? "Depan" : "Belakang"}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      setNotice(
        `File PDF CR80 (${target === "front" ? "Depan" : "Belakang"}) berhasil diunduh.`
      );
    } catch {
      setNotice("Gagal membuat file PDF satuan. Pastikan foto/logo dapat diakses.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* CSS Khusus Cetak CR80 */}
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
            height: 54mm !important;
            box-sizing: border-box !important;
            box-shadow: none !important;
            border-radius: 3.5mm !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Toolbar Preview + Download + Print */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setSide("front")}
            className={`px-3 py-1.5 rounded-lg transition ${
              side === "front" ? "bg-white text-primary shadow-sm" : "text-slate-600"
            }`}
          >
            Depan
          </button>
          <button
            type="button"
            onClick={() => setSide("back")}
            className={`px-3 py-1.5 rounded-lg transition ${
              side === "back" ? "bg-white text-primary shadow-sm" : "text-slate-600"
            }`}
          >
            Belakang
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canManage && (
            <button
              type="button"
              onClick={() => setShowEditor((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-primary"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>{showEditor ? "Tutup Edit" : "Edit Desain"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handlePrintPdf("both")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-[11px] font-semibold text-white"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF Lengkap</span>
          </button>
        </div>
      </div>

      {/* Preview Kartu Interaktif */}
      <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-slate-300">
        {side === "front" ? (
          <FrontCardView student={student} config={config} qrUrl={qrUrl} logoSrc={logoSrc} />
        ) : (
          <BackCardView student={student} config={config} logoSrc={logoSrc} bars={bars} />
        )}
      </div>

      {/* Tombol Download Satuan (PNG & PDF Depan / Belakang) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => void handleDownloadPng("front")}
          disabled={downloading !== null}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5 text-emerald-700" />
          <span>{downloading === "front" ? "Memproses..." : "PNG Depan"}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDownloadPng("back")}
          disabled={downloading !== null}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5 text-emerald-700" />
          <span>{downloading === "back" ? "Memproses..." : "PNG Belakang"}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDownloadPdf("front")}
          disabled={downloading !== null}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 disabled:opacity-60"
        >
          <FileText className="w-3.5 h-3.5 text-amber-700" />
          <span>{downloading === "pdf-front" ? "Memproses..." : "PDF Depan"}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleDownloadPdf("back")}
          disabled={downloading !== null}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 disabled:opacity-60"
        >
          <FileText className="w-3.5 h-3.5 text-amber-700" />
          <span>{downloading === "pdf-back" ? "Memproses..." : "PDF Belakang"}</span>
        </button>
      </div>

      {notice && (
        <p className="text-[11px] font-medium px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
          {notice}
        </p>
      )}

      {/* Panel Pengaturan Edit Desain */}
      {canManage && showEditor && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-1.5 font-bold text-primary">
              <CreditCard className="w-4 h-4" />
              <span>Pengaturan Desain ID Card</span>
            </div>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="text-slate-400 hover:text-slate-600"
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
                    setConfig((prev) => ({
                      ...prev,
                      primaryColor: p.primary,
                      secondaryColor: p.secondary,
                      accentColor: p.accent,
                      emeraldColor: p.emerald,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-slate-200 hover:border-primary text-[11px] font-medium"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: p.primary }}
                  />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Warna + Input Kode HEX Manual */}
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                ["primaryColor", "Warna Utama"],
                ["secondaryColor", "Warna Gradasi"],
                ["accentColor", "Aksen Emas"],
                ["emeraldColor", "Status & Strip"],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">{label}</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={normalizeHex(config[field], DEFAULT_CONFIG[field])}
                    onChange={(e) => setConfig((prev) => ({ ...prev, [field]: e.target.value }))}
                    className="w-8 h-8 rounded border border-slate-200 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={config[field]}
                    onChange={(e) => setConfig((prev) => ({ ...prev, [field]: e.target.value }))}
                    placeholder="#4A1C24"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-[11px]"
                  />
                </div>
              </label>
            ))}
          </div>

          {/* Upload Logo Lembaga */}
          <div className="space-y-1.5 pt-1 border-t border-slate-100">
            <p className="text-[11px] font-semibold text-slate-600">Logo Lembaga</p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{uploadingLogo ? "Memuat..." : "Unggah Logo"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadLogo(e)}
                />
              </label>
              {config.logoUrl && (
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, logoUrl: null }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset Logo</span>
                </button>
              )}
              <select
                value={config.logoFrame}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, logoFrame: e.target.value as LogoFrameMode }))
                }
                className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px]"
              >
                <option value="transparent">Frame: Transparan</option>
                <option value="white">Frame: Latar Putih</option>
                <option value="navy">Frame: Latar Gelap</option>
              </select>
            </div>
          </div>

          {/* Teks Kartu */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-0.5">
              <span className="text-[11px] font-semibold text-slate-600">Nama Lembaga</span>
              <input
                type="text"
                value={config.institutionTitle}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, institutionTitle: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[11px] font-semibold text-slate-600">Subjudul / Lokasi</span>
              <input
                type="text"
                value={config.subtitle}
                onChange={(e) => setConfig((prev) => ({ ...prev, subtitle: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[11px] font-semibold text-slate-600">Badge Kanan Atas</span>
              <input
                type="text"
                value={config.badgeText}
                onChange={(e) => setConfig((prev) => ({ ...prev, badgeText: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[11px] font-semibold text-slate-600">Masa Berlaku</span>
              <input
                type="text"
                value={config.validUntil}
                onChange={(e) => setConfig((prev) => ({ ...prev, validUntil: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
            </label>
          </div>

          <label className="block space-y-0.5">
            <span className="text-[11px] font-semibold text-slate-600">
              Ketentuan Penggunaan (maks. 3 baris)
            </span>
            <textarea
              rows={3}
              value={config.footerRules}
              onChange={(e) => setConfig((prev) => ({ ...prev, footerRules: e.target.value }))}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </label>

          {/* Toggle Elemen */}
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
            {(
              [
                ["showClass", "Tampil Kelas"],
                ["showDorm", "Tampil Asrama"],
                ["showQrCode", "QR Code"],
                ["showBarcode", "Barcode NIS"],
                ["showGuardian", "Data Wali"],
                ["showLogoOnBack", "Logo Belakang"],
                ["showOrnament", "Ornamen"],
              ] as const
            ).map(([k, lbl]) => (
              <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config[k]}
                  onChange={(e) => setConfig((prev) => ({ ...prev, [k]: e.target.checked }))}
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleResetConfig}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-[11px] font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Standar</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSaveConfig()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-[11px] font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Menyimpan..." : "Simpan Desain"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Area Cetak Khusus (CR80 85.6 × 54 mm) */}
      <div id="id-card-print-only" className="hidden print:flex">
        {(printScope === "both" || printScope === "front") && (
          <div className="id-card-cut-guide">
            <FrontCardView
              student={student}
              config={config}
              qrUrl={qrUrl}
              logoSrc={logoSrc}
              isPrint
            />
          </div>
        )}
        {(printScope === "both" || printScope === "back") && (
          <div className="id-card-cut-guide">
            <BackCardView
              student={student}
              config={config}
              logoSrc={logoSrc}
              bars={bars}
              isPrint
            />
          </div>
        )}
      </div>
    </div>
  );
}
