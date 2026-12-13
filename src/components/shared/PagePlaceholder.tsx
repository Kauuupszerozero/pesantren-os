import { Lock, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

interface PagePlaceholderProps {
  code?: string;
  title: string;
  description: string;
  phaseLabel: string;
}

export function PagePlaceholder({
  code,
  title,
  description,
  phaseLabel,
}: PagePlaceholderProps) {
  return (
    <div className="bg-surface rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          {code && (
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-secondary mb-1">
              Modul {code}
            </span>
          )}
          <h2 className="text-lg sm:text-xl font-bold text-primary font-heading">
            {title}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 shrink-0">
          <Lock className="w-3.5 h-3.5 text-primary" />
          {phaseLabel}
        </span>
      </div>

      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

      <div className="rounded-xl bg-canvas border border-slate-200/80 p-4 text-xs text-slate-600 space-y-1">
        <p className="font-semibold text-primary">Status Modul:</p>
        <p>
          Kerangka rute sudah terhubung. Formulir, tabel data, dan pembatasan
          akses backend (Supabase RLS) akan diaktifkan pada{" "}
          <span className="font-semibold text-secondary">{phaseLabel}</span>.
        </p>
      </div>

      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-primary hover:text-secondary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
