import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Plus, UserCheck, X } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

interface PositionRow {
  id: string;
  title: string;
}

interface DepartmentRow {
  id: string;
  name: string;
}

interface StaffRow {
  id: string;
  nip: string;
  full_name: string;
  phone: string | null;
  status: "aktif" | "nonaktif";
  staff_assignments?: Array<{
    is_active: boolean;
    positions: { title: string } | null;
    departments: { name: string } | null;
  }>;
}

export function HrPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole(["pimpinan_pondok", "admin_sekretariat"]);

  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [nip, setNip] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [positionId, setPositionId] = useState("");
  const [departmentId, setDepartmentId] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const [stRes, posRes, depRes] = await Promise.all([
      supabase
        .from("staff")
        .select(
          "id, nip, full_name, phone, status, staff_assignments(is_active, positions(title), departments(name))"
        )
        .order("full_name"),
      supabase.from("positions").select("id, title").order("level_order"),
      supabase.from("departments").select("id, name").order("name"),
    ]);

    if (stRes.error) {
      setError("Gagal memuat data SDM.");
    } else {
      setStaff((stRes.data as unknown as StaffRow[]) ?? []);
      const pList = (posRes.data as PositionRow[]) ?? [];
      const dList = (depRes.data as DepartmentRow[]) ?? [];
      setPositions(pList);
      setDepartments(dList);
      if (pList.length > 0) setPositionId((v) => v || pList[0].id);
      if (dList.length > 0) setDepartmentId((v) => v || dList[0].id);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !nip.trim() || !fullName.trim()) return;
    setError(null);

    const { data: created, error: err } = await supabase
      .from("staff")
      .insert({
        nip: nip.trim().toUpperCase(),
        full_name: fullName.trim(),
        phone: phone.trim() || null,
      })
      .select("id")
      .single();

    if (err || !created) {
      setError("Gagal menambah data ustaz/pengurus. Pastikan NIP unik.");
      return;
    }

    if (positionId) {
      await supabase.from("staff_assignments").insert({
        staff_id: created.id,
        position_id: positionId,
        department_id: departmentId || null,
      });
    }

    setNip("");
    setFullName("");
    setPhone("");
    setShowForm(false);
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M10 • SDM & Kepengurusan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Data ustaz, pengurus, jabatan, dan penugasan bagian.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold"
          >
            {showForm ? (
              <>
                <X className="w-4 h-4" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Tambah SDM</span>
              </>
            )}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && canManage && (
        <form
          onSubmit={handleCreateStaff}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              placeholder="NIP / Kode (misal: UST-01)"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama Lengkap Ustaz / Pengurus"
              className="sm:col-span-2 px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="No. HP / WhatsApp"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <select
              value={positionId}
              onChange={(e) => setPositionId(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              {positions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-secondary text-white text-sm font-semibold"
          >
            Simpan Data SDM
          </button>
        </form>
      )}

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat data SDM...</span>
        </div>
      ) : staff.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <UserCheck className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-xs text-slate-500">
            Belum ada data ustaz & pengurus tercatat.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {staff.map((st) => {
            const assign = st.staff_assignments?.[0];
            return (
              <div
                key={st.id}
                className="bg-surface rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[11px] font-mono font-bold text-secondary">
                    {st.nip}
                  </span>
                  <h3 className="text-sm font-bold text-primary font-heading">
                    {st.full_name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {assign?.positions?.title ?? "Pengurus"}
                    {assign?.departments?.name
                      ? ` • ${assign.departments.name}`
                      : ""}
                    {st.phone ? ` • ${st.phone}` : ""}
                  </p>
                </div>
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 capitalize">
                  {st.status}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
