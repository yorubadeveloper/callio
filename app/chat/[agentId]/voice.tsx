"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Microphone, Trash } from "@phosphor-icons/react";
import { MAX_VOICE_SECONDS, voiceTime } from "@/lib/chat-limits";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n";

export interface Recording {
  blob: Blob;
  seconds: number;
}

const BARS = 28;

/** Records one voice message at a time. `levels` is how loud the last moments were, for the moving bars. */
export function useVoice(onDone: (r: Recording) => void, onError: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const live = useRef<{ stop: (keep: boolean) => void } | null>(null);
  const starting = useRef(false);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      live.current?.stop(false);
    };
  }, []);

  const start = useCallback(async () => {
    if (live.current || starting.current) return;
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") return onError(tr("This browser can't record voice messages."));
    starting.current = true;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return onError(tr("Callio can't use your microphone. Allow it in your browser's settings for this site."));
    } finally {
      starting.current = false;
    }
    const letGo = () => stream.getTracks().forEach((t) => t.stop());
    if (gone.current) return letGo();
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];
    const audio = new AudioContext();
    const meter = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(meter);
    const wave = new Uint8Array(meter.fftSize);
    const began = performance.now();
    let keep = false;
    let length = 0;
    const timer = window.setInterval(() => {
      meter.getByteTimeDomainData(wave);
      const loud = Math.min(1, wave.reduce((max, v) => Math.max(max, Math.abs(v - 128)), 0) / 70);
      const now = (performance.now() - began) / 1000;
      setSeconds(now);
      setLevels((l) => [...l, loud].slice(-BARS));
      if (now >= MAX_VOICE_SECONDS) stop(true);
    }, 100);
    const stop = (send: boolean) => {
      if (recorder.state === "inactive") return;
      keep = send;
      length = (performance.now() - began) / 1000;
      recorder.stop();
    };
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      window.clearInterval(timer);
      letGo();
      void audio.close();
      live.current = null;
      if (gone.current) return;
      setOn(false);
      if (!keep) return;
      if (length < 0.7) return onError(tr("That was too short. Tap the microphone, talk, then tap send."));
      onDone({ blob: new Blob(chunks, { type: recorder.mimeType || type || "audio/webm" }), seconds: Math.round(length) });
    };
    recorder.start();
    live.current = { stop };
    setSeconds(0);
    setLevels([]);
    setOn(true);
  }, [onDone, onError]);

  return { on, seconds, levels, start, send: () => live.current?.stop(true), cancel: () => live.current?.stop(false) };
}

/** The message box while they talk: throw away on the left, send on the right. */
export function VoiceBar({ voice }: { voice: ReturnType<typeof useVoice> }) {
  return (
    <div className="flex items-center gap-3 rounded-[28px] border border-ink/[0.06] bg-plate p-1.5 shadow-[0_6px_22px_rgb(18_18_18/0.08)] dark:border-white/[0.08] dark:shadow-none">
      <button type="button" onClick={voice.cancel} aria-label={tr("Throw away")} className="grid size-11 shrink-0 place-items-center rounded-full bg-ink/[0.05] text-[18px] transition-colors hover:bg-ink/10">
        <Trash />
      </button>
      <span role="timer" className="w-11 shrink-0 text-[16px] tabular-nums">{voiceTime(voice.seconds)}</span>
      <span aria-hidden className="flex h-8 min-w-0 flex-1 items-center justify-end gap-[3px] overflow-hidden">
        {voice.levels.map((l, i) => (
          <span key={i} className="w-[3px] shrink-0 rounded-full bg-coral" style={{ height: 4 + l * 26 }} />
        ))}
      </span>
      <button type="button" onClick={voice.send} aria-label={tr("Send voice message")} autoFocus className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-[19px] text-page transition-transform hover:scale-105 active:scale-95">
        <ArrowUp weight="bold" />
      </button>
    </div>
  );
}

/** Marks a message they said instead of typed. */
export function VoiceMark({ seconds, className }: { seconds: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-1 text-[13px] font-semibold text-ink-soft", className)}>
      <Microphone weight="fill" aria-label={tr("Voice message")} /> {voiceTime(seconds)}
    </span>
  );
}
