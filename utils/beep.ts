let ctx: AudioContext | null = null;

/** Dipanggil dari klik tombol, karena peramban melarang suara tanpa interaksi. */
export function unlockSound() {
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* perangkat tanpa audio */ }
}

export function beep(kind: "ok" | "warn" | "bad") {
  navigator.vibrate?.(kind === "ok" ? 60 : [80, 60, 80]);
  if (!ctx) return;
  const notes = { ok: [880, 1320], warn: [620, 620], bad: [240, 180] }[kind];
  notes.forEach((f, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + i * 0.12;
    o.type = kind === "bad" ? "square" : "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    o.connect(g).connect(ctx!.destination);
    o.start(t); o.stop(t + 0.12);
  });
}
