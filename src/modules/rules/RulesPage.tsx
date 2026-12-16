import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BookOpen,
  Calculator,
  Edit3,
  FileText,
  Loader2,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type RulesTab = "umum" | "poin" | "rekap";
type RuleType = "umum" | "sk_pimpinan" | "adab";
type PointCategory = "Ringan" | "Sedang" | "Berat";

interface GeneralRuleRow {
  id: string;
  title: string;
  rule_type: RuleType;
  sk_number: string | null;
  content: string;
  sort_order: number;
}

interface PointRuleRow {
  id: string;
  category: PointCategory;
  section_name: string;
  title: string;
  points: number;
  sanction: string | null;
  sort_order: number;
}

interface StudentOption {
  id: string;
  nis: string;
  full_name: string;
}

interface StudentPointRecord {
  id: string;
  student_id: string;
  rule_id: string | null;
  rule_title: string;
  category: PointCategory;
  points: number;
  incident_date: string;
  notes: string | null;
}

const RULE_TYPE_LABEL: Record<RuleType, { label: string; cls: string }> = {
  sk_pimpinan: {
    label: "SK Pimpinan",
    cls: "bg-amber-50 text-amber-800 border-amber-300",
  },
  umum: {
    label: "Tata Tertib Umum",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  adab: {
    label: "Adab & Akhlak",
    cls: "bg-primary/10 text-primary border-primary/20",
  },
};

const CATEGORY_BADGE: Record<PointCategory, string> = {
  Ringan: "bg-amber-400 text-white",
  Sedang: "bg-orange-500 text-white",
  Berat: "bg-red-600 text-white",
};

function getPointStatus(totalPoints: number): { label: string; cls: string } {
  if (totalPoints === 0) {
    return {
      label: "Bersih / Teladan",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (totalPoints < 25) {
    return {
      label: "Pembinaan Ringan",
      cls: "bg-sky-50 text-sky-700 border-sky-200",
    };
  }
  if (totalPoints < 50) {
    return {
      label: "Peringatan I (SP 1)",
      cls: "bg-amber-50 text-amber-800 border-amber-300",
    };
  }
  if (totalPoints < 75) {
    return {
      label: "Peringatan II / Panggil Wali",
      cls: "bg-orange-50 text-orange-800 border-orange-300",
    };
  }
  return {
    label: "SK Peringatan Keras",
    cls: "bg-red-50 text-red-700 border-red-300",
  };
}

export function RulesPage() {
  const { user, hasRole } = useAuth();
  const canCustomize = hasRole(["pimpinan_pondok", "admin_it", "admin_sekretariat"]);
  const canRecordPoints = hasRole([
    "pimpinan_pondok",
    "admin_it",
    "admin_sekretariat",
    "kepala_bagian",
    "ustaz_pengurus",
  ]);

  const [tab, setTab] = useState<RulesTab>("umum");
  const [generalRules, setGeneralRules] = useState<GeneralRuleRow[]>([]);
  const [pointRules, setPointRules] = useState<PointRuleRow[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [pointRecords, setPointRecords] = useState<StudentPointRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter kategori poin
  const [catFilter, setCatFilter] = useState<PointCategory | "Semua">("Semua");

  // Form Tata Tertib Umum / SK
  const [showGenForm, setShowGenForm] = useState(false);
  const [editingGenId, setEditingGenId] = useState<string | null>(null);
  const [genTitle, setGenTitle] = useState("");
  const [genType, setGenType] = useState<RuleType>("umum");
  const [genSkNumber, setGenSkNumber] = useState("");
  const [genContent, setGenContent] = useState("");
  const [savingGen, setSavingGen] = useState(false);

  // Form Rincian Sistem Poin
  const [showPointForm, setShowPointForm] = useState(false);
  const [editingPointId, setEditingPointId] = useState<string | null>(null);
  const [ptCategory, setPtCategory] = useState<PointCategory>("Ringan");
  const [ptSection, setPtSection] = useState("Adab & Ibadah");
  const [ptTitle, setPtTitle] = useState("");
  const [ptPoints, setPtPoints] = useState("10");
  const [ptSanction, setPtSanction] = useState("");
  const [savingPt, setSavingPt] = useState(false);

  // Form Catat Poin Santri (Penjumlahan Otomatis)
  const [recStudentId, setRecStudentId] = useState("");
  const [recRuleId, setRecRuleId] = useState("");
  const [recDate, setRecDate] = useState(new Date().toISOString().slice(0, 10));
  const [recNotes, setRecNotes] = useState("");
  const [savingRec, setSavingRec] = useState(false);
  const [filterStudentId, setFilterStudentId] = useState("all");

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const [genRes, ptRes, stdRes, recRes] = await Promise.all([
      supabase
        .from("pondok_general_rules")
        .select("id, title, rule_type, sk_number, content, sort_order")
        .order("sort_order")
        .order("created_at"),
      supabase
        .from("pondok_point_rules")
        .select("id, category, section_name, title, points, sanction, sort_order")
        .order("points")
        .order("created_at"),
      supabase.from("students").select("id, nis, full_name").order("full_name"),
      supabase
        .from("student_point_records")
        .select("id, student_id, rule_id, rule_title, category, points, incident_date, notes")
        .order("incident_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    if (genRes.error || ptRes.error) {
      setError("Gagal memuat data Adab & Tata Tertib. Pastikan migrasi SQL sudah dijalankan.");
    } else {
      setGeneralRules((genRes.data as GeneralRuleRow[]) ?? []);
      const pts = (ptRes.data as PointRuleRow[]) ?? [];
      setPointRules(pts);
      if (pts.length > 0) setRecRuleId((v) => v || pts[0].id);

      const stds = (stdRes.data as StudentOption[]) ?? [];
      setStudents(stds);
      if (stds.length > 0) setRecStudentId((v) => v || stds[0].id);

      setPointRecords((recRes.data as StudentPointRecord[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // --- CRUD Tata Tertib Umum & SK ---
  const openAddGen = () => {
    setEditingGenId(null);
    setGenTitle("");
    setGenType("umum");
    setGenSkNumber("");
    setGenContent("");
    setShowGenForm(true);
  };

  const openEditGen = (row: GeneralRuleRow) => {
    setEditingGenId(row.id);
    setGenTitle(row.title);
    setGenType(row.rule_type);
    setGenSkNumber(row.sk_number ?? "");
    setGenContent(row.content);
    setShowGenForm(true);
  };

  const handleSaveGen = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !genTitle.trim() || !genContent.trim()) return;
    setSavingGen(true);
    setError(null);

    const payload = {
      title: genTitle.trim(),
      rule_type: genType,
      sk_number: genSkNumber.trim() || null,
      content: genContent.trim(),
      created_by: user.id,
    };

    const res = editingGenId
      ? await supabase.from("pondok_general_rules").update(payload).eq("id", editingGenId)
      : await supabase.from("pondok_general_rules").insert(payload);

    setSavingGen(false);
    if (res.error) {
      setError(`Gagal menyimpan aturan: ${res.error.message}`);
      return;
    }
    setShowGenForm(false);
    setEditingGenId(null);
    await loadAll();
  };

  const handleDeleteGen = async (id: string) => {
    if (!supabase) return;
    await supabase.from("pondok_general_rules").delete().eq("id", id);
    await loadAll();
  };

  // --- CRUD Rincian Sistem Poin ---
  const openAddPoint = () => {
    setEditingPointId(null);
    setPtCategory("Ringan");
    setPtSection("Adab & Ibadah");
    setPtTitle("");
    setPtPoints("10");
    setPtSanction("");
    setShowPointForm(true);
  };

  const openEditPoint = (row: PointRuleRow) => {
    setEditingPointId(row.id);
    setPtCategory(row.category);
    setPtSection(row.section_name);
    setPtTitle(row.title);
    setPtPoints(String(row.points));
    setPtSanction(row.sanction ?? "");
    setShowPointForm(true);
  };

  const handleSavePointRule = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !ptTitle.trim()) return;
    setSavingPt(true);
    setError(null);

    const payload = {
      category: ptCategory,
      section_name: ptSection.trim() || "Umum",
      title: ptTitle.trim(),
      points: Math.max(0, Number(ptPoints) || 0),
      sanction: ptSanction.trim() || null,
      created_by: user.id,
    };

    const res = editingPointId
      ? await supabase.from("pondok_point_rules").update(payload).eq("id", editingPointId)
      : await supabase.from("pondok_point_rules").insert(payload);

    setSavingPt(false);
    if (res.error) {
      setError(`Gagal menyimpan aturan poin: ${res.error.message}`);
      return;
    }
    setShowPointForm(false);
    setEditingPointId(null);
    await loadAll();
  };

  const handleDeletePointRule = async (id: string) => {
    if (!supabase) return;
    await supabase.from("pondok_point_rules").delete().eq("id", id);
    await loadAll();
  };

  // --- Catat Poin Santri & Penjumlahan Otomatis ---
  const handleAddRecord = async (e: FormEvent) => {
    e.preventDefault();
    const rule = pointRules.find((r) => r.id === recRuleId);
    if (!supabase || !user || !recStudentId || !rule) return;
    setSavingRec(true);
    setError(null);

    const { error: insErr } = await supabase.from("student_point_records").insert({
      student_id: recStudentId,
      rule_id: rule.id,
      rule_title: rule.title,
      category: rule.category,
      points: rule.points,
      incident_date: recDate,
      notes: recNotes.trim() || null,
      recorded_by: user.id,
    });

    setSavingRec(false);
    if (insErr) {
      setError(`Gagal mencatat poin: ${insErr.message}`);
      return;
    }
    setRecNotes("");
    await loadAll();
  };

  const handleDeleteRecord = async (id: string) => {
    if (!supabase) return;
    await supabase.from("student_point_records").delete().eq("id", id);
    await loadAll();
  };

  const filteredPointRules = useMemo(() => {
    if (catFilter === "Semua") return pointRules;
    return pointRules.filter((r) => r.category === catFilter);
  }, [pointRules, catFilter]);

  // Penjumlahan otomatis bobot aturan
  const pointRulesSummary = useMemo(() => {
    const totalCount = pointRules.length;
    const totalWeight = pointRules.reduce((acc, r) => acc + r.points, 0);
    return { totalCount, totalWeight };
  }, [pointRules]);

  // Penjumlahan otomatis poin per santri
  const studentTotals = useMemo(() => {
    return students
      .map((std) => {
        const recs = pointRecords.filter((r) => r.student_id === std.id);
        const totalPoints = recs.reduce((sum, r) => sum + r.points, 0);
        const ringan = recs.filter((r) => r.category === "Ringan").length;
        const sedang = recs.filter((r) => r.category === "Sedang").length;
        const berat = recs.filter((r) => r.category === "Berat").length;
        return {
          student: std,
          totalPoints,
          count: recs.length,
          ringan,
          sedang,
          berat,
        };
      })
      .filter((item) => filterStudentId === "all" || item.student.id === filterStudentId)
      .sort((a, b) => b.totalPoints - a.totalPoints);
  }, [students, pointRecords, filterStudentId]);

  const filteredRecords = useMemo(() => {
    if (filterStudentId === "all") return pointRecords;
    return pointRecords.filter((r) => r.student_id === filterStudentId);
  }, [pointRecords, filterStudentId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M12 • Adab, SK & Tata Tertib Pondok
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Peraturan umum, SK pimpinan, rincian sistem poin, dan penjumlahan otomatis poin santri.
          </p>
        </div>

        {canCustomize && (
          <button
            type="button"
            onClick={() => {
              if (tab === "poin") openAddPoint();
              else openAddGen();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90"
          >
            <Plus className="w-4 h-4" />
            {tab === "poin" ? "Tambah Aturan Poin" : "Tambah Aturan / SK"}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tab Navigasi */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "umum", label: "Tata Tertib Umum & SK", icon: FileText },
          { key: "poin", label: "Rincian Sistem Poin", icon: ShieldAlert },
          { key: "rekap", label: "Penjumlahan Poin Santri", icon: Calculator },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key as RulesTab)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              tab === key
                ? "bg-primary text-white border-primary"
                : "bg-surface text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* TAB 1: TATA TERTIB UMUM & SK */}
          {tab === "umum" && (
            <div className="space-y-3">
              {showGenForm && canCustomize && (
                <form
                  onSubmit={handleSaveGen}
                  className="bg-surface rounded-2xl border border-primary/20 p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-primary font-heading">
                      {editingGenId ? "Edit Aturan / SK" : "Tambah Tata Tertib Umum / SK"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowGenForm(false)}
                      className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={genTitle}
                      onChange={(e) => setGenTitle(e.target.value)}
                      placeholder="Judul Peraturan / SK *"
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                    <select
                      value={genType}
                      onChange={(e) => setGenType(e.target.value as RuleType)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="umum">Tata Tertib Umum</option>
                      <option value="sk_pimpinan">SK Pimpinan</option>
                      <option value="adab">Adab & Akhlak</option>
                    </select>
                  </div>

                  {genType === "sk_pimpinan" && (
                    <input
                      type="text"
                      value={genSkNumber}
                      onChange={(e) => setGenSkNumber(e.target.value)}
                      placeholder="Nomor SK (mis. SK-01/PP/2026)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                  )}

                  <textarea
                    rows={4}
                    required
                    value={genContent}
                    onChange={(e) => setGenContent(e.target.value)}
                    placeholder="Uraian rincian peraturan (pisahkan per baris)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />

                  <button
                    type="submit"
                    disabled={savingGen}
                    className="px-4 py-2 rounded-xl bg-secondary text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {savingGen && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {editingGenId ? "Simpan Perubahan" : "Simpan Peraturan"}
                  </button>
                </form>
              )}

              {generalRules.length === 0 ? (
                <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  Belum ada tata tertib umum atau SK yang ditambahkan.
                </div>
              ) : (
                generalRules.map((rule) => {
                  const badge = RULE_TYPE_LABEL[rule.rule_type];
                  return (
                    <div
                      key={rule.id}
                      className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            {rule.sk_number && (
                              <span className="text-[10px] font-semibold text-slate-500">
                                No: {rule.sk_number}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-primary font-heading mt-1.5 flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4 text-secondary shrink-0" />
                            {rule.title}
                          </h3>
                        </div>

                        {canCustomize && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditGen(rule)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-primary hover:bg-slate-50"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteGen(rule.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              Hapus
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-slate-50 rounded-xl p-3 border border-slate-100">
                        {rule.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: RINCIAN SISTEM POIN */}
          {tab === "poin" && (
            <div className="space-y-3">
              {showPointForm && canCustomize && (
                <form
                  onSubmit={handleSavePointRule}
                  className="bg-surface rounded-2xl border border-primary/20 p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-primary font-heading">
                      {editingPointId ? "Edit Aturan Sistem Poin" : "Tambah Aturan Sistem Poin"}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowPointForm(false)}
                      className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={ptCategory}
                      onChange={(e) => setPtCategory(e.target.value as PointCategory)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="Ringan">Kategori: Ringan</option>
                      <option value="Sedang">Kategori: Sedang</option>
                      <option value="Berat">Kategori: Berat</option>
                    </select>
                    <input
                      type="text"
                      value={ptSection}
                      onChange={(e) => setPtSection(e.target.value)}
                      placeholder="Pasal / Bagian (mis. Adab & Ibadah)"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      min={0}
                      required
                      value={ptPoints}
                      onChange={(e) => setPtPoints(e.target.value)}
                      placeholder="Bobot Poin *"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                  </div>

                  <input
                    type="text"
                    required
                    value={ptTitle}
                    onChange={(e) => setPtTitle(e.target.value)}
                    placeholder="Uraian Pelanggaran / Tata Tertib *"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />

                  <input
                    type="text"
                    value={ptSanction}
                    onChange={(e) => setPtSanction(e.target.value)}
                    placeholder="Sanksi / Pembinaan (opsional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />

                  <button
                    type="submit"
                    disabled={savingPt}
                    className="px-4 py-2 rounded-xl bg-secondary text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {savingPt && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {editingPointId ? "Simpan Perubahan" : "Simpan Aturan Poin"}
                  </button>
                </form>
              )}

              {/* Ringkasan & Filter Kategori */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface rounded-2xl border border-slate-200 p-3">
                <div className="flex flex-wrap gap-1.5">
                  {(["Semua", "Ringan", "Sedang", "Berat"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatFilter(cat)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${
                        catFilter === cat
                          ? "bg-secondary text-white border-secondary"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] font-semibold text-primary">
                  Total: {pointRulesSummary.totalCount} aturan • Akumulasi bobot:{" "}
                  {pointRulesSummary.totalWeight} poin
                </p>
              </div>

              <div className="space-y-2">
                {filteredPointRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="bg-surface rounded-2xl border border-slate-200 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            CATEGORY_BADGE[rule.category]
                          }`}
                        >
                          -{rule.points} Poin ({rule.category})
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {rule.section_name}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-primary">{rule.title}</p>
                      {rule.sanction && (
                        <p className="text-[11px] text-slate-600">
                          Pembinaan: {rule.sanction}
                        </p>
                      )}
                    </div>

                    {canCustomize && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditPoint(rule)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-primary"
                          title="Edit aturan"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePointRule(rule.id)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                          title="Hapus aturan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: PENJUMLAHAN OTOMATIS POIN SANTRI */}
          {tab === "rekap" && (
            <div className="space-y-4">
              {canRecordPoints && (
                <form
                  onSubmit={handleAddRecord}
                  className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3 text-xs"
                >
                  <h2 className="text-sm font-bold text-primary font-heading">
                    Catat Poin Pelanggaran Santri (Otomatis Dijumlahkan)
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={recStudentId}
                      onChange={(e) => setRecStudentId(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nis} — {s.full_name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={recRuleId}
                      onChange={(e) => setRecRuleId(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      {pointRules.map((r) => (
                        <option key={r.id} value={r.id}>
                          [{r.points} Poin] {r.title}
                        </option>
                      ))}
                    </select>

                    <input
                      type="date"
                      value={recDate}
                      onChange={(e) => setRecDate(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={recNotes}
                      onChange={(e) => setRecNotes(e.target.value)}
                      placeholder="Catatan pembinaan / keterangan (opsional)..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                    <button
                      type="submit"
                      disabled={savingRec || !recStudentId || !recRuleId}
                      className="px-4 py-2 rounded-xl bg-primary text-white font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      {savingRec && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Tambah & Jumlahkan Poin
                    </button>
                  </div>
                </form>
              )}

              {/* Filter Santri */}
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
                  Rekap Akumulasi Poin Otomatis
                </h3>
                <select
                  value={filterStudentId}
                  onChange={(e) => setFilterStudentId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  <option value="all">Semua Santri</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tabel Ringkasan Penjumlahan Otomatis per Santri */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {studentTotals.map((row) => {
                  const st = getPointStatus(row.totalPoints);
                  return (
                    <div
                      key={row.student.id}
                      className="bg-surface rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-primary truncate">
                          {row.student.full_name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          NIS: {row.student.nis} • {row.count} catatan (R:{row.ringan} S:{row.sedang} B:{row.berat})
                        </p>
                        <span
                          className={`inline-block mt-1.5 text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[10px] uppercase font-semibold text-slate-400">
                          Total Poin
                        </p>
                        <p className="text-2xl font-bold text-primary">
                          {row.totalPoints}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Riwayat Catatan Poin */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
                  Riwayat Catatan Poin
                </h3>
                {filteredRecords.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-surface rounded-xl p-4 border border-slate-200">
                    Belum ada catatan pelanggaran poin.
                  </p>
                ) : (
                  filteredRecords.map((rec) => {
                    const std = students.find((s) => s.id === rec.student_id);
                    return (
                      <div
                        key={rec.id}
                        className="bg-surface rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-primary">
                              {std?.full_name || "Santri"}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                CATEGORY_BADGE[rec.category] ?? "bg-slate-600 text-white"
                              }`}
                            >
                              +{rec.points} Poin
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {rec.incident_date}
                            </span>
                          </div>
                          <p className="text-slate-700 mt-0.5">{rec.rule_title}</p>
                          {rec.notes && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Catatan: {rec.notes}
                            </p>
                          )}
                        </div>

                        {canRecordPoints && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteRecord(rec.id)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 shrink-0"
                            title="Hapus catatan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
