import * as THREE from "three";

const TILE_SIZE = 1.0;
const ELEV_STEP = 0.45;

const TERRAIN_INFO = {
  grass: { name: "青翠草地", move_cost: 1, def: 0, evade: 0, passable: true, tex: "./assets/textures/tile_grass.png" },
  forest: { name: "幽密林地", move_cost: 2, def: 2, evade: 15, passable: true, tex: "./assets/textures/tile_forest.png" },
  stone: { name: "石板大道", move_cost: 1, def: 1, evade: 0, passable: true, tex: "./assets/textures/tile_stone.png" },
  ruins: { name: "古代遺跡", move_cost: 1, def: 3, evade: 10, passable: true, regen: 0.08, tex: "./assets/textures/tile_ruins.png" },
  bridge: { name: "曙光石橋", move_cost: 1, def: 0, evade: 0, passable: true, tex: "./assets/textures/tile_bridge.png" },
  water: { name: "激流河道", move_cost: 99, def: 0, evade: 0, passable: false, tex: "./assets/textures/tile_water.png" },
  light_altar: { name: "聖光祭壇", move_cost: 1, def: 2, evade: 5, passable: true, light_boost: 0.2, tex: "./assets/textures/tile_light_altar.png" },
  dark_rift: { name: "蝕影裂隙", move_cost: 2, def: 1, evade: 5, passable: true, dark_boost: 0.2, tex: "./assets/textures/tile_dark_rift.png" }
};

