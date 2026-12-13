import { supabase } from "../../lib/supabase";

export interface DashboardTaskItem {
  id: string;
  title: string;
  status: "pending" | "in_progress" | "done";
  dueDate: string | null;
  createdAt: string;
}

export interface DashboardNotificationItem {
  id: string;
  title: string;
  message: string;
  linkPath: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardAuditItem {
  id: string;
  action: string;
  tableName: string;
  createdAt: string;
}

export interface DashboardSummary {
  activeUsersCount: number | null;
  pendingTasksCount: number;
  unreadNotificationsCount: number;
  pendingTasks: DashboardTaskItem[];
  recentNotifications: DashboardNotificationItem[];
  recentActivities: DashboardAuditItem[];
}

export async function fetchDashboardSummary(
  canViewAdminMetrics: boolean
): Promise<DashboardSummary> {
  if (!supabase) {
    throw new Error("Koneksi Supabase belum tersedia.");
  }

  let activeUsersCount: number | null = null;
  if (canViewAdminMetrics) {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true);
    activeUsersCount = count ?? 0;
  }

  const { data: taskRows, count: pendingTasksCount } = await supabase
    .from("tasks")
    .select("id, title, status, due_date, created_at", { count: "exact" })
    .neq("status", "done")
    .order("created_at", { ascending: false })
    .limit(5);

  const { data: notifRows, count: unreadNotificationsCount } = await supabase
    .from("notifications")
    .select("id, title, message, link_path, is_read, created_at", {
      count: "exact",
    })
    .eq("is_read", false)
    .order("created_at", { ascending: false })
    .limit(5);

  let recentActivities: DashboardAuditItem[] = [];
  if (canViewAdminMetrics) {
    const { data: auditRows } = await supabase
      .from("audit_logs")
      .select("id, action, table_name, created_at")
      .order("created_at", { ascending: false })
      .limit(5);

    if (auditRows) {
      recentActivities = auditRows.map((row) => ({
        id: row.id,
        action: row.action,
        tableName: row.table_name,
        createdAt: row.created_at,
      }));
    }
  }

  return {
    activeUsersCount,
    pendingTasksCount: pendingTasksCount ?? 0,
    unreadNotificationsCount: unreadNotificationsCount ?? 0,
    pendingTasks: (taskRows ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status as DashboardTaskItem["status"],
      dueDate: t.due_date,
      createdAt: t.created_at,
    })),
    recentNotifications: (notifRows ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      linkPath: n.link_path,
      isRead: n.is_read,
      createdAt: n.created_at,
    })),
    recentActivities,
  };
}
