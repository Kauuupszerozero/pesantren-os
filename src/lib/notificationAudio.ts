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

export interface AdzanPreset {
  id: BuiltinSoundId;
  label: string;
  desc: string;
  url: string | null;
}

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

export function playGentleReminderTone() {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const playNote = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };
    playNote(523.25, 0, 0.25);
    playNote(659.25, 0.18, 0.35);
  } catch {
    // Abaikan jika browser memblokir autoplay audio
  }
}

export function resolveAdzanPreset(soundId: string | null | undefined): AdzanPreset {
  const found = ADZAN_PRESETS.find((p) => p.id === soundId);
  if (found) return found;
  return ADZAN_PRESETS[0];
}

export async function playConfiguredSound(params: {
  soundMode: "builtin" | "custom";
  builtinSound: BuiltinSoundId;
  customSoundPath: string | null;
  onEnded?: () => void;
}): Promise<boolean> {
  stopActiveAudio();

  if (params.soundMode === "builtin" && params.builtinSound === "silent") {
    params.onEnded?.();
    return false;
  }

  let audioUrl: string | null = null;

  if (params.soundMode === "custom" && params.customSoundPath && supabase) {
    const { data } = await supabase.storage
      .from("pesantren-media")
      .createSignedUrl(params.customSoundPath, 3600);
    audioUrl = data?.signedUrl ?? null;
  } else {
    audioUrl = resolveAdzanPreset(params.builtinSound).url;
  }

  if (!audioUrl) {
    playGentleReminderTone();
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
    playGentleReminderTone();
    params.onEnded?.();
    return false;
  }
}
