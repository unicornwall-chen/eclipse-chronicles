/**
 * EclipseAudioManager — Ryuichi Sakamoto Inspired Cinematic Web Audio Engine.
 *
 * Musical Direction (坂本龍一風格):
 *   - Procedural Stereo Concert-Hall Convolver Reverb + Subtle Stereo Delay send
 *   - Multi-harmonic Felt Piano (柔和毛氈鋼琴: warm fundamental + 2nd/3rd overtones + soft hammer felt filter)
 *   - Swelling Chamber Strings & Cello Pad (室內樂大提琴與弦樂長音鋪底)
 *   - Crystalline Celesta / Harmonic Bell overtones (高音水晶泛音)
 *   - Impressionist / Japanese modal harmonies (D Dorian / Pentatonic add9 / maj7#11 / sus2 with breathing "Ma" rests)
 *   - Drop-in .ogg support: still auto-plays ./assets/audio/bgm/<id>.ogg if real studio stems are added later.
 */

const MIDI_TO_FREQ = (m) => 440 * Math.pow(2, (m - 69) / 12);

export const BGM_CATALOG = [
  { id: "bgm_title_eclipse", name: "蝕光序曲・雙日之雨" },
  { id: "bgm_battle_skirmish", name: "邊境微光・初陣鋼琴" },
  { id: "bgm_battle_bridge", name: "曙光橋的黃昏弦鳴" },
  { id: "bgm_boss_kelvin", name: "黑曜導師・蒼穹悲歌" },
  { id: "bgm_ch02_bleached", name: "白化荒原・結晶詠嘆" },
  { id: "bgm_victory_fanfare", name: "雨後破曉・晨曦詩篇" },
  { id: "bgm_defeat_requiem", name: "白化寂靜・獨奏安魂" }
];

/**
 * 16-bar (32-step eighth/quarter breath) Sakamoto-inspired chamber compositions.
 * null = intentional breath / "Ma" (間 — silence letting reverb bloom).
 */
