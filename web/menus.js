/**
 * web/menus.js — Animated Cover FX Canvas, Multi-Slot Save/Load Manager,
 * Live Graphics/Audio Settings Persistence, and Art Gallery catalog.
 */

export const SETTINGS_STORAGE_KEY = "eclipse_chronicles_settings_v2";
const LEGACY_SETTINGS_KEY = "eclipse_chronicles_settings_v1";
export const SAVES_STORAGE_KEY = "eclipse_chronicles_saves_v1";

export const DEFAULT_SETTINGS = {
  preset: "high",
  pixelRatio: 3.0,
  targetShortEdge: 1080,
  shadows: true,
  particles: true,
  shake: true,
  coverAnim: true,
  muted: false,
  masterVolume: 0.85,
  bgmVolume: 0.75,
  sfxVolume: 0.85
};

export const GFX_PRESETS = {
  low:    { pixelRatio: 2.0, targetShortEdge: 720,  shadows: false, particles: false, shake: true, coverAnim: false },
  medium: { pixelRatio: 2.5, targetShortEdge: 900,  shadows: true,  particles: true,  shake: true, coverAnim: true },
  high:   { pixelRatio: 3.0, targetShortEdge: 1080, shadows: true,  particles: true,  shake: true, coverAnim: true }
};

export const GALLERY_ITEMS = [
  {
    title: "蝕光紀元：聖影戰記・主視覺封面",
    desc: "雙日交蝕下的聖光與暗影世界觀概念主視覺",
    src: "./assets/ui/title_key_art.jpg",
    pixel: false
  },
  {
    title: "第一章角色設定集",
    desc: "萊恩、瑟拉菲娜、諾克斯、艾莉絲與黑曜騎士凱爾文美術設定",
    src: "./docs/concept_art/ch01_character_sheet.jpg",
    pixel: false
  },
  {
    title: "第一章三尺度地圖情緒板",
    desc: "小型哨站（白晝）、中型曙光橋（黃昏）、大型晨曦要塞（日蝕）光影規劃",
    src: "./docs/concept_art/ch01_maps_moodboard.jpg",
    pixel: false
  },
  {
    title: "招式動畫與特效分鏡圖",
    desc: "聖光斬、影步瞬殺、星辰隕落與光柱審判像素特效分鏡",
    src: "./docs/concept_art/ch01_vfx_storyboard.jpg",
    pixel: false
  },
  {
    title: "萊恩・艾爾文（聖殿騎士 / 晨曦聖堂騎士）",
    desc: "白銀聖約國東境守備騎士，手握聖銀長劍守護夥伴",
    src: "./assets/portraits/hero_paladin.png?v=hd2d3",
    pixel: true
  },
  {
    title: "瑟拉菲娜・路米娜（晨曦祭司 / 聖陽神諭者）",
    desc: "聖陽大教堂神諭祭司，背負調查白化荒漠真相的使命",
    src: "./assets/portraits/priestess_light.png?v=hd2d3",
    pixel: true
  },
  {
    title: "諾克斯（影刃刺客 / 蝕影幻刃）",
    desc: "脫離幽幕之都的暗影情報官，穿梭高低差如入無人之境",
    src: "./assets/portraits/shadow_blade.png?v=hd2d3",
    pixel: true
  },
  {
    title: "艾莉絲・維斯特（星詠魔導士 / 蒼穹大魔導）",
    desc: "觀星塔星辰學者，能召喚覆蓋廣域戰場的銀河星隕",
    src: "./assets/portraits/arcane_mage.png?v=hd2d3",
    pixel: true
  },
  {
    title: "加雷斯（龍槍衛士 / 蒼穹龍騎將）",
    desc: "蒼銀龍槍部隊指揮官，具備長距離突刺與破陣衝擊力",
    src: "./assets/portraits/dragon_lancer.png?v=hd2d3",
    pixel: true
  },
  {
    title: "莉亞（聖弓遊俠 / 疾風神射手）",
    desc: "佔領高地即可壓制全場的聖光長弓神射手",
    src: "./assets/portraits/holy_ranger.png?v=hd2d3",
    pixel: true
  },
  {
    title: "凱爾文（黑曜騎士・宿敵導師）",
    desc: "萊恩昔日的劍術恩師，身負三年前淨化令的悲劇真相",
    src: "./assets/portraits/dark_knight.png?v=hd2d3",
    pixel: true
  },
  {
    title: "第二章〈白化荒漠〉環境美術設定集",
    desc: "白銀結晶荒原、廢棄白化村落、結晶礦坑與觀星塔外圍遺跡概念情緒板",
    src: "./docs/concept_art/ch02_bleached_wastes_moodboard.jpg",
    pixel: false
  },
  {
    title: "瓦萊里烏斯（白銀審判官・第二章 Boss）",
    desc: "大審判長奧古斯都直屬的異端審判副官，手持白銀結晶戟執行純白淨化",
    src: "./assets/portraits/inquisitor_valerius.png",
    pixel: false
  }
];

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    // Migrate audio preferences from v1 while upgrading graphics cleanly to 1080p
    const legacy = localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (legacy) {
      const old = JSON.parse(legacy);
      return {
        ...DEFAULT_SETTINGS,
        muted: Boolean(old.muted),
        masterVolume: typeof old.masterVolume === "number" ? old.masterVolume : DEFAULT_SETTINGS.masterVolume,
        bgmVolume: typeof old.bgmVolume === "number" ? old.bgmVolume : DEFAULT_SETTINGS.bgmVolume,
        sfxVolume: typeof old.sfxVolume === "number" ? old.sfxVolume : DEFAULT_SETTINGS.sfxVolume
      };
    }
    return { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore private-mode storage quota errors
  }
}

