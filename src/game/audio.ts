// Tiny WebAudio engine hum. No external assets, no network.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let osc: OscillatorNode | null = null;
let engineGain: GainNode | null = null;

export function ensureAudio(): void {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 52;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    osc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(master);
    osc.start();
  }
  if (ctx.state === "suspended") void ctx.resume();
}

export function setEngine(on: boolean, intensity: number, volume: number): void {
  ensureAudio();
  if (!ctx || !engineGain || !master || !osc) return;
  const amount = Math.max(0, Math.min(1, intensity));
  const target = on ? 0.05 + 0.12 * amount : 0;
  engineGain.gain.setTargetAtTime(target * Math.max(0, Math.min(1, volume)), ctx.currentTime, 0.08);
  osc.frequency.setTargetAtTime(42 + 58 * amount, ctx.currentTime, 0.15);
  void master;
}

export function setMasterVolume(volume: number): void {
  if (!ctx || !master) return;
  master.gain.setTargetAtTime(0.9 * Math.max(0, Math.min(1, volume)), ctx.currentTime, 0.05);
}

export function disposeAudio(): void {
  if (osc) {
    try {
      osc.stop();
    } catch {
      // noop
    }
  }
  osc = null;
  engineGain = null;
  master = null;
  if (ctx) {
    void ctx.close();
    ctx = null;
  }
}
