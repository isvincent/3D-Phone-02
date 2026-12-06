// Tone.js 精密工程與互動合成音訊引擎
export class LabAudioEngine {
  constructor() {
    this.enabled = false;
    this.initialized = false;
    this.lastTickTime = 0;

    this.uiSynth = null;
    this.servoSynth = null;
    this.hapticSynth = null;
    this.airNoise = null;
    this.ambientLoop = null;
  }

  async init() {
    if (this.initialized) return;
    if (typeof window.Tone === 'undefined') return;

    await window.Tone.start();
    const Tone = window.Tone;

    // 1. 清脆光學介面與零件選取合成器
    this.uiSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.008, decay: 0.14, sustain: 0.02, release: 0.22 },
      volume: -10
    }).toDestination();

    // 2. 拆解平台步進伺服馬達滑音合成器
    this.servoSynth = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 3, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.04, decay: 0.35, sustain: 0.15, release: 0.3 },
      filterEnvelope: {
        attack: 0.05,
        decay: 0.3,
        sustain: 0.2,
        release: 0.3,
        baseFrequency: 180,
        octaves: 2.5
      },
      volume: -16
    }).toDestination();

    // 3. 線性震動馬達（Taptic Engine）真實低頻諧振合成器
    this.hapticSynth = new Tone.FMSynth({
      harmonicity: 1.5,
      modulationIndex: 4,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.005, decay: 0.12, sustain: 0.5, release: 0.08 },
      modulation: { type: 'sine' },
      volume: -6
    }).toDestination();

    // 4. 氣壓拆解微氣流聲
    const filter = new Tone.Filter(1200, 'bandpass').toDestination();
    this.airNoise = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.02, decay: 0.25, sustain: 0, release: 0.15 },
      volume: -20
    }).connect(filter);

    this.initialized = true;
  }

  async toggle() {
    if (!this.initialized) {
      await this.init();
    }
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.playCameraReset();
    }
    return this.enabled;
  }

  async ensureActive() {
    if (!this.initialized) {
      try {
        await this.init();
        this.enabled = true;
      } catch {
        // 等待使用者明確互動後再啟動
      }
    }
  }

  playLayerSelect(layerIndex = 0) {
    if (!this.enabled || !this.uiSynth) return;
    const scale = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6'];
    const note = scale[layerIndex % scale.length];
    const now = window.Tone.now();
    this.uiSynth.triggerAttackRelease(note, '16n', now);
    this.uiSynth.triggerAttackRelease('G4', '32n', now + 0.04);
  }

  playExplodeTransition(isExploding = true) {
    if (!this.enabled || !this.servoSynth || !this.airNoise) return;
    const now = window.Tone.now();
    this.airNoise.triggerAttackRelease('8n', now);
    if (isExploding) {
      this.servoSynth.triggerAttackRelease('C3', '0.45', now);
      this.servoSynth.frequency.rampTo('G3', 0.4, now);
    } else {
      this.servoSynth.triggerAttackRelease('G3', '0.45', now);
      this.servoSynth.frequency.rampTo('C3', 0.4, now);
    }
  }

  playSliderTick(percent = 50) {
    if (!this.enabled || !this.uiSynth) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTickTime < 55) return;
    this.lastTickTime = nowMs;
    const freq = 420 + percent * 4.5;
    this.uiSynth.triggerAttackRelease(freq, '64n');
  }

  playHapticPulse() {
    if (!this.enabled || !this.hapticSynth) return;
    const now = window.Tone.now();
    // 模擬智慧型手機 Taptic Engine 兩段式低頻線性震動回饋 (155Hz -> 175Hz)
    this.hapticSynth.triggerAttackRelease(155, '0.12', now);
    this.hapticSynth.triggerAttackRelease(175, '0.16', now + 0.16);
    this.hapticSynth.triggerAttackRelease(150, '0.22', now + 0.36);
  }

  playCharacterGreeting(roleKey = 'lead') {
    if (!this.enabled || !this.uiSynth) return;
    const now = window.Tone.now();
    const patterns = {
      'eng-lead': ['E5', 'G5', 'B5'],
      'eng-optics': ['D5', 'F#5', 'A5'],
      'eng-tech': ['C5', 'F5', 'G5'],
      'agv-bot': ['A4', 'E5', 'A5']
    };
    const notes = patterns[roleKey] || ['C5', 'E5', 'G5'];
    notes.forEach((n, idx) => {
      this.uiSynth.triggerAttackRelease(n, '32n', now + idx * 0.065);
    });
  }

  playCameraReset() {
    if (!this.enabled || !this.uiSynth) return;
    const now = window.Tone.now();
    this.uiSynth.triggerAttackRelease(['C4', 'G4', 'D5', 'E5'], '8n', now);
  }
}