export function loadAllSaves() {
  try {
    const raw = localStorage.getItem(SAVES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function writeSaveSlot(slotKey, snapshot) {
  const all = loadAllSaves();
  all[slotKey] = snapshot;
  try {
    localStorage.setItem(SAVES_STORAGE_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export function deleteSaveSlot(slotKey) {
  const all = loadAllSaves();
  delete all[slotKey];
  try {
    localStorage.setItem(SAVES_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore
  }
}

export function getLatestSaveEntry() {
  const all = loadAllSaves();
  let best = null;
  for (const [slotKey, snap] of Object.entries(all)) {
    if (!snap || !snap.savedAtMs) continue;
    if (!best || snap.savedAtMs > best.snapshot.savedAtMs) {
      best = { slotKey, snapshot: snap };
    }
  }
  return best;
}

export function formatSaveTime(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * TitleCoverFX — 1080p-capable 60fps Canvas overlay drawing solar god-rays, drifting golden embers,
 * violet eclipse motes, and shooting stars on the animated Title Cover.
 */
export class TitleCoverFX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.enabled = true;
    this.active = true;
    this.targetDpr = 3.0;
    this.w = 0;
    this.h = 0;
    this.motes = [];
    this.stars = [];
    this.shooters = [];
    this.time = 0;
    this._initParticles();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  setTargetDpr(dpr) {
    this.targetDpr = Math.max(1.0, Math.min(3.5, Number(dpr) || 3.0));
    this.resize();
  }

  resize() {
    if (!this.canvas) return;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    const minSide = Math.max(1, Math.min(this.w, this.h));
    const ratio1080 = 1080 / minSide;
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, ratio1080), this.targetDpr);
    this.canvas.width = Math.max(1, Math.floor(this.w * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.h * dpr));
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _initParticles() {
    this.motes = [];
    for (let i = 0; i < 54; i++) {
      const kind = i % 3 === 0 ? "violet" : i % 5 === 0 ? "cyan" : "gold";
      this.motes.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.4 + Math.random() * 2.8,
        vy: 0.018 + Math.random() * 0.045,
        swayAmp: 0.008 + Math.random() * 0.02,
        swayFreq: 0.7 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        kind
      });
    }
    this.stars = [];
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.55,
        r: 0.7 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2,
        speed: 1.4 + Math.random() * 2.4
      });
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled && this.ctx) {
      this.ctx.clearRect(0, 0, this.w, this.h);
    }
  }

  setActive(flag) {
    this.active = Boolean(flag);
  }

  update(dt) {
    if (!this.ctx || !this.active || !this.enabled) return;
    this.time += dt;
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);

    // 1. Subtle rotating celestial light beams from the eclipse crest
    ctx.save();
    ctx.translate(w * 0.5, h * 0.22);
    for (let i = 0; i < 4; i++) {
      const ang = -0.55 + i * 0.36 + Math.sin(this.time * 0.35 + i) * 0.08;
      ctx.save();
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.75);
      grad.addColorStop(0, i % 2 === 0 ? "rgba(255, 224, 128, 0.14)" : "rgba(186, 108, 255, 0.12)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(76, h * 0.75);
      ctx.lineTo(-76, h * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 2. Twinkling upper-sky stars
    for (const st of this.stars) {
      const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * st.speed + st.phase));
      ctx.fillStyle = `rgba(255, 248, 226, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Occasional shooting star
    if (Math.random() < dt * 0.35 && this.shooters.length < 2) {
      this.shooters.push({
        x: w * (0.15 + Math.random() * 0.7),
        y: h * (0.04 + Math.random() * 0.22),
        vx: (Math.random() < 0.5 ? 1 : -1) * (260 + Math.random() * 140),
        vy: 110 + Math.random() * 70,
        life: 0,
        maxLife: 0.65
      });
    }
    for (let i = this.shooters.length - 1; i >= 0; i--) {
      const sh = this.shooters[i];
      sh.life += dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      const p = sh.life / sh.maxLife;
      if (p >= 1) {
        this.shooters.splice(i, 1);
        continue;
      }
      const alpha = (1 - p) * 0.85;
      const grad = ctx.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 0.14, sh.y - sh.vy * 0.14);
      grad.addColorStop(0, `rgba(255, 244, 198, ${alpha.toFixed(2)})`);
      grad.addColorStop(1, "rgba(196, 120, 255, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y);
      ctx.lineTo(sh.x - sh.vx * 0.14, sh.y - sh.vy * 0.14);
      ctx.stroke();
    }

    // 4. Drifting golden solar embers & violet eclipse motes
    for (const m of this.motes) {
      m.y -= m.vy * dt;
      if (m.y < -0.05) {
        m.y = 1.05;
        m.x = Math.random();
      }
      const px = (m.x + Math.sin(this.time * m.swayFreq + m.phase) * m.swayAmp) * w;
      const py = m.y * h;
      const pulse = 0.45 + 0.55 * Math.sin(this.time * 2.4 + m.phase);
      const col = m.kind === "gold"
        ? `rgba(255, 224, 118, ${(pulse * 0.88).toFixed(2)})`
        : m.kind === "violet"
          ? `rgba(204, 120, 255, ${(pulse * 0.82).toFixed(2)})`
          : `rgba(130, 232, 255, ${(pulse * 0.78).toFixed(2)})`;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
