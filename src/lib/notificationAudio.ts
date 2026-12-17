import { supabase } from "./supabase";

export type BuiltinSoundId =
  | "makkah"
  | "madinah"
  | "alaqsa"
  | "mishary"
  | "taha"
  | "silent"
  | "adzan_chime"
  | "default"
  | "bell_soft";

export type NotificationSoundMode = "tone" | "adzan" | "custom";

export type TonePresetId =
  | "chime_lembut"
  | "lonceng_akademik"
  | "ping_modern"
  | "peringatan_tegas"
  | "silent";

export interface AdzanPreset {
  id: BuiltinSoundId;
  label: string;
  desc: string;
  url: string | null;
}

export interface TonePreset {
  id: TonePresetId;
  label: string;
  desc: string;
}

export const TONE_PRESETS: TonePreset[] = [
  {
    id: "chime_lembut",
    label: "Chime Lembut",
    desc: "Nada hangat untuk pengumuman & SPP",
  },
  {
    id: "lonceng_akademik",
    label: "Lonceng Akademik",
    desc: "Nada jernih untuk jadwal kegiatan & kajian",
  },
  {
    id: "ping_modern",
    label: "Ping Modern",
    desc: "Nada singkat profesional untuk info cepat",
  },
  {
    id: "peringatan_tegas",
    label: "Peringatan Tegas",
    desc: "Tiga nada beruntun untuk info penting/mendesak",
  },
  {
    id: "silent",
    label: "Senyap (Tanpa Suara)",
    desc: "Hanya tampilkan notifikasi di layar",
  },
];

export const ADZAN_PRESETS: AdzanPreset[] = [
  {
    id: "makkah",
    label: "Adzan Masjidil Haram (Makkah)",
    desc: "Suara adzan resmi Masjidil Haram Makkah",
    url: "https://archive.org/download/ilmoe.com-kumpulan-adzan/adzan-masjid-al-harom-makkah-mp3.mp3",
  },
  {
    id: "madinah",
    label: "Adzan Masjid Nabawi (Madinah)",
    desc: "Suara adzan merdu Masjid Nabawi Madinah",
    url: "https://archive.org/download/ilmoe.com-kumpulan-adzan/adzan-masjid-nabawiy-madinah-mp3.mp3",
  },
  {
    id: "alaqsa",
    label: "Adzan Masjid Al-Aqsa (Palestina)",
    desc: "Suara adzan khas Masjid Al-Aqsa",
    url: "https://archive.org/download/ilmoe.com-kumpulan-adzan/adzan-masjid-al-alaqsa-palestina-mp3.mp3",
  },
  {
    id: "mishary",
    label: "Adzan Syaikh Mishary Rashid Alafasy",
    desc: "Lantunan adzan populer Syaikh Mishary Alafasy",
    url: "https://archive.org/download/ilmoe.com-kumpulan-adzan/adzan-misyariy-rashid-kuwait-3.ogg",
  },
  {
    id: "taha",
    label: "Adzan Muhammad Thaha Al-Junayd",
    desc: "Lantunan adzan syahdu Muhammad Thaha",
    url: "https://archive.org/download/ilmoe.com-kumpulan-adzan/adzan-anak-muhammad-thaha-mp3.ogg",
  },
  {
    id: "silent",
    label: "Senyap (Tanpa Suara)",
    desc: "Hanya tampilkan notifikasi layar",
    url: null,
  },
];

let activeAudio: HTMLAudioElement | null = null;

export function stopActiveAudio() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
}

export function playTonePreset(presetId: string | null | undefined): void {
  if (presetId === "silent" || typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const playNote = (
      freq: number,
      start: number,
      duration: number,
      gainVal: number,
      wave: OscillatorType = "sine"
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(gainVal, ctx.currentTime + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };

    switch (presetId) {
      case "lonceng_akademik":
        playNote(880, 0, 0.35, 0.16, "triangle");
        playNote(1174.66, 0.22, 0.55, 0.18, "triangle");
        break;
      case "ping_modern":
        playNote(740, 0, 0.18, 0.15, "sine");
        playNote(1046.5, 0.12, 0.28, 0.16, "sine");
        break;
      case "peringatan_tegas":
        playNote(660, 0, 0.18, 0.2, "square");
        playNote(660, 0.24, 0.18, 0.2, "square");
        playNote(880, 0.48, 0.35, 0.22, "triangle");
        break;
      case "chime_lembut":
      default:
        playNote(523.25, 0, 0.3, 0.16, "sine");
        playNote(659.25, 0.18, 0.4, 0.16, "sine");
        playNote(783.99, 0.38, 0.55, 0.14, "sine");
        break;
    }
  } catch {
    // Abaikan jika browser memblokir autoplay audio
  }
}

export function playGentleReminderTone() {
  playTonePreset("ping_modern");
}

export function resolveAdzanPreset(soundId: string | null | undefined): AdzanPreset {
  const found = ADZAN_PRESETS.find((p) => p.id === soundId);
  if (found) return found;
  return ADZAN_PRESETS[0];
}

export function getSoundDisplayLabel(
  soundMode: string | null | undefined,
  soundPreset: string | null | undefined,
  customSoundPath: string | null | undefined
): string {
  if (soundMode === "custom" && customSoundPath) {
    return `Audio: ${customSoundPath.split("/").pop()}`;
  }
  if (soundMode === "adzan" || soundMode === "builtin") {
    return resolveAdzanPreset(soundPreset).label;
  }
  const tone = TONE_PRESETS.find((t) => t.id === soundPreset);
  return tone ? `Nada: ${tone.label}` : "Nada: Chime Lembut";
}

export async function playConfiguredSound(params: {
  soundMode: "builtin" | "custom";
  builtinSound: BuiltinSoundId;
  customSoundPath: string | null;
  onEnded?: () => void;
}): Promise<boolean> {
  return playRuleOrNotificationSound({
    soundMode: params.soundMode === "custom" ? "custom" : "adzan",
    soundPreset: params.builtinSound,
    customSoundPath: params.customSoundPath,
    onEnded: params.onEnded,
  });
}

export async function playRuleOrNotificationSound(params: {
  soundMode: string | null | undefined;
  soundPreset: string | null | undefined;
  customSoundPath: string | null | undefined;
  onEnded?: () => void;
}): Promise<boolean> {
  stopActiveAudio();

  const mode = params.soundMode ?? "tone";
  const preset = params.soundPreset ?? "chime_lembut";

  if (preset === "silent") {
    params.onEnded?.();
    return false;
  }

  if (mode === "tone") {
    playTonePreset(preset);
    params.onEnded?.();
    return false;
  }

  let audioUrl: string | null = null;
  if (mode === "custom" && params.customSoundPath && supabase) {
    const { data } = await supabase.storage
      .from("pesantren-media")
      .createSignedUrl(params.customSoundPath, 3600);
    audioUrl = data?.signedUrl ?? null;
  } else if (mode === "adzan" || mode === "builtin") {
    audioUrl = resolveAdzanPreset(preset).url;
  }

  if (!audioUrl) {
    playTonePreset("chime_lembut");
    params.onEnded?.();
    return false;
  }

  try {
    const audio = new Audio(audioUrl);
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
      params.onEnded?.();
    };
    await audio.play();
    return true;
  } catch {
    activeAudio = null;
    playTonePreset("chime_lembut");
    params.onEnded?.();
    return false;
  }
}
