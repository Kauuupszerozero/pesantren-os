import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type CalendarCategory = "akademik" | "ujian" | "libur" | "kegiatan";

interface CalendarEventRow {
  id: string;
  title: string;
  category: CalendarCategory;
  start_date: string;
  end_date: string;
  description: string | null;
}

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

const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const CATEGORY_STYLE: Record<
  CalendarCategory,
  { label: string; badge: string; dot: string }
> = {
  akademik: {
    label: "Akademik",
    badge: "bg-primary text-white border-primary",
    dot: "bg-primary",
  },
  ujian: {
    label: "Ujian",
    badge: "bg-red-600 text-white border-red-600",
    dot: "bg-red-600",
  },
  libur: {
    label: "Libur",
    badge: "bg-emerald-600 text-white border-emerald-600",
    dot: "bg-emerald-600",
  },
  kegiatan: {
    label: "Kegiatan",
    badge: "bg-amber-500 text-white border-amber-500",
    dot: "bg-amber-500",
  },
};

export function AcademicCalendarSection() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "kepala_bagian",
    "ustaz_pengurus",
  ]);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11
  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CalendarCategory>("akademik");
  const [startDate, setStartDate] = useState(now.toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(now.toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
  const monthStart = `${monthPrefix}-01`;
  const monthEnd = `${monthPrefix}-${String(
    new Date(viewYear, viewMonth + 1, 0).getDate()
  ).padStart(2, "0")}`;

  const loadEvents = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("academic_calendar_events")
      .select("id, title, category, start_date, end_date, description")
      .lte("start_date", monthEnd)
      .gte("end_date", monthStart)
      .order("start_date", { ascending: true });

    if (err) {
      setError("Gagal memuat kalender akademik. Pastikan migrasi SQL sudah dijalankan.");
    } else {
      setEvents((data as CalendarEventRow[]) ?? []);
    }
    setLoading(false);
  }, [monthStart, monthEnd]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=Min..6=Sab
    const leadingBlanks = (firstDay + 6) % 7; // Mulai dari Senin
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ dayNum: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      cells.push({ dayNum: null, dateStr: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const ds = `${monthPrefix}-${String(d).padStart(2, "0")}`;
      cells.push({ dayNum: d, dateStr: ds });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dayNum: null, dateStr: null });
    }
    return cells;
  }, [viewYear, viewMonth, monthPrefix]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const openAddForDate = (dateStr: string) => {
    if (!canManage) return;
    setEditingId(null);
    setTitle("");
    setCategory("akademik");
    setStartDate(dateStr);
    setEndDate(dateStr);
    setDescription("");
    setShowForm(true);
  };

  const openEditEvent = (ev: CalendarEventRow) => {
    if (!canManage) return;
    setEditingId(ev.id);
    setTitle(ev.title);
    setCategory(ev.category);
    setStartDate(ev.start_date);
    setEndDate(ev.end_date);
    setDescription(ev.description ?? "");
    setShowForm(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !title.trim()) return;
    setSaving(true);
    setError(null);

    const payload = {
      title: title.trim(),
      category,
      start_date: startDate,
      end_date: endDate < startDate ? startDate : endDate,
      description: description.trim() || null,
      created_by: user.id,
    };

    const res = editingId
      ? await supabase
          .from("academic_calendar_events")
          .update(payload)
          .eq("id", editingId)
      : await supabase.from("academic_calendar_events").insert(payload);

    setSaving(false);
    if (res.error) {
      setError(`Gagal menyimpan agenda kalender: ${res.error.message}`);
      return;
    }

    setShowForm(false);
    setEditingId(null);
    await loadEvents();
  };

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    const { error: delErr } = await supabase
      .from("academic_calendar_events")
      .delete()
      .eq("id", id);
    if (delErr) {
      setError(`Gagal menghapus agenda: ${delErr.message}`);
      return;
    }
    await loadEvents();
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-primary font-heading flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-secondary" />
              Kalender Akademik Pesantren
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Agenda akademik, ujian, hari libur, dan kegiatan pondok — tersinkron otomatis ke semua akun.
            </p>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => openAddForDate(todayStr)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Agenda
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Form Tambah / Edit Agenda */}
        {showForm && canManage && (
          <form
            onSubmit={handleSave}
            className="rounded-2xl border border-primary/20 bg-primary/5 p-3.5 space-y-2.5 text-xs"
          >
            <div className="flex items-center justify-between">
              <p className="font-bold text-primary">
                {editingId ? "Edit Agenda Kalender" : "Tambah Agenda Kalender Baru"}
              </p>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 rounded-lg hover:bg-white text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nama Agenda (mis. Ujian Akhir Semester Ganjil) *"
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CalendarCategory)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="akademik">Akademik (Awal Semester / Rapor)</option>
                <option value="ujian">Ujian / Evaluasi</option>
                <option value="libur">Hari Libur / Perpulangan</option>
                <option value="kegiatan">Kegiatan Pondok</option>
              </select>
              <div>
                <label className="text-[10px] font-semibold text-slate-600">Tanggal Mulai</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full mt-0.5 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600">Tanggal Selesai</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full mt-0.5 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </div>

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Keterangan tambahan (opsional)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            />

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-secondary text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingId ? "Simpan Perubahan" : "Simpan Agenda"}
            </button>
          </form>
        )}

        {/* Navigasi Bulan */}
        <div className="flex items-center justify-between bg-primary text-white rounded-xl px-3 py-2">
          <button
            type="button"
            onClick={prevMonth}
            className="p-1.5 rounded-lg hover:bg-white/10"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold font-heading">
            {MONTH_NAMES_ID[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            className="p-1.5 rounded-lg hover:bg-white/10"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Grid Kalender Bulanan */}
        {loading ? (
          <div className="p-8 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-7 border-t border-l border-slate-200 rounded-xl overflow-hidden text-xs">
            {DAY_HEADERS.map((dh) => (
              <div
                key={dh}
                className="bg-slate-100 text-slate-700 font-bold text-center py-2 border-r border-b border-slate-200 text-[11px]"
              >
                {dh}
              </div>
            ))}

            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr || !cell.dayNum) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[68px] bg-slate-50/60 border-r border-b border-slate-200"
                  />
                );
              }
              const dayEvents = events.filter(
                (ev) => ev.start_date <= cell.dateStr! && ev.end_date >= cell.dateStr!
              );
              const isToday = cell.dateStr === todayStr;

              return (
                <div
                  key={cell.dateStr}
                  onClick={() => canManage && openAddForDate(cell.dateStr!)}
                  className={`min-h-[68px] p-1 border-r border-b border-slate-200 flex flex-col gap-1 ${
                    canManage ? "cursor-pointer hover:bg-slate-50" : ""
                  } ${isToday ? "bg-emerald-50/70" : "bg-white"}`}
                >
                  <span
                    className={`text-[11px] font-bold self-end px-1.5 py-0.5 rounded-md ${
                      isToday ? "bg-secondary text-white" : "text-slate-700"
                    }`}
                  >
                    {cell.dayNum}
                  </span>

                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (canManage) openEditEvent(ev);
                        }}
                        title={ev.title}
                        className={`px-1 py-0.5 rounded text-[9px] font-semibold truncate ${
                          CATEGORY_STYLE[ev.category].badge
                        }`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <span className="text-[9px] text-slate-500 font-semibold block">
                        +{dayEvents.length - 2} lagi
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Daftar Agenda Bulan Ini */}
        <div className="space-y-2 pt-2">
          <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
            Daftar Agenda {MONTH_NAMES_ID[viewMonth]} {viewYear}
          </h3>
          {events.length === 0 ? (
            <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
              Belum ada agenda kalender akademik pada bulan ini.
            </p>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                        CATEGORY_STYLE[ev.category].dot
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-bold text-primary">{ev.title}</p>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {CATEGORY_STYLE[ev.category].label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {ev.start_date === ev.end_date
                          ? ev.start_date
                          : `${ev.start_date} s/d ${ev.end_date}`}
                        {ev.description ? ` • ${ev.description}` : ""}
                      </p>
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditEvent(ev)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-primary"
                        title="Edit agenda"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(ev.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                        title="Hapus agenda"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
