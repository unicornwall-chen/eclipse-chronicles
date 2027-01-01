/**
 * EclipseAudioManager — Unified Web Audio Framework for Eclipse Chronicles.
 *
 * Drop-in Asset Priority:
 *   1. Automatically checks ./assets/audio/bgm/<id>.ogg and ./assets/audio/sfx/<id>.ogg.
 *      As soon as the composer drops real .ogg files in those folders, they play automatically!
 *   2. While real files are not yet added, falls back to a warm JRPG Web Audio synthesizer
 *      (harp/flute/pad/organ/taiko loops & tactile UI/combat/skill SFX).
 */

const MIDI_TO_FREQ = (m) => 440 * Math.pow(2, (m - 69) / 12);

const SYNTH_TRACKS = {
  bgm_title_eclipse: {
    bpm: 88,
    leadWave: "triangle",
    bassWave: "sine",
    melody: [62, 65, 69, 72, 74, 72, 69, 65, 60, 64, 67, 72, 70, 69, 67, 64],
    bass:   [50, 50, 50, 50, 48, 48, 48, 48, 46, 46, 46, 46, 45, 45, 45, 45],
    arp:    [57, 62, 65, 62, 55, 60, 64, 60, 53, 58, 62, 58, 52, 57, 61, 57]
  },
  bgm_battle_skirmish: {
    bpm: 124,
    leadWave: "triangle",
    bassWave: "triangle",
    melody: [69, 72, 74, 76, 74, 72, 71, 69, 67, 71, 74, 76, 79, 76, 74, 71],
    bass:   [45, 45, 52, 45, 43, 43, 50, 43, 41, 41, 48, 41, 40, 40, 47, 40],
    arp:    [57, 60, 64, 60, 55, 59, 62, 59, 53, 57, 60, 57, 52, 56, 59, 56]
  },
  bgm_battle_bridge: {
    bpm: 136,
    leadWave: "sawtooth",
    bassWave: "triangle",
    melody: [62, 65, 69, 65, 70, 69, 67, 65, 64, 67, 72, 70, 69, 67, 65, 64],
    bass:   [38, 50, 38, 50, 34, 46, 34, 46, 36, 48, 36, 48, 33, 45, 33, 45],
    arp:    [50, 57, 62, 57, 46, 53, 58, 53, 48, 55, 60, 55, 45, 52, 57, 52]
  },
  bgm_boss_kelvin: {
    bpm: 146,
    leadWave: "sawtooth",
    bassWave: "sawtooth",
    melody: [64, 67, 71, 72, 71, 67, 66, 64, 63, 66, 71, 74, 72, 71, 67, 66],
    bass:   [40, 40, 47, 40, 36, 36, 43, 36, 35, 35, 42, 35, 38, 38, 45, 38],
    arp:    [52, 55, 59, 64, 48, 52, 55, 60, 47, 51, 54, 59, 50, 54, 57, 62]
  },
  bgm_victory_fanfare: {
    bpm: 118,
    leadWave: "triangle",
    bassWave: "sine",
    melody: [65, 69, 72, 77, 76, 72, 74, 77, 79, 77, 76, 74, 72, 74, 76, 77],
    bass:   [41, 48, 41, 48, 43, 50, 43, 50, 46, 53, 46, 53, 48, 55, 48, 41],
    arp:    [53, 57, 60, 65, 55, 59, 62, 67, 58, 62, 65, 70, 60, 64, 67, 72]
  },
  bgm_defeat_requiem: {
    bpm: 66,
    leadWave: "sine",
    bassWave: "sine",
    melody: [62, 60, 58, 57, 55, 57, 58, 55, 53, 55, 57, 53, 52, 50, 50, 50],
    bass:   [38, 38, 38, 38, 34, 34, 34, 34, 33, 33, 33, 33, 38, 38, 38, 38],
    arp:    [50, 53, 57, 53, 46, 50, 53, 50, 45, 48, 52, 48, 50, 53, 57, 50]
  }
};

export const BGM_CATALOG = [
  { id: "bgm_title_eclipse", name: "蝕光序曲（封面主題曲）" },
  { id: "bgm_battle_skirmish", name: "邊境哨站・序戰" },
  { id: "bgm_battle_bridge", name: "曙光橋的蝕影" },
  { id: "bgm_boss_kelvin", name: "黑曜騎士・宿命決戰" },
  { id: "bgm_victory_fanfare", name: "破曉凱歌（勝利）" },
  { id: "bgm_defeat_requiem", name: "黃昏安魂曲（敗北）" }
];