const CHAMBER_SCORES = {
  // Chapter 2 Bleached Wastes: sparse high-register crystalline felt piano + glass celesta + F Lydian / D Dorian strings
  bgm_ch02_bleached: {
    stepMs: 280,
    reverbWet: 0.56,
    percussion: "light",
    melody: [
      81, null, 83, null,  86, null, 84, 81,
      79, null, 76, null,  77, null, 79, null,
      81, null, 86, null,  88, 86,   83, null,
      81, 79,   76, null,  74, null, null, null,
    ],
    bells: [
      93, null, null, null, 95, null, null, null,
      91, null, null, null, 89, null, null, null,
      93, null, null, null, 98, null, null, null,
      95, null, null, null, 93, null, null, null,
    ],
    arp: [
      53, 60, 65, 69,  53, 60, 67, 69,
      55, 62, 67, 71,  55, 62, 69, 71,
      57, 64, 69, 72,  52, 59, 64, 67,
      50, 57, 62, 69,  50, 57, 64, null
    ],
    chords: {
      0:  [41, 53, 60, 67], // Fmaj9 (Lydian shimmer)
      8:  [43, 55, 62, 69], // G6/9
      16: [45, 57, 64, 71], // Am9
      24: [38, 50, 57, 64]  // Dm9
    }
  },

  // Inspired by Merry Christmas Mr. Lawrence & Energy Flow: D Dorian / Pentatonic add9 luminous piano + warm cello strings
  bgm_title_eclipse: {
    stepMs: 420,
    reverbWet: 0.52,
    percussion: false,
    // Poignant pentatonic-add9 melody with breathing rests
    melody: [
      74, null, 76, 79,   81, null, 79, 76,
      74, 72,   69, null, 72, null, 74, null,
      76, null, 79, 81,   86, null, 81, 79,
      76, 74,   72, null, 69, null, null, null
    ],
    // Sparkling high harmonic counter-notes (celesta / upper piano)
    bells: [
      86, null, null, null, null, null, 88, null,
      81, null, null, null, null, null, 86, null,
      88, null, null, null, 93, null, null, null,
      84, null, null, null, 81, null, null, null
    ],
    // Flowing felt-piano broken chords (Dm9 -> Bbmaj9 -> C6/9 -> Am11)
    arp: [
      62, 69, 64, 69,  65, 69, 64, 69,
      58, 65, 60, 69,  62, 65, 60, 69,
      60, 67, 62, 69,  64, 67, 62, 67,
      57, 64, 60, 67,  64, 67, 69, null
    ],
    // Lush chamber string chords triggered every 8 steps (slow swell)
    chords: {
      0:  [50, 57, 64, 69], // Dm9
      8:  [46, 53, 60, 65], // Bbmaj9
      16: [48, 55, 62, 67], // Csus2/6
      24: [45, 52, 60, 64]  // Am7
    }
  },

  // Inspired by "Rain" (The Last Emperor): driving minimal piano ostinato + sweeping emotional strings
  bgm_battle_skirmish: {
    stepMs: 255,
    reverbWet: 0.42,
    percussion: "light",
    melody: [
      76, null, 79, null,  81, 79, 76, null,
      74, null, 76, 79,    74, null, 72, null,
      76, null, 81, null,  83, 81, 79, 76,
      79, null, 76, 74,    76, null, null, null
    ],
    bells: [
      null, null, 88, null, null, null, null, null,
      null, null, 86, null, null, null, 84, null,
      null, null, 93, null, null, null, 91, null,
      null, null, 88, null, 86, null, null, null
    ],
    arp: [
      64, 67, 71, 67,  64, 67, 71, 67,
      62, 66, 69, 66,  62, 66, 69, 66,
      60, 64, 67, 64,  60, 64, 67, 64,
      59, 62, 66, 62,  64, 67, 71, 67
    ],
    chords: {
      0:  [52, 59, 67, 71], // Em7
      8:  [50, 57, 66, 69], // Dmaj7
      16: [48, 55, 64, 67], // Cmaj7
      24: [47, 54, 62, 66]  // Bm7
    }
  },

  // Dawn Bridge Dusk: urgent minimalist piano pulses + wide cinematic strings + muffled orchestral heartbeat
  bgm_battle_bridge: {
    stepMs: 235,
    reverbWet: 0.44,
    percussion: "bridge",
    melody: [
      74, null, 77, 79,   81, null, 77, null,
      76, null, 74, 72,   74, null, null, null,
      79, null, 81, 84,   86, null, 81, 79,
      77, 76,   74, 72,   74, null, null, null
    ],
    bells: [
      86, null, null, null, 89, null, null, null,
      88, null, null, null, 86, null, null, null,
      91, null, null, null, 93, null, null, null,
      89, null, null, null, 86, null, null, null
    ],
    arp: [
      50, 62, 65, 69,  50, 62, 65, 69,
      46, 58, 62, 65,  48, 60, 64, 67,
      43, 55, 62, 67,  45, 57, 64, 69,
      46, 58, 65, 69,  45, 57, 61, 67
    ],
    chords: {
      0:  [38, 50, 57, 65], // Dm
      8:  [46, 53, 62, 65], // Bbmaj7
      16: [43, 55, 62, 67], // Gm9
      24: [45, 52, 61, 69]  // A7sus
    }
  },

  // Boss Kelvin — Inspired by Bibo no Aozora: aching tragic piano & cello counterpoint, dramatic intensity
  bgm_boss_kelvin: {
    stepMs: 215,
    reverbWet: 0.48,
    percussion: "boss",
    melody: [
      76, null, 79, 83,   84, null, 83, 79,
      78, null, 79, 76,   75, null, 76, null,
      79, null, 83, 86,   88, null, 84, 83,
      81, 79,   78, 75,   76, null, null, null
    ],
    bells: [
      88, null, null, null, 91, null, null, null,
      90, null, null, null, 87, null, null, null,
      91, null, null, null, 96, null, null, null,
      93, null, 90, null,   88, null, null, null
    ],
    arp: [
      52, 64, 67, 71,  52, 64, 67, 71,
      48, 60, 64, 71,  47, 59, 63, 66,
      55, 67, 71, 74,  48, 60, 67, 72,
      45, 57, 64, 69,  47, 59, 63, 69
    ],
    chords: {
      0:  [40, 52, 59, 67], // Em
      8:  [48, 55, 64, 71], // Cmaj7
      16: [43, 55, 62, 71], // Gmaj7
      24: [47, 54, 63, 69]  // B7
    }
  },

  // Victory — Inspired by "Aqua": radiant warm major-9th felt piano & gentle sunlit strings
  bgm_victory_fanfare: {
    stepMs: 360,
    reverbWet: 0.54,
    percussion: false,
    melody: [
      77, null, 79, 81,   84, null, 81, 79,
      77, null, 76, 79,   77, null, null, null,
      81, null, 84, 86,   89, null, 86, 84,
      81, 79,   77, 79,   81, null, null, null
    ],
    bells: [
      89, null, null, null, 93, null, null, null,
      89, null, null, null, 88, null, null, null,
      93, null, null, null, 96, null, null, null,
      93, null, 89, null,   89, null, null, null
    ],
    arp: [
      53, 60, 65, 67,  69, 67, 65, 60,
      55, 62, 67, 69,  71, 69, 67, 62,
      58, 65, 69, 72,  74, 72, 69, 65,
      60, 64, 67, 72,  65, 69, 72, null
    ],
    chords: {
      0:  [41, 53, 60, 67], // Fadd9
      8:  [43, 55, 62, 69], // Gadd9
      16: [46, 58, 65, 72], // Bbmaj9
      24: [48, 55, 64, 72]  // Cadd9
    }
  },

  // Defeat — Fragile solo felt piano in vast concert hall reverb
  bgm_defeat_requiem: {
    stepMs: 560,
    reverbWet: 0.65,
    percussion: false,
    melody: [
      74, null, null, 72,   69, null, null, null,
      67, null, 69, null,   65, null, null, null,
      64, null, 65, null,   62, null, null, null,
      60, null, null, 57,   62, null, null, null
    ],
    bells: [
      86, null, null, null, null, null, null, null,
      null, null, null, null, 81, null, null, null,
      null, null, null, null, 77, null, null, null,
      null, null, null, null, 74, null, null, null
    ],
    arp: [
      50, null, 57, null,  62, null, null, null,
      46, null, 53, null,  58, null, null, null,
      45, null, 52, null,  57, null, null, null,
      50, null, 57, null,  62, null, null, null
    ],
    chords: {
      0:  [38, 50, 57, 62],
      16: [45, 52, 57, 64]
    }
  }
};

