import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  Crosshair,
  Edit3,
  Loader2,
  MapPin,
  Moon,
  Plus,
  Send,
  Settings2,
  Square,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
} from "lucide-react";
import {
  ADZAN_PRESETS,
  TONE_PRESETS,
  getSoundDisplayLabel,
  playConfiguredSound,
  playRuleOrNotificationSound,
  stopActiveAudio,
  type BuiltinSoundId,
  type NotificationSoundMode,
} from "../../lib/notificationAudio";
import { subscribeUserToWebPush, triggerBackgroundPush } from "../../lib/webPush";
import { supabase } from "../../lib/supabase";
import type { RoleCode } from "../../types/auth";
import { useAuth } from "../users/AuthContext";

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  expires_at?: string | null;
}

type RuleCategory = "kegiatan" | "spp" | "pengumuman" | "adzan" | "custom";

interface NotificationRule {
  id: string;
  title: string;
  message: string;
  category: RuleCategory;
  schedule_time: string | null;
  lead_minutes: number;
  target_roles: RoleCode[];
  is_active: boolean;
  sound_mode: NotificationSoundMode;
  sound_preset: string;
  custom_sound_path: string | null;
  auto_delete_minutes?: number | null;
  created_at: string;
}

interface PrayerScheduleSettings {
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
  latitude: number | null;
  longitude: number | null;
  auto_sync_location: boolean;
  sound_mode: "builtin" | "custom";
  builtin_sound: BuiltinSoundId;
  custom_sound_path: string | null;
}

const ALL_ROLE_OPTIONS: { code: RoleCode; label: string }[] = [
  { code: "pimpinan_pondok", label: "Pimpinan Pondok" },
  { code: "admin_it", label: "Admin IT" },
  { code: "admin_sekretariat", label: "Admin Sekretariat" },
  { code: "bendahara", label: "Bendahara" },
  { code: "kepala_bagian", label: "Kepala Bagian" },
  { code: "ustaz_pengurus", label: "Ustaz / Pengurus" },
  { code: "wali_santri", label: "Wali Santri" },
];

const STAFF_AND_LEADERSHIP_ROLES: RoleCode[] = [
  "pimpinan_pondok",
  "admin_it",
  "admin_sekretariat",
  "bendahara",
  "kepala_bagian",
  "ustaz_pengurus",
];

const ALL_ROLES: RoleCode[] = ALL_ROLE_OPTIONS.map((r) => r.code);

const CATEGORY_META: Record<
  RuleCategory,
  { label: string; badgeClass: string }
