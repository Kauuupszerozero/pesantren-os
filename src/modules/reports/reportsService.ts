import { supabase } from "../../lib/supabase";

export type ReportPeriodMode = "monthly" | "annual";

export interface EvaluationRecord {
  id: string;
  periodLabel: string;
  subjectName: string;
  score: number;
  notes: string | null;
  createdAt: string;
}

export interface PeriodReportSummary {
  lettersIncoming: number;
  lettersOutgoing: number;
  lettersApproved: number;
  programsTotal: number;
  activitiesTotal: number;
  avgActivityProgress: number;
  financeIncome: number | null;
  financeExpense: number | null;
  evaluations: EvaluationRecord[];
}

function getDateRange(mode: ReportPeriodMode, value: string) {
  if (mode === "annual") {
    return { start: `${value}-01-01`, end: `${value}-12-31` };
  }
  const [y, m] = value.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${value}-01`,
    end: `${value}-${String(lastDay).padStart(2, "0")}`,
  };
}

export async function fetchPeriodReport(
  mode: ReportPeriodMode,
  value: string,
  canViewFinance: boolean
): Promise<PeriodReportSummary> {
  if (!supabase) throw new Error("Supabase belum siap.");
  const { start, end } = getDateRange(mode, value);

  const [lettersRes, programsRes, activitiesRes, evalRes] = await Promise.all([
    supabase
      .from("letters")
      .select("letter_type, status")
      .gte("letter_date", start)
      .lte("letter_date", end),
    supabase.from("programs").select("id"),
    supabase
      .from("activities")
      .select("progress_percent")
      .gte("activity_date", start)
      .lte("activity_date", end),
    supabase
      .from("evaluations")
      .select("id, period_label, subject_name, score, notes, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const letters = lettersRes.data ?? [];
  const activities = activitiesRes.data ?? [];
  const avgProgress =
    activities.length > 0
      ? Math.round(
          activities.reduce((s, a) => s + Number(a.progress_percent ?? 0), 0) /
            activities.length
        )
      : 0;

  let financeIncome: number | null = null;
  let financeExpense: number | null = null;

  if (canViewFinance) {
    const { data: txData } = await supabase
      .from("transactions")
      .select("tx_type, amount, status")
      .eq("status", "posted")
      .gte("tx_date", start)
      .lte("tx_date", end);

    const rows = txData ?? [];
    financeIncome = rows
      .filter((t) => t.tx_type === "income")
      .reduce((s, t) => s + Number(t.amount ?? 0), 0);
    financeExpense = rows
      .filter((t) => t.tx_type === "expense")
      .reduce((s, t) => s + Number(t.amount ?? 0), 0);
  }

  return {
    lettersIncoming: letters.filter((l) => l.letter_type === "incoming").length,
    lettersOutgoing: letters.filter((l) => l.letter_type === "outgoing").length,
    lettersApproved: letters.filter((l) => l.status === "approved").length,
    programsTotal: (programsRes.data ?? []).length,
    activitiesTotal: activities.length,
    avgActivityProgress: avgProgress,
    financeIncome,
    financeExpense,
    evaluations: (evalRes.data ?? []).map((e) => ({
      id: e.id,
      periodLabel: e.period_label,
      subjectName: e.subject_name,
      score: e.score,
      notes: e.notes,
      createdAt: e.created_at,
    })),
  };
}

export async function createEvaluation(input: {
  periodLabel: string;
  subjectName: string;
  score: number;
  notes?: string;
  userId: string;
}): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");
  const { error } = await supabase.from("evaluations").insert({
    period_label: input.periodLabel.trim(),
    subject_name: input.subjectName.trim(),
    score: Math.max(0, Math.min(100, input.score)),
    notes: input.notes?.trim() || null,
    evaluated_by: input.userId,
  });
  if (error) throw error;
}

export async function deleteEvaluation(id: string): Promise<void> {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.from("evaluations").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
