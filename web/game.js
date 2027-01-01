import * as THREE from "three";
import { EclipseAudioManager, BGM_CATALOG } from "./audio.js";
import { EclipseVFXEngine } from "./vfx.js";
import {
  TitleCoverFX, GFX_PRESETS, GALLERY_ITEMS,
  loadSettings, saveSettings, loadAllSaves, writeSaveSlot,
  deleteSaveSlot, getLatestSaveEntry, formatSaveTime
} from "./menus.js";

const TILE_SIZE = 1.0;
const ELEV_STEP = 0.45;

const TERRAIN_INFO = {
  grass: { name: "青翠草地", icon: "ico-grass", special: false, move_cost: 1, def: 0, evade: 0, passable: true, tex: "./assets/textures/tile_grass.png?v=px4", desc: "開闊平坦的戰場地形，行動消耗低，適合正面機動與繞背突襲。" },
  forest: { name: "幽密林地", icon: "ico-tree", special: true, move_cost: 2, def: 2, evade: 15, passable: true, tex: "./assets/textures/tile_forest.png?v=px4", desc: "林木掩護提供防禦 +2 與閃避 +15%，移動消耗 2，適合伏擊與防守。" },
  stone: { name: "石板大道", icon: "ico-stone", special: false, move_cost: 1, def: 1, evade: 0, passable: true, tex: "./assets/textures/tile_stone.png?v=px4", desc: "堅固石磚鋪設的大道，提供防禦 +1 且行軍順暢。" },
  ruins: { name: "古代遺跡", icon: "ico-ruin", special: true, move_cost: 1, def: 3, evade: 10, passable: true, regen: 0.08, tex: "./assets/textures/tile_ruins.png?v=px4", desc: "遠古聖約遺跡：防禦 +3、閃避 +10%，我方回合開始時回復 8% 最大生命。" },
  bridge: { name: "曙光石橋", icon: "ico-bridge", special: true, move_cost: 1, def: 0, evade: 0, passable: true, tex: "./assets/textures/tile_bridge.png?v=px4", desc: "跨越激流河道的咽喉要道，由重裝騎士守住橋頭可有效阻截敵軍。" },
  water: { name: "激流河道", icon: "ico-wave", special: true, move_cost: 99, def: 0, evade: 0, passable: false, tex: "./assets/textures/tile_water.png?v=px4", desc: "湍急深水無法步行通行，但遠程弓箭與星辰魔法可越河攻擊對岸！" },
  light_altar: { name: "聖光祭壇", icon: "ico-sun", special: true, move_cost: 1, def: 2, evade: 5, passable: true, light_boost: 0.2, tex: "./assets/textures/tile_light_altar.png?v=px4", desc: "聖陽索爾祝福之地：光屬性攻擊與技能傷害 +20%，並提供防禦 +2。" },
  dark_rift: { name: "蝕影裂隙", icon: "ico-moon", special: true, move_cost: 2, def: 1, evade: 5, passable: true, dark_boost: 0.2, tex: "./assets/textures/tile_dark_rift.png?v=px4", desc: "暗陽諾克圖斯魔力湧動之處：暗屬性技能傷害 +20%，防禦 +1。" },
  crystal_waste: { name: "白化結晶地", icon: "ico-star", special: true, move_cost: 2, def: 1, evade: 0, passable: true, light_boost: 0.15, tex: "./assets/textures/tile_crystal_waste.png?v=px4", desc: "過度聖光結晶化的蒼白荒原：光屬性攻擊與技能傷害 +15%、防禦 +1，移動消耗 2。" }
};

const PARTY_INVENTORY = [
  "dawn_blade", "obsidian_greatsword", "bleached_halberd", "radiant_staff", "night_daggers", "astral_codex",
  "wing_boots", "sun_crest", "eclipse_ring", "chronicle_mirror", "silver_plate", "inquisitor_mantle", "shadow_cloak", "star_robe"
];

