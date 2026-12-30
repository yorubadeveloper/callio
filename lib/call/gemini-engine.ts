"use client";

import { GoogleGenAI, Modality, type FunctionCall, type LiveServerMessage, type Session } from "@google/genai";
import { TOOLS } from "@/lib/agents/tools";
import { EARPIECE_GAIN, listOutputs, routeTo } from "./audio-out";
import { createRecorder, type CallRecorder } from "./recorder";
import { createSnapshotStore } from "./store";
import type { CallEngine, Caption } from "./types";
import { tr } from "@/lib/i18n";

interface Options {
  agentId: string;
  /** Why the call is happening, for calls the agent places. */
  purpose?: string;
  /** The morning call's prepared briefing. */
  briefingId?: string;
  /** The agent's note they tapped to open this call. */
  nudgeId?: string;
}

interface SessionGrant {
  token: string;
  model: string;
  callId: string;
  /** Hang up after this long; the backend sets it from the credits left. */
  maxSeconds: number;
  /** Where the recording goes after the call, for a proper transcript (signed for this call only). */
  recordingUrl?: string;
}

// Gemini Live straight from the browser: mic → 16 kHz PCM → Live, Live's 24 kHz
// audio → gapless playback. Our server only mints a locked, single-use token and
// runs tools, so the conversation itself never routes through us.
export function createGeminiEngine({ agentId, purpose, briefingId, nudgeId }: Options): CallEngine {
  const store = createSnapshotStore();
  const levelBuf = new Float32Array(1024);

  let captureCtx: AudioContext | null = null;
  let playCtx: AudioContext | null = null;
  let stream: MediaStream | null = null;
  let player: AudioWorkletNode | null = null;
  let outGain: GainNode | null = null;
  let micAnalyser: AnalyserNode | null = null;
  let outAnalyser: AnalyserNode | null = null;
  let session: Session | null = null;
  let grant: SessionGrant | null = null;
  let ready = false;
  let hangUpAfterSpeech = false;
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let limitTimer: ReturnType<typeof setTimeout> | undefined;
  let pingTimer: ReturnType<typeof setInterval> | undefined;
  let captionSeq = 0;
  let recorder: CallRecorder | null = null;
  const open: Partial<Record<Caption["who"], string>> = {};

  const rms = (a: AnalyserNode | null) => {
    if (!a) return 0;
    a.getFloatTimeDomainData(levelBuf);
    let sum = 0;
    for (let i = 0; i < levelBuf.length; i++) sum += levelBuf[i] * levelBuf[i];
    return Math.min(1, Math.sqrt(sum / levelBuf.length) * 5);
  };

  /** Appends transcription text to the speaker's open caption, or starts a new one. */
  const caption = (who: Caption["who"], text: string) => {
    const id = open[who];
    if (id) {
      store.set((s) => ({ captions: s.captions.map((c) => (c.id === id ? { ...c, text: c.text + text } : c)) }));
    } else {
      const newId = `c${captionSeq++}`;
      open[who] = newId;
      store.set((s) => ({ captions: [...s.captions, { id: newId, who, text: text.trimStart(), final: false }] }));
    }
  };
  const closeCaption = (who: Caption["who"]) => {
    const id = open[who];
    if (!id) return;
    delete open[who];
    store.set((s) => ({ captions: s.captions.map((c) => (c.id === id ? { ...c, final: true } : c)) }));
  };

  const finish = () => {
    // Nothing started yet (React dev mode runs the call screen's unmount cleanup once on mount).
    if (store.get().status === "ended" || store.get().status === "idle") return;
    clearTimeout(quietTimer);
    clearTimeout(limitTimer);
    clearInterval(pingTimer);
    ready = false;
    session?.close();
    session = null;
    stream?.getTracks().forEach((t) => t.stop());
    void captureCtx?.close();
    void playCtx?.close();
    captureCtx = playCtx = null;
    player = micAnalyser = outAnalyser = outGain = null;
    closeCaption("you");
    closeCaption("agent");

    const snap = store.get();
    store.set({ status: snap.status === "error" ? "error" : "ended", endedAt: Date.now(), activity: "listening" });
    if (grant) {
      const { callId, recordingUrl } = grant;
      const wav = recorder?.wav();
      void endOnServer(callId, snap.captions, usage).then(() => {
        if (wav && recordingUrl) void uploadRecording(recordingUrl, wav);
      });
      grant = null;
    }
    recorder = null;
  };

  const runFunction = async (fc: FunctionCall) => {
    const name = fc.name ?? "";
    const args = (fc.args ?? {}) as Record<string, unknown>;
    const meta = TOOLS[name];

    if (name === "end_call") {
      session?.sendToolResponse({ functionResponses: [{ id: fc.id, name, response: {} }] });
      // Let the goodbye finish playing before hanging up.
      hangUpAfterSpeech = true;
      if (store.get().activity !== "speaking") quietTimer = setTimeout(finish, 1200);
      return;
    }

    const actionId = fc.id ?? `t${captionSeq++}`;
    store.set((s) => ({
      activity: "thinking",
      actions: [
        ...s.actions,
        { id: actionId, label: meta?.label(args) ?? name, kind: meta?.kind ?? "other", state: "running" },
      ],
    }));
    const outcome = (await fetch(`/api/v1/calls/${grant?.callId}/tool`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, args }),
    })
      .then((r) => r.json())
      .catch(() => ({ ok: false, result: { error: tr("Couldn't reach Callio. Check the connection.") } }))) as {
      ok: boolean;
      result: Record<string, unknown>;
    };
    store.set((s) => ({
      actions: s.actions.map((a) => (a.id === actionId ? { ...a, state: outcome.ok ? "done" : "failed" } : a)),
    }));
    session?.sendToolResponse({
      functionResponses: [{ id: fc.id, name, response: outcome.result, scheduling: meta?.scheduling }],
    });
  };

  // Live waits for input before speaking; nudge it to pick up like a person would.
  const greet = () =>
    session?.sendClientContent({
      turns: [{ role: "user", parts: [{ text: "(The call has just connected. Greet me now.)" }] }],
      turnComplete: true,
    });

  // Real token usage, sent with /end so the backend (and the admin page) see what each call actually cost.
  const usage: CallUsage = { prompt: {}, response: {}, cached: 0, thoughts: 0, reports: 0 };
  const addUsage = (u: LiveServerMessage["usageMetadata"]) => {
    if (!u) return;
    usage.reports++;
    const add = (
      into: Record<string, number>,
      details: { modality?: string; tokenCount?: number }[] | undefined,
      total?: number,
    ) => {
      if (details?.length)
        for (const d of details) into[d.modality ?? "OTHER"] = (into[d.modality ?? "OTHER"] ?? 0) + (d.tokenCount ?? 0);
      else if (total) into.UNSPECIFIED = (into.UNSPECIFIED ?? 0) + total;
    };
    add(usage.prompt, u.promptTokensDetails, u.promptTokenCount);
    add(usage.prompt, u.toolUsePromptTokensDetails, u.toolUsePromptTokenCount);
    add(usage.response, u.responseTokensDetails, u.responseTokenCount);
    usage.cached += u.cachedContentTokenCount ?? 0;
    usage.thoughts += u.thoughtsTokenCount ?? 0;
  };

  const onMessage = (m: LiveServerMessage) => {
    addUsage(m.usageMetadata);
    if (m.setupComplete) {
      ready = true;
      recorder = createRecorder();
      store.set({ status: "live", startedAt: Date.now() });
      limitTimer = setTimeout(finish, (grant?.maxSeconds ?? 60) * 1000);
      // Heartbeat: the server bills an abandoned call only up to the last ping.
      if (grant) {
        const callId = grant.callId;
        // It also hears when the server ended the call (another call was started, or the account is on hold).
        const beat = () => void pingServer(callId).then((ended) => ended && finish());
        beat();
        pingTimer = setInterval(beat, 20_000);
      }
      // setupComplete can arrive before live.connect() resolves; start() greets once it has the session.
      if (session) greet();
    }

    const sc = m.serverContent;
    if (sc?.interrupted) {
      player?.port.postMessage("flush");
      recorder?.flush();
      closeCaption("agent");
    }
    for (const part of sc?.modelTurn?.parts ?? []) {
      const data = part.inlineData?.data;
      if (data && player) {
        const pcm = base64ToBuffer(data);
        recorder?.agent(pcm); // before the transfer below detaches it
        player.port.postMessage(pcm, [pcm]);
      }
    }
    if (sc?.inputTranscription?.text) caption("you", sc.inputTranscription.text);
    if (sc?.outputTranscription?.text) {
      closeCaption("you");
      caption("agent", sc.outputTranscription.text);
    }
    if (sc?.turnComplete) closeCaption("agent");

    for (const fc of m.toolCall?.functionCalls ?? []) void runFunction(fc);
  };

  return {
    levels: { agent: () => rms(outAnalyser), you: () => (store.get().muted ? 0 : rms(micAnalyser)) },
    subscribe: store.subscribe,
    getSnapshot: store.get,

    async start() {
      const status = store.get().status;
      if (status === "connecting" || status === "live") return;
      store.set({
        status: "connecting",
        captions: [],
        actions: [],
        startedAt: null,
        endedAt: null,
        error: undefined,
        muted: false,
      });
      hangUpAfterSpeech = false;

      try {
        // Create audio contexts inside the tap, before any await, or iOS Safari keeps them silent.
        playCtx = new AudioContext({ sampleRate: 24000 });
        captureCtx = new AudioContext();
        void playCtx.resume();
        void captureCtx.resume();

        const [media, granted] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
          }),
          fetch("/api/calls/session", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ agentId, purpose, briefingId, nudgeId }),
          }).then(async (r) => {
            if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail ?? tr("Couldn't start the call."));
            return r.json() as Promise<SessionGrant>;
          }),
          playCtx.audioWorklet.addModule("/worklets/playback-worklet.js"),
          captureCtx.audioWorklet.addModule("/worklets/capture-worklet.js"),
        ]);
        if (!playCtx || !captureCtx) {
          // Hung up while connecting: release the mic and close the call so it isn't billed.
          media.getTracks().forEach((t) => t.stop());
          void endOnServer(granted.callId, []);
          return;
        }
        stream = media;
        grant = granted;

        player = new AudioWorkletNode(playCtx, "playback-processor");
        outGain = playCtx.createGain();
        outGain.gain.value = store.get().speaker ? 1 : EARPIECE_GAIN;
        outAnalyser = playCtx.createAnalyser();
        player.connect(outGain).connect(outAnalyser).connect(playCtx.destination);
        void routeTo(playCtx, store.get().outputId).catch(() => undefined);
        player.port.onmessage = (e: MessageEvent<{ playing: boolean }>) => {
          clearTimeout(quietTimer);
          if (e.data.playing) {
            store.set({ activity: "speaking" });
          } else {
            // Short gaps between audio chunks aren't the end of a sentence.
            quietTimer = setTimeout(() => {
              store.set({ activity: "listening" });
              if (hangUpAfterSpeech) finish();
            }, 350);
          }
        };

        const mic = captureCtx.createMediaStreamSource(media);
        micAnalyser = captureCtx.createAnalyser();
        const capture = new AudioWorkletNode(captureCtx, "capture-processor");
        const sink = captureCtx.createGain();
        sink.gain.value = 0; // keeps the worklet pulled without echoing the mic
        mic.connect(micAnalyser);
        mic.connect(capture).connect(sink).connect(captureCtx.destination);
        capture.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
          if (!ready || store.get().muted) return;
          recorder?.mic(e.data);
          session?.sendRealtimeInput({ audio: { data: bufferToBase64(e.data), mimeType: "audio/pcm;rate=16000" } });
        };

        const ai = new GoogleGenAI({ apiKey: granted.token, httpOptions: { apiVersion: "v1beta" } });
        session = await ai.live.connect({
          model: granted.model,
          config: { responseModalities: [Modality.AUDIO] },
          callbacks: {
            onmessage: onMessage,
            onerror: () => store.set({ error: tr("The connection dropped.") }),
            onclose: () => {
              if (store.get().status === "live" || store.get().status === "connecting") finish();
            },
          },
        });
        if (ready) greet();
      } catch (err) {
        const message =
          err instanceof DOMException && err.name === "NotAllowedError"
            ? tr("Callio needs your microphone. Allow it in your browser settings and try again.")
            : err instanceof Error
              ? err.message
              : tr("Couldn't start the call.");
        store.set({ status: "error", error: message });
        finish();
      }
    },

    end: finish,

    audio: {
      setSpeaker(on) {
        store.set({ speaker: on });
        if (outGain && playCtx) outGain.gain.setTargetAtTime(on ? 1 : EARPIECE_GAIN, playCtx.currentTime, 0.05);
      },
      listOutputs,
      async setOutput(id) {
        store.set({ outputId: id });
        await routeTo(playCtx, id);
      },
    },

    setMuted(muted) {
      store.set({ muted });
      // Tell Live the stream paused so it doesn't wait on silence for end-of-turn.
      if (muted && ready) session?.sendRealtimeInput({ audioStreamEnd: true });
    },
  };
}

async function pingServer(callId: string) {
  try {
    const res = await fetch(`/api/v1/calls/${callId}/ping`, { method: "POST" });
    return res.ok && ((await res.json()) as { status?: string }).status === "ended";
  } catch {
    return false;
  }
}

/** The backend bills from its own clock; keepalive lets this survive the person navigating away. */
interface CallUsage {
  prompt: Record<string, number>;
  response: Record<string, number>;
  cached: number;
  thoughts: number;
  reports: number;
}

function endOnServer(callId: string, captions: Caption[], usage?: CallUsage) {
  return fetch(`/api/v1/calls/${callId}/end`, {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      transcript: captions.map((c) => ({ who: c.who, text: c.text })),
      ...(usage?.reports ? { usage } : {}),
    }),
  }).catch(() => undefined);
}

/** Straight to the backend (the frontend's proxy can't take bodies this size). Best effort: if it fails, the live
 * captions stay as the transcript. */
function uploadRecording(url: string, wav: Blob) {
  return fetch(url, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav }).catch(() => undefined);
}

function bufferToBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function base64ToBuffer(b64: string) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
