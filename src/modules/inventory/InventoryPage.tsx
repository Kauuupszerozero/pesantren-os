import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Boxes, Loader2, Plus, Trash2, X } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

type AssetCondition = "baik" | "rusak_ringan" | "rusak_berat";

interface AssetRow {
  id: string;
  asset_code: string;
  name: string;
  category: string;
  condition: AssetCondition;
  location: string | null;
}

interface LoanRow {
  id: string;
  borrower_name: string;
  loan_date: string;
  status: "dipinjam" | "dikembalikan";
  assets: { name: string } | null;
}

export function InventoryPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole([
    "pimpinan_pondok",
    "admin_sekretariat",
    "kepala_bagian",
  ]);

  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [assetCode, setAssetCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Elektronik");
  const [location, setLocation] = useState("");
  const [loanAssetId, setLoanAssetId] = useState("");
  const [borrowerName, setBorrowerName] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);

    const [aRes, lRes] = await Promise.all([
      supabase
        .from("assets")
        .select("id, asset_code, name, category, condition, location")
        .order("created_at", { ascending: false }),
      supabase
        .from("asset_loans")
        .select("id, borrower_name, loan_date, status, assets(name)")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    if (aRes.error) {
      setError("Gagal memuat data inventaris.");
    } else {
      const list = (aRes.data as AssetRow[]) ?? [];
      setAssets(list);
      setLoans((lRes.data as unknown as LoanRow[]) ?? []);
      if (list.length > 0) setLoanAssetId((v) => v || list[0].id);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddAsset = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !assetCode.trim() || !name.trim()) return;
    const { error: err } = await supabase.from("assets").insert({
      asset_code: assetCode.trim().toUpperCase(),
      name: name.trim(),
      category,
      location: location.trim() || null,
    });
    if (err) {
      setError("Gagal menambah aset. Pastikan kode aset unik.");
      return;
    }
    setAssetCode("");
    setName("");
    setLocation("");
    setShowForm(false);
    await loadData();
  };

  const handleConditionChange = async (id: string, condition: AssetCondition) => {
    if (!supabase) return;
    await supabase.from("assets").update({ condition }).eq("id", id);
    await loadData();
  };

  const handleAddLoan = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !loanAssetId || !borrowerName.trim()) return;
    await supabase.from("asset_loans").insert({
      asset_id: loanAssetId,
      borrower_name: borrowerName.trim(),
    });
    setBorrowerName("");
    await loadData();
  };

  const handleDeleteAsset = async (asset: AssetRow) => {
    if (!supabase || !canManage) return;
    if (!window.confirm(`Hapus aset "${asset.name}" (${asset.asset_code})?`)) return;
    const { error: delErr } = await supabase.from("assets").delete().eq("id", asset.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadData();
  };

  const handleDeleteLoan = async (loan: LoanRow) => {
    if (!supabase || !canManage) return;
    if (!window.confirm(`Hapus catatan peminjaman "${loan.assets?.name ?? "-"}" oleh ${loan.borrower_name}?`)) return;
    const { error: delErr } = await supabase.from("asset_loans").delete().eq("id", loan.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadData();
  };

  const handleReturnLoan = async (id: string) => {
    if (!supabase) return;
    await supabase
      .from("asset_loans")
      .update({
        status: "dikembalikan",
        return_date: new Date().toISOString().slice(0, 10),
      })
      .eq("id", id);
    await loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M09 • Inventaris & Fasilitas
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pendataan aset, kondisi barang, lokasi, dan peminjaman.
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
                <span>Tambah Aset</span>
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
          onSubmit={handleAddAsset}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={assetCode}
              onChange={(e) => setAssetCode(e.target.value)}
              placeholder="Kode Aset (misal: AST-001)"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Barang (misal: Proyektor Aula)"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
            >
              <option value="Elektronik">Elektronik</option>
              <option value="Mebel">Mebel & Furnitur</option>
              <option value="Kitab & Buku">Kitab & Buku</option>
              <option value="Kendaraan">Kendaraan</option>
              <option value="Umum">Umum</option>
            </select>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Lokasi (misal: Aula Utama)"
              className="px-3 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-secondary text-white text-sm font-semibold"
          >
            Simpan Aset
          </button>
        </form>
      )}

      {loading ? (
        <div className="bg-surface rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-secondary" />
          <span>Memuat data inventaris...</span>
        </div>
      ) : (
        <div className="space-y-4">
          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-primary font-heading flex items-center gap-2">
              <Boxes className="w-4 h-4 text-secondary" />
              <span>Daftar Aset ({assets.length})</span>
            </h2>
            {assets.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada aset tercatat.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {assets.map((a) => (
                  <div
                    key={a.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-primary">
                        <span className="font-mono text-secondary mr-1.5">
                          {a.asset_code}
                        </span>
                        {a.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {a.category}
                        {a.location ? ` • ${a.location}` : ""}
                      </p>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          value={a.condition}
                          onChange={(e) =>
                            void handleConditionChange(
                              a.id,
                              e.target.value as AssetCondition
                            )
                          }
                          className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-canvas font-semibold"
                        >
                          <option value="baik">Baik</option>
                          <option value="rusak_ringan">Rusak Ringan</option>
                          <option value="rusak_berat">Rusak Berat</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAsset(a)}
                          title="Hapus aset"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary font-heading">
              Peminjaman Aset
            </h2>
            {assets.length > 0 && (
              <form
                onSubmit={handleAddLoan}
                className="flex flex-col sm:flex-row gap-2"
              >
                <select
                  value={loanAssetId}
                  onChange={(e) => setLoanAssetId(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.asset_code} - {a.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={borrowerName}
                  onChange={(e) => setBorrowerName(e.target.value)}
                  placeholder="Nama peminjam..."
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold"
                >
                  Pinjam
                </button>
              </form>
            )}
            <ul className="divide-y divide-slate-100 text-xs">
              {loans.map((l) => (
                <li
                  key={l.id}
                  className="py-2 flex items-center justify-between gap-2"
                >
                  <span>
                    <strong>{l.assets?.name ?? "-"}</strong> • {l.borrower_name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {l.status === "dipinjam" ? (
                      <button
                        type="button"
                        onClick={() => void handleReturnLoan(l.id)}
                        className="px-2.5 py-1 rounded-lg bg-secondary/10 text-secondary font-semibold"
                      >
                        Kembalikan
                      </button>
                    ) : (
                      <span className="text-slate-400">Dikembalikan</span>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteLoan(l)}
                        title="Hapus riwayat peminjaman"
                        className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
