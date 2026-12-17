import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../users/AuthContext";

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  status: "pending" | "in_progress" | "done";
  due_date: string | null;
  created_at: string;
}

export function TasksPage() {
  const { user, hasRole } = useAuth();
  const canCreate = !hasRole("wali_santri");

  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase
      .from("tasks")
      .select("id, title, description, status, due_date, created_at")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError("Gagal memuat daftar tugas.");
    } else {
      setTasks((data as TaskRow[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !title.trim()) return;
    setSubmitting(true);
    setError(null);

    const { error: insertError } = await supabase.from("tasks").insert({
      title: title.trim(),
      assigned_to: user.id,
      created_by: user.id,
      due_date: dueDate || null,
    });

    if (insertError) {
      setError("Gagal menambah tugas baru.");
    } else {
      await supabase.from("audit_logs").insert({
        actor_id: user.id,
        action: "CREATE_TASK",
        table_name: "tasks",
        metadata: { title: title.trim() },
      });
      setTitle("");
      setDueDate("");
      await loadTasks();
    }
    setSubmitting(false);
  };

  const handleDeleteTask = async (task: TaskRow) => {
    if (!supabase) return;
    if (!window.confirm(`Hapus tugas "${task.title}"?`)) return;
    const { error: delErr } = await supabase.from("tasks").delete().eq("id", task.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadTasks();
  };

  const updateStatus = async (
    id: string,
    nextStatus: TaskRow["status"]
  ) => {
    if (!supabase) return;
    const { error: updateError } = await supabase
      .from("tasks")
      .update({ status: nextStatus })
      .eq("id", id);

    if (!updateError) {
      await loadTasks();
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-primary font-heading">
          Daftar Tugas & Tindak Lanjut
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Kelola tugas operasional harian yang tercatat di database.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {canCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3"
        >
          <p className="text-xs font-bold text-primary font-heading">
            Tambah Tugas Baru
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Verifikasi surat izin santri"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-secondary/30"
            />
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="bg-secondary hover:bg-secondary-dark disabled:opacity-50 text-white text-sm font-semibold px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Tambah</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-surface rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading ? (
          <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-secondary" />
            <span>Memuat tugas...</span>
          </div>
        ) : tasks.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            Belum ada tugas tercatat.
          </p>
        ) : (
          tasks.map((task) => (
            <div
              key={task.id}
              className="p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                {task.status === "done" ? (
                  <CheckCircle2 className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
                ) : task.status === "in_progress" ? (
                  <Clock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium ${
                      task.status === "done"
                        ? "line-through text-slate-400"
                        : "text-primary"
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.due_date && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Tenggat:{" "}
                      {new Date(task.due_date).toLocaleDateString("id-ID")}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {task.status !== "done" ? (
                  <button
                    type="button"
                    onClick={() => void updateStatus(task.id, "done")}
                    className="px-2.5 py-1.5 rounded-lg bg-secondary/10 text-secondary text-xs font-semibold hover:bg-secondary/20"
                  >
                    Selesai
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void updateStatus(task.id, "pending")}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold"
                  >
                    Buka Lagi
                  </button>
                )}
                {canCreate && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteTask(task)}
                    title="Hapus tugas"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