export class EclipseAudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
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
  }

  _applyGains() {
    const now = this.ctx ? this.ctx.currentTime : 0;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume * 0.85, now, 0.03);
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume * 0.34, now, 0.03);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.68, now, 0.03);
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
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.connect(this.masterGain);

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

    // Fallback to warm procedural JRPG soundtrack
    if (this.currentBgmId !== trackId || !this.ctx) return;
    const track = SYNTH_TRACKS[trackId] || SYNTH_TRACKS.bgm_battle_skirmish;
    this.bgmStep = 0;
    const stepMs = (60 / track.bpm) * 500; // Eighth-note pulse

    const tick = () => {
      if (!this.ctx || this.currentBgmId !== trackId) return;
      if (this.ctx.state === "running" && !this.muted) {
        const i = this.bgmStep % track.melody.length;
        const now = this.ctx.currentTime;
        const dur = stepMs / 1000;

        // Warm filtered lead
        this._synthNote(MIDI_TO_FREQ(track.melody[i]), now, dur * 0.85, track.leadWave, 0.24, 1500, this.bgmGain);
        // Gentle harp arpeggio
        this._synthNote(MIDI_TO_FREQ(track.arp[i]), now, dur * 0.55, "triangle", 0.14, 2400, this.bgmGain);
        // Bass anchor on downbeats
        if (i % 2 === 0) {
          this._synthNote(MIDI_TO_FREQ(track.bass[i]), now, dur * 1.7, track.bassWave, 0.28, 520, this.bgmGain);
        }
        // Soft orchestral pulse drum in battle tracks
        if (track.bpm >= 120 && (i % 4 === 0 || (track.bpm >= 140 && i % 4 === 2))) {
          this._synthKick(now, 0.22, this.bgmGain);
        }
      }
      this.bgmStep += 1;
    };

    tick();
    this.bgmTimer = setInterval(tick, stepMs);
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
      el.volume = 0.65;
      el.play().catch(() => {});
      return;
    }

    const now = this.ctx.currentTime;
    switch (sfxId) {
      case "ui_tap_tile":
        this._synthNote(580, now, 0.06, "triangle", 0.28, 2200, this.sfxGain, 760);
        break;
      case "ui_confirm":
        this._synthNote(523.25, now, 0.09, "triangle", 0.3, 2800, this.sfxGain);
        this._synthNote(783.99, now + 0.06, 0.14, "sine", 0.32, 3200, this.sfxGain);
        break;
      case "ui_cancel":
        this._synthNote(390, now, 0.09, "triangle", 0.25, 1400, this.sfxGain, 260);
        break;
      case "ui_equip_swap":
        this._synthNote(620, now, 0.07, "sawtooth", 0.18, 2600, this.sfxGain, 980);
        this._synthNote(880, now + 0.07, 0.12, "triangle", 0.25, 3000, this.sfxGain);
        break;
      case "ui_phase_player":
        [523.25, 659.25, 783.99].forEach((f, idx) => this._synthNote(f, now + idx * 0.07, 0.22, "triangle", 0.28, 2400, this.sfxGain));
        break;
      case "ui_phase_enemy":
        this._synthKick(now, 0.5, this.sfxGain);
        this._synthNote(146.8, now + 0.05, 0.35, "sawtooth", 0.26, 480, this.sfxGain, 110);
        break;
      case "combat_step":
        this._synthNote(160 + Math.random() * 40, now, 0.055, "triangle", 0.22, 650, this.sfxGain, 95);
        break;
      case "combat_hit_normal":
        this._synthNoise(now, 0.11, 0.38, 1200);
        this._synthKick(now, 0.42, this.sfxGain);
        break;
      case "combat_hit_crit":
        this._synthNoise(now, 0.16, 0.52, 2400);
        this._synthKick(now, 0.55, this.sfxGain);
        this._synthNote(1046.5, now + 0.02, 0.22, "sawtooth", 0.28, 3600, this.sfxGain, 1568);
        break;
      case "combat_unit_ko":
        this._synthNote(320, now, 0.42, "sawtooth", 0.25, 900, this.sfxGain, 85);
        break;
      case "skill_holy_slash":
      case "holy_slash":
        this._synthNoise(now, 0.14, 0.32, 3200);
        [659.25, 987.77, 1318.5].forEach((f, idx) => this._synthNote(f, now + idx * 0.04, 0.22, "triangle", 0.28, 4200, this.sfxGain));
        break;
      case "skill_radiant_pillar":
      case "radiant_pillar":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => this._synthNote(f, now + idx * 0.05, 0.45, "sine", 0.3, 4000, this.sfxGain));
        break;
      case "skill_shadow_step":
      case "shadow_slash":
        this._synthNoise(now, 0.16, 0.42, 1800);
        this._synthNote(480, now, 0.18, "sawtooth", 0.28, 1600, this.sfxGain, 140);
        break;
      case "skill_dark_nova":
      case "dark_nova":
        this._synthKick(now, 0.6, this.sfxGain);
        this._synthNoise(now + 0.04, 0.28, 0.45, 750);
        this._synthNote(180, now, 0.4, "sawtooth", 0.3, 620, this.sfxGain, 62);
        break;
      case "skill_starfall":
      case "starfall":
        [1174.6, 987.7, 783.9, 1318.5].forEach((f, idx) => this._synthNote(f, now + idx * 0.06, 0.24, "sine", 0.26, 4800, this.sfxGain));
        this._synthNoise(now + 0.18, 0.18, 0.3, 2800);
        break;
      case "skill_heal_aura":
      case "heal_aura":
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => this._synthNote(f, now + idx * 0.055, 0.26, "sine", 0.24, 3800, this.sfxGain));
        break;
      default:
        this._synthNote(520, now, 0.08, "triangle", 0.22, 1800, this.sfxGain);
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
    gain.gain.linearRampToValueAtTime(vol, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  _synthKick(start, vol, dest) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.14);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + 0.18);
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