const PARTY_ROSTER_DEFAULTS = [
  { unit_id: "hero_raien", name: "萊恩", class_id: "paladin", level: 1, exp: 0, equipment: { weapon: "dawn_blade", armor: "silver_plate", accessory: "sun_crest" } },
  { unit_id: "priestess_seraphina", name: "瑟拉菲娜", class_id: "priestess", level: 1, exp: 0, equipment: { weapon: "radiant_staff", armor: "star_robe", accessory: "sun_crest" } },
  { unit_id: "assassin_nox", name: "諾克斯", class_id: "shadow_blade", level: 2, exp: 0, equipment: { weapon: "night_daggers", armor: "shadow_cloak", accessory: "wing_boots" } },
  { unit_id: "mage_eris", name: "艾莉絲", class_id: "arcane_mage", level: 2, exp: 0, equipment: { weapon: "astral_codex", armor: "star_robe", accessory: "eclipse_ring" } },
  { unit_id: "lancer_gareth", name: "加雷斯", class_id: "dragon_lancer", level: 3, exp: 0, equipment: { weapon: "dawn_blade", armor: "silver_plate", accessory: "wing_boots" } },
  { unit_id: "ranger_lyra", name: "莉亞", class_id: "holy_ranger", level: 3, exp: 0, equipment: { weapon: "night_daggers", armor: "shadow_cloak", accessory: "sun_crest" } }
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const keyOf = (x, y) => `${x},${y}`;

class EclipseMobileGame {
  constructor() {
    this.audio = new EclipseAudioManager();
    this.vfx = null;
    this.titleFx = null;
    this.settings = loadSettings();
    this.titleMenuOpen = false;
    this.galleryIndex = 0;
    this.toastTimer = null;
    this.savedFog = null;

    this.shakeStrength = 0;
    this.stages = [];
    this.classes = {};
    this.skills = {};
    this.equipment = {};
    this.dialogueData = null;
    this.mapData = null;
    this.currentStageId = "ch00_border_skirmish";

    // Persistent Party Growth, Promotions & Camp Prep state across stages
    this.partyProgress = new Map();
    for (const def of PARTY_ROSTER_DEFAULTS) {
      this.partyProgress.set(def.unit_id, {
        unit_id: def.unit_id,
        name: def.name,
        class_id: def.class_id,
        level: def.level,
        exp: def.exp,
        equipment: { ...def.equipment }
      });
    }
    this.promotionSeals = 2;
    this.triggeredEvents = new Set();
    this.equipContext = null;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.texLoader = new THREE.TextureLoader();

    this.ambientLight = null;
    this.sunLight = null;
    this.rimLight = null;

    this.backdropGroup = new THREE.Group();
    this.worldGroup = new THREE.Group();
    this.pathPreviewGroup = new THREE.Group();
    this.aoePreviewGroup = new THREE.Group();
    this.cursorGroup = new THREE.Group();
    this.selectedRing = null;
    this.ambientParticles = null;

    this.camPivot = new THREE.Vector3(4, 1.0, 3);
    this.targetCamPivot = new THREE.Vector3(4, 1.0, 3);
    this.camYaw = -35 * (Math.PI / 180);
    this.targetCamYaw = -35 * (Math.PI / 180);
    this.camPitch = 40 * (Math.PI / 180);
    this.targetCamPitch = 40 * (Math.PI / 180);
    this.camDistance = 12.0;
    this.camDragMode = "pan"; // "pan" or "rotate"

    // Multi-touch pointer tracking
    this.activePointers = new Map(); // pointerId -> {x, y}
    this.tapStart = null;
    this.dragMoved = 0;
    this.wasMultiTouch = false;
    this.lastPinchDist = 0;
    this.lastPinchMid = null;

    this.tileMap = new Map();
    this.tileMeshes = [];
    this.waterMeshes = [];
    this.animatedProps = [];
    this.units = [];
    this.hoverHit = null;

    this.mode = "TITLE"; // TITLE, IDLE, MOVE, ATTACK, SKILL, BUSY
    this.selectedUnit = null;
    this.activeSkillId = "";
    this.reachableCache = null;
    this.targetTiles = new Set();
    this.pendingAction = null;

    this.turnNumber = 1;
    this.isPlayerPhase = true;
    this.battleEnded = false;

    this.dialogueQueue = [];
    this.dialogueIdx = 0;
    this.dialogueResolve = null;
    this.typewriterTimer = null;
    this.currentFullLine = "";
    this.isTyping = false;

    this.clock = new THREE.Clock();
    this.mapCache = new Map();
    this._frameCount = 0;
  }

  async init() {
    const [stagesJson, classes, skills, equipment, ch01Dialogue, ch02Dialogue] = await Promise.all([
      fetch("./data/stages.json").then((r) => r.json()),
      fetch("./data/classes.json").then((r) => r.json()),
      fetch("./data/skills.json").then((r) => r.json()),
      fetch("./data/equipment.json").then((r) => r.json()),
      fetch("./data/dialogue/ch01_scenes.json").then((r) => r.json()),
      fetch("./data/dialogue/ch02_scenes.json").then((r) => r.json()).catch(() => ({ scenes: {} }))
    ]);
    this.stages = stagesJson.stages || [];
    this.classes = classes;
    this.skills = skills;
    this.equipment = equipment;
    this.dialogueData = {
      ...ch01Dialogue,
      scenes: { ...(ch01Dialogue.scenes || {}), ...(ch02Dialogue.scenes || {}) }
    };

    // Preload all stage JSONs in parallel so switching chapters is instant & resilient
    await Promise.all(
      this.stages.map(async (st) => {
        try {
          const resp = await fetch(`./data/maps/${st.id}.json`);
          if (resp.ok) this.mapCache.set(st.id, await resp.json());
        } catch {
          // Will retry lazily if needed
        }
      })
    );

    // Preload narrator & Ch02 boss half-body busts for instant zero-flicker dialogue
    ["./assets/portraits/narrator_chronicle.jpg", "./assets/portraits/inquisitor_valerius.png"].forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    this.titleFx = new TitleCoverFX(document.getElementById("title-fx-canvas"));
    this.setupThree();
    this.renderStageSelectors();
    this.bindUI();
    this.bindTouchGestures();
    this.applySettings(false);
    this.refreshContinueButton();
    await this.loadStageDataOnly("ch01_dawn_bridge");
    this.applySettings(false);
    this.animate();
  }

  setupThree() {
    const container = document.getElementById("canvas-container");
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x110c20);
    this.scene.fog = new THREE.FogExp2(0x201733, 0.019);

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 140);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(this.computeRenderPixelRatio());
    this.renderer.shadowMap.enabled = Boolean(this.settings.shadows);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.ambientLight = new THREE.AmbientLight(0x948cb8, 1.05);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xffe0a3, 1.5);
    this.sunLight.position.set(-12, 20, 14);
    this.sunLight.castShadow = Boolean(this.settings.shadows);
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x9b52eb, 0.72);
    this.rimLight.position.set(18, 12, -10);
    this.scene.add(this.rimLight);

    this.scene.add(this.backdropGroup);
    this.scene.add(this.worldGroup);
    this.scene.add(this.pathPreviewGroup);
    this.scene.add(this.aoePreviewGroup);

    this.vfx = new EclipseVFXEngine(this.scene, this.texLoader, (amt) => {
      if (this.settings.shake) {
        this.shakeStrength = Math.max(this.shakeStrength, amt);
      }
    });

    // 3D Tap Cursor (glowing frame + bobbing downward arrow)
    const frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.1, TILE_SIZE * 0.98));
    const frameLine = new THREE.LineSegments(frameGeo, new THREE.LineBasicMaterial({ color: 0xffe966 }));
    frameLine.position.y = 0.05;
    this.cursorGroup.add(frameLine);

    const cursorFill = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92),
      new THREE.MeshBasicMaterial({ color: 0xffe45e, transparent: true, opacity: 0.32, depthWrite: false })
    );
    cursorFill.rotation.x = -Math.PI / 2;
    cursorFill.position.y = 0.038;
    this.cursorGroup.add(cursorFill);

    const pointerCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.34, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe966 })
    );
    pointerCone.rotation.x = Math.PI;
    pointerCone.position.y = 1.78;
    pointerCone.name = "pointerCone";
    this.cursorGroup.add(pointerCone);
    this.cursorGroup.visible = false;
    this.scene.add(this.cursorGroup);

    // Active Selected Unit Ring
    this.selectedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.058, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe966 })
    );
    this.selectedRing.rotation.x = Math.PI / 2;
    this.selectedRing.visible = false;
    this.scene.add(this.selectedRing);

    window.addEventListener("resize", () => {
      const effDpr = this.computeRenderPixelRatio();
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(effDpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      if (this.titleFx) this.titleFx.setTargetDpr(effDpr);
      this.syncGraphicsUI();
    });
  }

  renderStageSelectors() {
    const cardsRoot = document.getElementById("stage-cards");
    cardsRoot.innerHTML = "";

    for (const st of this.stages) {
      const card = document.createElement("button");
      card.className = "stage-card";
      card.innerHTML = `
        <span class="stage-card-size">${st.size_label}</span>
        <div class="stage-card-title">${st.title}</div>
        <div class="stage-card-party">${st.party_label}</div>
        <div class="stage-card-desc">${st.description}</div>
      `;
      card.onclick = () => this.startStage(st.id);
      cardsRoot.appendChild(card);
    }
  }

  async loadStageDataOnly(stageId) {
    this.currentStageId = stageId;
    if (this.mapCache.has(stageId)) {
      this.mapData = this.mapCache.get(stageId);
    } else {
      const resp = await fetch(`./data/maps/${stageId}.json`);
      if (!resp.ok) throw new Error(`Map load failed (${resp.status}): ${stageId}`);
      this.mapData = await resp.json();
      this.mapCache.set(stageId, this.mapData);
    }
    this.clearWorld();
    this.buildMap();
    this.spawnUnits();
    this.resetCameraForMap();
  }

  clearWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    while (this.backdropGroup.children.length > 0) {
      this.backdropGroup.remove(this.backdropGroup.children[0]);
    }
    this.ambientParticles = null;
    this.clearPathPreview();
    this.clearAoePreview();
    this.clearPendingAction();
    this.tileMap.clear();
    this.tileMeshes = [];
    this.waterMeshes = [];
    this.animatedProps = [];
    this.units = [];
    this.selectedUnit = null;
    this.selectedRing.visible = false;
    this.cursorGroup.visible = false;
  }

  resetCameraForMap() {
    const w = this.mapData.width;
    const h = this.mapData.height;
    this.targetCamPivot.set((w - 1) * 0.5, 1.0, (h - 1) * 0.5);
    this.camPivot.copy(this.targetCamPivot);
    this.targetCamYaw = -35 * (Math.PI / 180);
    this.camYaw = this.targetCamYaw;
    const portraitBoost = window.innerHeight > window.innerWidth ? 1.28 : 1.0;
    this.camDistance = Math.max(10.5, Math.min(22.0, Math.max(w, h) * 0.95 * portraitBoost));
    this.updateCamera();
  }

  updateCamera() {
    const offset = new THREE.Vector3(
      Math.sin(this.camYaw) * Math.cos(this.camPitch),
      Math.sin(this.camPitch),
      Math.cos(this.camYaw) * Math.cos(this.camPitch)
    ).multiplyScalar(this.camDistance);
    const sx = this.shakeStrength > 0.005 ? (Math.random() - 0.5) * this.shakeStrength : 0;
    const sy = this.shakeStrength > 0.005 ? (Math.random() - 0.5) * this.shakeStrength : 0;
    this.camera.position.copy(this.camPivot).add(offset);
    this.camera.position.x += sx;
    this.camera.position.y += sy;
    this.camera.lookAt(this.camPivot);
  }

  loadPixelTex(url) {
    const tex = this.texLoader.load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  buildAtmosphereAndBackdrop() {
    const weather = this.mapData.weather || "dusk";
    const cx = (this.mapData.width - 1) * 0.5;
    const cz = (this.mapData.height - 1) * 0.5;

    // 1. Dynamic Stage Lighting & Fog
    if (weather === "day") {
      this.scene.fog = new THREE.FogExp2(0x88b09c, 0.011);
      this.ambientLight.color.setHex(0xd4e2c8);
      this.ambientLight.intensity = 1.15;
      this.sunLight.color.setHex(0xfff0be);
      this.sunLight.intensity = 1.7;
      this.rimLight.color.setHex(0x78c2ff);
      this.rimLight.intensity = 0.55;
    } else if (weather === "bleached") {
      // Chapter 2 Bleached Wastes: blinding pale alabaster-ivory sunlight + cold crystalline atmosphere
      this.scene.fog = new THREE.FogExp2(0xdcd4c0, 0.011);
      this.ambientLight.color.setHex(0xe8e0d0);
      this.ambientLight.intensity = 1.24;
      this.sunLight.color.setHex(0xfff7dc);
      this.sunLight.intensity = 1.82;
      this.rimLight.color.setHex(0xa8c8ff);
      this.rimLight.intensity = 0.65;
    } else if (weather === "eclipse") {
      this.scene.fog = new THREE.FogExp2(0x1b102d, 0.016);
      this.ambientLight.color.setHex(0x7b6aa0);
      this.ambientLight.intensity = 0.95;
      this.sunLight.color.setHex(0xffd27a);
      this.sunLight.intensity = 1.3;
      this.rimLight.color.setHex(0xb848ff);
      this.rimLight.intensity = 1.05;
    } else {
      // dusk (Dawn Bridge)
      this.scene.fog = new THREE.FogExp2(0x2a1d3e, 0.015);
      this.ambientLight.color.setHex(0xa892be);
      this.ambientLight.intensity = 1.02;
      this.sunLight.color.setHex(0xffba70);
      this.sunLight.intensity = 1.55;
      this.rimLight.color.setHex(0x9b46e8);
      this.rimLight.intensity = 0.85;
    }

    // 2. Hand-Painted High-Res Gradient Sky Dome (1024x512 for 1080p clarity)
    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 1024;
    skyCanvas.height = 512;
    const sctx = skyCanvas.getContext("2d");
    const grad = sctx.createLinearGradient(0, 0, 0, 512);
    if (weather === "day") {
      grad.addColorStop(0.0, "#3b76b8");
      grad.addColorStop(0.45, "#8ec5d6");
      grad.addColorStop(0.75, "#f7e5b4");
      grad.addColorStop(1.0, "#608866");
    } else if (weather === "bleached") {
      grad.addColorStop(0.0, "#3d4a6e");
      grad.addColorStop(0.36, "#9c9bb0");
      grad.addColorStop(0.68, "#ebe2cb");
      grad.addColorStop(0.88, "#fff8e4");
      grad.addColorStop(1.0, "#c8bea8");
    } else if (weather === "eclipse") {
      grad.addColorStop(0.0, "#0b0618");
      grad.addColorStop(0.45, "#23123d");
      grad.addColorStop(0.74, "#4a205c");
      grad.addColorStop(1.0, "#180d26");
    } else {
      grad.addColorStop(0.0, "#1c1738");
      grad.addColorStop(0.42, "#54346b");
      grad.addColorStop(0.68, "#d47c52");
      grad.addColorStop(0.84, "#f4b978");
      grad.addColorStop(1.0, "#241936");
    }
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 1024, 512);

    // Subtle stars on dusk, eclipse & high bleached skies
    if (weather !== "day") {
      sctx.fillStyle = weather === "bleached" ? "rgba(255, 252, 238, 0.55)" : "rgba(255, 248, 220, 0.78)";
      for (let i = 0; i < 140; i++) {
        const sx = (i * 137) % 1024;
        const sy = (i * 67) % 210;
        const r = (i % 3 === 0) ? 2.1 : 1.3;
        sctx.beginPath();
        sctx.arc(sx, sy, r, 0, Math.PI * 2);
        sctx.fill();
      }
    }
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(62, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    skyDome.position.set(cx, 0, cz);
    this.backdropGroup.add(skyDome);

    // 3. Dramatic 3D Solar Eclipse Halo / Bleached White Sun / Dusk Sun
    if (weather === "eclipse") {
      const eclipseGrp = new THREE.Group();
      eclipseGrp.position.set(cx + 12, 19, cz - 26);
      const corona = new THREE.Mesh(
        new THREE.RingGeometry(2.65, 3.65, 40),
        new THREE.MeshBasicMaterial({ color: 0xffd564, side: THREE.DoubleSide, transparent: true, opacity: 0.92, fog: false })
      );
      const outerGlow = new THREE.Mesh(
        new THREE.RingGeometry(3.4, 5.4, 40),
        new THREE.MeshBasicMaterial({ color: 0xb84dff, side: THREE.DoubleSide, transparent: true, opacity: 0.35, fog: false })
      );
      const darkSun = new THREE.Mesh(
        new THREE.CircleGeometry(2.68, 40),
        new THREE.MeshBasicMaterial({ color: 0x090512, side: THREE.DoubleSide, fog: false })
      );
      eclipseGrp.add(outerGlow, corona, darkSun);
      eclipseGrp.lookAt(cx, 2, cz);
      this.backdropGroup.add(eclipseGrp);
    } else if (weather === "bleached") {
      const bleachedSun = new THREE.Group();
      bleachedSun.position.set(cx + 14, 18, cz - 26);
      const core = new THREE.Mesh(
        new THREE.CircleGeometry(3.1, 36),
        new THREE.MeshBasicMaterial({ color: 0xfffdf2, side: THREE.DoubleSide, fog: false })
      );
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(3.1, 5.8, 36),
        new THREE.MeshBasicMaterial({ color: 0xffe8a6, side: THREE.DoubleSide, transparent: true, opacity: 0.42, fog: false })
      );
      bleachedSun.add(halo, core);
      bleachedSun.lookAt(cx, 2, cz);
      this.backdropGroup.add(bleachedSun);
    } else if (weather === "dusk") {
      const duskSun = new THREE.Mesh(
        new THREE.CircleGeometry(3.2, 32),
        new THREE.MeshBasicMaterial({ color: 0xffcf7a, transparent: true, opacity: 0.78, fog: false })
      );
      duskSun.position.set(cx - 24, 12, cz - 22);
      duskSun.lookAt(cx, 2, cz);
      this.backdropGroup.add(duskSun);
    }

    // 4. Misty Surrounding Valley Floor + Layered Atmospheric Mountain Ring (HD-2D Diorama Horizon)
    const valleyCanvas = document.createElement("canvas");
    valleyCanvas.width = 512;
    valleyCanvas.height = 512;
    const vctx = valleyCanvas.getContext("2d");
    const vGrad = vctx.createRadialGradient(256, 256, 24, 256, 256, 256);
    if (weather === "day") {
      vGrad.addColorStop(0.0, "#46755e");
      vGrad.addColorStop(0.55, "#315948");
      vGrad.addColorStop(1.0, "#1c3832");
    } else if (weather === "bleached") {
      vGrad.addColorStop(0.0, "#cfc5b2");
      vGrad.addColorStop(0.55, "#a69e90");
      vGrad.addColorStop(1.0, "#706b66");
    } else if (weather === "eclipse") {
      vGrad.addColorStop(0.0, "#231438");
      vGrad.addColorStop(0.55, "#150b24");
      vGrad.addColorStop(1.0, "#0a0514");
    } else {
      vGrad.addColorStop(0.0, "#2b3856");
      vGrad.addColorStop(0.55, "#1e2640");
      vGrad.addColorStop(1.0, "#121528");
    }
    vctx.fillStyle = vGrad;
    vctx.fillRect(0, 0, 512, 512);
    // Subtle concentric mist/water contour rings
    vctx.strokeStyle = weather === "bleached" ? "rgba(255,248,224,0.14)" : weather === "day" ? "rgba(180,230,205,0.08)" : "rgba(210,180,255,0.07)";
    vctx.lineWidth = 3;
    for (let r = 46; r <= 240; r += 34) {
      vctx.beginPath();
      vctx.arc(256, 256, r, 0, Math.PI * 2);
      vctx.stroke();
    }
    const valleyTex = new THREE.CanvasTexture(valleyCanvas);
    valleyTex.colorSpace = THREE.SRGBColorSpace;
    const basePlane = new THREE.Mesh(
      new THREE.CircleGeometry(58, 36),
      new THREE.MeshStandardMaterial({ map: valleyTex, roughness: 0.92 })
    );
    basePlane.rotation.x = -Math.PI / 2;
    basePlane.position.set(cx, -0.34, cz);
    basePlane.receiveShadow = true;
    this.backdropGroup.add(basePlane);

    // Distant sculpted low-poly mountain silhouettes & misty foothills around the island
    const mtnColorFar = weather === "day" ? 0x3b6358 : weather === "bleached" ? 0xb4ab9b : weather === "eclipse" ? 0x1c1130 : 0x2a2444;
    const mtnColorNear = weather === "day" ? 0x2d5044 : weather === "bleached" ? 0x9c9284 : weather === "eclipse" ? 0x281742 : 0x37284f;
    const mtnMatFar = new THREE.MeshStandardMaterial({ color: mtnColorFar, roughness: 0.96, flatShading: true });
    const mtnMatNear = new THREE.MeshStandardMaterial({ color: mtnColorNear, roughness: 0.94, flatShading: true });
    const ringRadius = Math.max(this.mapData.width, this.mapData.height) * 0.72 + 12;
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (i % 2) * 0.14;
      const dist = ringRadius + (i % 3) * 4.5;
      const h = 4.2 + ((i * 7) % 5) * 1.45;
      const rad = 3.2 + (i % 3) * 1.4;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 5 + (i % 3)), i % 2 === 0 ? mtnMatFar : mtnMatNear);
      peak.position.set(cx + Math.cos(ang) * dist, h * 0.5 - 0.6, cz + Math.sin(ang) * dist);
      peak.rotation.y = i * 0.9;
      this.backdropGroup.add(peak);
    }

    // 5. Soft Luminous Bokeh Atmospheric Fireflies / Crystalline Dust Motes
    const moteCanvas = document.createElement("canvas");
    moteCanvas.width = 32;
    moteCanvas.height = 32;
    const mctx = moteCanvas.getContext("2d");
    const mGrad = mctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    mGrad.addColorStop(0.0, "rgba(255,255,255,1)");
    mGrad.addColorStop(0.4, "rgba(255,255,255,0.65)");
    mGrad.addColorStop(1.0, "rgba(255,255,255,0)");
    mctx.fillStyle = mGrad;
    mctx.fillRect(0, 0, 32, 32);
    const moteTex = new THREE.CanvasTexture(moteCanvas);

    const pCount = 85;
    const positions = new Float32Array(pCount * 3);
    const colors = new Float32Array(pCount * 3);
    const cGold = new THREE.Color(0xffe694);
    const cViolet = new THREE.Color(0xd07cff);
    const cMint = new THREE.Color(0xd8ffd2);
    const cIvory = new THREE.Color(0xfffdf0);
    for (let i = 0; i < pCount; i++) {
      positions[i * 3] = cx + (Math.random() - 0.5) * (this.mapData.width + 8);
      positions[i * 3 + 1] = 0.5 + Math.random() * 5.2;
      positions[i * 3 + 2] = cz + (Math.random() - 0.5) * (this.mapData.height + 8);
      const col = weather === "bleached" ? (i % 2 ? cIvory : cGold)
                : weather === "day" ? (i % 2 ? cGold : cMint)
                : (i % 2 ? cGold : cViolet);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.24,
      map: moteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.ambientParticles = new THREE.Points(pGeo, pMat);
    this.ambientParticles.visible = Boolean(this.settings.particles);
    this.backdropGroup.add(this.ambientParticles);
    this.savedFog = this.scene.fog;
    if (!this.settings.particles) this.scene.fog = null;
  }

  buildMap() {
    this.buildAtmosphereAndBackdrop();
    const { width, height, terrain_legend, terrain_rows, elevation_rows } = this.mapData;
    const matCache = new Map();
    const isFortress = this.mapData.weather === "eclipse";
    const isBleached = this.mapData.weather === "bleached";
    const cliffUrl = isBleached
      ? "./assets/textures/tile_bleached_cliff.png?v=px4"
      : isFortress
      ? "./assets/textures/tile_fortress_wall.png?v=px4"
      : "./assets/textures/tile_cliff.png?v=px4";
    const cliffTex = this.loadPixelTex(cliffUrl);
    const cliffMat = new THREE.MeshStandardMaterial({ map: cliffTex, roughness: 0.92 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isBleached ? 0xd8cdb8 : isFortress ? 0x5c5374 : 0x597351,
      roughness: 0.88
    });

    const getTopMat = (tType) => {
      if (matCache.has(tType)) return matCache.get(tType);
      const info = TERRAIN_INFO[tType] || TERRAIN_INFO.grass;
      const tex = this.loadPixelTex(info.tex);
      const isWater = tType === "water";
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: isWater ? 0.16 : tType === "crystal_waste" ? 0.42 : 0.84,
        metalness: isWater ? 0.25 : tType === "crystal_waste" ? 0.18 : 0.04,
        transparent: isWater,
        opacity: isWater ? 0.86 : 1.0,
        emissive: tType === "light_altar" ? new THREE.Color(0x8c6818) :
                  tType === "crystal_waste" ? new THREE.Color(0x4a3d20) :
                  tType === "dark_rift" ? new THREE.Color(0x5c1488) :
                  isWater ? new THREE.Color(0x0f3b5c) : new THREE.Color(0x000000),
        emissiveIntensity: tType === "crystal_waste" ? 0.45 : 0.95
      });
      matCache.set(tType, mat);
      return mat;
    };

    for (let y = 0; y < height; y++) {
      const rowStr = terrain_rows[y];
      const elevRow = elevation_rows[y];
      for (let x = 0; x < width; x++) {
        const ch = rowStr[x];
        const terrain = terrain_legend[ch] || "grass";
        const elev = elevRow[x];
        const isWater = terrain === "water";
        const topY = isWater ? 0.22 : elev * ELEV_STEP + 0.45;
        const blockH = Math.max(0.35, topY + 0.6);

        const geo = new THREE.BoxGeometry(TILE_SIZE * 0.992, blockH, TILE_SIZE * 0.992);
        const topMat = getTopMat(terrain);
        const mats = [cliffMat, cliffMat, topMat, cliffMat, cliffMat, cliffMat];
        const mesh = new THREE.Mesh(geo, mats);
        mesh.position.set(x * TILE_SIZE, topY - blockH * 0.5, y * TILE_SIZE);
        mesh.receiveShadow = true;
        mesh.castShadow = !isWater;
        mesh.userData = { gx: x, gy: y };
        this.worldGroup.add(mesh);
        this.tileMeshes.push(mesh);
        if (isWater) this.waterMeshes.push(mesh);

        // Subtle beveled top-edge moss/stone trim on elevated cliffs for crisp HD-2D diorama relief
        if (!isWater && elev >= 2 && (terrain === "grass" || terrain === "forest" || terrain === "ruins" || terrain === "stone")) {
          const lip = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 1.015, 0.055, TILE_SIZE * 1.015), trimMat);
          lip.position.set(x * TILE_SIZE, topY - 0.025, y * TILE_SIZE);
          lip.receiveShadow = true;
          this.worldGroup.add(lip);
        }

        // High-visibility tile highlight
        const hiGroup = new THREE.Group();
        hiGroup.position.set(x * TILE_SIZE, topY + 0.028, y * TILE_SIZE);
        const hiMat = new THREE.MeshBasicMaterial({ color: 0x2ea3ff, transparent: true, opacity: 0.46, depthWrite: false });
        const hiQuad = new THREE.Mesh(new THREE.PlaneGeometry(TILE_SIZE * 0.9, TILE_SIZE * 0.9), hiMat);
        hiQuad.rotation.x = -Math.PI / 2;
        hiGroup.add(hiQuad);

        const borderMat = new THREE.LineBasicMaterial({ color: 0x99e0ff });
        const borderEdges = new THREE.EdgesGeometry(new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92));
        const borderLine = new THREE.LineSegments(borderEdges, borderMat);
        borderLine.rotation.x = -Math.PI / 2;
        borderLine.position.y = 0.005;
        hiGroup.add(borderLine);

        hiGroup.visible = false;
        this.worldGroup.add(hiGroup);

        const worldPos = new THREE.Vector3(x * TILE_SIZE, topY, y * TILE_SIZE);
        this.spawnProp(terrain, worldPos, x, y);
        this.tileMap.set(keyOf(x, y), { x, y, terrain, elevation: elev, worldPos, hiGroup, hiMat, borderMat });
      }
    }
  }

  spawnProp(terrain, pos, gx, gy) {
    const seed = (gx * 37 + gy * 17) % 100;
    const addContactShadow = (x, y, z, r = 0.28) => {
      const sh = new THREE.Mesh(
        new THREE.CircleGeometry(r, 12),
        new THREE.MeshBasicMaterial({ color: 0x050810, transparent: true, opacity: 0.34, depthWrite: false })
      );
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(x, y + 0.012, z);
      this.worldGroup.add(sh);
    };

    if (terrain === "forest") {
      // Sculpted 3D Multi-Tiered HD-2D Conifer Pine Tree (replaces flat cartoon sprite!)
      const ox = (seed % 2 === 0 ? 0.28 : -0.26);
      const oz = -0.28;
      const treeGrp = new THREE.Group();
      treeGrp.position.set(pos.x + ox, pos.y, pos.z + oz);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.085, 0.34, 6),
        new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.92 })
      );
      trunk.position.y = 0.17;
      trunk.castShadow = true;
      treeGrp.add(trunk);

      const leafColors = [0x1f4f38, 0x2b6948, 0x3f8556];
      const tiers = [
        { r: 0.32, h: 0.42, y: 0.42 },
        { r: 0.25, h: 0.38, y: 0.68 },
        { r: 0.17, h: 0.32, y: 0.91 }
      ];
      tiers.forEach((t, idx) => {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(t.r, t.h, 7),
          new THREE.MeshStandardMaterial({ color: leafColors[idx], roughness: 0.85, flatShading: true })
        );
        cone.position.y = t.y;
        cone.rotation.y = idx * 0.6 + seed * 0.05;
        cone.castShadow = true;
        cone.receiveShadow = true;
        treeGrp.add(cone);
      });
      const scale = 0.92 + (seed % 20) * 0.012;
      treeGrp.scale.setScalar(scale);
      this.worldGroup.add(treeGrp);
      addContactShadow(pos.x + ox, pos.y, pos.z + oz, 0.30 * scale);
    } else if (terrain === "ruins" && (gx + gy) % 2 === 0) {
      // Sculpted Fluted Ancient Marble Ruin Column + Pedestal
      const ox = -0.32, oz = -0.32;
      const colGrp = new THREE.Group();
      colGrp.position.set(pos.x + ox, pos.y, pos.z + oz);
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a6, roughness: 0.88, flatShading: true });
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x4b744d, roughness: 0.9 });

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.28), stoneMat);
      base.position.y = 0.05;
      const shaftH = 0.52 + (seed % 3) * 0.14;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, shaftH, 8), stoneMat);
      shaft.position.y = 0.10 + shaftH * 0.5;
      shaft.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.24), stoneMat);
      cap.position.y = 0.10 + shaftH + 0.03;
      cap.rotation.z = (seed % 2 === 0 ? 0.08 : -0.06);
      const moss = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.14), mossMat);
      moss.position.set(0.02, 0.12, 0.04);
      colGrp.add(base, shaft, cap, moss);
      this.worldGroup.add(colGrp);
      addContactShadow(pos.x + ox, pos.y, pos.z + oz, 0.22);
    } else if (terrain === "bridge") {
      // Carved Stone Bridge Curb Posts + Warm Glowing Iron Lanterns
      const postMat = new THREE.MeshStandardMaterial({ color: 0x8a7d6e, roughness: 0.86 });
      if ((gx + gy) % 3 === 0) {
        const ox = -0.38, oz = -0.38;
        const lampGrp = new THREE.Group();
        lampGrp.position.set(pos.x + ox, pos.y, pos.z + oz);
        const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c2838, roughness: 0.55, metalness: 0.65 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.035, 0.58, 6), ironMat);
        pole.position.y = 0.29;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.09, 4), ironMat);
        cap.position.y = 0.64;
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(0.10, 0.13, 0.10),
          new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffb840, emissiveIntensity: 1.6 })
        );
        glass.position.y = 0.55;
        lampGrp.add(pole, glass, cap);
        this.worldGroup.add(lampGrp);
        const light = new THREE.PointLight(0xffd278, 1.35, 3.8);
        light.position.set(pos.x + ox, pos.y + 0.62, pos.z + oz);
        this.worldGroup.add(light);
      } else {
        const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), postMat);
        bollard.position.set(pos.x - 0.4, pos.y + 0.11, pos.z - 0.4);
        bollard.castShadow = true;
        this.worldGroup.add(bollard);
      }
    } else if (terrain === "light_altar") {
      // Sculpted Radiant Light Altar: Stepped Gold Pedestal + Floating Rotating Crystal + Sacred Rune Ring
      const altarGrp = new THREE.Group();
      altarGrp.position.set(pos.x - 0.30, pos.y, pos.z - 0.30);
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 0.14, 6),
        new THREE.MeshStandardMaterial({ color: 0xd9c28a, roughness: 0.45, metalness: 0.4 })
      );
      ped.position.y = 0.07;
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: 0xfff4b8, emissive: 0xffcc44, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.3 })
      );
      crystal.position.y = 0.48;
      crystal.scale.set(0.85, 1.35, 0.85);
      altarGrp.add(ped, crystal);
      this.worldGroup.add(altarGrp);

      // Luminous Golden Sacred Rune Ring on the tile surface
      const runeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.30, 0.38, 24),
        new THREE.MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
      );
      runeRing.rotation.x = -Math.PI / 2;
      runeRing.position.set(pos.x, pos.y + 0.018, pos.z);
      this.worldGroup.add(runeRing);

      this.animatedProps.push({ mesh: crystal, ring: runeRing, baseY: 0.48, phase: seed * 0.1 });
      const light = new THREE.PointLight(0xffdd78, 2.4, 5.6);
      light.position.set(pos.x, pos.y + 0.95, pos.z);
      this.worldGroup.add(light);
    } else if (terrain === "dark_rift") {
      // Sculpted Eclipse Dark Rift: Floating Amethyst Obelisk Shard + Pulsing Violet Sigil Ring
      const riftGrp = new THREE.Group();
      riftGrp.position.set(pos.x + 0.30, pos.y, pos.z - 0.30);
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: 0xd07aff, emissive: 0x9926e8, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.45 })
      );
      shard.position.y = 0.46;
      shard.scale.set(0.75, 1.5, 0.75);
      riftGrp.add(shard);
      this.worldGroup.add(riftGrp);

      const sigilRing = new THREE.Mesh(
        new THREE.RingGeometry(0.29, 0.37, 24),
        new THREE.MeshBasicMaterial({ color: 0xc25cff, transparent: true, opacity: 0.74, side: THREE.DoubleSide, depthWrite: false })
      );
      sigilRing.rotation.x = -Math.PI / 2;
      sigilRing.position.set(pos.x, pos.y + 0.018, pos.z);
      this.worldGroup.add(sigilRing);

      this.animatedProps.push({ mesh: shard, ring: sigilRing, baseY: 0.46, phase: seed * 0.13 });
      const light = new THREE.PointLight(0xb83cff, 2.4, 5.4);
      light.position.set(pos.x, pos.y + 0.9, pos.z);
      this.worldGroup.add(light);
    } else if (terrain === "crystal_waste" && seed % 3 === 0) {
      // Sculpted 3D Translucent Alabaster-Gold Crystal Outcrop Cluster (Chapter 2 Bleached Wastes)
      const ox = (seed % 2 === 0 ? 0.30 : -0.30), oz = -0.30;
      const cGrp = new THREE.Group();
      cGrp.position.set(pos.x + ox, pos.y, pos.z + oz);
      const cryMat = new THREE.MeshStandardMaterial({
        color: 0xfff8e2,
        emissive: 0xd9b864,
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.25,
        flatShading: true
      });
      const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.54, 5), cryMat);
      mainSpire.position.y = 0.26;
      mainSpire.rotation.z = (seed % 2 === 0 ? 0.14 : -0.14);
      mainSpire.castShadow = true;
      const sideSpire = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 5), cryMat);
      sideSpire.position.set(0.09, 0.16, 0.05);
      sideSpire.rotation.z = -0.32;
      const miniSpire = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 5), cryMat);
      miniSpire.position.set(-0.08, 0.11, -0.04);
      miniSpire.rotation.z = 0.36;
      cGrp.add(mainSpire, sideSpire, miniSpire);
      this.worldGroup.add(cGrp);
      addContactShadow(pos.x + ox, pos.y, pos.z + oz, 0.20);
    } else if (terrain === "grass" && seed % 5 === 0) {
      // Subtle 3D Wildflower & Grass Tuft Micro-Detail
      const tuft = new THREE.Group();
      tuft.position.set(pos.x + ((seed % 7) - 3) * 0.11, pos.y, pos.z + ((seed % 5) - 2) * 0.12);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x4b8750, roughness: 0.9 });
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.13, 4), bladeMat);
        blade.position.set((b - 1) * 0.045, 0.06, (b % 2) * 0.03);
        blade.rotation.z = (b - 1) * 0.25;
        tuft.add(blade);
      }
      if (seed % 10 === 0) {
        const blossom = new THREE.Mesh(
          new THREE.SphereGeometry(0.032, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xfff0a0 })
        );
        blossom.position.set(0, 0.12, 0.02);
        tuft.add(blossom);
      }
      this.worldGroup.add(tuft);
    }
  }

  spawnUnits() {
    for (const uCfg of this.mapData.units) {
      let classId = uCfg.class_id;
      let level = uCfg.level || 1;
      let exp = 0;
      let equipment = { ...(uCfg.equipment || {}) };

      if (uCfg.team === "player") {
        const saved = this.partyProgress.get(uCfg.unit_id);
        if (saved) {
          classId = saved.class_id || classId;
          level = Math.max(level, saved.level || 1);
          exp = saved.exp || 0;
          equipment = { ...equipment, ...(saved.equipment || {}) };
          saved.level = level;
          saved.class_id = classId;
          saved.equipment = { ...equipment };
        } else {
          this.partyProgress.set(uCfg.unit_id, {
            unit_id: uCfg.unit_id,
            name: uCfg.name,
            class_id: classId,
            level,
            exp,
            equipment: { ...equipment }
          });
        }
      }

      const cls = this.classes[classId];
      const tile = this.tileMap.get(keyOf(uCfg.x, uCfg.y));
      const group = new THREE.Group();
      group.position.copy(tile.worldPos);

      const spriteTex = this.loadPixelTex(`./assets/sprites/${cls.sprite}.png?v=hd2d3`);
      spriteTex.wrapS = THREE.RepeatWrapping;
      spriteTex.wrapT = THREE.ClampToEdgeWrapping;
      spriteTex.repeat.set(0.25, 1);
      spriteTex.offset.set(0, 0);
      const spriteMat = new THREE.SpriteMaterial({ map: spriteTex, transparent: true, alphaTest: 0.1 });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(1.54, 1.54, 1);
      sprite.position.set(0, 0.76, 0);
      group.add(sprite);

      // Precision unit touch hitbox (sized to unit footprint so tiles behind are never blocked!)
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 1.12, 0.66),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(0, 0.58, 0);
      group.add(hitbox);

      const ringColor = uCfg.team === "player"
        ? (cls.tier >= 2 ? 0xffe46b : 0x45b8ff)
        : (uCfg.is_boss ? (cls.element === "light" ? 0xfff0a8 : 0xff2f6d) : (cls.element === "light" ? 0xf5d482 : 0xd045c4));
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.37, 0.03, 18),
        new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.78 })
      );
      ring.position.y = 0.02;
      group.add(ring);

      // 3D Directional Facing Chevron at unit feet (clearly shows exact front/back for Backstabs)
      const facingGroup = new THREE.Group();
      facingGroup.position.y = 0.05;
      const chevron = new THREE.Mesh(
        new THREE.ConeGeometry(0.145, 0.28, 3),
        new THREE.MeshBasicMaterial({ color: uCfg.team === "player" ? 0xffe970 : 0xff5a84 })
      );
      chevron.rotation.x = Math.PI / 2;
      chevron.position.z = 0.46;
      facingGroup.add(chevron);
      const initFacing = new THREE.Vector3(uCfg.team === "player" ? 1 : -1, 0, 0);
      facingGroup.rotation.y = Math.atan2(initFacing.x, initFacing.z);
      group.add(facingGroup);

      const hpCanvas = document.createElement("canvas");
      hpCanvas.width = 128;
      hpCanvas.height = 20;
      const hpTex = new THREE.CanvasTexture(hpCanvas);
      const hpSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hpTex, transparent: true }));
      hpSprite.scale.set(0.86, 0.14, 1);
      hpSprite.position.set(0, 1.5, 0);
      group.add(hpSprite);

      this.worldGroup.add(group);

      const unit = {
        ...uCfg,
        class_id: classId,
        level,
        exp,
        tier: cls.tier || 1,
        classNameZh: cls.name,
        element: cls.element,
        spriteKey: cls.sprite,
        portraitKey: cls.portrait || cls.sprite,
        baseStats: { ...cls.base_stats, move: cls.move, jump: cls.jump, attack_range: cls.attack_range },
        skills: [...cls.skills],
        equipment,
        tempBuffs: {},
        gx: uCfg.x,
        gy: uCfg.y,
        facingDir: initFacing,
        flipX: uCfg.team === "enemy",
        currentFrame: 0,
        preMovePos: null,
        preMoveFacing: null,
        alive: true,
        hasMoved: false,
        hasActed: false,
        animTimer: Math.random() * 0.4,
        animFrame: 0,
        busyAnim: false,
        group, sprite, spriteTex, spriteMat, ring, facingGroup, hpCanvas, hpTex, hitbox,
        setFrame(f) {
          this.currentFrame = f;
          if (this.flipX) {
            this.spriteTex.repeat.x = -0.25;
            this.spriteTex.offset.x = (f + 1) * 0.25;
          } else {
            this.spriteTex.repeat.x = 0.25;
            this.spriteTex.offset.x = f * 0.25;
          }
        }
      };
      hitbox.userData = { unit };

      unit.hp = this.getStat(unit, "hp");
      unit.mp = this.getStat(unit, "mp");
      this.redrawHpBar(unit);
      this.updateUnitSpriteFlip(unit, true);
      this.units.push(unit);
    }
  }

  setUnitFacing(unit, dx, dz) {
    if (Math.abs(dx) < 0.001 && Math.abs(dz) < 0.001) return;
    unit.facingDir.set(dx, 0, dz).normalize();
    if (unit.facingGroup) {
      unit.facingGroup.rotation.y = Math.atan2(unit.facingDir.x, unit.facingDir.z);
    }
    this.updateUnitSpriteFlip(unit, true);
  }

  updateUnitSpriteFlip(unit, force = false) {
    if (!unit?.facingDir || !unit?.spriteTex) return;
    // Camera screen-right vector on XZ plane
    const camRightX = Math.cos(this.camYaw);
    const camRightZ = -Math.sin(this.camYaw);
    const dot = unit.facingDir.x * camRightX + unit.facingDir.z * camRightZ;
    let nextFlip = unit.flipX;
    if (Math.abs(dot) > 0.04) {
      nextFlip = dot < 0;
    }
    if (force || nextFlip !== unit.flipX) {
      unit.flipX = nextFlip;
      unit.setFrame(unit.currentFrame);
    }
  }

  getStat(unit, stat) {
    let val = unit.baseStats[stat] || 0;
    if (["hp", "mp", "atk", "mag", "def", "res"].includes(stat)) {
      val += Math.round(val * 0.06 * (unit.level - 1));
    }
    for (const slot of ["weapon", "armor", "accessory"]) {
      const eqId = unit.equipment[slot];
      if (eqId && this.equipment[eqId]?.bonuses?.[stat]) {
        val += this.equipment[eqId].bonuses[stat];
      }
    }
    val += unit.tempBuffs[stat] || 0;
    return Math.max(1, val);
  }

  redrawHpBar(unit) {
    const ctx = unit.hpCanvas.getContext("2d");
    const maxHp = this.getStat(unit, "hp");
    const ratio = Math.max(0, Math.min(1, unit.hp / maxHp));
    ctx.clearRect(0, 0, 128, 20);
    ctx.fillStyle = "rgba(12, 10, 22, 0.94)";
    ctx.fillRect(0, 0, 128, 20);
    ctx.strokeStyle = "rgba(255, 232, 158, 0.6)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 18);
    ctx.fillStyle = unit.team === "player" ? "#37e07d" : "#f2445b";
    ctx.fillRect(4, 4, Math.round(120 * ratio), 12);
    unit.hpTex.needsUpdate = true;
  }

  showToast(msg) {
    const el = document.getElementById("toast-msg");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add("hidden"), 1800);
  }

  syncBodyOverlayState() {
    const anyModalOpen = Boolean(document.querySelector(".modal-backdrop:not(.hidden)"));
    document.body.classList.toggle("modal-open", anyModalOpen);
  }

  closeAllModals() {
    document.querySelectorAll(".modal-backdrop").forEach((el) => el.classList.add("hidden"));
    this.syncBodyOverlayState();
  }

  openModal(modalId, keepParent = false) {
    if (!keepParent) {
      document.querySelectorAll(".modal-backdrop").forEach((el) => {
        if (el.id !== modalId) el.classList.add("hidden");
      });
    }
    const el = document.getElementById(modalId);
    if (el) el.classList.remove("hidden");
    this.syncBodyOverlayState();
  }

  closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add("hidden");
    this.syncBodyOverlayState();
    if (modalId === "guide-modal" && this.guideResolve) {
      const r = this.guideResolve;
      this.guideResolve = null;
      r();
    }
  }

  openTitleMenu() {
    this.audio.unlock();
    this.audio.playSfx("ui_confirm");
    if (!this.audio.currentBgmId || this.mode === "TITLE") {
      this.audio.playBgm("bgm_title_eclipse");
    }
    this.titleMenuOpen = true;
    const screen = document.getElementById("title-screen");
    screen.classList.add("menu-open");
    document.getElementById("cover-tap-prompt").classList.add("hidden");
    document.getElementById("animated-main-menu").classList.remove("hidden");
    const toggleBtn = document.getElementById("btn-title-toggle-menu");
    toggleBtn.classList.remove("hidden");
    const toggleLbl = document.getElementById("title-toggle-lbl");
    if (toggleLbl) toggleLbl.textContent = "純賞";
    this.refreshContinueButton();
  }

  toggleTitleCoverOnly() {
    this.audio.playSfx("ui_tap_tile");
    this.titleMenuOpen = !this.titleMenuOpen;
    const screen = document.getElementById("title-screen");
    screen.classList.toggle("menu-open", this.titleMenuOpen);
    document.getElementById("animated-main-menu").classList.toggle("hidden", !this.titleMenuOpen);
    document.getElementById("cover-tap-prompt").classList.toggle("hidden", this.titleMenuOpen);
    const toggleLbl = document.getElementById("title-toggle-lbl");
    if (toggleLbl) toggleLbl.textContent = this.titleMenuOpen ? "純賞" : "選單";
  }

  returnToTitle() {
    this.audio.playSfx("ui_cancel");
    this.mode = "TITLE";
    this.battleEnded = false;
    this.clearHighlights();
    this.selectUnit(null);
    this.closeAllModals();
    ["top-bar", "cam-controls", "mini-unit-card", "cmd-box", "skill-popover", "phase-banner"]
      .forEach((id) => document.getElementById(id)?.classList.add("hidden"));
    const screen = document.getElementById("title-screen");
    screen.classList.remove("hidden");
    this.titleFx?.setActive(true);
    this.openTitleMenu();
    this.audio.playBgm("bgm_title_eclipse");
  }

  refreshContinueButton() {
    const latest = getLatestSaveEntry();
    const btn = document.getElementById("btn-menu-continue");
    const meta = document.getElementById("continue-meta");
    if (!btn || !meta) return;
    if (latest) {
      const s = latest.snapshot;
      const shortStage = (s.stageTitle || s.stageId).split("：").pop();
      meta.textContent = `T${s.turnNumber || 1} · ${shortStage}`;
      btn.classList.remove("hidden");
      btn.dataset.slotKey = latest.slotKey;
    } else {
      btn.classList.add("hidden");
    }
  }

  toggleMuteSynced() {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.settings.muted = muted;
    saveSettings(this.settings);
    this.syncAudioUI();
    return muted;
  }

  computeRenderPixelRatio() {
    const s = this.settings || {};
    const maxCap = Math.max(1.0, Math.min(3.5, Number(s.pixelRatio) || 3.0));
    const minSide = Math.max(1, Math.min(window.innerWidth, window.innerHeight));
    // Ensure at least targetShortEdge (default 1080p) physical resolution up to the user's cap
    const targetShort = Number(s.targetShortEdge) || 1080;
    const ratioForTarget = targetShort / minSide;
    const desired = Math.max(window.devicePixelRatio || 1, ratioForTarget);
    return Math.max(1.0, Math.min(desired, maxCap));
  }

  applySettings(persist = true) {
    const s = this.settings;
    const effectiveDpr = this.computeRenderPixelRatio();
    if (this.renderer) {
      this.renderer.setPixelRatio(effectiveDpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = Boolean(s.shadows);
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.sunLight) {
      this.sunLight.castShadow = Boolean(s.shadows);
    }
    if (this.ambientParticles) {
      this.ambientParticles.visible = Boolean(s.particles);
    }
    if (this.scene) {
      this.scene.fog = s.particles ? (this.savedFog || this.scene.fog) : null;
    }
    if (this.titleFx) {
      this.titleFx.setTargetDpr(effectiveDpr);
      this.titleFx.setEnabled(Boolean(s.coverAnim));
    }
    this.audio.setMasterVolume(s.masterVolume);
    this.audio.setBgmVolume(s.bgmVolume);
    this.audio.setSfxVolume(s.sfxVolume);
    this.audio.setMuted(Boolean(s.muted));

    this.syncGraphicsUI();
    this.syncAudioUI();
    if (persist) saveSettings(s);
  }

  syncGraphicsUI() {
    const s = this.settings;
    document.querySelectorAll("#gfx-preset-group .preset-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preset === s.preset);
    });
    const dprSlider = document.getElementById("gfx-dpr-slider");
    const dprVal = document.getElementById("gfx-dpr-val");
    const effDpr = this.computeRenderPixelRatio();
    const rw = this.renderer ? this.renderer.domElement.width : Math.round(window.innerWidth * effDpr);
    const rh = this.renderer ? this.renderer.domElement.height : Math.round(window.innerHeight * effDpr);
    const shortP = Math.min(rw, rh);
    if (dprSlider) dprSlider.value = String(s.pixelRatio);
    if (dprVal) dprVal.textContent = `實際渲染：${rw}×${rh} (${shortP}p · ${effDpr.toFixed(2)}x)`;
    const elShadows = document.getElementById("gfx-shadows");
    const elParticles = document.getElementById("gfx-particles");
    const elShake = document.getElementById("gfx-shake");
    const elCover = document.getElementById("gfx-cover-anim");
    if (elShadows) elShadows.checked = Boolean(s.shadows);
    if (elParticles) elParticles.checked = Boolean(s.particles);
    if (elShake) elShake.checked = Boolean(s.shake);
    if (elCover) elCover.checked = Boolean(s.coverAnim);
  }

  syncAudioUI() {
    const s = this.settings;
    const href = s.muted ? "#ico-mute" : "#ico-sound";
    const u1 = document.getElementById("hud-mute-use");
    const u2 = document.getElementById("title-mute-use");
    if (u1) u1.setAttribute("href", href);
    if (u2) u2.setAttribute("href", href);

    const muteSw = document.getElementById("audio-mute-toggle");
    if (muteSw) muteSw.checked = Boolean(s.muted);

    const setRange = (sliderId, valId, ratio) => {
      const pct = Math.round(ratio * 100);
      const sl = document.getElementById(sliderId);
      const vl = document.getElementById(valId);
      if (sl) sl.value = String(pct);
      if (vl) vl.textContent = `${pct}%`;
    };
    setRange("audio-master-slider", "audio-master-val", s.masterVolume);
    setRange("audio-bgm-slider", "audio-bgm-val", s.bgmVolume);
    setRange("audio-sfx-slider", "audio-sfx-val", s.sfxVolume);
    this.renderJukebox();
  }

  renderJukebox() {
    const root = document.getElementById("jukebox-list");
    if (!root) return;
    root.innerHTML = "";
    for (const track of BGM_CATALOG) {
      const btn = document.createElement("button");
      const playing = this.audio.currentBgmId === track.id;
      btn.className = `jukebox-btn ${playing ? "playing" : ""}`;
      btn.textContent = `${playing ? "▶ " : "♪ "}${track.name}`;
      btn.onclick = () => {
        this.audio.unlock();
        if (this.settings.muted) {
          this.settings.muted = false;
          this.applySettings(true);
        }
        this.audio.playBgm(track.id);
        this.renderJukebox();
        this.showToast(`🎵 正在試聽：${track.name}`);
      };
      root.appendChild(btn);
    }
  }

  buildSaveSnapshot() {
    for (const u of this.units) {
      if (u.team === "player") this.saveUnitProgress(u);
    }
    const stageMeta = this.stages.find((st) => st.id === this.currentStageId);
    const inBattle = this.mode !== "TITLE" && !this.battleEnded && this.units.length > 0;
    const partyArr = Array.from(this.partyProgress.values()).map((p) => ({
      ...p,
      equipment: { ...p.equipment }
    }));
    const tier2Count = partyArr.filter((p) => (this.classes[p.class_id]?.tier || 1) >= 2).length;
    const maxLvl = partyArr.reduce((acc, p) => Math.max(acc, p.level || 1), 1);

    return {
      version: 1,
      savedAtMs: Date.now(),
      inBattle,
      stageId: this.currentStageId,
      stageTitle: stageMeta?.title || this.mapData?.title || this.currentStageId,
      turnNumber: inBattle ? this.turnNumber : 1,
      promotionSeals: this.promotionSeals,
      tier2Count,
      maxLvl,
      triggeredEvents: Array.from(this.triggeredEvents),
      partyProgress: partyArr,
      units: inBattle
        ? this.units.map((u) => ({
            unit_id: u.unit_id,
            team: u.team,
            gx: u.gx,
            gy: u.gy,
            hp: u.hp,
            mp: u.mp,
            level: u.level,
            exp: u.exp || 0,
            class_id: u.class_id,
            equipment: { ...u.equipment },
            tempBuffs: { ...u.tempBuffs },
            alive: u.alive,
            hasMoved: u.hasMoved,
            hasActed: u.hasActed,
            facingDir: [u.facingDir.x, u.facingDir.z]
          }))
        : null
    };
  }

  saveToSlot(slotKey, silent = false) {
    const snap = this.buildSaveSnapshot();
    const ok = writeSaveSlot(slotKey, snap);
    this.refreshContinueButton();
    if (!silent) {
      this.audio.playSfx("ui_confirm");
      const label = slotKey === "auto" ? "自動存檔" : `存檔槽 ${slotKey.replace("slot_", "")}`;
      this.showToast(ok ? `💾 已保存至「${label}」` : "⚠ 儲存失敗（瀏覽器限制）");
      this.renderSaveModal();
    }
  }

  async loadFromSlot(slotKey) {
    const all = loadAllSaves();
    const snap = all[slotKey];
    if (!snap) return;

    this.audio.unlock();
    this.audio.playSfx("ui_confirm");
    this.closeAllModals();
    ["title-screen", "phase-banner"].forEach((id) => document.getElementById(id)?.classList.add("hidden"));
    this.titleFx?.setActive(false);

    // Restore persistent party progression & seals
    this.promotionSeals = typeof snap.promotionSeals === "number" ? snap.promotionSeals : 2;
    if (Array.isArray(snap.partyProgress)) {
      this.partyProgress.clear();
      for (const p of snap.partyProgress) {
        this.partyProgress.set(p.unit_id, { ...p, equipment: { ...(p.equipment || {}) } });
      }
    }

    if (!snap.inBattle || !Array.isArray(snap.units)) {
      await this.startStage(snap.stageId || "ch00_border_skirmish");
      this.showToast("已讀取隊伍進度並進入關卡");
      return;
    }

    // Restore mid-battle tactical snapshot verbatim!
    this.mode = "BUSY";
    this.battleEnded = false;
    this.turnNumber = snap.turnNumber || 1;
    this.isPlayerPhase = true;
    this.triggeredEvents = new Set(snap.triggeredEvents || []);

    document.getElementById("top-bar").classList.remove("hidden");
    document.getElementById("cam-controls").classList.remove("hidden");
    document.getElementById("mini-unit-card").classList.remove("hidden");

    await this.loadStageDataOnly(snap.stageId || "ch00_border_skirmish");

    const savedById = new Map(snap.units.map((su) => [`${su.team}:${su.unit_id}`, su]));
    for (const u of this.units) {
      const su = savedById.get(`${u.team}:${u.unit_id}`);
      if (!su) continue;
      const cls = this.classes[su.class_id] || this.classes[u.class_id];
      if (cls) {
        u.class_id = cls.id;
        u.tier = cls.tier || 1;
        u.classNameZh = cls.name;
        u.element = cls.element;
        u.baseStats = { ...cls.base_stats, move: cls.move, jump: cls.jump, attack_range: cls.attack_range };
        u.skills = [...cls.skills];
      }
      u.level = su.level || u.level;
      u.exp = su.exp || 0;
      u.equipment = { ...(su.equipment || u.equipment) };
      u.tempBuffs = { ...(su.tempBuffs || {}) };
      u.gx = su.gx;
      u.gy = su.gy;
      const tile = this.tileMap.get(keyOf(u.gx, u.gy));
      if (tile) u.group.position.copy(tile.worldPos);
      u.hp = Math.min(this.getStat(u, "hp"), Math.max(0, su.hp));
      u.mp = Math.min(this.getStat(u, "mp"), Math.max(0, su.mp));
      u.alive = Boolean(su.alive) && u.hp > 0;
      u.group.visible = u.alive;
      u.hasMoved = Boolean(su.hasMoved);
      u.hasActed = Boolean(su.hasActed);
      u.spriteMat.color.setHex(u.hasActed ? 0x8c8ca6 : 0xffffff);
      if (u.team === "player" && u.ring?.material) {
        u.ring.material.color.setHex(u.tier >= 2 ? 0xffe46b : 0x45b8ff);
      }
      if (Array.isArray(su.facingDir) && su.facingDir.length === 2) {
        this.setUnitFacing(u, su.facingDir[0], su.facingDir[1]);
      }
      this.redrawHpBar(u);
    }

    const bgmMap = {
      ch00_border_skirmish: "bgm_battle_skirmish",
      ch01_dawn_bridge: "bgm_battle_bridge",
      ch01_fortress_siege: "bgm_boss_kelvin",
      ch02_bleached_outskirts: "bgm_ch02_bleached",
      ch02_crystal_quarry: "bgm_ch02_bleached",
      ch02_observatory_ruins: "bgm_ch02_bleached"
    };
    this.audio.playBgm(bgmMap[this.currentStageId] || "bgm_battle_bridge");
    this.updateHeader();
    this.renderAllyRoster();
    this.mode = "IDLE";

    const firstReady = this.units.find((u) => u.alive && u.team === "player" && !u.hasActed)
      || this.units.find((u) => u.alive && u.team === "player");
    if (firstReady) {
      this.focusCameraOn(firstReady.gx, firstReady.gy);
      this.selectUnit(firstReady, !firstReady.hasMoved);
    }
    this.showToast(`已讀取進度 · ${snap.stageTitle}（T${this.turnNumber}）`);
  }

  openSaveModal() {
    this.renderSaveModal();
    this.openModal("save-modal");
  }

  renderSaveModal() {
    const root = document.getElementById("save-slots-list");
    if (!root) return;
    const all = loadAllSaves();
    root.innerHTML = "";

    const slots = [
      { key: "auto", label: "AUTO · 自動存檔", canManualSave: false },
      { key: "slot_1", label: "SLOT 01 · 存檔槽 1", canManualSave: true },
      { key: "slot_2", label: "SLOT 02 · 存檔槽 2", canManualSave: true },
      { key: "slot_3", label: "SLOT 03 · 存檔槽 3", canManualSave: true }
    ];

    for (const sl of slots) {
      const snap = all[sl.key];
      const card = document.createElement("div");
      card.className = `save-slot-card ${sl.key === "auto" ? "auto-slot" : ""}`;
      const infoHtml = snap
        ? `<div class="save-slot-info">${snap.stageTitle} · ${snap.inBattle ? `第 ${snap.turnNumber} 回合` : "營地整備"}<br/>最高 Lv.${snap.maxLvl || 1}｜二轉 ${snap.tier2Count || 0} 人｜聖印 ×${snap.promotionSeals ?? 2}</div>`
        : `<div class="save-slot-empty">尚無紀錄資料</div>`;

      card.innerHTML = `
        <div class="save-slot-head">
          <span class="save-slot-title">${sl.label}</span>
          <span class="save-slot-time">${snap ? formatSaveTime(snap.savedAtMs) : "—"}</span>
        </div>
        ${infoHtml}
        <div class="save-slot-actions">
          ${sl.canManualSave ? `<button class="btn-slot-save">儲存至此</button>` : ""}
          <button class="btn-slot-load" ${snap ? "" : "disabled"}>讀取進度</button>
          <button class="btn-slot-del" ${snap ? "" : "disabled"} title="刪除存檔">刪</button>
        </div>
      `;

      const saveBtn = card.querySelector(".btn-slot-save");
      if (saveBtn) saveBtn.onclick = () => this.saveToSlot(sl.key);
      const loadBtn = card.querySelector(".btn-slot-load");
      if (snap) loadBtn.onclick = () => this.loadFromSlot(sl.key);
      const delBtn = card.querySelector(".btn-slot-del");
      if (snap) {
        delBtn.onclick = () => {
          this.audio.playSfx("ui_cancel");
          deleteSaveSlot(sl.key);
          this.refreshContinueButton();
          this.renderSaveModal();
          this.showToast("已清除存檔槽");
        };
      }
      root.appendChild(card);
    }
  }

  openGalleryModal() {
    this.renderGallery();
    this.openModal("gallery-modal");
  }

  renderGallery() {
    const item = GALLERY_ITEMS[this.galleryIndex] || GALLERY_ITEMS[0];
    const mainImg = document.getElementById("gallery-main-img");
    mainImg.src = item.src;
    mainImg.classList.toggle("pixel-art", Boolean(item.pixel));
    document.getElementById("gallery-title").textContent = item.title;
    document.getElementById("gallery-desc").textContent = item.desc;

    const thumbs = document.getElementById("gallery-thumbs");
    thumbs.innerHTML = "";
    GALLERY_ITEMS.forEach((g, idx) => {
      const btn = document.createElement("button");
      btn.className = `gallery-thumb ${idx === this.galleryIndex ? "active" : ""}`;
      btn.innerHTML = `<img src="${g.src}" class="${g.pixel ? "pixel-art" : ""}" alt="${g.title}" />`;
      btn.onclick = () => {
        this.audio.playSfx("ui_tap_tile");
        this.galleryIndex = idx;
        this.renderGallery();
      };
      thumbs.appendChild(btn);
    });
  }

  bindUI() {
    // Animated Cover & Animated Main Menu interactions
    document.getElementById("title-screen").onclick = (e) => {
      if (!this.titleMenuOpen && !e.target.closest("button")) {
        this.openTitleMenu();
      }
    };
    document.getElementById("cover-tap-prompt").onclick = (e) => {
      e.stopPropagation();
      this.openTitleMenu();
    };
    document.getElementById("btn-title-toggle-menu").onclick = (e) => {
      e.stopPropagation();
      this.toggleTitleCoverOnly();
    };
    document.getElementById("btn-title-mute").onclick = (e) => {
      e.stopPropagation();
      this.toggleMuteSynced();
    };
    document.getElementById("btn-menu-continue").onclick = () => {
      const slotKey = document.getElementById("btn-menu-continue").dataset.slotKey;
      if (slotKey) this.loadFromSlot(slotKey);
    };
    document.getElementById("btn-menu-stages").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.openModal("stage-modal");
    };
    document.getElementById("btn-stage-plate").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.add("hidden");
      this.openModal("stage-modal");
    };
    document.getElementById("btn-close-stages").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("stage-modal");
    };
    document.getElementById("btn-title-guide").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.openModal("guide-modal");
    };
    document.getElementById("btn-guide").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.add("hidden");
      this.openModal("guide-modal");
    };
    document.getElementById("btn-close-guide").onclick = () => {
      this.audio.playSfx("ui_confirm");
      this.closeModal("guide-modal");
      if (this.guideResolve) {
        const r = this.guideResolve;
        this.guideResolve = null;
        r();
      }
    };
    document.getElementById("btn-close-ti").onclick = () => {
      document.getElementById("terrain-inspector").classList.add("hidden");
    };
    document.getElementById("terrain-chip").onclick = (e) => {
      e.stopPropagation();
      this.audio.playSfx("ui_tap_tile");
      const insp = document.getElementById("terrain-inspector");
      if (!insp.classList.contains("hidden")) {
        insp.classList.add("hidden");
      } else if (this.lastInspectedTile) {
        this.showTerrainInspector(this.lastInspectedTile[0], this.lastInspectedTile[1], true);
      } else if (this.selectedUnit) {
        this.showTerrainInspector(this.selectedUnit.gx, this.selectedUnit.gy, true);
      }
    };
    document.getElementById("btn-title-save").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.openSaveModal();
    };
    document.getElementById("btn-title-graphics").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.syncGraphicsUI();
      this.openModal("graphics-modal");
    };
    document.getElementById("btn-title-audio").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.syncAudioUI();
      this.openModal("audio-modal");
    };
    document.getElementById("btn-title-gallery").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.openGalleryModal();
    };

    // In-Battle System Pause Menu
    document.getElementById("btn-sys-menu").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.add("hidden");
      this.openModal("system-modal");
    };
    document.getElementById("btn-close-system").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("system-modal");
    };
    document.getElementById("btn-sys-guide").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.openModal("guide-modal");
    };
    document.getElementById("btn-sys-save").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.openSaveModal();
    };
    document.getElementById("btn-sys-camp").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.openCampModal();
    };
    document.getElementById("btn-sys-graphics").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.syncGraphicsUI();
      this.openModal("graphics-modal");
    };
    document.getElementById("btn-sys-audio").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.syncAudioUI();
      this.openModal("audio-modal");
    };
    document.getElementById("btn-sys-gallery").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.openGalleryModal();
    };
    document.getElementById("btn-sys-stages").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.openModal("stage-modal");
    };
    document.getElementById("btn-sys-title").onclick = () => this.returnToTitle();

    // Horizontal Scroll Quick-Scroll Arrow Buttons
    document.querySelectorAll("[data-scroll-target]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const target = document.getElementById(btn.dataset.scrollTarget);
        if (!target) return;
        this.audio.playSfx("ui_tap_tile");
        const dir = Number(btn.dataset.dir || 1);
        const step = Math.max(180, Math.round(target.clientWidth * 0.72));
        target.scrollBy({ left: dir * step, behavior: "smooth" });
      };
    });

    // Tap dimmed backdrop outside any modal sheet to close cleanly
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) {
          this.audio.playSfx("ui_cancel");
          this.closeModal(backdrop.id);
        }
      });
    });

    // Save / Graphics / Audio / Gallery modal closes & controls
    document.getElementById("btn-close-save").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("save-modal");
    };
    document.getElementById("btn-close-graphics").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("graphics-modal");
    };
    document.getElementById("btn-close-audio").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("audio-modal");
    };
    document.getElementById("btn-close-gallery").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("gallery-modal");
    };

    document.querySelectorAll("#gfx-preset-group .preset-btn").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.preset;
        if (!GFX_PRESETS[key]) return;
        this.audio.playSfx("ui_confirm");
        this.settings = { ...this.settings, preset: key, ...GFX_PRESETS[key] };
        this.applySettings(true);
        const zh = { low: "720p 省電畫質", medium: "900p 平衡畫質", high: "1080p 極致 HD-2D" };
        this.showToast(`已切換為「${zh[key]}」`);
      };
    });
    document.getElementById("gfx-dpr-slider").oninput = (e) => {
      const val = Number(e.target.value);
      this.settings.pixelRatio = val;
      this.settings.targetShortEdge = Math.round(Math.min(window.innerWidth, window.innerHeight) * val);
      this.applySettings(true);
    };
    document.getElementById("gfx-shadows").onchange = (e) => {
      this.settings.shadows = e.target.checked;
      this.applySettings(true);
    };
    document.getElementById("gfx-particles").onchange = (e) => {
      this.settings.particles = e.target.checked;
      this.applySettings(true);
    };
    document.getElementById("gfx-shake").onchange = (e) => {
      this.settings.shake = e.target.checked;
      this.applySettings(true);
    };
    document.getElementById("gfx-cover-anim").onchange = (e) => {
      this.settings.coverAnim = e.target.checked;
      this.applySettings(true);
    };

    document.getElementById("audio-mute-toggle").onchange = (e) => {
      this.audio.unlock();
      this.settings.muted = e.target.checked;
      this.applySettings(true);
    };
    document.getElementById("audio-master-slider").oninput = (e) => {
      this.audio.unlock();
      this.settings.masterVolume = Number(e.target.value) / 100;
      this.applySettings(true);
    };
    document.getElementById("audio-bgm-slider").oninput = (e) => {
      this.audio.unlock();
      this.settings.bgmVolume = Number(e.target.value) / 100;
      this.applySettings(true);
    };
    document.getElementById("audio-sfx-slider").oninput = (e) => {
      this.audio.unlock();
      this.settings.sfxVolume = Number(e.target.value) / 100;
      this.applySettings(true);
    };
    document.getElementById("btn-test-sfx").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("holy_slash");
    };

    document.getElementById("btn-camp").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.add("hidden");
      this.openCampModal();
    };
    document.getElementById("btn-title-camp").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.openCampModal();
    };
    document.getElementById("btn-banner-camp").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.openCampModal();
    };
    document.getElementById("btn-banner-save").onclick = () => {
      this.audio.unlock();
      this.audio.playSfx("ui_tap_tile");
      this.openSaveModal();
    };
    document.getElementById("btn-close-camp").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("camp-modal");
    };
    document.getElementById("btn-camp-story").onclick = async () => {
      this.audio.unlock();
      this.audio.playSfx("ui_confirm");
      const key = String(this.currentStageId || "").startsWith("ch02_") ? "ch02_camp_bond" : "ch01_camp_intermission";
      const lines = this.dialogueData?.scenes?.[key] || this.dialogueData?.scenes?.ch01_camp_intermission || [];
      if (lines.length > 0) await this.playDialogue(lines);
    };
    document.getElementById("btn-mute").onclick = () => this.toggleMuteSynced();
    document.getElementById("btn-end-turn").onclick = () => {
      if (this.isPlayerPhase && this.mode !== "BUSY" && !this.battleEnded) {
        this.audio.playSfx("ui_confirm");
        this.startEnemyPhase();
      }
    };
    document.getElementById("btn-cam-mode").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.camDragMode = this.camDragMode === "pan" ? "rotate" : "pan";
      const btn = document.getElementById("btn-cam-mode");
      const useEl = document.getElementById("cam-mode-use");
      if (useEl) useEl.setAttribute("href", this.camDragMode === "rotate" ? "#ico-orbit" : "#ico-pan");
      btn.classList.toggle("rotate-active", this.camDragMode === "rotate");
      this.showToast(this.camDragMode === "rotate" ? "單指旋轉視角模式" : "單指平移地圖模式");
    };
    document.getElementById("btn-rot-left").onclick = () => { this.audio.playSfx("ui_tap_tile"); this.targetCamYaw += Math.PI / 4; };
    document.getElementById("btn-rot-right").onclick = () => { this.audio.playSfx("ui_tap_tile"); this.targetCamYaw -= Math.PI / 4; };
    document.getElementById("btn-focus-unit").onclick = () => { this.audio.playSfx("ui_tap_tile"); this.cycleNextAlly(); };
    document.getElementById("btn-next-ally").onclick = () => { this.audio.playSfx("ui_tap_tile"); this.cycleNextAlly(); };

    document.getElementById("btn-open-unit-detail").onclick = () => {
      if (!this.selectedUnit) return;
      this.audio.playSfx("ui_tap_tile");
      const u = this.selectedUnit;
      const tierStr = u.tier >= 2 ? "★二轉" : "一轉";
      document.getElementById("stats-modal-title").textContent = `${u.name} Lv.${u.level} · ${u.classNameZh} (${tierStr})`;
      const expRow = document.getElementById("unit-exp-row");
      if (u.team === "player") {
        const expVal = u.exp || 0;
        expRow.classList.remove("hidden");
        expRow.innerHTML = `<span class="exp-lbl">EXP</span><div class="exp-track"><div class="exp-fill" style="width:${expVal}%"></div></div><span class="exp-val">${expVal} / 100</span>`;
      } else {
        expRow.classList.add("hidden");
      }
      this.openModal("stats-modal");
    };
    document.getElementById("btn-close-stats").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("stats-modal");
    };

    document.getElementById("btn-move").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.add("hidden");
      this.enterMoveMode();
    };
    document.getElementById("btn-undo-move").onclick = () => {
      this.audio.playSfx("ui_cancel");
      document.getElementById("skill-popover").classList.add("hidden");
      this.undoMove();
    };
    document.getElementById("btn-attack").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.add("hidden");
      this.enterAttackMode();
    };
    document.getElementById("btn-skills-open").onclick = () => {
      if (!this.selectedUnit || this.selectedUnit.hasActed || this.mode === "BUSY") return;
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.toggle("hidden");
    };
    document.getElementById("btn-close-skills").onclick = () => {
      this.audio.playSfx("ui_cancel");
      document.getElementById("skill-popover").classList.add("hidden");
    };
    document.getElementById("btn-equip").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("skill-popover").classList.add("hidden");
      this.openEquipModal(this.selectedUnit, false);
    };
    document.getElementById("btn-wait").onclick = () => {
      this.audio.playSfx("ui_confirm");
      document.getElementById("skill-popover").classList.add("hidden");
      this.waitUnit();
    };
    document.getElementById("btn-close-equip").onclick = () => {
      this.audio.playSfx("ui_cancel");
      this.closeModal("equip-modal");
    };

    document.getElementById("btn-skip-dialogue").onclick = (e) => {
      e.stopPropagation();
      this.audio.playSfx("ui_cancel");
      this.finishDialogue();
    };
    document.getElementById("dialogue-overlay").onclick = () => {
      this.audio.playSfx("ui_tap_tile");
      this.advanceDialogue();
    };
    document.getElementById("btn-restart-battle").onclick = () => this.startStage(this.currentStageId);
    document.getElementById("btn-next-stage").onclick = () => {
      if (this.mapData?.next_map_id) this.startStage(this.mapData.next_map_id);
    };
  }

  /**
   * Unified Mobile Pointer Events:
   * - 1-finger tap (<= 14px): Tap tile/unit
   * - 1-finger drag: Pan map (or Rotate 360° + Tilt Pitch when 🔄 mode is active)
   * - 2-finger pinch: Zoom; 2-finger slide left/right: Rotate 360°; 2-finger slide up/down: Tilt Pitch
   */
  bindTouchGestures() {
    const dom = this.renderer.domElement;
    dom.style.touchAction = "none";
    dom.addEventListener("contextmenu", (e) => e.preventDefault());

    dom.addEventListener("pointerdown", (e) => {
      if (this.mode === "TITLE") return;
      dom.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.tapStart = { x: e.clientX, y: e.clientY };
        this.dragMoved = 0;
        this.wasMultiTouch = false;
        if (this.isPlayerPhase && this.mode !== "BUSY" && !this.battleEnded) {
          const hit = this.raycastBoard(e.clientX, e.clientY);
          this.setTouchHoverPreview(hit);
        }
      } else if (this.activePointers.size === 2) {
        this.wasMultiTouch = true;
        this.setTouchHoverPreview(null);
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.lastPinchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      }
    });

    dom.addEventListener("pointermove", (e) => {
      if (!this.activePointers.has(e.pointerId) || this.mode === "TITLE") return;
      const prev = this.activePointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1 && !this.wasMultiTouch) {
        this.dragMoved += Math.hypot(dx, dy);
        if (this.dragMoved <= 16) {
          // Fine-tune finger aim before lifting without moving the camera!
          if (this.isPlayerPhase && this.mode !== "BUSY" && !this.battleEnded) {
            this.setTouchHoverPreview(this.raycastBoard(e.clientX, e.clientY));
          }
        } else {
          this.setTouchHoverPreview(null);
          if (this.camDragMode === "rotate") {
            // Single-finger smooth 360° orbit + pitch tilt
            this.targetCamYaw -= dx * 0.0085;
            this.targetCamPitch = Math.max(0.38, Math.min(1.18, this.targetCamPitch + dy * 0.006));
          } else {
            // Single-finger pan with generous margins so edge units can be centered!
            const panScale = this.camDistance * 0.0015;
            const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
            const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
            this.targetCamPivot.addScaledVector(right, -dx * panScale);
            this.targetCamPivot.addScaledVector(forward, dy * panScale * 1.25);
            this.targetCamPivot.x = Math.max(-2.5, Math.min(this.mapData.width + 1.5, this.targetCamPivot.x));
            this.targetCamPivot.z = Math.max(-2.5, Math.min(this.mapData.height + 1.5, this.targetCamPivot.z));
          }
        }
      } else if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        if (this.lastPinchDist > 0) {
          this.camDistance = Math.max(6.8, Math.min(24.0, this.camDistance - (dist - this.lastPinchDist) * 0.025));
        }
        if (this.lastPinchMid) {
          const mdx = mid.x - this.lastPinchMid.x;
          const mdy = mid.y - this.lastPinchMid.y;
          // Two-finger horizontal slide rotates yaw smoothly; vertical slide adjusts pitch!
          this.targetCamYaw -= mdx * 0.009;
          this.targetCamPitch = Math.max(0.38, Math.min(1.18, this.targetCamPitch + mdy * 0.006));
        }
        this.lastPinchDist = dist;
        this.lastPinchMid = mid;
      }
    });

    const handlePointerEnd = (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.delete(e.pointerId);

      if (this.activePointers.size === 0) {
        const finalHit = this.hoverHit;
        this.setTouchHoverPreview(null);
        if (!this.wasMultiTouch && this.dragMoved <= 16 && this.isPlayerPhase && this.mode !== "BUSY" && this.mode !== "TITLE" && !this.battleEnded) {
          const hit = finalHit || this.raycastBoard(e.clientX, e.clientY);
          if (hit) this.onBoardTap(hit.gx, hit.gy, hit.unit);
        }
        this.tapStart = null;
        this.dragMoved = 0;
        this.lastPinchDist = 0;
        this.lastPinchMid = null;
      }
    };

    dom.addEventListener("pointerup", handlePointerEnd);
    dom.addEventListener("pointercancel", handlePointerEnd);

    dom.addEventListener("wheel", (e) => {
      if (this.mode === "TITLE") return;
      this.camDistance = Math.max(6.8, Math.min(24.0, this.camDistance + e.deltaY * 0.01));
    }, { passive: true });
  }

  async startStage(stageId) {
    this.audio.unlock();
    this.audio.playSfx("ui_confirm");
    this.mode = "BUSY";
    this.battleEnded = false;
    this.turnNumber = 1;
    this.isPlayerPhase = true;
    this.triggeredEvents.clear();
    this.titleFx?.setActive(false);
    this.closeAllModals();
    document.getElementById("title-screen")?.classList.add("hidden");
    document.getElementById("phase-banner")?.classList.add("hidden");
    document.getElementById("top-bar").classList.remove("hidden");
    document.getElementById("cam-controls").classList.remove("hidden");
    document.getElementById("mini-unit-card").classList.remove("hidden");

    await this.loadStageDataOnly(stageId);
    this.updateHeader();
    this.renderAllyRoster();

    const bgmMap = {
      ch00_border_skirmish: "bgm_battle_skirmish",
      ch01_dawn_bridge: "bgm_battle_bridge",
      ch01_fortress_siege: "bgm_boss_kelvin",
      ch02_bleached_outskirts: "bgm_ch02_bleached",
      ch02_crystal_quarry: "bgm_ch02_bleached",
      ch02_observatory_ruins: "bgm_ch02_bleached"
    };
    this.audio.playBgm(bgmMap[stageId] || "bgm_battle_bridge");

    const openingKey = stageId === "ch01_dawn_bridge" ? "opening" : `${stageId}_opening`;
    const lines = this.dialogueData.scenes[openingKey] || [];
    if (lines.length > 0) await this.playDialogue(lines);

    // First-time player onboarding: show Tactical Codex once on Prologue
    if (stageId === "ch00_border_skirmish") {
      let seenGuide = false;
      try { seenGuide = localStorage.getItem("eclipse_guide_seen_v1") === "1"; } catch {}
      if (!seenGuide) {
        try { localStorage.setItem("eclipse_guide_seen_v1", "1"); } catch {}
        await new Promise((resolve) => {
          this.guideResolve = resolve;
          this.openModal("guide-modal");
        });
      }
    }

    this.audio.playSfx("ui_phase_player");
    await this.showBanner(`${this.mapData.title}`, "#e8cc8c");
    this.mode = "IDLE";
    const firstAlly = this.units.find((u) => u.alive && u.team === "player");
    if (firstAlly) {
      this.focusCameraOn(firstAlly.gx, firstAlly.gy);
      this.selectUnit(firstAlly, true);
    }
    this.saveToSlot("auto", true);
  }

  updateHeader() {
    document.getElementById("turn-badge").textContent = `TURN ${String(this.turnNumber).padStart(2, "0")}`;
    const pb = document.getElementById("phase-badge");
    pb.textContent = this.isPlayerPhase ? "我方回合" : "敵方回合";
    pb.className = `phase-tag ${this.isPlayerPhase ? "phase-player" : "phase-enemy"}`;
    const stageMeta = this.stages.find((s) => s.id === this.currentStageId);
    const stageTitleEl = document.getElementById("stage-name-display");
    if (stageTitleEl) stageTitleEl.textContent = stageMeta?.title || this.mapData?.title || "";
    document.getElementById("btn-end-turn").disabled = !this.isPlayerPhase;
    const campBtn = document.getElementById("btn-camp");
    if (campBtn) campBtn.classList.toggle("has-seals", this.promotionSeals > 0);
  }

  renderAllyRoster() {
    const readyCount = this.units.filter((u) => u.alive && u.team === "player" && !u.hasActed).length;
    const btn = document.getElementById("btn-next-ally");
    if (btn) btn.textContent = readyCount > 0 ? `›(${readyCount})` : "✓";
  }

  cycleNextAlly() {
    if (this.mode === "BUSY" || !this.isPlayerPhase) return;
    const ready = this.units.filter((u) => u.alive && u.team === "player" && !u.hasActed);
    const pool = ready.length > 0 ? ready : this.units.filter((u) => u.alive && u.team === "player");
    if (pool.length === 0) return;
    const curIdx = pool.indexOf(this.selectedUnit);
    const next = pool[(curIdx + 1) % pool.length];
    this.focusCameraOn(next.gx, next.gy);
    this.selectUnit(next, !next.hasMoved);
  }

  focusCameraOn(gx, gy) {
    const tile = this.tileMap.get(keyOf(gx, gy));
    if (!tile) return;
    this.targetCamPivot.set(tile.worldPos.x, 1.0, tile.worldPos.z);
  }

  setModeHint(_text) {
    // Kept intentionally minimal so the 2.5D battlefield stays completely clean
  }

  updateTerrainChip(gx, gy) {
    const tile = this.tileMap.get(keyOf(gx, gy));
    if (!tile) return;
    this.lastInspectedTile = [gx, gy];
    const info = TERRAIN_INFO[tile.terrain] || TERRAIN_INFO.grass;
    document.getElementById("terrain-name").textContent = info.name;
    document.getElementById("terrain-elev").textContent = `H${tile.elevation}`;
    const icoUse = document.getElementById("terrain-ico-use");
    if (icoUse) icoUse.setAttribute("href", `#${info.icon || "ico-grass"}`);
  }

  showTerrainInspector(gx, gy, forceOpen = false) {
    const tile = this.tileMap.get(keyOf(gx, gy));
    if (!tile) return;
    const info = TERRAIN_INFO[tile.terrain] || TERRAIN_INFO.grass;
    if (!forceOpen && !info.special) return;

    document.getElementById("ti-ico-use")?.setAttribute("href", `#${info.icon || "ico-grass"}`);
    document.getElementById("ti-name").textContent = info.name;
    document.getElementById("ti-elev").textContent = `H${tile.elevation}`;
    document.getElementById("ti-desc").textContent = info.desc || "";

    const badges = [];
    if (!info.passable) {
      badges.push(`<span class="ti-pill warn">不可通行</span>`);
    } else {
      badges.push(`<span class="ti-pill"><svg class="ico ico-sm"><use href="#ico-boot"/></svg>消耗 ${info.move_cost}</span>`);
    }
    if (info.def > 0) badges.push(`<span class="ti-pill"><svg class="ico ico-sm"><use href="#ico-shield"/></svg>防 +${info.def}</span>`);
    if (info.evade > 0) badges.push(`<span class="ti-pill">閃 +${info.evade}%</span>`);
    if (info.light_boost) badges.push(`<span class="ti-pill light"><svg class="ico ico-sm"><use href="#ico-sun"/></svg>光 +${Math.round(info.light_boost * 100)}%</span>`);
    if (info.dark_boost) badges.push(`<span class="ti-pill dark"><svg class="ico ico-sm"><use href="#ico-moon"/></svg>暗 +${Math.round(info.dark_boost * 100)}%</span>`);
    if (info.regen) badges.push(`<span class="ti-pill heal"><svg class="ico ico-sm"><use href="#ico-heart"/></svg>回復 +${Math.round(info.regen * 100)}%</span>`);

    document.getElementById("ti-badges").innerHTML = badges.join("");
    document.getElementById("terrain-inspector").classList.remove("hidden");
  }

  setTouchHoverPreview(hit) {
    this.hoverHit = hit;
    const pill = document.getElementById("touch-preview-pill");
    if (!hit) {
      if (this.cursorGroup) this.cursorGroup.visible = false;
      if (pill) pill.classList.add("hidden");
      return;
    }
    const tile = this.tileMap.get(keyOf(hit.gx, hit.gy));
    if (!tile) return;

    if (this.cursorGroup) {
      this.cursorGroup.position.set(tile.worldPos.x, tile.worldPos.y, tile.worldPos.z);
      this.cursorGroup.visible = true;
    }

    if (!pill) return;
    const k = keyOf(hit.gx, hit.gy);
    const info = TERRAIN_INFO[tile.terrain] || TERRAIN_INFO.grass;
    let label = `${info.name} H${tile.elevation}`;
    let kind = "info";

    if (this.mode === "MOVE") {
      if (this.reachableCache?.destSet.has(k)) {
        label = `移動 → ${info.name} H${tile.elevation}`;
        kind = "move";
      } else if (hit.unit && hit.unit.team !== this.selectedUnit?.team && this.isInBasicAttackRange(this.selectedUnit, hit.unit)) {
        const prev = this.calcDamage(this.selectedUnit, hit.unit, this.makeBasicSkill(this.selectedUnit), true);
        const ang = prev.attackAngle === "backstab" ? " · 背襲+30%" : prev.attackAngle === "flank" ? " · 側襲+15%" : "";
        label = `攻擊 ${hit.unit.name} · 預估 -${prev.amount}${ang}`;
        kind = "atk";
      }
    } else if (this.mode === "ATTACK" && this.targetTiles.has(k) && hit.unit && hit.unit.team !== this.selectedUnit?.team) {
      const prev = this.calcDamage(this.selectedUnit, hit.unit, this.makeBasicSkill(this.selectedUnit), true);
      const ang = prev.attackAngle === "backstab" ? " · 背襲+30%" : prev.attackAngle === "flank" ? " · 側襲+15%" : "";
      label = `攻擊 ${hit.unit.name} · 預估 -${prev.amount}${ang}`;
      kind = "atk";
    } else if (this.mode === "SKILL" && this.targetTiles.has(k)) {
      const sk = this.skills[this.activeSkillId];
      if (sk) {
        if (sk.type === "damage" && hit.unit && hit.unit.team !== this.selectedUnit?.team) {
          const prev = this.calcDamage(this.selectedUnit, hit.unit, sk, true);
          const ang = prev.attackAngle === "backstab" ? " · 背襲!" : "";
          label = `${sk.name} → ${hit.unit.name} (-${prev.amount}${ang})`;
          kind = "skill";
        } else {
          label = `施放 ${sk.name} → ${hit.unit ? hit.unit.name : info.name}`;
          kind = "skill";
        }
      }
    } else if (hit.unit) {
      label = `${hit.unit.name} Lv.${hit.unit.level} · HP ${hit.unit.hp}`;
    }

    pill.textContent = label;
    pill.className = `touch-preview-pill kind-${kind}`;
  }

  raycastBoard(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const aliveHitboxes = this.units.filter((u) => u.alive).map((u) => u.hitbox);
    const unitHits = this.raycaster.intersectObjects(aliveHitboxes, false);
    const tileHits = this.raycaster.intersectObjects(this.tileMeshes, false);

    // Prefer top-face tile hits over vertical cliff walls!
    const topTileHit = tileHits.find((h) => h.face && h.face.normal.y > 0.5) || tileHits[0] || null;
    const hitUnit = unitHits.length > 0 ? unitHits[0].object.userData.unit : null;

    const findNearestValidInSet = (validSet, point3d) => {
      if (!point3d || !validSet || validSet.size === 0) return null;
      let best = null;
      let bestDist = 0.62; // Gentle magnetic snap radius around tile center
      for (const k of validSet) {
        const t = this.tileMap.get(k);
        if (!t) continue;
        const d = Math.hypot(t.worldPos.x - point3d.x, t.worldPos.z - point3d.z);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      return best;
    };

    // Context-aware precision priority so units in front NEVER block blue/red tiles behind them!
    if (this.mode === "MOVE" && this.selectedUnit) {
      // 1. Direct tap on an in-range enemy -> attack immediately
      if (hitUnit && hitUnit.team !== this.selectedUnit.team && this.isInBasicAttackRange(this.selectedUnit, hitUnit)) {
        return { gx: hitUnit.gx, gy: hitUnit.gy, unit: hitUnit };
      }
      // 2. Direct top-face tap on a blue reachable tile
      if (topTileHit) {
        const { gx, gy } = topTileHit.object.userData;
        if (this.reachableCache?.destSet.has(keyOf(gx, gy))) {
          return { gx, gy, unit: this.getUnitAt(gx, gy) };
        }
        // 3. Magnetic snap if thumb slightly clipped the cliff edge of a blue reachable tile
        const snapped = findNearestValidInSet(this.reachableCache?.destSet, topTileHit.point);
        if (snapped) {
          return { gx: snapped.x, gy: snapped.y, unit: this.getUnitAt(snapped.x, snapped.y) };
        }
      }
    } else if ((this.mode === "ATTACK" || this.mode === "SKILL") && this.selectedUnit) {
      // 1. Direct tap on a valid target unit inside targetTiles
      if (hitUnit && this.targetTiles.has(keyOf(hitUnit.gx, hitUnit.gy))) {
        return { gx: hitUnit.gx, gy: hitUnit.gy, unit: hitUnit };
      }
      // 2. Direct tap or magnetic snap to a highlighted target tile
      if (topTileHit) {
        const { gx, gy } = topTileHit.object.userData;
        if (this.targetTiles.has(keyOf(gx, gy))) {
          return { gx, gy, unit: this.getUnitAt(gx, gy) };
        }
        const snapped = findNearestValidInSet(this.targetTiles, topTileHit.point);
        if (snapped) {
          return { gx: snapped.x, gy: snapped.y, unit: this.getUnitAt(snapped.x, snapped.y) };
        }
      }
    }

    // Default IDLE priority: direct unit tap first, else top-face tile
    if (hitUnit) {
      return { gx: hitUnit.gx, gy: hitUnit.gy, unit: hitUnit };
    }
    if (topTileHit) {
      const { gx, gy } = topTileHit.object.userData;
      return { gx, gy, unit: this.getUnitAt(gx, gy) };
    }
    return null;
  }

  clearPathPreview() {
    while (this.pathPreviewGroup.children.length > 0) {
      this.pathPreviewGroup.remove(this.pathPreviewGroup.children[0]);
    }
  }

  clearAoePreview() {
    while (this.aoePreviewGroup.children.length > 0) {
      this.aoePreviewGroup.remove(this.aoePreviewGroup.children[0]);
    }
  }

  clearPendingAction() {
    this.pendingAction = null;
    this.clearPathPreview();
    this.clearAoePreview();
    this.cursorGroup.visible = false;
  }

  drawPathPreview(path) {
    this.clearPathPreview();
    if (!path || path.length === 0) return;
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffe966 });
    const endMat = new THREE.MeshBasicMaterial({ color: 0x52ffb8 });
    path.forEach(([x, y], idx) => {
      const t = this.tileMap.get(keyOf(x, y));
      if (!t) return;
      const isEnd = idx === path.length - 1;
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(isEnd ? 0.18 : 0.1, 10, 8),
        isEnd ? endMat : dotMat
      );
      dot.position.set(t.worldPos.x, t.worldPos.y + 0.2, t.worldPos.z);
      this.pathPreviewGroup.add(dot);
    });
  }

  drawAoePreview(cx, cy, radius) {
    this.clearAoePreview();
    const coords = this.getTilesInRange(cx, cy, 0, radius);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffa62b, transparent: true, opacity: 0.58, depthWrite: false });
    for (const [x, y] of coords) {
      const t = this.tileMap.get(keyOf(x, y));
      if (!t) continue;
      const q = new THREE.Mesh(new THREE.PlaneGeometry(TILE_SIZE * 0.88, TILE_SIZE * 0.88), mat);
      q.rotation.x = -Math.PI / 2;
      q.position.set(t.worldPos.x, t.worldPos.y + 0.048, t.worldPos.z);
      this.aoePreviewGroup.add(q);
    }
  }

  getUnitAt(gx, gy) {
    return this.units.find((u) => u.alive && u.gx === gx && u.gy === gy) || null;
  }

  clearHighlights() {
    for (const tile of this.tileMap.values()) tile.hiGroup.visible = false;
    this.clearPendingAction();
  }

  highlightCoords(coords, fillHex, borderHex) {
    for (const [x, y] of coords) {
      const tile = this.tileMap.get(keyOf(x, y));
      if (tile) {
        tile.hiMat.color.setHex(fillHex);
        tile.borderMat.color.setHex(borderHex || fillHex);
        tile.hiGroup.visible = true;
      }
    }
  }

  selectUnit(unit, autoMove = false) {
    this.selectedUnit = unit;
    this.clearHighlights();
    const miniCard = document.getElementById("mini-unit-card");
    const cmdBox = document.getElementById("cmd-box");
    const skillPop = document.getElementById("skill-popover");
    skillPop.classList.add("hidden");

    if (!unit) {
      this.selectedRing.visible = false;
      cmdBox.classList.add("hidden");
      this.renderAllyRoster();
      return;
    }

    this.updateTerrainChip(unit.gx, unit.gy);
    this.selectedRing.position.set(unit.group.position.x, unit.group.position.y + 0.04, unit.group.position.z);
    this.selectedRing.visible = true;
    miniCard.classList.remove("hidden");

    const maxHp = this.getStat(unit, "hp");
    const maxMp = this.getStat(unit, "mp");
    const elemMap = { light: "ico-sun", dark: "ico-moon", neutral: "ico-star" };
    const elemUse = document.getElementById("unit-elem-use");
    const elemSvg = document.getElementById("unit-elem-ico");
    if (elemUse) elemUse.setAttribute("href", `#${elemMap[unit.element] || "ico-star"}`);
    if (elemSvg) elemSvg.setAttribute("class", `ico elem-ico ${unit.element || "neutral"}`);
    document.getElementById("unit-portrait").src = `./assets/portraits/${unit.portraitKey || unit.spriteKey}.png?v=hd2d3`;
    document.getElementById("unit-name").textContent = `${unit.name} Lv.${unit.level}`;
    document.getElementById("unit-class").textContent = unit.tier >= 2 ? `★${unit.classNameZh}` : unit.classNameZh;
    document.getElementById("hp-bar-fill").style.width = `${Math.round((unit.hp / maxHp) * 100)}%`;
    document.getElementById("hp-text").textContent = `${unit.hp}`;
    document.getElementById("mp-bar-fill").style.width = `${Math.round((unit.mp / maxMp) * 100)}%`;
    document.getElementById("mp-text").textContent = `${unit.mp}`;

    document.getElementById("unit-stats-grid").innerHTML =
      `<span class="stat-chip-ico"><svg><use href="#ico-swords"/></svg>${this.getStat(unit, "atk")}</span>` +
      `<span class="stat-chip-ico"><svg><use href="#ico-wand"/></svg>${this.getStat(unit, "mag")}</span>` +
      `<span class="stat-chip-ico"><svg><use href="#ico-shield"/></svg>${this.getStat(unit, "def")}</span>` +
      `<span class="stat-chip-ico"><svg><use href="#ico-star"/></svg>${this.getStat(unit, "res")}</span>` +
      `<span class="stat-chip-ico"><svg><use href="#ico-boot"/></svg>${this.getStat(unit, "move")}</span>` +
      `<span class="stat-chip-ico"><svg><use href="#ico-move"/></svg>J${this.getStat(unit, "jump")}</span>` +
      `<span class="stat-chip-ico"><svg><use href="#ico-crit"/></svg>${this.getStat(unit, "crit")}%</span>` +
      `<span class="stat-chip-ico"><svg><use href="#ico-target"/></svg>${this.getStat(unit, "attack_range")}</span>`;

    const wName = this.equipment[unit.equipment.weapon]?.name || "無";
    const aName = this.equipment[unit.equipment.armor]?.name || "無";
    const accName = this.equipment[unit.equipment.accessory]?.name || "無";
    document.getElementById("unit-equip-summary").textContent = `${wName} · ${aName} · ${accName}`;

    const canAct = unit.team === "player" && !unit.hasActed && this.isPlayerPhase;
    cmdBox.classList.toggle("hidden", !canAct);
    if (canAct) {
      this.rebuildSkillsUI(unit);
      this.updateCommandButtons();
      if (autoMove && !unit.hasMoved) {
        this.enterMoveMode();
      } else {
        this.mode = "IDLE";
      }
    } else {
      this.mode = "IDLE";
    }
    this.renderAllyRoster();
  }

  rebuildSkillsUI(unit) {
    const skillList = document.getElementById("skill-list");
    skillList.innerHTML = "";
    const elemMap = { light: "ico-sun", dark: "ico-moon", neutral: "ico-star" };
    for (const sid of unit.skills) {
      const s = this.skills[sid];
      if (!s) continue;
      const btn = document.createElement("button");
      btn.className = `skill-btn ${this.mode === "SKILL" && this.activeSkillId === sid ? "active" : ""}`;
      btn.disabled = unit.mp < s.mp_cost;
      const ico = elemMap[s.element] || "ico-skill";
      const rangeStr = s.range_min === s.range_max ? `射 ${s.range_max}` : `射 ${s.range_min}-${s.range_max}`;
      const aoeTag = s.aoe_radius > 0
        ? `<span class="skill-tag tag-aoe">範圍十字</span>`
        : `<span class="skill-tag">單體</span>`;
      const typeTag = s.type === "heal"
        ? `<span class="skill-tag tag-heal">治癒</span>`
        : s.type === "buff"
        ? `<span class="skill-tag tag-heal">強化</span>`
        : `<span class="skill-tag">${s.damage_kind === "magic" ? "魔法" : "物理"} ${Math.round((s.power || 1) * 100)}%</span>`;
      btn.innerHTML = `
        <div class="skill-btn-top">
          <span class="skill-btn-name"><svg class="ico elem-ico ${s.element || "neutral"}"><use href="#${ico}"/></svg>${s.name}</span>
          <span class="skill-mp-pill"><svg class="bar-ico mp-ico"><use href="#ico-drop"/></svg>${s.mp_cost}</span>
        </div>
        <div class="skill-meta-row">
          <span class="skill-tag">${rangeStr}</span>${aoeTag}${typeTag}
        </div>
        <div class="skill-desc">${s.description || ""}</div>
      `;
      btn.onclick = () => {
        document.getElementById("skill-popover").classList.add("hidden");
        this.enterSkillMode(sid);
      };
      skillList.appendChild(btn);
    }
  }

  updateCommandButtons() {
    if (!this.selectedUnit) return;
    const u = this.selectedUnit;
    const btnMove = document.getElementById("btn-move");
    const btnUndo = document.getElementById("btn-undo-move");
    const btnAtk = document.getElementById("btn-attack");
    const btnSkill = document.getElementById("btn-skills-open");
    const canUndo = u.hasMoved && !u.hasActed && Boolean(u.preMovePos);
    btnMove.classList.toggle("hidden", canUndo);
    btnUndo.classList.toggle("hidden", !canUndo);
    btnMove.disabled = u.hasMoved;
    btnMove.classList.toggle("active", this.mode === "MOVE");
    btnAtk.disabled = u.hasActed;
    btnAtk.classList.toggle("active", this.mode === "ATTACK");
    btnSkill.classList.toggle("active", this.mode === "SKILL");
    this.rebuildSkillsUI(u);
  }

  computeReachable(unit) {
    const startKey = keyOf(unit.gx, unit.gy);
    const movePts = this.getStat(unit, "move");
    const jumpH = this.getStat(unit, "jump");
    const blocked = new Set();
    const allies = new Set();
    for (const u of this.units) {
      if (u.alive && u !== unit) {
        (u.team === unit.team ? allies : blocked).add(keyOf(u.gx, u.gy));
      }
    }

    const cost = new Map([[startKey, 0]]);
    const cameFrom = new Map([[startKey, null]]);
    const queue = [[unit.gx, unit.gy]];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    while (queue.length > 0) {
      queue.sort((a, b) => cost.get(keyOf(a[0], a[1])) - cost.get(keyOf(b[0], b[1])));
      const [cx, cy] = queue.shift();
      const curKey = keyOf(cx, cy);
      const curTile = this.tileMap.get(curKey);

      for (const [dx, dy] of dirs) {
        const nx = cx + dx, ny = cy + dy;
        const nk = keyOf(nx, ny);
        const nt = this.tileMap.get(nk);
        if (!nt || blocked.has(nk)) continue;
        const info = TERRAIN_INFO[nt.terrain] || TERRAIN_INFO.grass;
        if (!info.passable) continue;
        if (Math.abs(nt.elevation - curTile.elevation) > jumpH) continue;
        const newCost = cost.get(curKey) + info.move_cost;
        if (newCost <= movePts && (!cost.has(nk) || newCost < cost.get(nk))) {
          cost.set(nk, newCost);
          cameFrom.set(nk, curKey);
          queue.push([nx, ny]);
        }
      }
    }

    const destinations = [];
    const destSet = new Set();
    for (const k of cost.keys()) {
      if (k !== startKey && !allies.has(k)) {
        const [x, y] = k.split(",").map(Number);
        destinations.push([x, y]);
        destSet.add(k);
      }
    }
    return { destinations, destSet, cameFrom };
  }

  reconstructPath(cameFrom, destKey) {
    const path = [];
    let cur = destKey;
    while (cur && cameFrom.get(cur) !== null) {
      const [x, y] = cur.split(",").map(Number);
      path.unshift([x, y]);
      cur = cameFrom.get(cur);
    }
    return path;
  }

  getTilesInRange(ox, oy, minR, maxR) {
    const res = [];
    for (const tile of this.tileMap.values()) {
      const d = Math.abs(tile.x - ox) + Math.abs(tile.y - oy);
      if (d >= minR && d <= maxR) res.push([tile.x, tile.y]);
    }
    return res;
  }

  getEffectiveAttackRange(unit) {
    let range = this.getStat(unit, "attack_range");
    const uTile = this.tileMap.get(keyOf(unit.gx, unit.gy));
    if (range >= 2 && uTile && uTile.elevation >= 3) range += 1;
    return range;
  }

  isInBasicAttackRange(attacker, defender) {
    const d = Math.abs(attacker.gx - defender.gx) + Math.abs(attacker.gy - defender.gy);
    return d >= 1 && d <= this.getEffectiveAttackRange(attacker);
  }

  enterMoveMode() {
    if (!this.selectedUnit || this.selectedUnit.hasMoved || this.mode === "BUSY") return;
    this.reachableCache = this.computeReachable(this.selectedUnit);
    this.clearHighlights();
    this.highlightCoords(this.reachableCache.destinations, 0x2699ff, 0x99e0ff);

    const atkEnemies = this.units
      .filter((u) => u.alive && u.team !== this.selectedUnit.team && this.isInBasicAttackRange(this.selectedUnit, u))
      .map((u) => [u.gx, u.gy]);
    if (atkEnemies.length > 0) this.highlightCoords(atkEnemies, 0xf2384c, 0xff99a4);

    this.mode = "MOVE";
    this.updateCommandButtons();
    this.setModeHint(`點藍色格預覽移動，再點一次或按「確認」執行`);
  }

  undoMove() {
    const u = this.selectedUnit;
    if (!u || !u.hasMoved || u.hasActed || !u.preMovePos || this.mode === "BUSY") return;
    const [ox, oy] = u.preMovePos;
    const tile = this.tileMap.get(keyOf(ox, oy));
    u.gx = ox;
    u.gy = oy;
    u.group.position.copy(tile.worldPos);
    if (u.preMoveFacing) {
      this.setUnitFacing(u, u.preMoveFacing[0], u.preMoveFacing[1]);
    }
    u.hasMoved = false;
    u.preMovePos = null;
    u.preMoveFacing = null;
    this.selectUnit(u, true);
  }

  enterAttackMode() {
    if (!this.selectedUnit || this.selectedUnit.hasActed || this.mode === "BUSY") return;
    const range = this.getEffectiveAttackRange(this.selectedUnit);
    const coords = this.getTilesInRange(this.selectedUnit.gx, this.selectedUnit.gy, 1, range);
    this.targetTiles = new Set(coords.map(([x, y]) => keyOf(x, y)));
    this.clearHighlights();
    this.highlightCoords(coords, 0xf2384c, 0xff9ea8);
    this.mode = "ATTACK";
    this.updateCommandButtons();
    this.setModeHint(`點擊紅格內的敵人查看傷害預測，再確認攻擊`);
  }

  enterSkillMode(skillId) {
    if (!this.selectedUnit || this.selectedUnit.hasActed || this.mode === "BUSY") return;
    const s = this.skills[skillId];
    if (!s || this.selectedUnit.mp < s.mp_cost) return;
    this.activeSkillId = skillId;
    const coords = this.getTilesInRange(this.selectedUnit.gx, this.selectedUnit.gy, s.range_min, s.range_max);
    this.targetTiles = new Set(coords.map(([x, y]) => keyOf(x, y)));
    this.clearHighlights();
    if (s.type === "damage") this.highlightCoords(coords, 0xb84dff, 0xe8b8ff);
    else this.highlightCoords(coords, 0x2de080, 0xa8ffd0);
    this.mode = "SKILL";
    this.updateCommandButtons();
    this.setModeHint(`【${s.name}】點高亮格預覽目標，再按「確認施放」`);
  }

  saveUnitProgress(unit) {
    if (!unit || unit.team !== "player") return;
    this.partyProgress.set(unit.unit_id, {
      unit_id: unit.unit_id,
      name: unit.name,
      class_id: unit.class_id,
      level: unit.level,
      exp: unit.exp || 0,
      equipment: { ...unit.equipment }
    });
  }

  async gainExp(unit, amount) {
    if (!unit || unit.team !== "player" || !unit.alive || amount <= 0) return;
    unit.exp = (unit.exp || 0) + amount;
    this.spawnFloatingText(unit.group.position, `+${amount} EXP`, "#ffe484");
    let leveledUp = false;
    while (unit.exp >= 100) {
      unit.exp -= 100;
      unit.level += 1;
      leveledUp = true;
    }
    if (leveledUp) {
      unit.hp = this.getStat(unit, "hp");
      unit.mp = this.getStat(unit, "mp");
      this.redrawHpBar(unit);
      this.audio.playSfx("ui_phase_player");
      this.spawnFloatingText(unit.group.position, `★ LEVEL UP! Lv.${unit.level}`, "#fff08a");
      if (this.vfx) await this.vfx.playLevelUpAura(unit.group.position, false);
    }
    this.saveUnitProgress(unit);
    if (this.selectedUnit === unit) {
      document.getElementById("unit-name").textContent = `${unit.name} Lv.${unit.level}`;
    }
  }

  async promoteUnitById(unitId) {
    const entry = this.partyProgress.get(unitId);
    if (!entry || this.promotionSeals <= 0) return;
    const curCls = this.classes[entry.class_id];
    if (!curCls?.promotes_to) return;
    const nextCls = this.classes[curCls.promotes_to];
    if (!nextCls) return;

    this.promotionSeals -= 1;
    entry.class_id = nextCls.id;

    // Sync immediately to active unit on the battlefield if present
    const liveUnit = this.units.find((u) => u.unit_id === unitId && u.team === "player");
    if (liveUnit) {
      liveUnit.class_id = nextCls.id;
      liveUnit.tier = nextCls.tier || 2;
      liveUnit.classNameZh = nextCls.name;
      liveUnit.element = nextCls.element;
      liveUnit.baseStats = { ...nextCls.base_stats, move: nextCls.move, jump: nextCls.jump, attack_range: nextCls.attack_range };
      liveUnit.skills = [...nextCls.skills];
      liveUnit.hp = this.getStat(liveUnit, "hp");
      liveUnit.mp = this.getStat(liveUnit, "mp");
      if (liveUnit.ring?.material) {
        liveUnit.ring.material.color.setHex(0xffe46b);
      }
      this.redrawHpBar(liveUnit);
      this.saveUnitProgress(liveUnit);

      this.audio.playSfx("ui_phase_player");
      if (this.mode !== "TITLE" && liveUnit.alive) {
        this.spawnFloatingText(liveUnit.group.position, `★ 二轉：${nextCls.name}!`, "#ffe87a");
        if (this.vfx) this.vfx.playLevelUpAura(liveUnit.group.position, true);
      }
      if (this.selectedUnit === liveUnit) {
        this.selectUnit(liveUnit, false);
      }
    } else {
      this.audio.playSfx("ui_phase_player");
    }

    this.updateHeader();
    this.renderCampModal();
  }

  openCampModal() {
    this.renderCampModal();
    this.openModal("camp-modal");
  }

  renderCampModal() {
    document.getElementById("camp-seals-badge").textContent = `轉職聖印 ×${this.promotionSeals}`;
    const rosterEl = document.getElementById("camp-roster");
    rosterEl.innerHTML = "";

    const activePlayerUnits = this.units.filter((u) => u.team === "player");
    const listEntries = (this.mode !== "TITLE" && activePlayerUnits.length > 0)
      ? activePlayerUnits.map((u) => ({ unit: u, progress: this.partyProgress.get(u.unit_id) || u }))
      : Array.from(this.partyProgress.values()).map((p) => ({
          unit: this.units.find((u) => u.unit_id === p.unit_id && u.team === "player") || null,
          progress: p
        }));

    for (const { unit, progress } of listEntries) {
      const cls = this.classes[progress.class_id];
      if (!cls) continue;
      const isTier2 = (cls.tier || 1) >= 2;
      const nextCls = cls.promotes_to ? this.classes[cls.promotes_to] : null;
      const eq = unit ? unit.equipment : progress.equipment;
      const lvl = unit ? unit.level : progress.level;
      const exp = unit ? (unit.exp || 0) : (progress.exp || 0);

      // Compute preview stats cleanly
      const calcPreview = (stat) => {
        let v = (cls.base_stats[stat] !== undefined ? cls.base_stats[stat] : cls[stat]) || 0;
        if (["hp", "mp", "atk", "mag", "def", "res"].includes(stat)) {
          v += Math.round(v * 0.06 * (lvl - 1));
        }
        for (const slot of ["weapon", "armor", "accessory"]) {
          const eid = eq?.[slot];
          if (eid && this.equipment[eid]?.bonuses?.[stat]) v += this.equipment[eid].bonuses[stat];
        }
        return v;
      };

      const wName = this.equipment[eq?.weapon]?.name || "無";
      const aName = this.equipment[eq?.armor]?.name || "無";
      const accName = this.equipment[eq?.accessory]?.name || "無";

      const card = document.createElement("div");
      card.className = `camp-unit-card ${isTier2 ? "tier2" : ""}`;
      card.innerHTML = `
        <div class="camp-card-top">
          <img class="camp-portrait" src="./assets/portraits/${cls.sprite}.png?v=hd2d3" alt="${progress.name}" />
          <div class="camp-unit-meta">
            <div class="camp-name-line">
              <span class="camp-unit-name">${progress.name} Lv.${lvl}</span>
              <span class="tier-pill ${isTier2 ? "t2" : "t1"}">${isTier2 ? "二轉覺醒" : "一轉"}</span>
            </div>
            <div class="camp-class-name">${cls.name}${nextCls ? ` → ${nextCls.name}` : "（已達最高階）"}</div>
            <div class="exp-row">
              <span class="exp-lbl">EXP</span>
              <div class="exp-track"><div class="exp-fill" style="width:${exp}%"></div></div>
              <span class="exp-val">${exp}/100</span>
            </div>
          </div>
        </div>
        <div class="camp-stats-line">
          HP ${calcPreview("hp")}｜攻 ${calcPreview("atk")}｜魔 ${calcPreview("mag")}｜防 ${calcPreview("def")}｜移 ${calcPreview("move")}｜射 ${calcPreview("attack_range")}<br/>
          裝：${wName} / ${aName} / ${accName}
        </div>
        <div class="camp-card-actions">
          <button class="btn-camp-eq">更換裝備</button>
          <button class="btn-camp-promote ${isTier2 ? "promoted" : ""}" ${(!nextCls || this.promotionSeals <= 0) ? "disabled" : ""}>
            ${isTier2 ? "已二轉覺醒" : (this.promotionSeals > 0 ? `進階 → ${nextCls.name}` : "需要轉職聖印")}
          </button>
        </div>
      `;

      card.querySelector(".btn-camp-eq").onclick = () => {
        this.audio.playSfx("ui_tap_tile");
        this.openEquipModal(unit || progress, true);
      };
      const promoBtn = card.querySelector(".btn-camp-promote");
      if (nextCls && this.promotionSeals > 0) {
        promoBtn.onclick = () => this.promoteUnitById(progress.unit_id);
      }

      rosterEl.appendChild(card);
    }
  }

  openEquipModal(target = null, fromCamp = false) {
    const unit = target?.group ? target : (fromCamp ? this.units.find((u) => u.unit_id === target?.unit_id && u.team === "player") : this.selectedUnit);
    const progressEntry = this.partyProgress.get(target?.unit_id || unit?.unit_id);
    if (!unit && !progressEntry) return;
    if (unit && unit.team !== "player") return;

    const displayName = unit ? unit.name : progressEntry.name;
    document.getElementById("equip-modal-title").textContent = `${displayName} · 裝備替換`;

    const list = document.getElementById("equip-list");
    list.innerHTML = "";
    const slotZh = { weapon: "武器", armor: "防具", accessory: "飾品" };
    for (const eqId of PARTY_INVENTORY) {
      const eq = this.equipment[eqId];
      if (!eq) continue;
      const btn = document.createElement("button");
      btn.className = "equip-item-btn";
      const bonusStr = Object.entries(eq.bonuses).map(([k, v]) => `${k.toUpperCase()}+${v}`).join(" ");
      btn.innerHTML = `<div class="equip-item-title">[${slotZh[eq.slot]}] ${eq.name} （${bonusStr}）</div><div class="equip-item-desc">${eq.description}</div>`;
      btn.onclick = () => {
        this.audio.playSfx("ui_equip_swap");
        if (progressEntry) progressEntry.equipment[eq.slot] = eqId;
        if (unit) {
          const ratio = unit.hp / this.getStat(unit, "hp");
          unit.equipment[eq.slot] = eqId;
          unit.hp = Math.max(1, Math.min(this.getStat(unit, "hp"), Math.round(ratio * this.getStat(unit, "hp"))));
          unit.mp = Math.min(unit.mp, this.getStat(unit, "mp"));
          this.redrawHpBar(unit);
          this.saveUnitProgress(unit);
          if (!fromCamp && this.selectedUnit === unit) {
            this.selectUnit(unit, !unit.hasMoved);
          }
        }
        this.closeModal("equip-modal");
        if (fromCamp) this.renderCampModal();
      };
      list.appendChild(btn);
    }
    this.openModal("equip-modal", fromCamp);
  }

  waitUnit() {
    if (!this.selectedUnit || this.mode === "BUSY") return;
    this.markUnitDone(this.selectedUnit);
    this.clearHighlights();
    this.selectUnit(this.selectedUnit, false);
    this.mode = "IDLE";
    this.checkAutoEndPlayerPhase();
  }

  markUnitDone(unit) {
    unit.hasMoved = true;
    unit.hasActed = true;
    unit.preMovePos = null;
    unit.spriteMat.color.setHex(0x8c8ca6);
  }

  /**
   * Direct 1-Tap Mobile Action Handler — Zero confirmation strips:
   * - MOVE mode: Tap blue tile to move immediately (use ↩ 撤銷 to undo), or tap red enemy in range to attack immediately.
   * - ATTACK mode: Tap red enemy to attack immediately.
   * - SKILL mode: Tap highlighted tile to cast skill immediately.
   */
  async onBoardTap(gx, gy, clickedUnit) {
    this.updateTerrainChip(gx, gy);
    const k = keyOf(gx, gy);

    if (this.mode === "MOVE") {
      if (this.reachableCache?.destSet.has(k)) {
        document.getElementById("terrain-inspector").classList.add("hidden");
        await this.executeMove(this.selectedUnit, gx, gy);
        return;
      }
      if (clickedUnit && clickedUnit.team !== this.selectedUnit.team && this.isInBasicAttackRange(this.selectedUnit, clickedUnit)) {
        document.getElementById("terrain-inspector").classList.add("hidden");
        await this.executeBasicAttack(this.selectedUnit, clickedUnit);
        return;
      }
    } else if (this.mode === "ATTACK") {
      if (this.targetTiles.has(k) && clickedUnit && clickedUnit.team !== this.selectedUnit.team) {
        document.getElementById("terrain-inspector").classList.add("hidden");
        await this.executeBasicAttack(this.selectedUnit, clickedUnit);
        return;
      }
    } else if (this.mode === "SKILL") {
      if (this.targetTiles.has(k)) {
        document.getElementById("terrain-inspector").classList.add("hidden");
        await this.executeSkill(this.selectedUnit, this.activeSkillId, gx, gy);
        return;
      }
    }

    if (clickedUnit) {
      this.audio.playSfx("ui_tap_tile");
      document.getElementById("terrain-inspector").classList.add("hidden");
      this.selectUnit(clickedUnit, clickedUnit.team === "player" && !clickedUnit.hasMoved);
    } else {
      const tile = this.tileMap.get(k);
      const info = tile ? TERRAIN_INFO[tile.terrain] : null;
      if (info?.special) {
        this.audio.playSfx("ui_tap_tile");
        this.showTerrainInspector(gx, gy, true);
      } else {
        document.getElementById("terrain-inspector").classList.add("hidden");
      }
      this.selectUnit(null);
    }
  }

  async animateMoveAlongPath(unit, path) {
    unit.busyAnim = true;
    for (const [nx, ny] of path) {
      const targetPos = this.tileMap.get(keyOf(nx, ny)).worldPos;
      this.setUnitFacing(unit, targetPos.x - unit.group.position.x, targetPos.z - unit.group.position.z);
      unit.setFrame(1);
      this.audio.playSfx("combat_step");

      const start = unit.group.position.clone();
      const dur = 145;
      const t0 = performance.now();
      await new Promise((resolve) => {
        const step = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          unit.group.position.lerpVectors(start, targetPos, p);
          unit.group.position.y += Math.sin(p * Math.PI) * 0.34;
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
      unit.gx = nx;
      unit.gy = ny;
    }
    unit.setFrame(0);
    unit.busyAnim = false;
  }

  async executeMove(unit, gx, gy) {
    this.mode = "BUSY";
    this.clearHighlights();
    unit.preMovePos = [unit.gx, unit.gy];
    unit.preMoveFacing = [unit.facingDir.x, unit.facingDir.z];
    const path = this.reconstructPath(this.reachableCache.cameFrom, keyOf(gx, gy));
    await this.animateMoveAlongPath(unit, path);
    unit.hasMoved = true;
    this.mode = "IDLE";
    this.selectUnit(unit, false);
    const hasEnemyInRange = this.units.some((u) => u.alive && u.team !== unit.team && this.isInBasicAttackRange(unit, u));
    if (hasEnemyInRange) {
      this.enterAttackMode();
    }
  }

  makeBasicSkill(attacker) {
    const isMagic = ["priestess", "solar_oracle", "arcane_mage", "astral_archmage", "dark_mage"].includes(attacker.class_id);
    const isBow = ["holy_ranger", "gale_sniper", "dark_archer"].includes(attacker.class_id);
    return {
      damage_kind: isMagic ? "magic" : "physical",
      element: attacker.element,
      power: 1.0,
      vfx: isBow ? "arrow_shot" : (attacker.element === "light" ? "holy_slash" : "shadow_slash")
    };
  }

  async playAttackAnim(unit, targetPos) {
    unit.busyAnim = true;
    this.setUnitFacing(unit, targetPos.x - unit.group.position.x, targetPos.z - unit.group.position.z);
    unit.setFrame(2);

    const orig = unit.group.position.clone();
    const dir = targetPos.clone().sub(orig);
    dir.y = 0;
    if (dir.lengthSq() > 0.001) dir.normalize();
    const lunge = orig.clone().addScaledVector(dir, 0.34);

    await new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 220);
        const k = p < 0.5 ? p * 2 : (1 - p) * 2;
        unit.group.position.lerpVectors(orig, lunge, k);
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    unit.setFrame(0);
    unit.busyAnim = false;
  }

  getAttackAngle(attacker, defender) {
    if (!attacker || !defender || !defender.facingDir) return "front";
    const dx = defender.group.position.x - attacker.group.position.x;
    const dz = defender.group.position.z - attacker.group.position.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) return "front";
    // Attack vector points from attacker -> defender. If it aligns with defender's facingDir, attacker is BEHIND defender!
    const backDot = (dx / len) * defender.facingDir.x + (dz / len) * defender.facingDir.z;
    if (backDot > 0.45) return "backstab";
    if (backDot > -0.45) return "flank";
    return "front";
  }

  calcDamage(attacker, defender, skill, deterministic = false) {
    const kind = skill.damage_kind || "physical";
    const elem = skill.element || attacker.element;
    const power = skill.power || 1.0;
    const atkStat = this.getStat(attacker, kind === "physical" ? "atk" : "mag");
    let defStat = this.getStat(defender, kind === "physical" ? "def" : "res");

    const atkTile = this.tileMap.get(keyOf(attacker.gx, attacker.gy));
    const defTile = this.tileMap.get(keyOf(defender.gx, defender.gy));
    const defInfo = TERRAIN_INFO[defTile.terrain] || TERRAIN_INFO.grass;
    defStat += defInfo.def || 0;

    let raw = Math.max(6, (atkStat * 1.45 - defStat * 0.72) * power);
    const elevDiff = atkTile.elevation - defTile.elevation;
    let elevMult = 1.0;
    if (elevDiff > 0) elevMult += Math.min(0.36, elevDiff * 0.12);
    else if (elevDiff < 0) elevMult += Math.max(-0.30, elevDiff * 0.10);

    let elemMult = 1.0;
    let elemAdv = false;
    if ((elem === "light" && defender.element === "dark") || (elem === "dark" && defender.element === "light")) {
      elemMult = 1.25;
      elemAdv = true;
    }
    const atkInfo = TERRAIN_INFO[atkTile.terrain] || TERRAIN_INFO.grass;
    if (elem === "light" && atkInfo.light_boost) elemMult += atkInfo.light_boost;
    if (elem === "dark" && atkInfo.dark_boost) elemMult += atkInfo.dark_boost;

    // Backstab (+30% dmg, +20% crit) & Flank (+15% dmg, +10% crit)
    const attackAngle = this.getAttackAngle(attacker, defender);
    const angleMult = attackAngle === "backstab" ? 1.30 : attackAngle === "flank" ? 1.15 : 1.0;
    const angleCritBonus = attackAngle === "backstab" ? 20 : attackAngle === "flank" ? 10 : 0;

    const critChance = Math.min(85, Math.max(5, this.getStat(attacker, "crit") + angleCritBonus));
    const isCrit = deterministic ? false : (Math.random() * 100 <= critChance);
    const amount = Math.max(4, Math.round(raw * elevMult * elemMult * angleMult * (isCrit ? 1.5 : 1.0)));
    return { amount, isCrit, elevDiff, elemAdv, critChance, attackAngle };
  }

  async playVFX(vfxType, worldPos) {
    this.audio.playSfx(vfxType);
    const colorMap = {
      holy_slash: 0xffe46b, radiant_pillar: 0xfff08a, shadow_slash: 0xd040ff,
      dark_nova: 0x9c28e8, starfall: 0x62d9ff, heal_aura: 0x4ef597
    };
    const col = colorMap[vfxType] || 0xffe488;
    let mesh;
    if (vfxType === "radiant_pillar") {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 5.2, 16),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
      );
      mesh.position.set(worldPos.x, worldPos.y + 2.6, worldPos.z);
    } else if (vfxType === "dark_nova" || vfxType === "starfall") {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 16, 12),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
      );
      mesh.position.set(worldPos.x, worldPos.y + (vfxType === "starfall" ? 3.5 : 0.6), worldPos.z);
    } else if (vfxType === "heal_aura") {
      mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.52, 0.08, 10, 24),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 })
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(worldPos.x, worldPos.y + 0.25, worldPos.z);
    } else {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.14, 0.14),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 })
      );
      mesh.position.set(worldPos.x, worldPos.y + 0.78, worldPos.z);
      mesh.rotation.z = -0.65;
    }
    this.scene.add(mesh);

    const dur = 300;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        if (vfxType === "dark_nova") {
          const s = 0.4 + p * 2.5;
          mesh.scale.set(s, s * 0.7, s);
        } else if (vfxType === "starfall") {
          mesh.position.y = worldPos.y + 3.5 * (1 - p) + 0.35;
          mesh.scale.setScalar(p > 0.7 ? 1 + (p - 0.7) * 5 : 0.7);
        } else if (vfxType === "heal_aura") {
          mesh.position.y = worldPos.y + 0.25 + p * 1.2;
        } else if (vfxType === "radiant_pillar") {
          mesh.scale.set(1.2 - p * 0.4, 1, 1.2 - p * 0.4);
        } else {
          mesh.rotation.z = -0.65 + p * 1.5;
          mesh.scale.setScalar(1 + p * 0.35);
        }
        mesh.material.opacity = 1 - p;
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    this.scene.remove(mesh);
  }

  spawnFloatingText(worldPos, text, color) {
    const v = worldPos.clone().add(new THREE.Vector3(0, 1.55, 0));
    v.project(this.camera);
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement("div");
    el.className = "float-num";
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    document.getElementById("floating-layer").appendChild(el);
    setTimeout(() => el.remove(), 980);
  }

  async applyDamage(unit, amount, isCrit = false, attacker = null) {
    this.audio.playSfx(isCrit ? "combat_hit_crit" : "combat_hit_normal");
    unit.hp = Math.max(0, unit.hp - amount);
    this.redrawHpBar(unit);
    unit.busyAnim = true;
    unit.setFrame(3);
    unit.spriteMat.color.setHex(0xff5555);
    await sleep(230);
    unit.spriteMat.color.setHex(unit.hasActed ? 0x8c8ca6 : 0xffffff);
    unit.setFrame(0);
    unit.busyAnim = false;

    if (unit.hp <= 0 && unit.alive) {
      this.audio.playSfx("combat_unit_ko");
      unit.alive = false;
      unit.group.visible = false;
      this.renderAllyRoster();
      if (attacker && attacker.team === "player" && unit.team === "enemy") {
        await this.gainExp(attacker, unit.is_boss ? 120 : 65);
      }
      await this.checkBattleEnd(unit);
    } else if (unit.alive && unit.is_boss && unit.hp <= this.getStat(unit, "hp") * 0.5) {
      const halfKey = `${this.currentStageId}_boss_half`;
      if (!this.triggeredEvents.has(halfKey) && this.dialogueData?.scenes?.[halfKey]) {
        this.triggeredEvents.add(halfKey);
        await this.playDialogue(this.dialogueData.scenes[halfKey]);
      }
    }
  }

  async executeBasicAttack(attacker, defender) {
    this.mode = "BUSY";
    this.clearHighlights();
    const skill = this.makeBasicSkill(attacker);
    // Evaluate backstab/flank BEFORE defender turns to face attacker
    const res = this.calcDamage(attacker, defender, skill);
    const dx = defender.group.position.x - attacker.group.position.x;
    const dz = defender.group.position.z - attacker.group.position.z;
    this.setUnitFacing(attacker, dx, dz);
    if (res.attackAngle !== "backstab") {
      // Face-to-face clash!
      this.setUnitFacing(defender, -dx, -dz);
    }
    this.audio.playSfx(skill.vfx === "arrow_shot" ? "shadow_slash" : skill.vfx);
    await this.vfx.playChoreographedSkill(attacker, defender.group.position, skill, false);
    // On backstab impact, defender whips around to face their ambusher!
    this.setUnitFacing(defender, -dx, -dz);
    const anglePrefix = res.attackAngle === "backstab" ? "背襲! " : res.attackAngle === "flank" ? "側襲! " : "";
    const tagColor = res.attackAngle === "backstab" ? "#ffb84d" : res.isCrit ? "#ffe159" : "#ff636e";
    this.spawnFloatingText(defender.group.position, `${anglePrefix}-${res.amount}${res.isCrit ? " 暴擊!" : ""}`, tagColor);
    const wasAlive = defender.alive;
    await this.applyDamage(defender, res.amount, res.isCrit, attacker);
    if (wasAlive && defender.alive && attacker.team === "player") {
      await this.gainExp(attacker, 28);
    }

    this.markUnitDone(attacker);
    this.mode = "IDLE";
    this.selectUnit(attacker, false);
    if (!this.battleEnded && attacker.team === "player") this.checkAutoEndPlayerPhase();
  }

  async executeSkill(caster, skillId, cx, cy) {
    this.mode = "BUSY";
    this.clearHighlights();
    const skill = this.skills[skillId];
    caster.mp = Math.max(0, caster.mp - skill.mp_cost);

    const centerPos = this.tileMap.get(keyOf(cx, cy)).worldPos;
    this.setUnitFacing(caster, centerPos.x - caster.group.position.x, centerPos.z - caster.group.position.z);

    // Pre-calculate damage results so backstab/flank uses pre-impact facing, and face-to-face non-backstab targets turn toward caster
    const aoeCoords = this.getTilesInRange(cx, cy, 0, skill.aoe_radius || 0);
    const preCalcs = new Map();
    if (skill.type === "damage") {
      for (const [tx, ty] of aoeCoords) {
        const t = this.getUnitAt(tx, ty);
        if (t && t.team !== caster.team) {
          const res = this.calcDamage(caster, t, skill);
          preCalcs.set(t, res);
          if (res.attackAngle !== "backstab") {
            this.setUnitFacing(t, caster.group.position.x - t.group.position.x, caster.group.position.z - t.group.position.z);
          }
        }
      }
    }

    this.audio.playSfx(skill.vfx);
    await this.vfx.playChoreographedSkill(caster, centerPos, skill, true);

    let hitSupportOrDamage = false;
    let scoredKill = false;
    for (const [tx, ty] of aoeCoords) {
      const target = this.getUnitAt(tx, ty);
      if (!target) continue;
      if (skill.type === "heal" && target.team === caster.team) {
        const healAmt = Math.max(15, Math.round((this.getStat(caster, "mag") * 1.3 + 12) * (skill.power || 1.4)));
        target.hp = Math.min(this.getStat(target, "hp"), target.hp + healAmt);
        this.redrawHpBar(target);
        this.spawnFloatingText(target.group.position, `+${healAmt} HP`, "#5ef59b");
        hitSupportOrDamage = true;
      } else if (skill.type === "buff" && target.team === caster.team) {
        target.tempBuffs[skill.buff_stat] = (target.tempBuffs[skill.buff_stat] || 0) + skill.buff_amount;
        this.spawnFloatingText(target.group.position, `+${skill.buff_amount} ${skill.buff_stat.toUpperCase()}`, "#7dd3fc");
        hitSupportOrDamage = true;
      } else if (skill.type === "damage" && target.team !== caster.team) {
        const res = preCalcs.get(target) || this.calcDamage(caster, target, skill);
        // Ensure target faces caster after impact
        this.setUnitFacing(target, caster.group.position.x - target.group.position.x, caster.group.position.z - target.group.position.z);
        const anglePrefix = res.attackAngle === "backstab" ? "背襲! " : res.attackAngle === "flank" ? "側襲! " : "";
        const tagColor = res.attackAngle === "backstab" ? "#ffb84d" : res.isCrit ? "#ffe159" : "#ff636e";
        this.spawnFloatingText(target.group.position, `${anglePrefix}-${res.amount}${res.isCrit ? " 暴擊!" : ""}`, tagColor);
        if (skill.lifesteal) {
          const drain = Math.round(res.amount * skill.lifesteal);
          caster.hp = Math.min(this.getStat(caster, "hp"), caster.hp + drain);
          this.redrawHpBar(caster);
          this.spawnFloatingText(caster.group.position, `+${drain}`, "#5ef59b");
        }
        hitSupportOrDamage = true;
        await this.applyDamage(target, res.amount, res.isCrit, caster);
        if (!target.alive) scoredKill = true;
      }
    }
    if (hitSupportOrDamage && !scoredKill && !this.battleEnded && caster.team === "player") {
      await this.gainExp(caster, skill.type === "damage" ? 30 : 32);
    }

    this.markUnitDone(caster);
    this.mode = "IDLE";
    this.selectUnit(caster, false);
    if (!this.battleEnded && caster.team === "player") this.checkAutoEndPlayerPhase();
  }

  checkAutoEndPlayerPhase() {
    const nextReady = this.units.find((u) => u.alive && u.team === "player" && !u.hasActed);
    if (!nextReady) {
      this.startEnemyPhase();
    }
  }

  async startEnemyPhase() {
    this.isPlayerPhase = false;
    this.mode = "BUSY";
    this.clearHighlights();
    this.selectUnit(null);
    this.updateHeader();
    this.audio.playSfx("ui_phase_enemy");
    await this.showBanner("敵方回合 — ENEMY PHASE", "#ff749c");

    for (const enemy of this.units) {
      if (this.battleEnded) return;
      if (!enemy.alive || enemy.team !== "enemy") continue;
      enemy.hasMoved = false;
      enemy.hasActed = false;
      enemy.spriteMat.color.setHex(0xffffff);
      this.focusCameraOn(enemy.gx, enemy.gy);
      await this.runEnemyAI(enemy);
      await sleep(180);
    }

    if (this.battleEnded) return;
    this.turnNumber += 1;
    this.isPlayerPhase = true;
    for (const u of this.units) {
      if (u.alive && u.team === "player") {
        u.hasMoved = false;
        u.hasActed = false;
        u.preMovePos = null;
        u.spriteMat.color.setHex(0xffffff);
        const tile = this.tileMap.get(keyOf(u.gx, u.gy));
        const info = TERRAIN_INFO[tile.terrain];
        if (info?.regen) {
          const r = Math.round(this.getStat(u, "hp") * info.regen);
          u.hp = Math.min(this.getStat(u, "hp"), u.hp + r);
          this.redrawHpBar(u);
          this.spawnFloatingText(u.group.position, `+${r} 遺跡回復`, "#5ef59b");
        }
      }
    }
    this.updateHeader();
    this.renderAllyRoster();
    if (this.turnNumber === 2) {
      const turn2Key = this.currentStageId === "ch01_dawn_bridge" ? "turn_2" : `${this.currentStageId}_turn_2`;
      if (!this.triggeredEvents.has(turn2Key) && this.dialogueData?.scenes?.[turn2Key]) {
        this.triggeredEvents.add(turn2Key);
        await this.playDialogue(this.dialogueData.scenes[turn2Key]);
      }
    }
    this.audio.playSfx("ui_phase_player");
    await this.showBanner(`第 ${this.turnNumber} 回合 — 我方回合`, "#7dd3fc");
    this.mode = "IDLE";
    const firstReady = this.units.find((u) => u.alive && u.team === "player");
    if (firstReady) {
      this.focusCameraOn(firstReady.gx, firstReady.gy);
      this.selectUnit(firstReady, true);
    }
    this.saveToSlot("auto", true);
  }

  async runEnemyAI(enemy) {
    const players = this.units.filter((u) => u.alive && u.team === "player");
    if (players.length === 0) return;
    players.sort((a, b) =>
      (Math.abs(a.gx - enemy.gx) + Math.abs(a.gy - enemy.gy)) -
      (Math.abs(b.gx - enemy.gx) + Math.abs(b.gy - enemy.gy))
    );
    const target = players[0];
    const reach = this.computeReachable(enemy);
    const desiredRange = this.getStat(enemy, "attack_range");

    let bestTile = [enemy.gx, enemy.gy];
    let bestScore = -9999;
    const candidates = [[enemy.gx, enemy.gy], ...reach.destinations];
    for (const [cx, cy] of candidates) {
      const dist = Math.abs(cx - target.gx) + Math.abs(cy - target.gy);
      const elev = this.tileMap.get(keyOf(cx, cy)).elevation;
      let score = -Math.abs(dist - desiredRange) * 10 + elev * 2.5;
      if (dist <= desiredRange) score += 25;
      if (score > bestScore) {
        bestScore = score;
        bestTile = [cx, cy];
      }
    }
    if (bestTile[0] !== enemy.gx || bestTile[1] !== enemy.gy) {
      const path = this.reconstructPath(reach.cameFrom, keyOf(bestTile[0], bestTile[1]));
      await this.animateMoveAlongPath(enemy, path);
    }

    const finalDist = Math.abs(enemy.gx - target.gx) + Math.abs(enemy.gy - target.gy);
    for (const sid of enemy.skills) {
      const s = this.skills[sid];
      if (s?.type === "damage" && enemy.mp >= s.mp_cost && finalDist >= s.range_min && finalDist <= s.range_max) {
        await this.executeSkill(enemy, sid, target.gx, target.gy);
        return;
      }
    }
    if (finalDist <= desiredRange) await this.executeBasicAttack(enemy, target);
    else this.markUnitDone(enemy);
  }

  async checkBattleEnd(defeatedUnit) {
    if (this.battleEnded) return;
    const playersAlive = this.units.filter((u) => u.alive && u.team === "player").length;
    const enemiesAlive = this.units.filter((u) => u.alive && u.team === "enemy").length;
    if (defeatedUnit.is_boss || enemiesAlive === 0) {
      this.battleEnded = true;
      this.mode = "BUSY";
      this.promotionSeals += 1;
      for (const u of this.units) {
        if (u.team === "player") this.saveUnitProgress(u);
      }
      this.saveToSlot("auto", true);
      this.updateHeader();
      this.audio.playBgm("bgm_victory_fanfare");
      const vicKey = this.currentStageId === "ch01_dawn_bridge" ? "victory" : `${this.currentStageId}_victory`;
      await this.playDialogue(this.dialogueData.scenes[vicKey] || []);
      await this.showBanner(`VICTORY — 戰鬥勝利！（獲得 轉職聖印 ×1）`, "#ffe26a", true, Boolean(this.mapData.next_map_id));
    } else if (playersAlive === 0) {
      this.battleEnded = true;
      this.mode = "BUSY";
      this.audio.playBgm("bgm_defeat_requiem");
      await this.showBanner("DEFEAT — 我方全軍覆沒", "#ff4d6d", true, false);
    }
  }

  playDialogue(lines) {
    return new Promise((resolve) => {
      if (!lines || lines.length === 0) return resolve();
      this.dialogueQueue = lines;
      this.dialogueIdx = 0;
      this.dialogueResolve = resolve;
      document.body.classList.add("dialogue-active");
      document.getElementById("dialogue-overlay").classList.remove("hidden");
      this.showDialogueLine();
    });
  }

  showDialogueLine() {
    const line = this.dialogueQueue[this.dialogueIdx];
    document.getElementById("dialogue-speaker").textContent = line.speaker || "";
    const accent = document.getElementById("dialogue-accent");
    accent.style.background = line.alignment === "light" ? "#f5cc58" : line.alignment === "dark" ? "#c25cff" : "#66d1ff";

    const stageEl = document.getElementById("dialogue-stage");
    const bustWrap = document.getElementById("dialogue-bust-wrap");
    const pImg = document.getElementById("dialogue-portrait");
    const isPainterlyBust = line.portrait === "inquisitor_valerius";
    if (line.portrait) {
      pImg.src = `./assets/portraits/${line.portrait}.png?v=hd2d3`;
      pImg.classList.toggle("pixel-bust", !isPainterlyBust);
      const isRightSide = line.alignment === "dark" || line.portrait === "inquisitor_valerius";
      stageEl.className = `dialogue-stage ${isRightSide ? "align-right" : "align-left"}`;
    } else {
      // Narrator (旁白) always gets the Astral Chronicler half-body bust!
      pImg.src = "./assets/portraits/narrator_chronicle.jpg";
      pImg.classList.remove("pixel-bust");
      stageEl.className = "dialogue-stage align-center";
    }
    pImg.classList.remove("hidden");
    // Re-trigger crisp entrance motion when switching speakers
    if (bustWrap) {
      bustWrap.style.animation = "none";
      void bustWrap.offsetWidth;
      bustWrap.style.animation = "";
    }

    this.currentFullLine = line.text || "";
    const textEl = document.getElementById("dialogue-text");
    textEl.textContent = "";
    this.isTyping = true;
    clearInterval(this.typewriterTimer);
    let idx = 0;
    this.typewriterTimer = setInterval(() => {
      idx += 2;
      textEl.textContent = this.currentFullLine.slice(0, idx);
      if (idx >= this.currentFullLine.length) {
        clearInterval(this.typewriterTimer);
        this.isTyping = false;
      }
    }, 22);
  }

  advanceDialogue() {
    if (this.isTyping) {
      clearInterval(this.typewriterTimer);
      document.getElementById("dialogue-text").textContent = this.currentFullLine;
      this.isTyping = false;
      return;
    }
    this.dialogueIdx += 1;
    if (this.dialogueIdx >= this.dialogueQueue.length) this.finishDialogue();
    else this.showDialogueLine();
  }

  finishDialogue() {
    clearInterval(this.typewriterTimer);
    this.isTyping = false;
    document.getElementById("dialogue-overlay").classList.add("hidden");
    document.body.classList.remove("dialogue-active");
    if (this.dialogueResolve) {
      const r = this.dialogueResolve;
      this.dialogueResolve = null;
      r();
    }
  }

  async showBanner(text, color, sticky = false, hasNext = false) {
    const banner = document.getElementById("phase-banner");
    const txt = document.getElementById("phase-banner-text");
    const actions = document.getElementById("banner-actions");
    const nextBtn = document.getElementById("btn-next-stage");
    txt.textContent = text;
    txt.style.color = color;
    banner.classList.remove("hidden");
    banner.classList.toggle("interactive", sticky);
    actions.classList.toggle("hidden", !sticky);
    nextBtn.classList.toggle("hidden", !hasNext);
    if (hasNext) {
      const nextMeta = this.stages.find((s) => s.id === this.mapData.next_map_id);
      nextBtn.textContent = nextMeta ? `下一戰：${nextMeta.title}` : "前往下一戰役";
    }
    if (!sticky) {
      await sleep(1000);
      banner.classList.add("hidden");
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    this._frameCount = (this._frameCount + 1) | 0;
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;
    const isModalOpen = document.body.classList.contains("modal-open");

    if (this.mode === "TITLE") {
      this.targetCamYaw += dt * 0.14;
      if (!isModalOpen) this.titleFx?.update(dt);
      // Throttle obscured 3D background render behind animated cover so UI taps stay instant at 1080p
      if (this._frameCount % 4 !== 0) return;
    } else if (isModalOpen && this._frameCount % 3 !== 0) {
      return;
    }

    this.camPivot.lerp(this.targetCamPivot, Math.min(1, dt * 10.0));
    this.camYaw += (this.targetCamYaw - this.camYaw) * Math.min(1, dt * 10.0);
    this.camPitch += (this.targetCamPitch - this.camPitch) * Math.min(1, dt * 10.0);
    if (this.shakeStrength > 0.001) {
      this.shakeStrength *= Math.max(0, 1 - dt * 11.0);
    } else {
      this.shakeStrength = 0;
    }
    this.updateCamera();

    const cone = this.cursorGroup.getObjectByName("pointerCone");
    if (cone) cone.position.y = 1.68 + Math.sin(elapsed * 5.2) * 0.14;
    if (this.selectedRing.visible) {
      const s = 1.0 + Math.sin(elapsed * 4.5) * 0.08;
      this.selectedRing.scale.set(s, s, 1);
    }

    // Gentle floating atmospheric particles
    if (this.ambientParticles) {
      const posAttr = this.ambientParticles.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) + dt * (0.28 + (i % 5) * 0.06);
        if (y > 6.2) y = 0.5;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    for (const u of this.units) {
      if (!u.alive) continue;
      this.updateUnitSpriteFlip(u);
      if (u.busyAnim) continue;
      u.animTimer += dt;
      if (u.animTimer >= 0.42) {
        u.animTimer = 0;
        u.animFrame = u.animFrame === 0 ? 1 : 0;
        u.setFrame(u.animFrame);
      }
    }
    for (const wm of this.waterMeshes) {
      wm.position.y = 0.22 - 0.335 + Math.sin(elapsed * 2.2 + wm.position.x * 0.7 + wm.position.z * 0.5) * 0.025;
    }
    for (const ap of this.animatedProps) {
      if (ap.mesh) {
        ap.mesh.rotation.y = elapsed * 1.15 + ap.phase;
        ap.mesh.position.y = ap.baseY + Math.sin(elapsed * 2.6 + ap.phase) * 0.065;
      }
      if (ap.ring) {
        const rs = 1.0 + Math.sin(elapsed * 2.4 + ap.phase) * 0.07;
        ap.ring.scale.set(rs, rs, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}

const game = new EclipseMobileGame();
game.init().catch((err) => {
  console.error("Failed to initialize Eclipse Chronicles:", err);
  alert("遊戲載入失敗，請確認手機瀏覽器支援 WebGL 並重新整理。");
});