const PARTY_INVENTORY = [
  "dawn_blade", "obsidian_greatsword", "radiant_staff", "night_daggers", "astral_codex",
  "wing_boots", "sun_crest", "eclipse_ring", "silver_plate", "shadow_cloak", "star_robe"
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const keyOf = (x, y) => `${x},${y}`;

class EclipseWebGame {
  constructor() {
    this.classes = {};
    this.skills = {};
    this.equipment = {};
    this.mapData = null;
    this.dialogueData = null;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.texLoader = new THREE.TextureLoader();

    this.camPivot = new THREE.Vector3(6.5, 1.0, 4.5);
    this.camYaw = -35 * (Math.PI / 180);
    this.camPitch = 38 * (Math.PI / 180);
    this.camDistance = 12.8;
    this.keysDown = new Set();
    this.isOrbiting = false;
    this.lastMouse = { x: 0, y: 0 };

    this.tileMap = new Map();
    this.tileMeshes = [];
    this.waterMeshes = [];
    this.cursorMesh = null;
    this.units = [];
    this.vfxItems = [];

    this.mode = "TITLE"; // TITLE, IDLE, MOVE, ATTACK, SKILL, BUSY
    this.selectedUnit = null;
    this.activeSkillId = "";
    this.reachableCache = null;
    this.targetTiles = new Set();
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
  }

  async init() {
    const [classes, skills, equipment, mapData, dialogueData] = await Promise.all([
      fetch("./data/classes.json").then((r) => r.json()),
      fetch("./data/skills.json").then((r) => r.json()),
      fetch("./data/equipment.json").then((r) => r.json()),
      fetch("./data/maps/ch01_dawn_bridge.json").then((r) => r.json()),
      fetch("./data/dialogue/ch01_scenes.json").then((r) => r.json())
    ]);
    this.classes = classes;
    this.skills = skills;
    this.equipment = equipment;
    this.mapData = mapData;
    this.dialogueData = dialogueData;

    this.setupThree();
    this.buildMap();
    this.spawnUnits();
    this.bindUI();
    this.animate();
  }

  setupThree() {
    const container = document.getElementById("canvas-container");
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x110c20);
    this.scene.fog = new THREE.FogExp2(0x211834, 0.024);

    this.camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 120);
    this.updateCamera();

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Ambient + HD-2D Light vs Dark Directional Lights
    const ambient = new THREE.AmbientLight(0x887faa, 0.95);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffe0a3, 1.55);
    sun.position.set(-10, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -14;
    sun.shadow.camera.right = 14;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x9b52eb, 0.72);
    rim.position.set(16, 10, -8);
    this.scene.add(rim);

    // Selection cursor
    const curGeo = new THREE.BoxGeometry(TILE_SIZE * 0.97, 0.07, TILE_SIZE * 0.97);
    const curMat = new THREE.MeshBasicMaterial({ color: 0xffe45e, transparent: true, opacity: 0.68 });
    this.cursorMesh = new THREE.Mesh(curGeo, curMat);
    this.cursorMesh.visible = false;
    this.scene.add(this.cursorMesh);

    window.addEventListener("resize", () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  updateCamera() {
    const offset = new THREE.Vector3(
      Math.sin(this.camYaw) * Math.cos(this.camPitch),
      Math.sin(this.camPitch),
      Math.cos(this.camYaw) * Math.cos(this.camPitch)
    ).multiplyScalar(this.camDistance);
    this.camera.position.copy(this.camPivot).add(offset);
    this.camera.lookAt(this.camPivot);
  }

  loadPixelTex(url) {
    const tex = this.texLoader.load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  buildMap() {
    const { width, height, terrain_legend, terrain_rows, elevation_rows } = this.mapData;
    const matCache = new Map();
    const cliffTex = this.loadPixelTex("./assets/textures/tile_cliff.png");
    const cliffMat = new THREE.MeshStandardMaterial({ map: cliffTex, roughness: 0.92 });

    const getTopMat = (tType) => {
      if (matCache.has(tType)) return matCache.get(tType);
      const info = TERRAIN_INFO[tType] || TERRAIN_INFO.grass;
      const tex = this.loadPixelTex(info.tex);
      const isWater = tType === "water";
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: isWater ? 0.25 : 0.88,
        transparent: isWater,
        opacity: isWater ? 0.86 : 1.0,
        emissive: tType === "light_altar" ? new THREE.Color(0x664e12) :
                  tType === "dark_rift" ? new THREE.Color(0x4a1066) :
                  isWater ? new THREE.Color(0x0b2a42) : new THREE.Color(0x000000),
        emissiveIntensity: 0.85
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
        const blockH = Math.max(0.35, topY + 0.45);

        const geo = new THREE.BoxGeometry(TILE_SIZE * 0.99, blockH, TILE_SIZE * 0.99);
        const topMat = getTopMat(terrain);
        const mats = [cliffMat, cliffMat, topMat, cliffMat, cliffMat, cliffMat];
        const mesh = new THREE.Mesh(geo, mats);
        mesh.position.set(x * TILE_SIZE, topY - blockH * 0.5, y * TILE_SIZE);
        mesh.receiveShadow = true;
        mesh.castShadow = !isWater;
        mesh.userData = { gx: x, gy: y };
        this.scene.add(mesh);
        this.tileMeshes.push(mesh);
        if (isWater) this.waterMeshes.push(mesh);

        // Tactical highlight overlay
        const hiGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92);
        const hiMat = new THREE.MeshBasicMaterial({ color: 0x3b9eff, transparent: true, opacity: 0.5, depthWrite: false });
        const hiMesh = new THREE.Mesh(hiGeo, hiMat);
        hiMesh.rotation.x = -Math.PI / 2;
        hiMesh.position.set(x * TILE_SIZE, topY + 0.025, y * TILE_SIZE);
        hiMesh.visible = false;
        this.scene.add(hiMesh);

        const worldPos = new THREE.Vector3(x * TILE_SIZE, topY, y * TILE_SIZE);
        this.spawnProp(terrain, worldPos);

        this.tileMap.set(keyOf(x, y), { x, y, terrain, elevation: elev, worldPos, hiMesh, hiMat });
      }
    }
  }

  spawnProp(terrain, pos) {
    if (terrain === "forest") {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, 0.42, 6),
        new THREE.MeshStandardMaterial({ color: 0x5c3a24 })
      );
      trunk.position.set(pos.x + 0.28, pos.y + 0.21, pos.z - 0.26);
      this.scene.add(trunk);

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.46, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x266634 })
      );
      crown.position.set(pos.x + 0.28, pos.y + 0.62, pos.z - 0.26);
      crown.castShadow = true;
      this.scene.add(crown);
    } else if (terrain === "light_altar") {
      const light = new THREE.PointLight(0xffdd78, 2.2, 5.2);
      light.position.set(pos.x, pos.y + 1.0, pos.z);
      this.scene.add(light);
    } else if (terrain === "dark_rift") {
      const light = new THREE.PointLight(0xb83cff, 2.2, 5.0);
      light.position.set(pos.x, pos.y + 0.9, pos.z);
      this.scene.add(light);
    }
  }

  spawnUnits() {
    for (const uCfg of this.mapData.units) {
      const cls = this.classes[uCfg.class_id];
      const tile = this.tileMap.get(keyOf(uCfg.x, uCfg.y));
      const group = new THREE.Group();
      group.position.copy(tile.worldPos);

      // 4-frame chibi sprite
      const spriteTex = this.loadPixelTex(`./assets/sprites/${cls.sprite}.png`);
      spriteTex.repeat.set(0.25, 1);
      spriteTex.offset.set(0, 0);
      const spriteMat = new THREE.SpriteMaterial({ map: spriteTex, transparent: true, alphaTest: 0.1 });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(1.38, 1.38, 1);
      sprite.position.set(0, 0.68, 0);
      if (uCfg.team === "enemy") sprite.scale.x = -1.38;
      group.add(sprite);

      // Team ring
      const ringColor = uCfg.team === "player" ? 0x45b8ff : (uCfg.is_boss ? 0xff2f6d : 0xd045c4);
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.03, 18),
        new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.72 })
      );
      ring.position.y = 0.02;
      group.add(ring);

      // 3D HP Bar sprite
      const hpCanvas = document.createElement("canvas");
      hpCanvas.width = 64;
      hpCanvas.height = 10;
      const hpTex = new THREE.CanvasTexture(hpCanvas);
      const hpSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hpTex, transparent: true }));
      hpSprite.scale.set(0.85, 0.13, 1);
      hpSprite.position.set(0, 1.48, 0);
      group.add(hpSprite);

      this.scene.add(group);

      const unit = {
        ...uCfg,
        classNameZh: cls.name,
        element: cls.element,
        spriteKey: cls.sprite,
        baseStats: { ...cls.base_stats, move: cls.move, jump: cls.jump, attack_range: cls.attack_range },
        skills: [...cls.skills],
        equipment: { ...uCfg.equipment },
        tempBuffs: {},
        gx: uCfg.x,
        gy: uCfg.y,
        alive: true,
        hasMoved: false,
        hasActed: false,
        animTimer: Math.random() * 0.4,
        animFrame: 0,
        busyAnim: false,
        group, sprite, spriteTex, spriteMat, hpCanvas, hpTex
      };
      unit.hp = this.getStat(unit, "hp");
      unit.mp = this.getStat(unit, "mp");
      this.redrawHpBar(unit);
      this.units.push(unit);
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
    ctx.clearRect(0, 0, 64, 10);
    ctx.fillStyle = "rgba(12, 10, 22, 0.9)";
    ctx.fillRect(0, 0, 64, 10);
    ctx.fillStyle = unit.team === "player" ? "#37e07d" : "#f2445b";
    ctx.fillRect(2, 2, Math.round(60 * ratio), 6);
    unit.hpTex.needsUpdate = true;
  }

  bindUI() {
    document.getElementById("btn-how-to-play").onclick = () => {
      document.getElementById("help-box").classList.toggle("hidden");
    };
    document.getElementById("btn-start-game").onclick = () => this.startBattle();
    document.getElementById("btn-reset-cam").onclick = () => {
      this.camPivot.set(6.5, 1.0, 4.5);
      this.camYaw = -35 * (Math.PI / 180);
      this.camDistance = 12.8;
      this.updateCamera();
    };
    document.getElementById("btn-end-turn").onclick = () => {
      if (this.isPlayerPhase && this.mode !== "BUSY" && !this.battleEnded) this.startEnemyPhase();
    };
    document.getElementById("btn-move").onclick = () => this.enterMoveMode();
    document.getElementById("btn-attack").onclick = () => this.enterAttackMode();
    document.getElementById("btn-equip").onclick = () => this.openEquipModal();
    document.getElementById("btn-wait").onclick = () => this.waitUnit();
    document.getElementById("btn-close-equip").onclick = () => {
      document.getElementById("equip-modal").classList.add("hidden");
    };
    document.getElementById("btn-skip-dialogue").onclick = (e) => {
      e.stopPropagation();
      this.finishDialogue();
    };
    document.getElementById("dialogue-box").onclick = () => this.advanceDialogue();
    document.getElementById("btn-restart-battle").onclick = () => window.location.reload();

    window.addEventListener("keydown", (e) => {
      this.keysDown.add(e.code);
      if ((e.code === "Space" || e.code === "Enter") && !document.getElementById("dialogue-overlay").classList.contains("hidden")) {
        e.preventDefault();
        this.advanceDialogue();
      }
      if (e.code === "Escape" && this.mode !== "BUSY" && this.mode !== "TITLE") {
        this.cancelSubmode();
      }
    });
    window.addEventListener("keyup", (e) => this.keysDown.delete(e.code));

    const dom = this.renderer.domElement;
    dom.addEventListener("contextmenu", (e) => e.preventDefault());
    dom.addEventListener("mousedown", (e) => {
      if (e.button === 2) {
        this.isOrbiting = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (e.button === 0 && this.isPlayerPhase && this.mode !== "BUSY" && this.mode !== "TITLE" && !this.battleEnded) {
        const hit = this.raycastTile(e.clientX, e.clientY);
        if (hit) this.onTileClick(hit.gx, hit.gy);
      }
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 2) this.isOrbiting = false;
    });
    window.addEventListener("mousemove", (e) => {
      if (this.isOrbiting) {
        const dx = e.clientX - this.lastMouse.x;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.camYaw -= dx * 0.0065;
        this.updateCamera();
      } else if (this.mode !== "TITLE" && this.mode !== "BUSY") {
        const hit = this.raycastTile(e.clientX, e.clientY);
        if (hit) this.onTileHover(hit.gx, hit.gy);
      }
    });
    dom.addEventListener("wheel", (e) => {
      this.camDistance = Math.max(7.2, Math.min(20, this.camDistance + e.deltaY * 0.01));
      this.updateCamera();
    }, { passive: true });
  }

  async startBattle() {
    document.getElementById("title-screen").classList.add("hidden");
    document.getElementById("top-bar").classList.remove("hidden");
    document.getElementById("terrain-panel").classList.remove("hidden");
    this.updateHeader();

    this.mode = "BUSY";
    await this.playDialogue(this.dialogueData.scenes.opening || []);
    await this.showBanner("我方回合 — PLAYER PHASE", "#7dd3fc");
    this.mode = "IDLE";
    // Auto-select hero Raien for immediate intuitive play
    this.selectUnit(this.units[0]);
  }

  updateHeader() {
    document.getElementById("stage-title").textContent = this.mapData.title;
    document.getElementById("turn-badge").textContent = `第 ${this.turnNumber} 回合`;
    const pb = document.getElementById("phase-badge");
    pb.textContent = this.isPlayerPhase ? "我方回合" : "敵方回合";
    pb.className = `badge ${this.isPlayerPhase ? "badge-player" : "badge-enemy"}`;
    document.getElementById("btn-end-turn").disabled = !this.isPlayerPhase;
  }

  raycastTile(clientX, clientY) {
    this.pointer.x = (clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.tileMeshes, false);
    return hits.length > 0 ? hits[0].object.userData : null;
  }

  onTileHover(gx, gy) {
    const tile = this.tileMap.get(keyOf(gx, gy));
    if (!tile) return;
    this.cursorMesh.position.set(tile.worldPos.x, tile.worldPos.y + 0.04, tile.worldPos.z);
    this.cursorMesh.visible = true;
    const info = TERRAIN_INFO[tile.terrain] || TERRAIN_INFO.grass;
    document.getElementById("terrain-name").textContent = `${info.name}（高度 Lv.${tile.elevation}）`;
    document.getElementById("terrain-details").innerHTML =
      `座標 (${gx}, ${gy})｜移動消耗 ${info.move_cost}<br/>防禦 +${info.def}｜閃避 +${info.evade}%` +
      (info.regen ? `<br/>✦ 每回合回復 8% HP` : "") +
      (info.light_boost ? `<br/>☀ 光屬性威力 +20%` : "") +
      (info.dark_boost ? `<br/>☾ 暗屬性威力 +20%` : "");
  }

  getUnitAt(gx, gy) {
    return this.units.find((u) => u.alive && u.gx === gx && u.gy === gy) || null;
  }

  clearHighlights() {
    for (const tile of this.tileMap.values()) tile.hiMesh.visible = false;
  }

  highlightCoords(coords, hexColor) {
    for (const [x, y] of coords) {
      const tile = this.tileMap.get(keyOf(x, y));
      if (tile) {
        tile.hiMat.color.setHex(hexColor);
        tile.hiMesh.visible = true;
      }
    }
  }

  cancelSubmode() {
    this.mode = "IDLE";
    this.clearHighlights();
    this.targetTiles.clear();
  }

  selectUnit(unit) {
    this.selectedUnit = unit;
    this.clearHighlights();
    const up = document.getElementById("unit-panel");
    const ap = document.getElementById("action-panel");
    if (!unit) {
      up.classList.add("hidden");
      ap.classList.add("hidden");
      return;
    }
    up.classList.remove("hidden");
    const maxHp = this.getStat(unit, "hp");
    const maxMp = this.getStat(unit, "mp");
    const elemZh = { light: "☀光", dark: "☾暗", neutral: "✦星" }[unit.element] || "✦";
    document.getElementById("unit-portrait").src = `./assets/portraits/${unit.spriteKey}.png`;
    document.getElementById("unit-name").textContent = `${unit.name} Lv.${unit.level}`;
    document.getElementById("unit-class").textContent = `${unit.classNameZh} · ${elemZh} · ${unit.team === "player" ? "我方" : "敵軍"}`;
    document.getElementById("hp-bar-fill").style.width = `${Math.round((unit.hp / maxHp) * 100)}%`;
    document.getElementById("hp-text").textContent = `${unit.hp}/${maxHp}`;
    document.getElementById("mp-bar-fill").style.width = `${Math.round((unit.mp / maxMp) * 100)}%`;
    document.getElementById("mp-text").textContent = `${unit.mp}/${maxMp}`;

    document.getElementById("unit-stats-grid").innerHTML =
      `<span>攻:${this.getStat(unit, "atk")}</span><span>魔:${this.getStat(unit, "mag")}</span>` +
      `<span>防:${this.getStat(unit, "def")}</span><span>抗:${this.getStat(unit, "res")}</span>` +
      `<span>移:${this.getStat(unit, "move")}</span><span>跳:${this.getStat(unit, "jump")}</span>` +
      `<span>暴:${this.getStat(unit, "crit")}%</span><span>射:${this.getStat(unit, "attack_range")}</span>`;

    const wName = this.equipment[unit.equipment.weapon]?.name || "無";
    const aName = this.equipment[unit.equipment.armor]?.name || "無";
    const accName = this.equipment[unit.equipment.accessory]?.name || "無";
    document.getElementById("unit-equip-summary").textContent = `武:${wName}｜防:${aName}｜飾:${accName}`;

    const canAct = unit.team === "player" && !unit.hasActed && this.isPlayerPhase;
    ap.classList.toggle("hidden", !canAct);
    if (canAct) {
      document.getElementById("btn-move").disabled = unit.hasMoved;
      document.getElementById("btn-attack").disabled = unit.hasActed;
      const skillList = document.getElementById("skill-list");
      skillList.innerHTML = "";
      for (const sid of unit.skills) {
        const s = this.skills[sid];
        if (!s) continue;
        const btn = document.createElement("button");
        btn.className = "skill-btn";
        btn.disabled = unit.mp < s.mp_cost;
        btn.title = s.description;
        const aoeTag = s.aoe_radius > 0 ? " [範圍]" : "";
        btn.innerHTML = `<span>${s.name}${aoeTag}</span><span>MP ${s.mp_cost}</span>`;
        btn.onclick = () => this.enterSkillMode(sid);
        skillList.appendChild(btn);
      }
    }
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
    for (const k of cost.keys()) {
      if (k !== startKey && !allies.has(k)) {
        const [x, y] = k.split(",").map(Number);
        destinations.push([x, y]);
      }
    }
    return { destinations, cameFrom };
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

  enterMoveMode() {
    if (!this.selectedUnit || this.selectedUnit.hasMoved || this.mode === "BUSY") return;
    this.reachableCache = this.computeReachable(this.selectedUnit);
    this.clearHighlights();
    this.highlightCoords(this.reachableCache.destinations, 0x389bff);
    this.mode = "MOVE";
  }

  enterAttackMode() {
    if (!this.selectedUnit || this.selectedUnit.hasActed || this.mode === "BUSY") return;
    let range = this.getStat(this.selectedUnit, "attack_range");
    const uTile = this.tileMap.get(keyOf(this.selectedUnit.gx, this.selectedUnit.gy));
    if (range >= 2 && uTile.elevation >= 3) range += 1;
    const coords = this.getTilesInRange(this.selectedUnit.gx, this.selectedUnit.gy, 1, range);
    this.targetTiles = new Set(coords.map(([x, y]) => keyOf(x, y)));
    this.clearHighlights();
    this.highlightCoords(coords, 0xf24455);
    this.mode = "ATTACK";
  }

  enterSkillMode(skillId) {
    if (!this.selectedUnit || this.selectedUnit.hasActed || this.mode === "BUSY") return;
    const s = this.skills[skillId];
    if (!s || this.selectedUnit.mp < s.mp_cost) return;
    this.activeSkillId = skillId;
    const coords = this.getTilesInRange(this.selectedUnit.gx, this.selectedUnit.gy, s.range_min, s.range_max);
    this.targetTiles = new Set(coords.map(([x, y]) => keyOf(x, y)));
    this.clearHighlights();
    this.highlightCoords(coords, s.type === "damage" ? 0xc864ff : 0x42e887);
    this.mode = "SKILL";
  }

  openEquipModal() {
    if (!this.selectedUnit || this.selectedUnit.team !== "player") return;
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
        const ratio = this.selectedUnit.hp / this.getStat(this.selectedUnit, "hp");
        this.selectedUnit.equipment[eq.slot] = eqId;
        this.selectedUnit.hp = Math.max(1, Math.min(this.getStat(this.selectedUnit, "hp"), Math.round(ratio * this.getStat(this.selectedUnit, "hp"))));
        this.selectedUnit.mp = Math.min(this.selectedUnit.mp, this.getStat(this.selectedUnit, "mp"));
        this.redrawHpBar(this.selectedUnit);
        document.getElementById("equip-modal").classList.add("hidden");
        this.selectUnit(this.selectedUnit);
      };
      list.appendChild(btn);
    }
    document.getElementById("equip-modal").classList.remove("hidden");
  }

  waitUnit() {
    if (!this.selectedUnit || this.mode === "BUSY") return;
    this.markUnitDone(this.selectedUnit);
    this.clearHighlights();
    this.selectUnit(this.selectedUnit);
    this.mode = "IDLE";
    this.checkAutoEndPlayerPhase();
  }

  markUnitDone(unit) {
    unit.hasMoved = true;
    unit.hasActed = true;
    unit.spriteMat.color.setHex(0x9a9ab0);
  }

  async onTileClick(gx, gy) {
    const k = keyOf(gx, gy);
    if (this.mode === "MOVE") {
      if (this.reachableCache?.destinations.some(([x, y]) => x === gx && y === gy)) {
        await this.executeMove(this.selectedUnit, gx, gy);
        return;
      }
      this.cancelSubmode();
    } else if (this.mode === "ATTACK") {
      if (this.targetTiles.has(k)) {
        const target = this.getUnitAt(gx, gy);
        if (target && target.team !== this.selectedUnit.team) {
          await this.executeBasicAttack(this.selectedUnit, target);
          return;
        }
      }
      this.cancelSubmode();
    } else if (this.mode === "SKILL") {
      if (this.targetTiles.has(k)) {
        await this.executeSkill(this.selectedUnit, this.activeSkillId, gx, gy);
        return;
      }
      this.cancelSubmode();
    }

    const clicked = this.getUnitAt(gx, gy);
    this.selectUnit(clicked);
  }

  async animateMoveAlongPath(unit, path) {
    unit.busyAnim = true;
    for (const [nx, ny] of path) {
      const targetPos = this.tileMap.get(keyOf(nx, ny)).worldPos;
      if (targetPos.x < unit.group.position.x) unit.sprite.scale.x = -1.38;
      else if (targetPos.x > unit.group.position.x) unit.sprite.scale.x = 1.38;
      unit.spriteTex.offset.x = 0.25;

      const start = unit.group.position.clone();
      const dur = 160;
      const t0 = performance.now();
      await new Promise((resolve) => {
        const step = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          unit.group.position.lerpVectors(start, targetPos, p);
          unit.group.position.y += Math.sin(p * Math.PI) * 0.35;
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });
      unit.gx = nx;
      unit.gy = ny;
    }
    unit.spriteTex.offset.x = 0;
    unit.busyAnim = false;
  }

  async executeMove(unit, gx, gy) {
    this.mode = "BUSY";
    this.clearHighlights();
    const path = this.reconstructPath(this.reachableCache.cameFrom, keyOf(gx, gy));
    await this.animateMoveAlongPath(unit, path);
    unit.hasMoved = true;
    this.mode = "IDLE";
    this.selectUnit(unit);
  }

  async playAttackAnim(unit, targetPos) {
    unit.busyAnim = true;
    if (targetPos.x < unit.group.position.x) unit.sprite.scale.x = -1.38;
    else if (targetPos.x > unit.group.position.x) unit.sprite.scale.x = 1.38;
    unit.spriteTex.offset.x = 0.5; // Attack frame

    const orig = unit.group.position.clone();
    const dir = targetPos.clone().sub(orig);
    dir.y = 0;
    if (dir.lengthSq() > 0.001) dir.normalize();
    const lunge = orig.clone().addScaledVector(dir, 0.34);

    await new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 240);
        const k = p < 0.5 ? p * 2 : (1 - p) * 2;
        unit.group.position.lerpVectors(orig, lunge, k);
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    unit.spriteTex.offset.x = 0;
    unit.busyAnim = false;
  }

  calcDamage(attacker, defender, skill) {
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
    if ((elem === "light" && defender.element === "dark") || (elem === "dark" && defender.element === "light")) {
      elemMult = 1.25;
    }
    const atkInfo = TERRAIN_INFO[atkTile.terrain] || TERRAIN_INFO.grass;
    if (elem === "light" && atkInfo.light_boost) elemMult += atkInfo.light_boost;
    if (elem === "dark" && atkInfo.dark_boost) elemMult += atkInfo.dark_boost;

    const critChance = Math.min(75, Math.max(5, this.getStat(attacker, "crit")));
    const isCrit = Math.random() * 100 <= critChance;
    const amount = Math.max(4, Math.round(raw * elevMult * elemMult * (isCrit ? 1.5 : 1.0)));
    return { amount, isCrit };
  }

  async playVFX(vfxType, worldPos) {
    const colorMap = {
      holy_slash: 0xffe46b,
      radiant_pillar: 0xfff08a,
      shadow_slash: 0xd040ff,
      dark_nova: 0x9c28e8,
      starfall: 0x62d9ff,
      heal_aura: 0x4ef597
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

    const dur = 320;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        if (vfxType === "dark_nova") {
          const s = 0.4 + p * 2.5;
          mesh.scale.set(s, s * 0.7, s);
        } else if (vfxType === "starfall") {
          mesh.position.y = worldPos.y + 3.5 * (1 - p) + 0.35;
          const s = p > 0.7 ? 1 + (p - 0.7) * 5 : 0.7;
          mesh.scale.setScalar(s);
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

  async applyDamage(unit, amount) {
    unit.hp = Math.max(0, unit.hp - amount);
    this.redrawHpBar(unit);
    unit.busyAnim = true;
    unit.spriteTex.offset.x = 0.75; // Hurt frame
    unit.spriteMat.color.setHex(0xff5555);
    await sleep(240);
    unit.spriteMat.color.setHex(unit.hasActed ? 0x9a9ab0 : 0xffffff);
    unit.spriteTex.offset.x = 0;
    unit.busyAnim = false;

    if (unit.hp <= 0 && unit.alive) {
      unit.alive = false;
      unit.group.visible = false;
      await this.checkBattleEnd(unit);
    }
  }

  async executeBasicAttack(attacker, defender) {
    this.mode = "BUSY";
    this.clearHighlights();
    const skill = {
      damage_kind: ["priestess", "arcane_mage", "dark_mage"].includes(attacker.class_id) ? "magic" : "physical",
      element: attacker.element,
      power: 1.0,
      vfx: attacker.element === "light" ? "holy_slash" : "shadow_slash"
    };
    await this.playAttackAnim(attacker, defender.group.position);
    await this.playVFX(skill.vfx, defender.group.position);
    const res = this.calcDamage(attacker, defender, skill);
    this.spawnFloatingText(defender.group.position, `-${res.amount}${res.isCrit ? " 暴擊!" : ""}`, res.isCrit ? "#ffe159" : "#ff636e");
    await this.applyDamage(defender, res.amount);

    this.markUnitDone(attacker);
    this.mode = "IDLE";
    this.selectUnit(attacker);
    if (!this.battleEnded && attacker.team === "player") this.checkAutoEndPlayerPhase();
  }

  async executeSkill(caster, skillId, cx, cy) {
    this.mode = "BUSY";
    this.clearHighlights();
    const skill = this.skills[skillId];
    caster.mp = Math.max(0, caster.mp - skill.mp_cost);

    const centerPos = this.tileMap.get(keyOf(cx, cy)).worldPos;
    await this.playAttackAnim(caster, centerPos);
    await this.playVFX(skill.vfx, centerPos);

    const aoeCoords = this.getTilesInRange(cx, cy, 0, skill.aoe_radius || 0);
    for (const [tx, ty] of aoeCoords) {
      const target = this.getUnitAt(tx, ty);
      if (!target) continue;
      if (skill.type === "heal" && target.team === caster.team) {
        const healAmt = Math.max(15, Math.round((this.getStat(caster, "mag") * 1.3 + 12) * (skill.power || 1.4)));
        target.hp = Math.min(this.getStat(target, "hp"), target.hp + healAmt);
        this.redrawHpBar(target);
        this.spawnFloatingText(target.group.position, `+${healAmt} HP`, "#5ef59b");
      } else if (skill.type === "buff" && target.team === caster.team) {
        target.tempBuffs[skill.buff_stat] = (target.tempBuffs[skill.buff_stat] || 0) + skill.buff_amount;
        this.spawnFloatingText(target.group.position, `+${skill.buff_amount} ${skill.buff_stat.toUpperCase()}`, "#7dd3fc");
      } else if (skill.type === "damage" && target.team !== caster.team) {
        const res = this.calcDamage(caster, target, skill);
        this.spawnFloatingText(target.group.position, `-${res.amount}${res.isCrit ? " 暴擊!" : ""}`, res.isCrit ? "#ffe159" : "#ff636e");
        if (skill.lifesteal) {
          const drain = Math.round(res.amount * skill.lifesteal);
          caster.hp = Math.min(this.getStat(caster, "hp"), caster.hp + drain);
          this.redrawHpBar(caster);
          this.spawnFloatingText(caster.group.position, `+${drain}`, "#5ef59b");
        }
        await this.applyDamage(target, res.amount);
      }
    }

    this.markUnitDone(caster);
    this.mode = "IDLE";
    this.selectUnit(caster);
    if (!this.battleEnded && caster.team === "player") this.checkAutoEndPlayerPhase();
  }

  checkAutoEndPlayerPhase() {
    const remaining = this.units.some((u) => u.alive && u.team === "player" && !u.hasActed);
    if (!remaining) this.startEnemyPhase();
  }

  async startEnemyPhase() {
    this.isPlayerPhase = false;
    this.mode = "BUSY";
    this.clearHighlights();
    this.selectUnit(null);
    this.updateHeader();
    await this.showBanner("敵方回合 — ENEMY PHASE", "#ff749c");

    for (const enemy of this.units) {
      if (this.battleEnded) return;
      if (!enemy.alive || enemy.team !== "enemy") continue;
      enemy.hasMoved = false;
      enemy.hasActed = false;
      enemy.spriteMat.color.setHex(0xffffff);
      await this.runEnemyAI(enemy);
      await sleep(220);
    }

    if (this.battleEnded) return;
    this.turnNumber += 1;
    this.isPlayerPhase = true;
    for (const u of this.units) {
      if (u.alive && u.team === "player") {
        u.hasMoved = false;
        u.hasActed = false;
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
    if (this.turnNumber === 2 && this.dialogueData.scenes.turn_2) {
      await this.playDialogue(this.dialogueData.scenes.turn_2);
    }
    await this.showBanner(`第 ${this.turnNumber} 回合 — 我方回合`, "#7dd3fc");
    this.mode = "IDLE";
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
    if (finalDist <= desiredRange) {
      await this.executeBasicAttack(enemy, target);
    } else {
      this.markUnitDone(enemy);
    }
  }

  async checkBattleEnd(defeatedUnit) {
    if (this.battleEnded) return;
    const playersAlive = this.units.filter((u) => u.alive && u.team === "player").length;
    const enemiesAlive = this.units.filter((u) => u.alive && u.team === "enemy").length;
    if (defeatedUnit.is_boss || enemiesAlive === 0) {
      this.battleEnded = true;
      this.mode = "BUSY";
      await this.playDialogue(this.dialogueData.scenes.victory || []);
      await this.showBanner("VICTORY — 曙光橋防衛勝利！", "#ffe26a", true);
    } else if (playersAlive === 0) {
      this.battleEnded = true;
      this.mode = "BUSY";
      await this.showBanner("DEFEAT — 我方全軍覆沒", "#ff4d6d", true);
    }
  }

  playDialogue(lines) {
    return new Promise((resolve) => {
      if (!lines || lines.length === 0) return resolve();
      this.dialogueQueue = lines;
      this.dialogueIdx = 0;
      this.dialogueResolve = resolve;
      document.getElementById("dialogue-overlay").classList.remove("hidden");
      this.showDialogueLine();
    });
  }

  showDialogueLine() {
    const line = this.dialogueQueue[this.dialogueIdx];
    document.getElementById("dialogue-speaker").textContent = line.speaker || "";
    const accent = document.getElementById("dialogue-accent");
    accent.style.background = line.alignment === "light" ? "#f5cc58" : line.alignment === "dark" ? "#c25cff" : "#66d1ff";

    const pImg = document.getElementById("dialogue-portrait");
    if (line.portrait) {
      pImg.src = `./assets/portraits/${line.portrait}.png`;
      pImg.classList.remove("hidden");
    } else {
      pImg.classList.add("hidden");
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
    }, 24);
  }

  advanceDialogue() {
    if (this.isTyping) {
      clearInterval(this.typewriterTimer);
      document.getElementById("dialogue-text").textContent = this.currentFullLine;
      this.isTyping = false;
      return;
    }
    this.dialogueIdx += 1;
    if (this.dialogueIdx >= this.dialogueQueue.length) {
      this.finishDialogue();
    } else {
      this.showDialogueLine();
    }
  }

  finishDialogue() {
    clearInterval(this.typewriterTimer);
    this.isTyping = false;
    document.getElementById("dialogue-overlay").classList.add("hidden");
    if (this.dialogueResolve) {
      const r = this.dialogueResolve;
      this.dialogueResolve = null;
      r();
    }
  }

  async showBanner(text, color, sticky = false) {
    const banner = document.getElementById("phase-banner");
    const txt = document.getElementById("phase-banner-text");
    const restartBtn = document.getElementById("btn-restart-battle");
    txt.textContent = text;
    txt.style.color = color;
    banner.classList.remove("hidden");
    banner.classList.toggle("interactive", sticky);
    restartBtn.classList.toggle("hidden", !sticky);
    if (!sticky) {
      await sleep(1150);
      banner.classList.add("hidden");
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());

    // Camera WASD pan & Q/E rotate
    if (this.mode !== "TITLE") {
      const move = new THREE.Vector3();
      if (this.keysDown.has("KeyW") || this.keysDown.has("ArrowUp")) move.z -= 1;
      if (this.keysDown.has("KeyS") || this.keysDown.has("ArrowDown")) move.z += 1;
      if (this.keysDown.has("KeyA") || this.keysDown.has("ArrowLeft")) move.x -= 1;
      if (this.keysDown.has("KeyD") || this.keysDown.has("ArrowRight")) move.x += 1;
      if (this.keysDown.has("KeyQ")) { this.camYaw += dt * 1.4; this.updateCamera(); }
      if (this.keysDown.has("KeyE")) { this.camYaw -= dt * 1.4; this.updateCamera(); }
      if (move.lengthSq() > 0) {
        move.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.camYaw);
        this.camPivot.addScaledVector(move, dt * 8.0);
        this.camPivot.x = Math.max(0, Math.min(this.mapData.width - 1, this.camPivot.x));
        this.camPivot.z = Math.max(0, Math.min(this.mapData.height - 1, this.camPivot.z));
        this.updateCamera();
      }
    } else {
      // Gentle cinematic title orbit
      this.camYaw += dt * 0.14;
      this.updateCamera();
    }

    // Chibi idle 2-frame bounce & gentle water shimmer
    const elapsed = this.clock.elapsedTime;
    for (const u of this.units) {
      if (!u.alive || u.busyAnim) continue;
      u.animTimer += dt;
      if (u.animTimer >= 0.42) {
        u.animTimer = 0;
        u.animFrame = u.animFrame === 0 ? 1 : 0;
        u.spriteTex.offset.x = u.animFrame * 0.25;
      }
    }
    for (const wm of this.waterMeshes) {
      wm.position.y = 0.22 - 0.335 + Math.sin(elapsed * 2.2 + wm.position.x * 0.7 + wm.position.z * 0.5) * 0.025;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

const game = new EclipseWebGame();
game.init().catch((err) => {
  console.error("Failed to initialize Eclipse Chronicles:", err);
  alert("遊戲載入失敗，請確認瀏覽器支援 WebGL 並重新整理。");
});
