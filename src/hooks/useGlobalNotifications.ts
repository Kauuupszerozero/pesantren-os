import { useCallback, useEffect, useState } from "react";
import {
  playConfiguredSound,
  playGentleReminderTone,
  playRuleOrNotificationSound,
  stopActiveAudio,
  type BuiltinSoundId,
  type NotificationSoundMode,
} from "../lib/notificationAudio";
import { supabase } from "../lib/supabase";
import type { RoleCode } from "../types/auth";
import { useAuth } from "../modules/users/AuthContext";

interface PrayerSettingsRow {
  id: string;
  city_name: string;
  subuh: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
  lead_minutes: number;
  is_active: boolean;
  target_roles: RoleCode[];
  sound_mode: "builtin" | "custom";
  builtin_sound: BuiltinSoundId;
  custom_sound_path: string | null;
}

interface RuleRow {
  id: string;
  title: string;
  message: string;
  schedule_time: string | null;
  lead_minutes: number;
  target_roles: RoleCode[];
  is_active: boolean;
  sound_mode: NotificationSoundMode;
  sound_preset: string;
  custom_sound_path: string | null;
}

export interface LiveAlertBanner {
  title: string;
  message: string;
  isPlayingAudio: boolean;
}

function parseHHMM(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function useGlobalNotifications() {
  const { user, hasRole } = useAuth();
  const [prayer, setPrayer] = useState<PrayerSettingsRow | null>(null);
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveAlert, setLiveAlert] = useState<LiveAlertBanner | null>(null);

  const loadConfig = useCallback(async () => {
    if (!supabase || !user) return;
    const [prayerRes, rulesRes, unreadRes] = await Promise.all([
      supabase
        .from("prayer_schedule_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle(),
      supabase
        .from("notification_rules")
        .select(
          "id, title, message, schedule_time, lead_minutes, target_roles, is_active, sound_mode, sound_preset, custom_sound_path"
        )
        .eq("is_active", true),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false),
    ]);

    if (prayerRes.data) setPrayer(prayerRes.data as PrayerSettingsRow);
    if (rulesRes.data) setRules(rulesRes.data as RuleRow[]);
    setUnreadCount(unreadRes.count ?? 0);
  }, [user]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`global-notifs-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "prayer_schedule_settings" },
        (payload) => {
          if (payload.new) {
            setPrayer(payload.new as PrayerSettingsRow);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notification_rules" },
        () => {
          void loadConfig();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        async (payload) => {
          const row = payload.new as {
            title?: string;
            message?: string;
            sound_mode?: string;
            sound_preset?: string;
            custom_sound_path?: string | null;
          };
          setUnreadCount((c) => c + 1);

          // Putar suara khusus milik notifikasi tersebut (bukan suara adzan!)
          const startedAudio = await playRuleOrNotificationSound({
            soundMode: row.sound_mode ?? "tone",
            soundPreset: row.sound_preset ?? "chime_lembut",
            customSoundPath: row.custom_sound_path ?? null,
            onEnded: () =>
              setLiveAlert((prev) =>
                prev ? { ...prev, isPlayingAudio: false } : null
              ),
          });

          const title = row.title ?? "Notifikasi Baru";
          const message = row.message ?? "";
          setLiveAlert({ title, message, isPlayingAudio: startedAudio });

          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification(title, {
              body: message,
              icon: "/icons/icon-192.png",
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, loadConfig]);

  useEffect(() => {
    if (!user) return;

    const checkSchedules = async () => {
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const todayKey = now.toISOString().slice(0, 10);

      if (prayer && prayer.is_active && hasRole(prayer.target_roles)) {
        const slots = [
          { key: "Subuh", time: prayer.subuh },
          { key: "Dzuhur", time: prayer.dzuhur },
          { key: "Ashar", time: prayer.ashar },
          { key: "Maghrib", time: prayer.maghrib },
          { key: "Isya", time: prayer.isya },
        ];

        for (const slot of slots) {
          const adzanMins = parseHHMM(slot.time);
          if (adzanMins === null) continue;

          // Pengingat sebelum adzan -> notifikasi biasa (bukan suara adzan)
          if (prayer.lead_minutes > 0) {
            const preMins = (adzanMins - prayer.lead_minutes + 1440) % 1440;
            if (currentMinutes === preMins) {
              const preKey = `pesantrenos_pre_${todayKey}_${slot.key}`;
              if (!localStorage.getItem(preKey)) {
                localStorage.setItem(preKey, "1");
                playGentleReminderTone();
                const title = `${prayer.lead_minutes} Menit Menuju Adzan ${slot.key}`;
                const message = `Jadwal ${slot.key} pukul ${slot.time} WIB (${prayer.city_name}). Mari bersiap menuju masjid.`;
                setLiveAlert({ title, message, isPlayingAudio: false });
                if (
                  typeof window !== "undefined" &&
                  "Notification" in window &&
                  Notification.permission === "granted"
                ) {
                  new Notification(title, {
                    body: message,
                    icon: "/icons/icon-192.png",
                  });
                }
              }
            }
          }

          // Tepat waktu adzan -> putar suara adzan asli
          if (currentMinutes === adzanMins) {
            const exactKey = `pesantrenos_exact_${todayKey}_${slot.key}`;
            if (!localStorage.getItem(exactKey)) {
              localStorage.setItem(exactKey, "1");
              const startedAudio = await playConfiguredSound({
                soundMode: prayer.sound_mode ?? "builtin",
                builtinSound: prayer.builtin_sound ?? "makkah",
                customSoundPath: prayer.custom_sound_path ?? null,
                onEnded: () =>
                  setLiveAlert((prev) =>
                    prev ? { ...prev, isPlayingAudio: false } : null
                  ),
              });
              const title = `Waktu Adzan ${slot.key} (${prayer.city_name})`;
              const message = `Telah masuk waktu sholat ${slot.key} pukul ${slot.time} WIB.`;
              setLiveAlert({ title, message, isPlayingAudio: startedAudio });
              if (
                typeof window !== "undefined" &&
                "Notification" in window &&
                Notification.permission === "granted"
              ) {
                new Notification(title, {
                  body: message,
                  icon: "/icons/icon-192.png",
                });
              }
            }
          }
        }
      }

      // Pengingat kegiatan kustom -> putar suara khusus milik aturan tersebut
      for (const rule of rules) {
        if (!rule.is_active || !hasRole(rule.target_roles)) continue;
        const mins = parseHHMM(rule.schedule_time);
        if (mins === null) continue;
        const triggerAt = (mins - rule.lead_minutes + 1440) % 1440;
        if (currentMinutes === triggerAt) {
          const ruleKey = `pesantrenos_rule_${todayKey}_${rule.id}`;
          if (!localStorage.getItem(ruleKey)) {
            localStorage.setItem(ruleKey, "1");
            const startedAudio = await playRuleOrNotificationSound({
              soundMode: rule.sound_mode ?? "tone",
              soundPreset: rule.sound_preset ?? "chime_lembut",
              customSoundPath: rule.custom_sound_path ?? null,
              onEnded: () =>
                setLiveAlert((prev) =>
                  prev ? { ...prev, isPlayingAudio: false } : null
                ),
            });
            const title =
              rule.lead_minutes > 0
                ? `Pengingat (${rule.lead_minutes} mnt lagi): ${rule.title}`
                : rule.title;
            setLiveAlert({
              title,
              message: rule.message,
              isPlayingAudio: startedAudio,
            });
            if (
              typeof window !== "undefined" &&
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              new Notification(title, {
                body: rule.message,
                icon: "/icons/icon-192.png",
              });
            }
          }
        }
      }
    };

    void checkSchedules();
    const timer = setInterval(() => void checkSchedules(), 30000);
    return () => clearInterval(timer);
  }, [user, prayer, rules, hasRole]);

  const dismissAlert = () => {
    stopActiveAudio();
    setLiveAlert(null);
  };

  return { unreadCount, liveAlert, dismissAlert, stopAudio: stopActiveAudio };
}
