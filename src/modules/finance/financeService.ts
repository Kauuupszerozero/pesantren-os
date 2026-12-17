import { supabase } from "../../lib/supabase";

export type TxType = "income" | "expense";
export type TxStatus = "posted" | "voided";

export interface FinanceAccount {
  id: string;
  code: string;
  name: string;
  openingBalance: number;
}

export interface FinanceCategory {
  id: string;
  name: string;
  type: TxType;
}

export interface FinanceTransaction {
  id: string;
  accountId: string;
  accountName: string;
  categoryId: string;
  categoryName: string;
  txType: TxType;
  amount: number;
  txDate: string;
  description: string;
  receiptPath: string | null;
  status: TxStatus;
  voidReason: string | null;
  createdAt: string;
}

export interface CreateTransactionInput {
  accountId: string;
  categoryId: string;
  txType: TxType;
  amount: number;
  txDate: string;
  description: string;
  file?: File | null;
  userId: string;
}

export async function fetchFinanceOverview(): Promise<{
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  transactions: FinanceTransaction[];
  totalBalance: number;
  totalIncome: number;
  totalExpense: number;
}> {
  if (!supabase) throw new Error("Supabase belum siap.");

  const [accRes, catRes, txRes] = await Promise.all([
    supabase
      .from("accounts")
      .select("id, code, name, opening_balance")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("transaction_categories")
      .select("id, name, type")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("transactions")
      .select(
        "id, account_id, category_id, tx_type, amount, tx_date, description, receipt_path, status, void_reason, created_at, accounts(name), transaction_categories(name)"
      )
      .order("tx_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (accRes.error) throw accRes.error;
  if (catRes.error) throw catRes.error;
  if (txRes.error) throw txRes.error;

  const accounts: FinanceAccount[] = (accRes.data ?? []).map((a) => ({
    id: a.id,
    code: a.code,
    name: a.name,
    openingBalance: Number(a.opening_balance ?? 0),
  }));

  const categories: FinanceCategory[] = (catRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type as TxType,
  }));

  const transactions: FinanceTransaction[] = (txRes.data ?? []).map((t) => {
    const accObj = t.accounts as unknown as { name: string } | null;
    const catObj = t.transaction_categories as unknown as { name: string } | null;
    return {
      id: t.id,
      accountId: t.account_id,
      accountName: accObj?.name ?? "-",
      categoryId: t.category_id,
      categoryName: catObj?.name ?? "-",
      txType: t.tx_type as TxType,
      amount: Number(t.amount ?? 0),
      txDate: t.tx_date,
      description: t.description,
      receiptPath: t.receipt_path,
      status: t.status as TxStatus,
      voidReason: t.void_reason,
      createdAt: t.created_at,
    };
  });

  const openingTotal = accounts.reduce((s, a) => s + a.openingBalance, 0);
  const posted = transactions.filter((t) => t.status === "posted");
  const totalIncome = posted
    .filter((t) => t.txType === "income")
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = posted
    .filter((t) => t.txType === "expense")
    .reduce((s, t) => s + t.amount, 0);

  return {
    accounts,
    categories,
    transactions,
    totalBalance: openingTotal + totalIncome - totalExpense,
    totalIncome,
    totalExpense,
  };
}

export async function createTransaction(
  input: CreateTransactionInput
): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");
  if (input.amount <= 0) throw new Error("Nominal harus lebih dari 0.");

  let receiptPath: string | null = null;
  if (input.file) {
    const ext = input.file.name.split(".").pop() || "jpg";
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const targetPath = `finance/${input.txType}/${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from("pesantren-docs")
      .upload(targetPath, input.file, { upsert: false });

    if (uploadErr) {
      throw new Error("Gagal mengunggah bukti transaksi.");
    }
    receiptPath = targetPath;
  }

  const { error } = await supabase.from("transactions").insert({
    account_id: input.accountId,
    category_id: input.categoryId,
    tx_type: input.txType,
    amount: input.amount,
    tx_date: input.txDate,
    description: input.description.trim(),
    receipt_path: receiptPath,
    status: "posted",
    created_by: input.userId,
  });

  if (error) throw error;

  await supabase.from("audit_logs").insert({
    actor_id: input.userId,
    action: `FINANCE_${input.txType.toUpperCase()}`,
    table_name: "transactions",
    metadata: { amount: input.amount, description: input.description.trim() },
  });
}

export async function voidTransaction(
  txId: string,
  reason: string,
  userId: string
): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");
  if (!reason.trim()) throw new Error("Alasan pembatalan wajib diisi.");

  const { error } = await supabase
    .from("transactions")
    .update({
      status: "voided",
      void_reason: reason.trim(),
      voided_by: userId,
      voided_at: new Date().toISOString(),
    })
    .eq("id", txId);

  if (error) throw error;

  await supabase.from("audit_logs").insert({
    actor_id: userId,
    action: "FINANCE_VOID",
    table_name: "transactions",
    record_id: txId,
    metadata: { reason: reason.trim() },
  });
}

export async function createReceiptSignedUrl(path: string): Promise<string> {
  if (!supabase) throw new Error("Supabase belum siap.");
  const { data, error } = await supabase.storage
    .from("pesantren-docs")
    .createSignedUrl(path, 120);
  if (error || !data?.signedUrl) {
    throw new Error("Gagal membuka bukti transaksi.");
  }
  return data.signedUrl;
}

export async function deleteTransaction(id: string, receiptPath?: string | null): Promise<void> {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  if (receiptPath) {
    await supabase.storage.from("pesantren-docs").remove([receiptPath]);
  }
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