> = {
  kegiatan: {
    label: "Kegiatan",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  spp: {
    label: "SPP Bulanan",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  pengumuman: {
    label: "Pengumuman",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  adzan: {
    label: "Adzan",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  custom: {
    label: "Kustom",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

function getRoleLabel(code: RoleCode): string {
  return ALL_ROLE_OPTIONS.find((r) => r.code === code)?.label ?? code;
}

function parseHHMM(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function cleanTiming(val: string | undefined, fallback: string): string {
  if (!val) return fallback;
  const m = /^(\d{2}:\d{2})/.exec(val.trim());
  return m ? m[1] : fallback;
}

function formatAutoDeleteLabel(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  if (minutes % 1440 === 0) return `${minutes / 1440} hari`;
  if (minutes % 60 === 0) return `${minutes / 60} jam`;
  return `${minutes} mnt`;
}

function formatRemainingTime(expiresAt: string, now: Date): string | null {
  const diffMs = new Date(expiresAt).getTime() - now.getTime();
  if (diffMs <= 0) return null;
  const mins = Math.ceil(diffMs / 60000);
  if (mins >= 1440) return `${Math.ceil(mins / 1440)} hari lagi`;
  if (mins >= 60) return `${Math.floor(mins / 60)} jam ${mins % 60} mnt lagi`;
  return `${mins} mnt lagi`;
}

function formatDiff(minutes: number): string {
  if (minutes <= 0) return "Sekarang";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h} jam ${m} mnt`;
  if (h > 0) return `${h} jam`;
  return `${m} mnt`;
}

export function NotificationsPage() {
  const { user, hasRole } = useAuth();
  const canManage = hasRole(["pimpinan_pondok", "admin_it"]);

  const [activeTab, setActiveTab] = useState<"inbox" | "schedule" | "manage">(
    "inbox"
  );
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [rules, setRules] = useState<NotificationRule[]>([]);
  const [prayer, setPrayer] = useState<PrayerScheduleSettings>({
    id: "default",
    city_name: "Sukabumi",
    subuh: "04:32",
    dzuhur: "11:55",
    ashar: "15:18",
    maghrib: "18:02",
    isya: "19:16",
    lead_minutes: 10,
    is_active: true,
    target_roles: ALL_ROLES,
    latitude: null,
    longitude: null,
    auto_sync_location: false,
    sound_mode: "builtin",
    builtin_sound: "makkah",
    custom_sound_path: null,
  });

  const [loading, setLoading] = useState(true);
  const [savingPrayer, setSavingPrayer] = useState(false);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [notifPermission, setNotifPermission] = useState<string>(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported"
  );

  // State modal aturan notifikasi kustom
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleTitle, setRuleTitle] = useState("");
  const [ruleMessage, setRuleMessage] = useState("");
  const [ruleCategory, setRuleCategory] = useState<RuleCategory>("kegiatan");
  const [ruleTime, setRuleTime] = useState("18:20");
  const [ruleLeadMinutes, setRuleLeadMinutes] = useState(15);
  const [ruleAutoDeleteMinutes, setRuleAutoDeleteMinutes] = useState<number>(0);
  const [ruleTargetRoles, setRuleTargetRoles] = useState<RoleCode[]>(
    STAFF_AND_LEADERSHIP_ROLES
  );
  const [ruleSoundMode, setRuleSoundMode] =
    useState<NotificationSoundMode>("tone");
  const [ruleSoundPreset, setRuleSoundPreset] = useState<string>("chime_lembut");
  const [ruleCustomSoundPath, setRuleCustomSoundPath] = useState<string | null>(
    null
  );
  const [uploadingRuleAudio, setUploadingRuleAudio] = useState(false);
  const [isPlayingRulePreview, setIsPlayingRulePreview] = useState(false);
  const [savingRule, setSavingRule] = useState(false);
  const [broadcastingId, setBroadcastingId] = useState<string | null>(null);
  const [nowDate, setNowDate] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNowDate(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchTimingsForCoords = useCallback(
    async (lat: number, lon: number) => {
      const [prayerRes, geoRes] = await Promise.all([
        fetch(
          (() => {
            const now = new Date();
            const dd = String(now.getDate()).padStart(2, "0");
            const mm = String(now.getMonth() + 1).padStart(2, "0");
            const yyyy = now.getFullYear();
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";
            return `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${lat}&longitude=${lon}&method=20&tune=0,3,0,4,3,4,0,3,0&timezonestring=${encodeURIComponent(tz)}`;
          })()
        ),
        fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`
        ).catch(() => null),
      ]);

      if (!prayerRes.ok) {
        throw new Error(
          "Gagal mengambil jadwal adzan dari server waktu sholat."
        );
      }

      const prayerJson = (await prayerRes.json()) as {
        data?: { timings?: Record<string, string> };
      };
      const timings = prayerJson.data?.timings;
      if (!timings) {
        throw new Error("Data jadwal sholat tidak tersedia.");
      }

      let detectedCity = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
      if (geoRes && geoRes.ok) {
        const geoJson = (await geoRes.json()) as {
          city?: string;
          locality?: string;
          principalSubdivision?: string;
        };
        const parts = [
          geoJson.city || geoJson.locality,
          geoJson.principalSubdivision,
        ].filter(Boolean);
        if (parts.length > 0) {
          detectedCity = parts.join(", ");
        }
      }

      return {
        city_name: detectedCity,
        subuh: cleanTiming(timings.Fajr, "04:32"),
        dzuhur: cleanTiming(timings.Dhuhr, "11:55"),
        ashar: cleanTiming(timings.Asr, "15:18"),
        maghrib: cleanTiming(timings.Maghrib, "18:02"),
        isya: cleanTiming(timings.Isha, "19:16"),
      };
    },
    []
  );

  const loadAll = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    await supabase.rpc("cleanup_expired_notifications");
    const [notifRes, rulesRes, prayerRes] = await Promise.all([
      supabase
        .from("notifications")
        .select("id, title, message, is_read, created_at, expires_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("notification_rules")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase
        .from("prayer_schedule_settings")
        .select("*")
        .eq("id", "default")
        .maybeSingle(),
    ]);

    const nowMs = Date.now();
    setItems(
      ((notifRes.data as NotificationRow[]) ?? []).filter(
        (n) => !n.expires_at || new Date(n.expires_at).getTime() > nowMs
      )
    );
    if (rulesRes.data) {
      setRules(rulesRes.data as NotificationRule[]);
    }
    if (prayerRes.data) {
      const loaded = prayerRes.data as PrayerScheduleSettings;
      setPrayer(loaded);

      if (
        loaded.auto_sync_location &&
        loaded.latitude != null &&
        loaded.longitude != null
      ) {
        const todayKey = `pesantrenos_adzan_sync_${new Date()
          .toISOString()
          .slice(0, 10)}`;
        if (!localStorage.getItem(todayKey)) {
          try {
            const updated = await fetchTimingsForCoords(
              loaded.latitude,
              loaded.longitude
            );
            localStorage.setItem(todayKey, "1");
            setPrayer((prev) => ({ ...prev, ...updated }));
          } catch {
            // Abaikan saat offline
          }
        }
      }
    }
    setLoading(false);
  }, [user, fetchTimingsForCoords]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!supabase || !user) return;
    const ch = supabase
      .channel(`notif-page-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void loadAll();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "notifications",
        },
        (payload) => {
          const oldId = (payload.old as { id?: string } | undefined)?.id;
          if (oldId) {
            setItems((prev) => prev.filter((row) => row.id !== oldId));
          } else {
            void loadAll();
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "prayer_schedule_settings" },
        (payload) => {
          if (payload.new) {
            setPrayer(payload.new as PrayerScheduleSettings);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(ch);
    };
  }, [user, loadAll]);

  const requestDeviceNotif = async () => {
    if (!user) return;
    const res = await subscribeUserToWebPush(user.id);
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    }
    if (res.ok) {
      setStatusBanner({
        type: "success",
        text: "Notifikasi popup latar belakang aktif! Popup tetap muncul meski APK ditutup.",
      });
    } else {
      setStatusBanner({
        type: "error",
        text: res.error ?? "Gagal mengaktifkan notifikasi latar belakang.",
      });
    }
  };

  const handleDetectLocation = () => {
    if (!canManage) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatusBanner({
        type: "error",
        text: "Perangkat/browser tidak mendukung deteksi lokasi GPS.",
      });
      return;
    }

    setDetectingLoc(true);
    setStatusBanner(null);

    const applyPosition = async (pos: GeolocationPosition, viaFallback = false) => {
      try {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const updated = await fetchTimingsForCoords(lat, lon);
        setPrayer((prev) => ({
          ...prev,
          ...updated,
          latitude: lat,
          longitude: lon,
          auto_sync_location: true,
        }));
        setStatusBanner({
          type: "success",
          text: `Lokasi terdeteksi (${updated.city_name}${viaFallback ? " • jaringan" : ""}). Jadwal Adzan otomatis diperbarui sesuai Kemenag RI. Klik Simpan untuk menerapkan ke semua akun.`,
        });
      } catch (err) {
        setStatusBanner({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Gagal memperbarui waktu adzan dari lokasi.",
        });
      } finally {
        setDetectingLoc(false);
      }
    };

    const showGeoError = (geoErr: GeolocationPositionError) => {
      setDetectingLoc(false);
      const msg =
        geoErr.code === 1
          ? "Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser/HP."
          : geoErr.code === 2
            ? "Layanan lokasi HP tidak tersedia. Pastikan GPS/Lokasi di HP aktif."
            : "Waktu tunggu habis saat mencari lokasi. Coba aktifkan lokasi akurat atau pindah ke dekat jendela.";
      setStatusBanner({
        type: "error",
        text: `${msg} (kode ${geoErr.code})`,
      });
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void applyPosition(pos, false);
      },
      (geoErr) => {
        if (geoErr.code === 1) {
          showGeoError(geoErr);
          return;
        }
        // Fallback ke lokasi jaringan/Wi-Fi jika GPS satelit gagal atau timeout
        navigator.geolocation.getCurrentPosition(
          (fallbackPos) => {
            void applyPosition(fallbackPos, true);
          },
          showGeoError,
          { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleUploadCustomSound = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !supabase || !canManage) return;

    if (file.size > 5 * 1024 * 1024) {
      setStatusBanner({
        type: "error",
        text: "Ukuran file audio maksimal 5 MB.",
      });
      return;
    }

    setUploadingAudio(true);
    setStatusBanner(null);

    const ext = file.name.split(".").pop()?.toLowerCase() || "mp3";
    const filePath = `notifications/adzan-custom-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from("pesantren-media")
      .upload(filePath, file, { upsert: true });

    setUploadingAudio(false);

    if (error) {
      setStatusBanner({
        type: "error",
        text: `Gagal mengunggah audio: ${error.message}`,
      });
      return;
    }

    setPrayer((prev) => ({
      ...prev,
      sound_mode: "custom",
      custom_sound_path: filePath,
    }));
    setStatusBanner({
      type: "success",
      text: "Audio adzan kustom berhasil diunggah. Klik Simpan Lokasi, Adzan & Suara untuk menerapkannya ke semua akun.",
    });
  };

  const handleUploadRuleSound = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !supabase || !canManage) return;

    if (file.size > 5 * 1024 * 1024) {
      setStatusBanner({
        type: "error",
        text: "Ukuran file audio maksimal 5 MB.",
      });
      return;
    }

    setUploadingRuleAudio(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "mp3";
    const filePath = `notifications/rule-sound-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from("pesantren-media")
      .upload(filePath, file, { upsert: true });

    setUploadingRuleAudio(false);

    if (error) {
      setStatusBanner({
        type: "error",
        text: `Gagal mengunggah audio aturan: ${error.message}`,
      });
      return;
    }

    setRuleSoundMode("custom");
    setRuleCustomSoundPath(filePath);
  };

  const handleTestSound = async (overridePreset?: BuiltinSoundId) => {
    setIsPlayingPreview(true);
    const ok = await playConfiguredSound({
      soundMode: overridePreset ? "builtin" : prayer.sound_mode,
      builtinSound: overridePreset ?? prayer.builtin_sound,
      customSoundPath: prayer.custom_sound_path,
      onEnded: () => setIsPlayingPreview(false),
    });
    if (!ok) {
      setIsPlayingPreview(false);
    }
  };

  const handleStopSound = () => {
    stopActiveAudio();
    setIsPlayingPreview(false);
  };

  const handleTestRuleSound = async (
    overrideMode?: NotificationSoundMode,
    overridePreset?: string
  ) => {
    const mode = overrideMode ?? ruleSoundMode;
    const preset = overridePreset ?? ruleSoundPreset;
    setIsPlayingRulePreview(mode !== "tone" && preset !== "silent");
    const ok = await playRuleOrNotificationSound({
      soundMode: mode,
      soundPreset: preset,
      customSoundPath: ruleCustomSoundPath,
      onEnded: () => setIsPlayingRulePreview(false),
    });
    if (!ok) {
      setIsPlayingRulePreview(false);
    }
  };

  const handleStopRuleSound = () => {
    stopActiveAudio();
    setIsPlayingRulePreview(false);
  };

  const markAsRead = async (id: string) => {
    if (!supabase) return;
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    await loadAll();
  };

  const markAllRead = async () => {
    if (!supabase || !user) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    await loadAll();
  };

  const deleteNotification = async (id: string) => {
    if (!supabase || !user) return;
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      setStatusBanner({ type: "error", text: "Gagal menghapus notifikasi: " + error.message });
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const retractNotificationAll = async (item: NotificationRow) => {
    if (!supabase || !canManage) return;
    if (
      !window.confirm(
        `Tarik & hapus notifikasi "${item.title}" dari SEMUA akun (termasuk Staff & Wali Santri)?`
      )
    ) {
      return;
    }
    const { data, error } = await supabase.rpc(
      "retract_notification_all_users",
      {
        p_title: item.title,
        p_message: item.message,
      }
    );
    if (error) {
      setStatusBanner({
        type: "error",
        text: "Gagal menarik notifikasi: " + error.message,
      });
      return;
    }
    setItems((prev) =>
      prev.filter(
        (row) => !(row.title === item.title && row.message === item.message)
      )
    );
    setStatusBanner({
      type: "success",
      text: `Notifikasi berhasil ditarik dari ${data ?? 0} kotak masuk.`,
    });
  };

  const deleteAllNotifications = async () => {
    if (!supabase || !user || items.length === 0) return;
    if (!window.confirm("Hapus semua notifikasi di Kotak Masuk?")) return;
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("user_id", user.id);
    if (error) {
      setStatusBanner({ type: "error", text: "Gagal menghapus semua notifikasi: " + error.message });
      return;
    }
    setItems([]);
    setStatusBanner({ type: "success", text: "Semua notifikasi berhasil dihapus." });
  };

  const savePrayerSettings = async () => {
    if (!supabase || !canManage) return;
    setSavingPrayer(true);
    setStatusBanner(null);
    const { error } = await supabase.from("prayer_schedule_settings").upsert({
      id: "default",
      city_name: prayer.city_name.trim() || "Sukabumi",
      subuh: prayer.subuh,
      dzuhur: prayer.dzuhur,
      ashar: prayer.ashar,
      maghrib: prayer.maghrib,
      isya: prayer.isya,
      lead_minutes: Number(prayer.lead_minutes) || 0,
      is_active: prayer.is_active,
      target_roles: prayer.target_roles,
      latitude: prayer.latitude,
      longitude: prayer.longitude,
      auto_sync_location: prayer.auto_sync_location,
      sound_mode: prayer.sound_mode,
      builtin_sound: prayer.builtin_sound,
      custom_sound_path: prayer.custom_sound_path,
      updated_at: new Date().toISOString(),
    });
    setSavingPrayer(false);
    if (error) {
      setStatusBanner({ type: "error", text: error.message });
    } else {
      setStatusBanner({
        type: "success",
        text: "Jadwal Adzan, lokasi, dan suara adzan berhasil disimpan & langsung tersinkron ke semua akun.",
      });
      await loadAll();
    }
  };

  const openNewRuleModal = () => {
    setEditingRuleId(null);
    setRuleTitle("");
    setRuleMessage("");
    setRuleCategory("kegiatan");
    setRuleTime("18:20");
    setRuleLeadMinutes(15);
    setRuleAutoDeleteMinutes(0);
    setRuleTargetRoles(STAFF_AND_LEADERSHIP_ROLES);
    setRuleSoundMode("tone");
    setRuleSoundPreset("lonceng_akademik");
    setRuleCustomSoundPath(null);
    setShowRuleModal(true);
  };

  const openEditRuleModal = (rule: NotificationRule) => {
    setEditingRuleId(rule.id);
    setRuleTitle(rule.title);
    setRuleMessage(rule.message);
    setRuleCategory(rule.category);
    setRuleTime(rule.schedule_time ?? "");
    setRuleLeadMinutes(rule.lead_minutes);
    setRuleAutoDeleteMinutes(rule.auto_delete_minutes ?? 0);
    setRuleTargetRoles(rule.target_roles);
    setRuleSoundMode(rule.sound_mode ?? "tone");
    setRuleSoundPreset(rule.sound_preset ?? "chime_lembut");
    setRuleCustomSoundPath(rule.custom_sound_path ?? null);
    setShowRuleModal(true);
  };

  const toggleRoleInSelection = (
    current: RoleCode[],
    code: RoleCode,
    setter: (next: RoleCode[]) => void
  ) => {
    if (current.includes(code)) {
      if (current.length === 1) return;
      setter(current.filter((r) => r !== code));
    } else {
      setter([...current, code]);
    }
  };

  const saveRule = async (sendImmediately: boolean) => {
    if (!supabase || !canManage) return;
    if (!ruleTitle.trim() || !ruleMessage.trim()) {
      setStatusBanner({
        type: "error",
        text: "Judul dan isi pesan notifikasi wajib diisi.",
      });
      return;
    }

    setSavingRule(true);
    setStatusBanner(null);

    const payload = {
      title: ruleTitle.trim(),
      message: ruleMessage.trim(),
      category: ruleCategory,
      schedule_time: ruleTime.trim() || null,
      lead_minutes: Math.max(0, Number(ruleLeadMinutes) || 0),
      target_roles: ruleTargetRoles,
      sound_mode: ruleSoundMode,
      sound_preset: ruleSoundPreset,
      custom_sound_path: ruleCustomSoundPath,
      auto_delete_minutes: ruleAutoDeleteMinutes > 0 ? ruleAutoDeleteMinutes : null,
      updated_at: new Date().toISOString(),
    };

    let errorMsg: string | null = null;
    if (editingRuleId) {
      const { error } = await supabase
        .from("notification_rules")
        .update(payload)
        .eq("id", editingRuleId);
      if (error) errorMsg = error.message;
    } else {
      const { error } = await supabase.from("notification_rules").insert({
        ...payload,
        is_active: true,
        created_by: user?.id ?? null,
      });
      if (error) errorMsg = error.message;
    }

    if (errorMsg) {
      setSavingRule(false);
      setStatusBanner({ type: "error", text: errorMsg });
      return;
    }

    let sentCount = 0;
    if (sendImmediately) {
      const { data: rpcData, error: rpcErr } = await supabase.rpc(
        "broadcast_notification_to_roles",
        {
          p_title: payload.title,
          p_message: payload.message,
          p_target_roles: payload.target_roles,
          p_sound_mode: payload.sound_mode,
          p_sound_preset: payload.sound_preset,
          p_custom_sound_path: payload.custom_sound_path,
          p_auto_delete_minutes: payload.auto_delete_minutes,
        }
      );
      if (rpcErr) {
        setSavingRule(false);
        setStatusBanner({ type: "error", text: rpcErr.message });
        return;
      }
      sentCount = Number(rpcData ?? 0);
      void triggerBackgroundPush({
        title: payload.title,
        message: payload.message,
        targetRoles: payload.target_roles,
      });
    }

    handleStopRuleSound();
    setSavingRule(false);
    setShowRuleModal(false);
    setStatusBanner({
      type: "success",
      text: sendImmediately
        ? `Aturan disimpan & notifikasi berikut suara khususnya dikirim ke ${sentCount} akun.`
        : "Aturan notifikasi kustom berikut suara khususnya berhasil disimpan.",
    });
    await loadAll();
  };

  const toggleRuleActive = async (rule: NotificationRule) => {
    if (!supabase || !canManage) return;
    await supabase
      .from("notification_rules")
      .update({
        is_active: !rule.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", rule.id);
    await loadAll();
  };

  const deleteRule = async (id: string) => {
    if (!supabase || !canManage) return;
    await supabase.from("notification_rules").delete().eq("id", id);
    await loadAll();
  };

  const broadcastRuleNow = async (rule: NotificationRule) => {
    if (!supabase || !canManage) return;
    setBroadcastingId(rule.id);
    setStatusBanner(null);
    const { data, error } = await supabase.rpc(
      "broadcast_notification_to_roles",
      {
        p_title: rule.title,
        p_message: rule.message,
        p_target_roles: rule.target_roles,
        p_sound_mode: rule.sound_mode ?? "tone",
        p_sound_preset: rule.sound_preset ?? "chime_lembut",
        p_custom_sound_path: rule.custom_sound_path ?? null,
        p_auto_delete_minutes: rule.auto_delete_minutes ?? null,
      }
    );
    setBroadcastingId(null);
    if (error) {
      setStatusBanner({ type: "error", text: error.message });
    } else {
      void triggerBackgroundPush({
        title: rule.title,
        message: rule.message,
        targetRoles: rule.target_roles,
      });
      setStatusBanner({
        type: "success",
        text: `Notifikasi "${rule.title}" berhasil dikirim ke ${data ?? 0} akun terpilih (termasuk popup latar belakang).`,
      });
      await loadAll();
    }
  };

  useEffect(() => {
    const expiredFound = items.some(
      (n) => n.expires_at && new Date(n.expires_at).getTime() <= nowDate.getTime()
    );
    if (expiredFound) {
      setItems((prev) =>
        prev.filter(
          (n) => !n.expires_at || new Date(n.expires_at).getTime() > nowDate.getTime()
        )
      );
      if (supabase) {
        void supabase.rpc("cleanup_expired_notifications");
      }
    }
  }, [nowDate, items]);

  const unreadCount = items.filter((i) => !i.is_read).length;

  const myActiveRules = useMemo(
    () => rules.filter((r) => r.is_active && hasRole(r.target_roles)),
    [rules, hasRole]
  );

  const prayerList = useMemo(
    () => [
      { name: "Subuh", time: prayer.subuh },
      { name: "Dzuhur", time: prayer.dzuhur },
      { name: "Ashar", time: prayer.ashar },
      { name: "Maghrib", time: prayer.maghrib },
      { name: "Isya", time: prayer.isya },
    ],
    [prayer]
  );

  const nextPrayerInfo = useMemo(() => {
    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
    for (const p of prayerList) {
      const m = parseHHMM(p.time);
      if (m !== null && m >= nowMins) {
        return { ...p, diff: m - nowMins };
      }
    }
    const subuhMins = parseHHMM(prayer.subuh) ?? 270;
    return {
      name: "Subuh",
      time: prayer.subuh,
      diff: 1440 - nowMins + subuhMins,
    };
  }, [nowDate, prayerList, prayer.subuh]);

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-primary font-heading">
            Pusat Notifikasi & Pengingat
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pengumuman, pengingat kegiatan, jadwal SPP, dan jadwal adzan.
          </p>
        </div>

        {activeTab === "inbox" && items.length > 0 && (
          <div className="flex items-center gap-1.5 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-secondary/10 text-secondary text-xs font-semibold"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Tandai</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void deleteAllNotifications()}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-50 text-red-600 text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Semua</span>
            </button>
          </div>
        )}
      </div>

      <div className="bg-slate-200/70 p-1 rounded-2xl grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("inbox")}
          className={`py-2 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
            activeTab === "inbox"
              ? "bg-secondary text-white shadow-sm"
              : "text-slate-600 hover:text-primary"
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Kotak Masuk</span>
          {unreadCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === "inbox"
                  ? "bg-white/20 text-white"
                  : "bg-secondary text-white"
              }`}
            >
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("schedule")}
          className={`py-2 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
            activeTab === "schedule"
              ? "bg-secondary text-white shadow-sm"
              : "text-slate-600 hover:text-primary"
          }`}
        >
          <Moon className="w-3.5 h-3.5" />
          <span>Jadwal & Adzan</span>
        </button>

        {canManage ? (
          <button
            type="button"
            onClick={() => setActiveTab("manage")}
            className={`py-2 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
              activeTab === "manage"
                ? "bg-secondary text-white shadow-sm"
                : "text-slate-600 hover:text-primary"
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Atur Notifikasi</span>
          </button>
        ) : (
          <div className="py-2 px-2 rounded-xl text-[11px] font-medium text-slate-400 flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>Aktif ({myActiveRules.length})</span>
          </div>
        )}
      </div>

      {statusBanner && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border flex items-center justify-between gap-2 ${
            statusBanner.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === "inbox" && (
        <div className="space-y-3">
          {notifPermission === "default" && (
            <div className="bg-primary text-white rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4 text-accent" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold">
                    Aktifkan Notifikasi Perangkat
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Agar pengingat adzan & kegiatan muncul otomatis di layar HP.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void requestDeviceNotif()}
                className="px-3 py-1.5 rounded-xl bg-secondary text-white text-xs font-semibold shrink-0"
              >
                Aktifkan
              </button>
            </div>
          )}

          {prayer.is_active && hasRole(prayer.target_roles) && (
            <div className="bg-gradient-to-br from-primary to-[#0E2036] text-white rounded-2xl p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Moon className="w-4 h-4 text-accent" />
                  <span className="text-xs font-bold text-accent uppercase tracking-wide">
                    Adzan Berikutnya • {prayer.city_name}
                  </span>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-emerald-300 font-medium">
                  Pengingat {prayer.lead_minutes} mnt sebelum
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <p className="text-base font-bold font-heading">
                  {nextPrayerInfo.name} — {nextPrayerInfo.time} WIB
                </p>
                <span className="text-xs text-slate-300">
                  {formatDiff(nextPrayerInfo.diff)} lagi
                </span>
              </div>
            </div>
          )}

          <div className="bg-surface rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-secondary" />
                <span>Memuat notifikasi...</span>
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Bell className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-500">
                  Belum ada notifikasi masuk untuk akun Anda.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 flex items-start justify-between gap-3 ${
                    item.is_read ? "opacity-75" : "bg-emerald-50/40"
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {!item.is_read && (
                        <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
                      )}
                      <p className="text-sm font-bold text-primary">
                        {item.title}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span>{new Date(item.created_at).toLocaleString("id-ID")}</span>
                      {item.expires_at && formatRemainingTime(item.expires_at, nowDate) && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-medium text-[10px]">
                          Auto-hapus: {formatRemainingTime(item.expires_at, nowDate)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!item.is_read && (
                      <button
                        type="button"
                        onClick={() => void markAsRead(item.id)}
                        aria-label="Tandai dibaca"
                        className="p-2 rounded-lg bg-secondary/10 text-secondary"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteNotification(item.id)}
                      aria-label="Hapus dari akun saya"
                      title="Hapus dari akun saya"
                      className="p-2 rounded-lg bg-red-50 text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => void retractNotificationAll(item)}
                        aria-label="Tarik dari semua akun"
                        title="Tarik dari semua akun"
                        className="px-2 py-1.5 rounded-lg bg-primary text-white text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>Semua</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "schedule" && (
        <div className="space-y-4">
          <div className="relative overflow-hidden bg-gradient-to-br from-primary via-[#16314F] to-[#0E2036] text-white rounded-2xl p-4 shadow-md space-y-3.5">
            {/* Ornamen Kisi Islami Emas Halus */}
            <svg
              aria-hidden="true"
              viewBox="0 0 360 180"
              preserveAspectRatio="xMidYMid slice"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14] text-accent"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
            >
              <g transform="translate(300,20)">
                <rect x="-34" y="-34" width="68" height="68" />
                <rect x="-34" y="-34" width="68" height="68" transform="rotate(45)" />
                <rect x="-22" y="-22" width="44" height="44" />
                <rect x="-22" y="-22" width="44" height="44" transform="rotate(45)" />
                <circle r="10" />
              </g>
              <g transform="translate(348,88)">
                <rect x="-34" y="-34" width="68" height="68" />
                <rect x="-34" y="-34" width="68" height="68" transform="rotate(45)" />
                <rect x="-22" y="-22" width="44" height="44" />
                <rect x="-22" y="-22" width="44" height="44" transform="rotate(45)" />
              </g>
              <g transform="translate(26,158)">
                <rect x="-36" y="-36" width="72" height="72" />
                <rect x="-36" y="-36" width="72" height="72" transform="rotate(45)" />
                <rect x="-24" y="-24" width="48" height="48" />
                <rect x="-24" y="-24" width="48" height="48" transform="rotate(45)" />
                <circle r="10" />
              </g>
              <g transform="translate(92,188)">
                <rect x="-28" y="-28" width="56" height="56" />
                <rect x="-28" y="-28" width="56" height="56" transform="rotate(45)" />
              </g>
            </svg>
            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/25 flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" className="w-6 h-6 text-accent" fill="currentColor" aria-hidden="true">
                    <path d="M12.5 3.2c-4.2.3-7.5 3.8-7.5 8.1 0 4.5 3.6 8.1 8.1 8.1 3.1 0 5.8-1.7 7.1-4.3a6.5 6.5 0 0 1-1.9.3c-3.7 0-6.7-3-6.7-6.7 0-2.2 1.1-4.1 2.7-5.3a8.2 8.2 0 0 0-1.8-.2Z" />
                    <path d="M15.8 7.5c.9.9 1.6 1.8 1.6 3.1v1.4h-3.2v-1.4c0-1.3.7-2.2 1.6-3.1Z" opacity=".9" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-sm font-bold font-heading">
                    Jadwal Adzan Hari Ini ({prayer.city_name})
                  </h2>
                  <p className="text-xs text-accent mt-0.5">
                    Menuju {nextPrayerInfo.name} • {nextPrayerInfo.time} WIB (
                    {formatDiff(nextPrayerInfo.diff)} lagi)
                  </p>
                </div>
              </div>
            </div>

            <div className="relative grid grid-cols-5 gap-1.5">
              {prayerList.map((p) => {
                const isNext = p.name === nextPrayerInfo.name;
                return (
                  <div
                    key={p.name}
                    className={`rounded-xl py-2.5 px-1 text-center border transition ${
                      isNext
                        ? "bg-secondary border-accent text-white shadow-[0_0_14px_rgba(214,174,85,0.45)] ring-1 ring-accent/70"
                        : "bg-white/5 border-white/10 text-slate-200"
                    }`}
                  >
                    <p className="text-[10px] font-medium opacity-85">
                      {p.name}
                    </p>
                    <p className="text-xs font-bold mt-0.5">{p.time}</p>
                  </div>
                );
              })}
            </div>

            <div className="relative flex flex-wrap items-center justify-center sm:justify-between gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] text-emerald-200">
                <Bell className="w-3 h-3" />
                Pengingat: {prayer.lead_minutes} mnt sebelum
              </span>
              {prayer.auto_sync_location && (
                <span className="inline-flex items-center gap-1 text-[11px] text-accent">
                  <MapPin className="w-3 h-3" />
                  Sinkron GPS Otomatis
                </span>
              )}
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-secondary" />
                <h2 className="text-sm font-bold text-primary font-heading">
                  Pengingat Aktif untuk Akun Anda
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                {myActiveRules.length} jadwal
              </span>
            </div>

            {myActiveRules.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Belum ada jadwal pengingat aktif untuk peran Anda.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myActiveRules.map((rule) => {
                  const meta = CATEGORY_META[rule.category] ?? CATEGORY_META.custom;
                  return (
                    <div
                      key={rule.id}
                      className="py-3 first:pt-0 last:pb-0 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-primary">
                          {rule.title}
                        </p>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {rule.message}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500">
                        {rule.schedule_time && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                            <Clock className="w-3 h-3 text-secondary" />
                            {rule.schedule_time}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-medium">
                          {rule.lead_minutes > 0
                            ? `${rule.lead_minutes} mnt sebelum`
                            : "Sesuai jadwal"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "manage" && canManage && (
        <div className="space-y-4">
          <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold text-primary font-heading">
                  Lokasi Akurat, Jadwal Adzan & Suara Adzan
                </h2>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prayer.is_active}
                  onChange={(e) =>
                    setPrayer((prev) => ({
                      ...prev,
                      is_active: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-secondary focus:ring-secondary"
                />
                <span>Aktif</span>
              </label>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-secondary shrink-0" />
                    <span className="truncate">{prayer.city_name}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {prayer.latitude != null && prayer.longitude != null
                      ? `Koordinat: ${prayer.latitude.toFixed(5)}, ${prayer.longitude.toFixed(5)}`
                      : "Gunakan GPS agar jadwal adzan otomatis sesuai lokasi pondok."}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={detectingLoc}
                  onClick={handleDetectLocation}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold shrink-0 disabled:opacity-60"
                >
                  {detectingLoc ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Crosshair className="w-3.5 h-3.5" />
                  )}
                  <span>{detectingLoc ? "Mendeteksi..." : "Deteksi GPS"}</span>
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prayer.auto_sync_location}
                  onChange={(e) =>
                    setPrayer((p) => ({
                      ...p,
                      auto_sync_location: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-secondary focus:ring-secondary"
                />
                <span>
                  Perbarui jadwal adzan otomatis setiap hari sesuai koordinat GPS
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nama Kota / Wilayah
                </label>
                <input
                  type="text"
                  value={prayer.city_name}
                  onChange={(e) =>
                    setPrayer((p) => ({ ...p, city_name: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-secondary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Pengingat Sebelum Adzan (Menit)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={prayer.lead_minutes}
                  onChange={(e) =>
                    setPrayer((p) => ({
                      ...p,
                      lead_minutes: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-secondary"
                />
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  ["subuh", "Subuh"],
                  ["dzuhur", "Dzuhur"],
                  ["ashar", "Ashar"],
                  ["maghrib", "Maghrib"],
                  ["isya", "Isya"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1 text-center">
                    {label}
                  </label>
                  <input
                    type="time"
                    value={prayer[field]}
                    onChange={(e) =>
                      setPrayer((p) => ({ ...p, [field]: e.target.value }))
                    }
                    className="w-full px-1 py-1.5 rounded-lg border border-slate-200 text-[11px] text-center focus:outline-none focus:border-secondary"
                  />
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-primary" />
                  <span className="text-xs font-bold text-primary">
                    Suara Adzan (Khusus Saat Waktu Sholat Tiba)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {isPlayingPreview ? (
                    <button
                      type="button"
                      onClick={handleStopSound}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
                    >
                      <Square className="w-3 h-3" />
                      <span>Hentikan</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleTestSound()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-semibold"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Tes Suara</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPrayer((p) => ({ ...p, sound_mode: "builtin" }))
                  }
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                    prayer.sound_mode === "builtin"
                      ? "bg-secondary text-white border-secondary"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  Suara Adzan Populer
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPrayer((p) => ({ ...p, sound_mode: "custom" }))
                  }
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                    prayer.sound_mode === "custom"
                      ? "bg-secondary text-white border-secondary"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  Unggah Suara Sendiri
                </button>
              </div>

              {prayer.sound_mode === "builtin" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {ADZAN_PRESETS.map((snd) => {
                    const active = prayer.builtin_sound === snd.id;
                    return (
                      <button
                        key={snd.id}
                        type="button"
                        onClick={() => {
                          setPrayer((p) => ({ ...p, builtin_sound: snd.id }));
                          void handleTestSound(snd.id);
                        }}
                        className={`text-left p-2.5 rounded-xl border transition ${
                          active
                            ? "bg-emerald-50 border-secondary text-primary"
                            : "bg-white border-slate-200 text-slate-700"
                        }`}
                      >
                        <p className="text-xs font-bold">{snd.label}</p>
                        <p className="text-[10px] text-slate-500">{snd.desc}</p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl border border-dashed border-secondary bg-white text-secondary text-xs font-semibold cursor-pointer hover:bg-emerald-50/40">
                    {uploadingAudio ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>
                      {uploadingAudio
                        ? "Mengunggah audio..."
                        : "Pilih File Audio (.mp3, .wav, .ogg — Maks 5 MB)"}
                    </span>
                    <input
                      type="file"
                      accept="audio/*"
                      disabled={uploadingAudio}
                      onChange={(e) => void handleUploadCustomSound(e)}
                      className="hidden"
                    />
                  </label>
                  {prayer.custom_sound_path && (
                    <p className="text-[11px] text-emerald-700 font-medium">
                      Audio terpasang: {prayer.custom_sound_path.split("/").pop()}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                Jadwal Adzan Berlaku untuk Jenis Akun:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ALL_ROLE_OPTIONS.map((role) => {
                  const selected = prayer.target_roles.includes(role.code);
                  return (
                    <button
                      key={role.code}
                      type="button"
                      onClick={() =>
                        toggleRoleInSelection(
                          prayer.target_roles,
                          role.code,
                          (next) =>
                            setPrayer((p) => ({ ...p, target_roles: next }))
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                        selected
                          ? "bg-primary text-white border-primary"
                          : "bg-slate-50 text-slate-500 border-slate-200"
                      }`}
                    >
                      {role.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={savingPrayer}
              onClick={() => void savePrayerSettings()}
              className="w-full py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/95 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {savingPrayer && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Simpan Lokasi, Adzan & Suara (Semua Akun)</span>
            </button>
          </div>

          <div className="bg-surface rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-primary font-heading">
                  Aturan Notifikasi Kustom & Kegiatan
                </h2>
                <p className="text-[11px] text-slate-500">
                  Setiap aturan dapat memiliki suara notifikasi khusus sendiri.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewRuleModal}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-secondary text-white text-xs font-semibold shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Aturan</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {rules.map((rule) => {
                const meta = CATEGORY_META[rule.category] ?? CATEGORY_META.custom;
                const soundLabel = getSoundDisplayLabel(
                  rule.sound_mode,
                  rule.sound_preset,
                  rule.custom_sound_path
                );
                return (
                  <div
                    key={rule.id}
                    className={`py-3.5 first:pt-1 last:pb-1 space-y-2 ${
                      rule.is_active ? "" : "opacity-60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold text-primary">
                            {rule.title}
                          </p>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {rule.message}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void toggleRuleActive(rule)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                          rule.is_active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {rule.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {rule.schedule_time && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-semibold">
                          Jadwal: {rule.schedule_time}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold">
                        {rule.lead_minutes > 0
                          ? `${rule.lead_minutes} mnt sebelum`
                          : "Tepat waktu"}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold">
                        <Volume2 className="w-3 h-3" />
                        {soundLabel}
                      </span>
                      {formatAutoDeleteLabel(rule.auto_delete_minutes) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-semibold">
                          <Clock className="w-3 h-3" />
                          Auto-hapus: {formatAutoDeleteLabel(rule.auto_delete_minutes)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {rule.target_roles.map((rc) => (
                        <span
                          key={rc}
                          className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium"
                        >
                          {getRoleLabel(rc)}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={broadcastingId === rule.id}
                        onClick={() => void broadcastRuleNow(rule)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-[11px] font-semibold disabled:opacity-50"
                      >
                        {broadcastingId === rule.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                        <span>Kirim Sekarang</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditRuleModal(rule)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteRule(rule.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 text-[11px] font-semibold ml-auto"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL BUAT / UBAH ATURAN NOTIFIKASI */}
      {showRuleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-surface w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-primary font-heading">
                {editingRuleId
                  ? "Ubah Aturan Notifikasi"
                  : "Buat Aturan Notifikasi Baru"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  handleStopRuleSound();
                  setShowRuleModal(false);
                }}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Notifikasi
                </label>
                <input
                  type="text"
                  value={ruleTitle}
                  onChange={(e) => setRuleTitle(e.target.value)}
                  placeholder="Contoh: Pengingat Pembayaran SPP / Kajian Kitab"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-secondary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Isi Pesan
                </label>
                <textarea
                  rows={3}
                  value={ruleMessage}
                  onChange={(e) => setRuleMessage(e.target.value)}
                  placeholder="Tulis pesan pengingat atau pengumuman..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-secondary"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={ruleCategory}
                    onChange={(e) =>
                      setRuleCategory(e.target.value as RuleCategory)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-secondary"
                  >
                    <option value="kegiatan">Kegiatan</option>
                    <option value="spp">SPP Bulanan</option>
                    <option value="pengumuman">Pengumuman</option>
                    <option value="adzan">Adzan</option>
                    <option value="custom">Kustom</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jam / Jadwal (mis. 18:20)
                  </label>
                  <input
                    type="text"
                    value={ruleTime}
                    onChange={(e) => setRuleTime(e.target.value)}
                    placeholder="18:20 atau Tanggal 1-10"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-secondary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ingatkan Berapa Menit Sebelum Kegiatan
                </label>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {[0, 5, 10, 15, 30, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRuleLeadMinutes(m)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        ruleLeadMinutes === m
                          ? "bg-secondary text-white border-secondary"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {m === 0 ? "Tepat waktu" : `${m} mnt`}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={ruleLeadMinutes}
                  onChange={(e) =>
                    setRuleLeadMinutes(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-secondary"
                />
              </div>

              {/* TIMER HAPUS OTOMATIS */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Timer Hapus Otomatis (Menit)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {[
                    { m: 0, label: "Permanen" },
                    { m: 15, label: "15 mnt" },
                    { m: 60, label: "1 jam" },
                    { m: 360, label: "6 jam" },
                    { m: 1440, label: "1 hari" },
                    { m: 4320, label: "3 hari" },
                    { m: 10080, label: "7 hari" },
                  ].map((opt) => (
                    <button
                      key={opt.m}
                      type="button"
                      onClick={() => setRuleAutoDeleteMinutes(opt.m)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        ruleAutoDeleteMinutes === opt.m
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={0}
                  max={43200}
                  value={ruleAutoDeleteMinutes}
                  onChange={(e) =>
                    setRuleAutoDeleteMinutes(Math.max(0, Number(e.target.value) || 0))
                  }
                  placeholder="0 = permanen (tidak dihapus otomatis)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-secondary"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  {ruleAutoDeleteMinutes > 0
                    ? `Notifikasi akan terhapus otomatis setelah ${formatAutoDeleteLabel(ruleAutoDeleteMinutes)}.`
                    : "Diisi 0 berarti notifikasi tersimpan permanen sampai dihapus manual."}
                </p>
              </div>

              {/* KUSTOMISASI SUARA KHUSUS PER ATURAN */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                    <Volume2 className="w-3.5 h-3.5 text-secondary" />
                    <span>Suara Notifikasi Khusus</span>
                  </span>
                  {isPlayingRulePreview ? (
                    <button
                      type="button"
                      onClick={handleStopRuleSound}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
                    >
                      <Square className="w-3 h-3" />
                      <span>Hentikan</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleTestRuleSound()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-semibold"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Tes Suara</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRuleSoundMode("tone");
                      if (!TONE_PRESETS.some((t) => t.id === ruleSoundPreset)) {
                        setRuleSoundPreset("chime_lembut");
                      }
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${
                      ruleSoundMode === "tone"
                        ? "bg-secondary text-white border-secondary"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    Nada Bawaan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRuleSoundMode("adzan");
                      if (!ADZAN_PRESETS.some((a) => a.id === ruleSoundPreset)) {
                        setRuleSoundPreset("makkah");
                      }
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${
                      ruleSoundMode === "adzan"
                        ? "bg-secondary text-white border-secondary"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    Suara Adzan
                  </button>
                  <button
                    type="button"
                    onClick={() => setRuleSoundMode("custom")}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${
                      ruleSoundMode === "custom"
                        ? "bg-secondary text-white border-secondary"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    Unggah Audio
                  </button>
                </div>

                {ruleSoundMode === "tone" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {TONE_PRESETS.map((tone) => {
                      const active = ruleSoundPreset === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => {
                            setRuleSoundPreset(tone.id);
                            void handleTestRuleSound("tone", tone.id);
                          }}
                          className={`text-left p-2 rounded-lg border transition ${
                            active
                              ? "bg-emerald-50 border-secondary text-primary"
                              : "bg-white border-slate-200 text-slate-700"
                          }`}
                        >
                          <p className="text-[11px] font-bold">{tone.label}</p>
                          <p className="text-[10px] text-slate-500">
                            {tone.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {ruleSoundMode === "adzan" && (
                  <select
                    value={ruleSoundPreset}
                    onChange={(e) => {
                      setRuleSoundPreset(e.target.value);
                      void handleTestRuleSound("adzan", e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:border-secondary"
                  >
                    {ADZAN_PRESETS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                )}

                {ruleSoundMode === "custom" && (
                  <div className="space-y-1.5">
                    <label className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg border border-dashed border-secondary bg-white text-secondary text-[11px] font-semibold cursor-pointer hover:bg-emerald-50/40">
                      {uploadingRuleAudio ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingRuleAudio
                          ? "Mengunggah audio..."
                          : "Pilih File Audio (.mp3, .wav, .ogg — Maks 5 MB)"}
                      </span>
                      <input
                        type="file"
                        accept="audio/*"
                        disabled={uploadingRuleAudio}
                        onChange={(e) => void handleUploadRuleSound(e)}
                        className="hidden"
                      />
                    </label>
                    {ruleCustomSoundPath && (
                      <p className="text-[10px] text-emerald-700 font-medium">
                        Audio terpilih: {ruleCustomSoundPath.split("/").pop()}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                    <Users className="w-3.5 h-3.5 text-secondary" />
                    <span>Berlaku untuk Jenis Akun:</span>
                  </label>
                  <div className="flex gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setRuleTargetRoles(ALL_ROLES)}
                      className="text-secondary font-semibold underline"
                    >
                      Semua
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRuleTargetRoles(STAFF_AND_LEADERSHIP_ROLES)
                      }
                      className="text-primary font-semibold underline"
                    >
                      Staff & Pimpinan
                    </button>
                    <button
                      type="button"
                      onClick={() => setRuleTargetRoles(["wali_santri"])}
                      className="text-amber-700 font-semibold underline"
                    >
                      Wali Santri
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_ROLE_OPTIONS.map((role) => {
                    const selected = ruleTargetRoles.includes(role.code);
                    return (
                      <button
                        key={role.code}
                        type="button"
                        onClick={() =>
                          toggleRoleInSelection(
                            ruleTargetRoles,
                            role.code,
                            setRuleTargetRoles
                          )
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                          selected
                            ? "bg-primary text-white border-primary"
                            : "bg-slate-50 text-slate-500 border-slate-200"
                        }`}
                      >
                        {role.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={savingRule}
                onClick={() => void saveRule(false)}
                className="py-2.5 rounded-xl bg-slate-100 text-primary text-xs font-semibold hover:bg-slate-200 disabled:opacity-50"
              >
                Simpan Aturan
              </button>
              <button
                type="button"
                disabled={savingRule}
                onClick={() => void saveRule(true)}
                className="py-2.5 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary/95 disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {savingRule ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Simpan & Kirim</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