export class EclipseAudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.bgmDry = null;
    this.bgmWet = null;
    this.reverbNode = null;
    this.sfxGain = null;
    this.muted = false;
    this.unlocked = false;

    this.masterVolume = 0.85;
    this.bgmVolume = 0.75;
    this.sfxVolume = 0.85;

    this.currentBgmId = "";
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.fileAudioEl = null;
    this.fileAvailability = new Map();
    // Flip to true once real studio .ogg stems are placed in assets/audio/bgm & sfx
    this.useExternalAudioFiles = false;
  }

  _buildHallImpulse(ctx, seconds = 2.7, decay = 2.6) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * (i < rate * 0.02 ? i / (rate * 0.02) : 1.0);
        const white = (Math.random() * 2 - 1);
        // Gentle air absorption lowpass for warm Japanese concert hall tone
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env * 0.62;
      }
    }
    return impulse;
  }

  _applyGains() {
    const now = this.ctx ? this.ctx.currentTime : 0;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume * 0.92, now, 0.04);
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume * 0.78, now, 0.04);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.62, now, 0.03);
    }
    if (this.fileAudioEl) {
      this.fileAudioEl.muted = this.muted;
      this.fileAudioEl.volume = Math.max(0, Math.min(1, this.masterVolume * this.bgmVolume * 0.75));
    }
  }

  setMasterVolume(v) {
    this.masterVolume = Math.max(0, Math.min(1, Number(v)));
    this._applyGains();
  }

  setBgmVolume(v) {
    this.bgmVolume = Math.max(0, Math.min(1, Number(v)));
    this._applyGains();
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(v)));
    this._applyGains();
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    this._applyGains();
    return this.muted;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Master compressor for silky, zero-clipping orchestral dynamics
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.008;
      comp.release.value = 0.22;
      comp.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(comp);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.connect(this.masterGain);

      this.bgmDry = this.ctx.createGain();
      this.bgmDry.gain.value = 0.68;
      this.bgmDry.connect(this.bgmGain);

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this._buildHallImpulse(this.ctx, 2.7, 2.5);
      this.bgmWet = this.ctx.createGain();
      this.bgmWet.gain.value = 0.48;
      this.reverbNode.connect(this.bgmWet);
      this.bgmWet.connect(this.bgmGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this._applyGains();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (this.currentBgmId && !this.bgmTimer && !this.fileAudioEl) {
      this._startBgmInternal(this.currentBgmId);
    }
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  async _checkAssetExists(url) {
    if (!this.useExternalAudioFiles) return false;
    if (this.fileAvailability.has(url)) return this.fileAvailability.get(url);
    try {
      const res = await fetch(url, { method: "HEAD" });
      const ok = res.ok && (res.headers.get("content-type") || "").includes("audio");
      this.fileAvailability.set(url, ok);
      return ok;
    } catch {
      this.fileAvailability.set(url, false);
      return false;
    }
  }

  playBgm(trackId) {
    if (this.currentBgmId === trackId && (this.bgmTimer || this.fileAudioEl)) return;
    this.stopBgm();
    this.currentBgmId = trackId;
    if (!this.unlocked) return;
    this._startBgmInternal(trackId);
  }

  async _startBgmInternal(trackId) {
    const fileUrl = `./assets/audio/bgm/${trackId}.ogg`;
    if (await this._checkAssetExists(fileUrl)) {
      if (this.currentBgmId !== trackId) return;
      const el = new Audio(fileUrl);
      el.loop = trackId !== "bgm_defeat_requiem";
      el.volume = Math.max(0, Math.min(1, this.masterVolume * this.bgmVolume * 0.75));
      el.muted = this.muted;
      el.play().catch(() => {});
      this.fileAudioEl = el;
      return;
    }

    if (this.currentBgmId !== trackId || !this.ctx) return;
    const score = CHAMBER_SCORES[trackId] || CHAMBER_SCORES.bgm_title_eclipse;
    this.bgmStep = 0;

    if (this.bgmWet && this.ctx) {
      this.bgmWet.gain.setTargetAtTime(score.reverbWet ?? 0.48, this.ctx.currentTime, 0.15);
    }

    const tick = () => {
      if (!this.ctx || this.currentBgmId !== trackId) return;
      if (this.ctx.state === "running" && !this.muted) {
        const i = this.bgmStep % score.melody.length;
        // Subtle human rubato jitter (+/- 12ms) so piano phrasing breathes naturally
        const jitter = (Math.random() - 0.5) * 0.016;
        const now = this.ctx.currentTime + 0.02 + jitter;
        const stepSec = score.stepMs / 1000;

        // 1. Expressive Felt Piano Lead Melody
        const mel = score.melody[i];
        if (mel !== null && mel !== undefined) {
          const vel = (i % 4 === 0 ? 0.28 : 0.21) * (0.92 + Math.random() * 0.14);
          this._playFeltPiano(MIDI_TO_FREQ(mel), now, stepSec * 3.6, vel, 1.0);
        }

        // 2. Soft Felt Piano Inner Arpeggio
        const arp = score.arp[i];
        if (arp !== null && arp !== undefined) {
          const vel = (i % 4 === 0 ? 0.14 : 0.105) * (0.9 + Math.random() * 0.15);
          this._playFeltPiano(MIDI_TO_FREQ(arp), now, stepSec * 2.8, vel, 0.65);
        }

        // 3. Delicate High Harmonic Bell / Celesta resonance (Sakamoto sparkle)
        const bell = score.bells?.[i];
        if (bell !== null && bell !== undefined) {
          this._playCelestaHarmonic(MIDI_TO_FREQ(bell), now + 0.015, stepSec * 4.2, 0.075);
        }

        // 4. Lush Swelling Chamber Strings & Cello Pad
        const chord = score.chords?.[i];
        if (chord) {
          const padDur = stepSec * 8.6;
          chord.forEach((note, idx) => {
            const amp = idx === 0 ? 0.11 : 0.068;
            this._playChamberString(MIDI_TO_FREQ(note), now, padDur, amp);
          });
        }

        // 5. Restrained Orchestral Pulse Percussion (only in battle scenes)
        if (score.percussion === "light" && i % 8 === 0) {
          this._playSoftTimpani(now, 62, 0.16);
        } else if (score.percussion === "bridge" && (i % 8 === 0 || i % 8 === 6)) {
          this._playSoftTimpani(now, i % 8 === 0 ? 58 : 73, 0.22);
        } else if (score.percussion === "boss" && (i % 4 === 0 || i % 8 === 6)) {
          this._playSoftTimpani(now, i % 8 === 0 ? 55 : 68, i % 4 === 0 ? 0.26 : 0.17);
        }
      }
      this.bgmStep += 1;
    };

    tick();
    this.bgmTimer = setInterval(tick, score.stepMs);
  }

  /**
   * Felt Piano Voice (毛氈鋼琴):
   * Warm sine fundamental + softly detuned 2nd & 3rd partials + muffled felt lowpass envelope,
   * routed to both Dry & Stereo Concert Hall Reverb!
   */
  _playFeltPiano(freq, start, dur, vel = 0.24, brightness = 1.0) {
    const out = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    const startCut = Math.min(4200, freq * (3.6 * brightness + 1.2));
    const endCut = Math.max(380, freq * 1.45);
    filter.frequency.setValueAtTime(startCut, start);
    filter.frequency.exponentialRampToValueAtTime(endCut, start + dur * 0.72);
    filter.Q.value = 0.7;

    // Gentle felt hammer attack -> natural exponential piano sustain tail
    out.gain.setValueAtTime(0.0001, start);
    out.gain.linearRampToValueAtTime(vel, start + 0.018);
    out.gain.exponentialRampToValueAtTime(vel * 0.42, start + 0.24);
    out.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    // Partial 1: Fundamental warm sine/triangle blend
    const o1 = this.ctx.createOscillator();
    o1.type = "triangle";
    o1.frequency.setValueAtTime(freq, start);

    // Partial 2: Soft octave harmonic slightly detuned for organic acoustic richness
    const o2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    o2.type = "sine";
    o2.frequency.setValueAtTime(freq * 2.001, start);
    g2.gain.value = 0.28 * brightness;

    // Partial 3: Subtle 3rd harmonic shimmer that decays quickly
    const o3 = this.ctx.createOscillator();
    const g3 = this.ctx.createGain();
    o3.type = "sine";
    o3.frequency.setValueAtTime(freq * 2.998, start);
    g3.gain.setValueAtTime(0.11 * brightness, start);
    g3.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

    o1.connect(filter);
    o2.connect(g2); g2.connect(filter);
    o3.connect(g3); g3.connect(filter);

    filter.connect(out);
    out.connect(this.bgmDry);
    out.connect(this.reverbNode);

    const stopAt = start + dur + 0.05;
    o1.start(start); o1.stop(stopAt);
    o2.start(start); o2.stop(stopAt);
    o3.start(start); o3.stop(stopAt);
  }

  /**
   * Swelling Chamber String / Cello Voice:
   * Twin gently detuned sawtooth oscillators smoothed through a warm lowpass filter with slow bowed attack.
   */
  _playChamberString(freq, start, dur, amp = 0.08) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(1350, freq * 2.8), start);
    filter.frequency.linearRampToValueAtTime(Math.min(1650, freq * 3.4), start + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(Math.min(950, freq * 2.0), start + dur);
    filter.Q.value = 0.8;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp, start + Math.min(0.85, dur * 0.32));
    env.gain.setValueAtTime(amp * 0.9, start + dur * 0.68);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.type = "sawtooth";
    o2.type = "sawtooth";
    o1.frequency.setValueAtTime(freq * 0.997, start);
    o2.frequency.setValueAtTime(freq * 1.003, start);

    o1.connect(filter);
    o2.connect(filter);
    filter.connect(env);
    env.connect(this.bgmDry);
    env.connect(this.reverbNode);

    const stopAt = start + dur + 0.08;
    o1.start(start); o1.stop(stopAt);
    o2.start(start); o2.stop(stopAt);
  }

  /**
   * Crystalline High Celesta / Glass Harmonic Voice
   */
  _playCelestaHarmonic(freq, start, dur, amp = 0.07) {
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);

    osc.connect(env);
    env.connect(this.reverbNode);
    env.connect(this.bgmDry);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  /**
   * Warm Muffled Orchestral Timpani / Taiko Heartbeat
   */
  _playSoftTimpani(start, pitchHz = 60, amp = 0.22) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(pitchHz * 1.35, start);
    osc.frequency.exponentialRampToValueAtTime(pitchHz, start + 0.14);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(220, start);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.bgmDry);
    env.connect(this.reverbNode);
    osc.start(start);
    osc.stop(start + 0.46);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.fileAudioEl) {
      this.fileAudioEl.pause();
      this.fileAudioEl = null;
    }
  }

  async playSfx(sfxId) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return;

    const fileUrl = `./assets/audio/sfx/${sfxId}.ogg`;
    if (await this._checkAssetExists(fileUrl)) {
      const el = new Audio(fileUrl);
      el.volume = Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume * 0.85));
      el.play().catch(() => {});
      return;
    }

    const now = this.ctx.currentTime;
    switch (sfxId) {
      case "ui_tap_tile":
        // Soft crystalline glass chime
        this._synthNote(880, now, 0.09, "sine", 0.18, 2800, this.sfxGain, 1174.6);
        break;
      case "ui_confirm":
        // Warm piano-like fifth chime (D5 -> A5)
        this._synthNote(587.33, now, 0.16, "sine", 0.22, 2600, this.sfxGain);
        this._synthNote(880.0, now + 0.055, 0.24, "triangle", 0.22, 3200, this.sfxGain);
        break;
      case "ui_cancel":
        this._synthNote(440, now, 0.11, "sine", 0.18, 1400, this.sfxGain, 329.6);
        break;
      case "ui_equip_swap":
        this._synthNote(659.25, now, 0.09, "triangle", 0.18, 2600, this.sfxGain, 987.77);
        this._synthNote(1174.6, now + 0.06, 0.18, "sine", 0.2, 3400, this.sfxGain);
        break;
      case "ui_phase_player":
        [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) =>
          this._synthNote(f, now + idx * 0.065, 0.34, "sine", 0.22, 3200, this.sfxGain)
        );
        break;
      case "ui_phase_enemy":
        this._synthKick(now, 0.42, this.sfxGain);
        this._synthNote(146.8, now + 0.04, 0.38, "triangle", 0.24, 520, this.sfxGain, 110);
        break;
      case "combat_step":
        this._synthNote(155 + Math.random() * 35, now, 0.05, "triangle", 0.18, 520, this.sfxGain, 90);
        break;
      case "combat_hit_normal":
        this._synthNoise(now, 0.11, 0.34, 1200);
        this._synthKick(now, 0.4, this.sfxGain);
        break;
      case "combat_hit_crit":
        this._synthNoise(now, 0.16, 0.46, 2400);
        this._synthKick(now, 0.52, this.sfxGain);
        this._synthNote(1174.66, now + 0.02, 0.26, "triangle", 0.26, 3800, this.sfxGain, 1760);
        break;
      case "combat_unit_ko":
        this._synthNote(293.66, now, 0.46, "triangle", 0.24, 780, this.sfxGain, 82);
        break;
      case "skill_holy_slash":
      case "holy_slash":
        this._synthNoise(now, 0.13, 0.28, 3200);
        [587.33, 880.0, 1174.66].forEach((f, idx) =>
          this._synthNote(f, now + idx * 0.045, 0.28, "triangle", 0.24, 4200, this.sfxGain)
        );
        break;
      case "skill_radiant_pillar":
      case "radiant_pillar":
        [587.33, 739.99, 880.0, 1174.66, 1479.98].forEach((f, idx) =>
          this._synthNote(f, now + idx * 0.05, 0.48, "sine", 0.24, 4200, this.sfxGain)
        );
        break;
      case "skill_shadow_step":
      case "shadow_slash":
        this._synthNoise(now, 0.15, 0.38, 1700);
        this._synthNote(440, now, 0.2, "sawtooth", 0.22, 1300, this.sfxGain, 130);
        break;
      case "skill_dark_nova":
      case "dark_nova":
        this._synthKick(now, 0.55, this.sfxGain);
        this._synthNoise(now + 0.04, 0.28, 0.4, 720);
        this._synthNote(165, now, 0.42, "sawtooth", 0.25, 580, this.sfxGain, 58);
        break;
      case "skill_starfall":
      case "starfall":
        [1318.5, 1174.6, 880.0, 1479.9].forEach((f, idx) =>
          this._synthNote(f, now + idx * 0.065, 0.28, "sine", 0.22, 4800, this.sfxGain)
        );
        this._synthNoise(now + 0.18, 0.16, 0.26, 2600);
        break;
      case "skill_heal_aura":
      case "heal_aura":
        [587.33, 739.99, 880.0, 1174.66, 1318.5].forEach((f, idx) =>
          this._synthNote(f, now + idx * 0.06, 0.32, "sine", 0.22, 3800, this.sfxGain)
        );
        break;
      default:
        this._synthNote(587.33, now, 0.1, "sine", 0.18, 2200, this.sfxGain);
    }
  }

  _synthNote(freq, start, dur, type, vol, cutoff, dest, endFreq = null) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  _synthKick(start, vol, dest) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(132, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.15);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + 0.2);
  }

  _synthNoise(start, dur, vol, cutoff) {
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(cutoff, start);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(start);
  }
}
