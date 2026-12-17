import { supabase } from "../../lib/supabase";

export type PeriodType = "annual" | "monthly";
export type ProgramStatus = "planned" | "active" | "completed" | "cancelled";
export type ActivityStatus = "planned" | "in_progress" | "completed";

export interface ActivityRecord {
  id: string;
  programId: string;
  title: string;
  activityDate: string;
  progressPercent: number;
  status: ActivityStatus;
  evaluationNote: string | null;
}

export interface ProgramRecord {
  id: string;
  title: string;
  periodType: PeriodType;
  periodLabel: string;
  targetSummary: string | null;
  status: ProgramStatus;
  createdAt: string;
  activities: ActivityRecord[];
}

export interface CreateProgramInput {
  title: string;
  periodType: PeriodType;
  periodLabel: string;
  targetSummary?: string;
  userId: string;
}

export interface CreateActivityInput {
  programId: string;
  title: string;
  activityDate: string;
  userId: string;
}

export async function fetchProgramsWithActivities(
  periodFilter?: PeriodType | "all"
): Promise<ProgramRecord[]> {
  if (!supabase) throw new Error("Supabase belum siap.");

  let query = supabase
    .from("programs")
    .select(
      "id, title, period_type, period_label, target_summary, status, created_at, activities(id, program_id, title, activity_date, progress_percent, status, evaluation_note)"
    )
    .order("created_at", { ascending: false });

  if (periodFilter && periodFilter !== "all") {
    query = query.eq("period_type", periodFilter);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((p) => {
    const acts = Array.isArray(p.activities) ? p.activities : [];
    return {
      id: p.id,
      title: p.title,
      periodType: p.period_type as PeriodType,
      periodLabel: p.period_label,
      targetSummary: p.target_summary,
      status: p.status as ProgramStatus,
      createdAt: p.created_at,
      activities: acts.map((a) => ({
        id: a.id,
        programId: a.program_id,
        title: a.title,
        activityDate: a.activity_date,
        progressPercent: a.progress_percent,
        status: a.status as ActivityStatus,
        evaluationNote: a.evaluation_note,
      })),
    };
  });
}

export async function createProgram(input: CreateProgramInput): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("programs").insert({
    title: input.title.trim(),
    period_type: input.periodType,
    period_label: input.periodLabel.trim(),
    target_summary: input.targetSummary?.trim() || null,
    pic_id: input.userId,
    created_by: input.userId,
  });

  if (error) throw error;

  await supabase.from("audit_logs").insert({
    actor_id: input.userId,
    action: "CREATE_PROGRAM",
    table_name: "programs",
    metadata: { title: input.title.trim() },
  });
}

export async function createActivity(
  input: CreateActivityInput
): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");

  const { error } = await supabase.from("activities").insert({
    program_id: input.programId,
    title: input.title.trim(),
    activity_date: input.activityDate,
    pic_id: input.userId,
    created_by: input.userId,
  });

  if (error) throw error;
}

export async function updateActivityProgress(
  activityId: string,
  progressPercent: number,
  evaluationNote: string | null
): Promise<void> {
  if (!supabase) throw new Error("Supabase belum siap.");

  const clamped = Math.max(0, Math.min(100, progressPercent));
  const status: ActivityStatus =
    clamped === 100 ? "completed" : clamped > 0 ? "in_progress" : "planned";

  const { error } = await supabase
    .from("activities")
    .update({
      progress_percent: clamped,
      status,
      evaluation_note: evaluationNote?.trim() || null,
    })
    .eq("id", activityId);

  if (error) throw error;
}

export async function deleteProgram(id: string): Promise<void> {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.from("programs").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteActivity(id: string): Promise<void> {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
  const { error } = await supabase.from("activities").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
