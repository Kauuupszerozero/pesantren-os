import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Printer,
  Wallet,
  X,
  Trash2,
} from "lucide-react";
import { useAuth } from "../users/AuthContext";
import {
  createReceiptSignedUrl,
  deleteTransaction,
  createTransaction,
  fetchFinanceOverview,
  voidTransaction,
  type FinanceAccount,
  type FinanceCategory,
  type FinanceTransaction,
  type TxType,
} from "./financeService";

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function FinancePage() {
  const { user, hasRole } = useAuth();
  const canWrite = hasRole(["pimpinan_pondok", "bendahara"]);

  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<TxType | "all">("all");
  const [showForm, setShowForm] = useState(false);

  const [txType, setTxType] = useState<TxType>("income");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [voidTargetId, setVoidTargetId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFinanceOverview();
      setAccounts(res.accounts);
      setCategories(res.categories);
      setTransactions(res.transactions);
      setTotalBalance(res.totalBalance);
      setTotalIncome(res.totalIncome);
      setTotalExpense(res.totalExpense);

      if (res.accounts.length > 0) {
        setAccountId((prev) => prev || res.accounts[0].id);
      }
    } catch {
      setError("Gagal memuat data keuangan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredCategories = categories.filter((c) => c.type === txType);

  useEffect(() => {
    if (filteredCategories.length > 0) {
      const exists = filteredCategories.some((c) => c.id === categoryId);
      if (!exists) setCategoryId(filteredCategories[0].id);
    } else {
      setCategoryId("");
    }
  }, [txType, categories, categoryId, filteredCategories]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !accountId || !categoryId || !description.trim()) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Nominal transaksi harus lebih dari 0.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await createTransaction({
        accountId,
        categoryId,
        txType,
        amount: numericAmount,
        txDate,
        description,
        file,
        userId: user.id,
      });
      setAmount("");
      setDescription("");
      setFile(null);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan transaksi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTx = async (txId: string, desc: string, receiptPath?: string | null) => {
    if (!canWrite) return;
    if (!window.confirm(`Hapus permanen transaksi "${desc}"?`)) return;
    try {
      await deleteTransaction(txId, receiptPath);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus transaksi.");
    }
  };

  const handleVoid = async (txId: string) => {
    if (!user || !voidReason.trim()) return;
    setError(null);
    try {
      await voidTransaction(txId, voidReason, user.id);
      setVoidTargetId(null);
      setVoidReason("");
      await loadData();
    } catch {
      setError("Gagal membatalkan transaksi.");
    }
  };

  const handleOpenReceipt = async (path: string) => {
    setError(null);
    try {
      const url = await createReceiptSignedUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Gagal membuka bukti transaksi.");
    }
  };

  const exportCsv = () => {
    const headers = [
      "Tanggal",
      "Jenis",
      "Akun",
      "Kategori",
      "Keterangan",
      "Nominal",
      "Status",
      "Alasan Batal",
    ];
    const rows = transactions.map((t) => [
      t.txDate,
      t.txType === "income" ? "Pemasukan" : "Pengeluaran",
      t.accountName,
      t.categoryName,
      `"${t.description.replace(/"/g, '""')}"`,
      t.amount.toString(),
      t.status === "posted" ? "Posted" : "Dibatalkan",
      `"${(t.voidReason ?? "").replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-keuangan-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const visibleTransactions =
    filterType === "all"
      ? transactions
      : transactions.filter((t) => t.txType === filterType);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            M04 • Keuangan & Anggaran
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Arus kas pesantren, bukti privat, dan jejak audit transaksi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-surface text-xs font-semibold text-primary"
          >
            <Download className="w-4 h-4" />
            <span>CSV Excel</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-surface text-xs font-semibold text-primary"
          >
            <Printer className="w-4 h-4" />
            <span>PDF</span>
          </button>

          {canWrite && (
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
                  <span>Transaksi</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-primary text-white rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300">Saldo Kas Total</span>
            <Wallet className="w-4 h-4 text-accent" />
          </div>
          <p className="text-xl font-bold font-heading mt-2">
            {formatRupiah(totalBalance)}
          </p>
        </div>

        <div className="bg-surface rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Total Pemasukan</span>
            <ArrowDownLeft className="w-4 h-4 text-secondary" />
          </div>
          <p className="text-xl font-bold text-secondary font-heading mt-2">
            {formatRupiah(totalIncome)}
          </p>
        </div>

        <div className="bg-surface rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Total Pengeluaran</span>
            <ArrowUpRight className="w-4 h-4 text-red-600" />
          </div>
          <p className="text-xl font-bold text-red-600 font-heading mt-2">
            {formatRupiah(totalExpense)}
          </p>
        </div>
      </section>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && canWrite && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3 print:hidden"
        >
          <h2 className="text-sm font-bold text-primary font-heading">
            Catat Transaksi Keuangan
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Transaksi
              </label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as TxType)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                <option value="income">Pemasukan</option>
                <option value="expense">Pengeluaran</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Akun Kas
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nominal (Rp)
              </label>
              <input
                type="number"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 250000"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Transaksi
              </label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Keterangan
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Pembayaran Syahriah Bulan Desember"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bukti Transaksi (Foto/PDF, Opsional)
            </label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto bg-secondary hover:bg-secondary-dark disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl inline-flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? "Menyimpan..." : "Simpan Transaksi"}</span>
          </button>
        </form>
      )}

      <div className="flex items-center gap-1.5 print:hidden">
        {(["all", "income", "expense"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterType(tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              filterType === tab
                ? "bg-primary text-white"
                : "bg-surface border border-slate-200 text-slate-600"
            }`}
          >
            {tab === "all"
              ? "Semua"
              : tab === "income"
                ? "Pemasukan"
                : "Pengeluaran"}
          </button>
        ))}
      </div>

      <div className="bg-surface rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-secondary" />
            <span>Memuat riwayat transaksi...</span>
          </div>
        ) : visibleTransactions.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">
            Belum ada transaksi tercatat.
          </p>
        ) : (
          visibleTransactions.map((tx) => (
            <div key={tx.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-primary">
                      {tx.categoryName}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      • {tx.accountName}
                    </span>
                    {tx.status === "voided" && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                        Dibatalkan
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-sm font-medium mt-0.5 ${
                      tx.status === "voided"
                        ? "line-through text-slate-400"
                        : "text-slate-800"
                    }`}
                  >
                    {tx.description}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {new Date(tx.txDate).toLocaleDateString("id-ID")}
                  </p>
                  {tx.voidReason && (
                    <p className="text-[11px] text-red-600 mt-1">
                      Alasan batal: {tx.voidReason}
                    </p>
                  )}
                </div>

                <p
                  className={`text-sm font-bold font-heading shrink-0 ${
                    tx.status === "voided"
                      ? "line-through text-slate-400"
                      : tx.txType === "income"
                        ? "text-secondary"
                        : "text-red-600"
                  }`}
                >
                  {tx.txType === "income" ? "+" : "-"}
                  {formatRupiah(tx.amount)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                {tx.receiptPath && (
                  <button
                    type="button"
                    onClick={() => void handleOpenReceipt(tx.receiptPath!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-canvas text-primary text-[11px] font-semibold border border-slate-200"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Lihat Bukti</span>
                  </button>
                )}

                {canWrite && tx.status === "posted" && (
                  <button
                    type="button"
                    onClick={() => {
                      setVoidTargetId(voidTargetId === tx.id ? null : tx.id);
                      setVoidReason("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 text-red-600 text-[11px] font-semibold"
                  >
                    <Ban className="w-3 h-3" />
                    <span>Batalkan</span>
                  </button>
                )}

                {canWrite && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleDeleteTx(tx.id, tx.description, tx.receiptPath)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>

              {voidTargetId === tx.id && (
                <div className="flex gap-2 pt-1 print:hidden">
                  <input
                    type="text"
                    value={voidReason}
                    onChange={(e) => setVoidReason(e.target.value)}
                    placeholder="Wajib isi alasan pembatalan transaksi..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-red-200"
                  />
                  <button
                    type="button"
                    onClick={() => void handleVoid(tx.id)}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold shrink-0"
                  >
                    Konfirmasi
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
