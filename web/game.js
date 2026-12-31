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

class EclipseMobileGame {
  constructor() {
    this.stages = [];
    this.classes = {};
    this.skills = {};
    this.equipment = {};
    this.dialogueData = null;
    this.mapData = null;
    this.currentStageId = "ch00_border_skirmish";

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.texLoader = new THREE.TextureLoader();

    this.worldGroup = new THREE.Group();
    this.pathPreviewGroup = new THREE.Group();
    this.aoePreviewGroup = new THREE.Group();
    this.cursorGroup = new THREE.Group();
    this.selectedRing = null;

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
    this.units = [];

    this.mode = "TITLE"; // TITLE, IDLE, MOVE, ATTACK, SKILL, BUSY
    this.selectedUnit = null;
    this.activeSkillId = "";
    this.reachableCache = null;
    this.targetTiles = new Set();
    this.pendingAction = null; // { type: "MOVE"|"ATTACK"|"SKILL", gx, gy, targetUnit?, skillId? }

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
    const [stagesJson, classes, skills, equipment, dialogueData] = await Promise.all([
      fetch("./data/stages.json").then((r) => r.json()),
      fetch("./data/classes.json").then((r) => r.json()),
      fetch("./data/skills.json").then((r) => r.json()),
      fetch("./data/equipment.json").then((r) => r.json()),
      fetch("./data/dialogue/ch01_scenes.json").then((r) => r.json())
    ]);
    this.stages = stagesJson.stages || [];
    this.classes = classes;
    this.skills = skills;
    this.equipment = equipment;
    this.dialogueData = dialogueData;

    this.setupThree();
    this.renderStageSelectors();
    this.bindUI();
    this.bindTouchGestures();
    await this.loadStageDataOnly(this.stages[0]?.id || "ch00_border_skirmish");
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const ambient = new THREE.AmbientLight(0x948cb8, 1.05);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffe0a3, 1.5);
    sun.position.set(-12, 20, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -20;
    sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x9b52eb, 0.72);
    rim.position.set(18, 12, -10);
    this.scene.add(rim);

    this.scene.add(this.worldGroup);
    this.scene.add(this.pathPreviewGroup);
    this.scene.add(this.aoePreviewGroup);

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
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  renderStageSelectors() {
    const cardsRoot = document.getElementById("stage-cards");
    const selectEl = document.getElementById("stage-select");
    cardsRoot.innerHTML = "";
    selectEl.innerHTML = "";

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

      const opt = document.createElement("option");
      opt.value = st.id;
      opt.textContent = `${st.title} (${st.size_label})`;
      selectEl.appendChild(opt);
    }
  }

  async loadStageDataOnly(stageId) {
    this.currentStageId = stageId;
    this.mapData = await fetch(`./data/maps/${stageId}.json`).then((r) => r.json());
    this.clearWorld();
    this.buildMap();
    this.spawnUnits();
    this.resetCameraForMap();
  }

  clearWorld() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.clearPathPreview();
    this.clearAoePreview();
    this.clearPendingAction();
    this.tileMap.clear();
    this.tileMeshes = [];
    this.waterMeshes = [];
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
        this.worldGroup.add(mesh);
        this.tileMeshes.push(mesh);
        if (isWater) this.waterMeshes.push(mesh);

        // High-visibility tile highlight
        const hiGroup = new THREE.Group();
        hiGroup.position.set(x * TILE_SIZE, topY + 0.028, y * TILE_SIZE);
        const hiMat = new THREE.MeshBasicMaterial({ color: 0x2ea3ff, transparent: true, opacity: 0.5, depthWrite: false });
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
        this.spawnProp(terrain, worldPos);
        this.tileMap.set(keyOf(x, y), { x, y, terrain, elevation: elev, worldPos, hiGroup, hiMat, borderMat });
      }
    }
  }

  spawnProp(terrain, pos) {
    if (terrain === "forest") {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.08, 0.36, 6),
        new THREE.MeshStandardMaterial({ color: 0x5c3a24 })
      );
      trunk.position.set(pos.x + 0.32, pos.y + 0.18, pos.z - 0.3);
      this.worldGroup.add(trunk);

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.4, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x266634 })
      );
      crown.position.set(pos.x + 0.32, pos.y + 0.54, pos.z - 0.3);
      this.worldGroup.add(crown);
    } else if (terrain === "light_altar") {
      const light = new THREE.PointLight(0xffdd78, 2.0, 5.0);
      light.position.set(pos.x, pos.y + 1.0, pos.z);
      this.worldGroup.add(light);
    } else if (terrain === "dark_rift") {
      const light = new THREE.PointLight(0xb83cff, 2.0, 4.8);
      light.position.set(pos.x, pos.y + 0.9, pos.z);
      this.worldGroup.add(light);
    }
  }

  spawnUnits() {
    for (const uCfg of this.mapData.units) {
      const cls = this.classes[uCfg.class_id];
      const tile = this.tileMap.get(keyOf(uCfg.x, uCfg.y));
      const group = new THREE.Group();
      group.position.copy(tile.worldPos);

      const spriteTex = this.loadPixelTex(`./assets/sprites/${cls.sprite}.png`);
      spriteTex.repeat.set(0.25, 1);
      spriteTex.offset.set(0, 0);
      const spriteMat = new THREE.SpriteMaterial({ map: spriteTex, transparent: true, alphaTest: 0.1 });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(1.38, 1.38, 1);
      sprite.position.set(0, 0.69, 0);
      if (uCfg.team === "enemy") sprite.scale.x = -1.38;
      group.add(sprite);

      // Generous invisible touch hitbox for fat-finger friendly tapping!
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 1.48, 0.86),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(0, 0.74, 0);
      group.add(hitbox);

      const ringColor = uCfg.team === "player" ? 0x45b8ff : (uCfg.is_boss ? 0xff2f6d : 0xd045c4);
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.37, 0.03, 18),
        new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.8 })
      );
      ring.position.y = 0.02;
      group.add(ring);

      const hpCanvas = document.createElement("canvas");
      hpCanvas.width = 64;
      hpCanvas.height = 10;
      const hpTex = new THREE.CanvasTexture(hpCanvas);
      const hpSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hpTex, transparent: true }));
      hpSprite.scale.set(0.86, 0.14, 1);
      hpSprite.position.set(0, 1.5, 0);
      group.add(hpSprite);

      this.worldGroup.add(group);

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
        preMovePos: null,
        alive: true,
        hasMoved: false,
        hasActed: false,
        animTimer: Math.random() * 0.4,
        animFrame: 0,
        busyAnim: false,
        group, sprite, spriteTex, spriteMat, hpCanvas, hpTex, hitbox
      };
      hitbox.userData = { unit };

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
    ctx.fillStyle = "rgba(12, 10, 22, 0.92)";
    ctx.fillRect(0, 0, 64, 10);
    ctx.fillStyle = unit.team === "player" ? "#37e07d" : "#f2445b";
    ctx.fillRect(2, 2, Math.round(60 * ratio), 6);
    unit.hpTex.needsUpdate = true;
  }

  bindUI() {
    document.getElementById("stage-select").onchange = (e) => this.startStage(e.target.value);
    document.getElementById("btn-end-turn").onclick = () => {
      if (this.isPlayerPhase && this.mode !== "BUSY" && !this.battleEnded) this.startEnemyPhase();
    };
    document.getElementById("btn-cam-mode").onclick = () => {
      this.camDragMode = this.camDragMode === "pan" ? "rotate" : "pan";
      const btn = document.getElementById("btn-cam-mode");
      btn.textContent = this.camDragMode === "rotate" ? "🔄" : "✋";
      btn.classList.toggle("rotate-active", this.camDragMode === "rotate");
      this.setModeHint(this.camDragMode === "rotate" ? "🔄 旋轉模式：單指左右滑轉動角度、上下滑調整俯角" : "✋ 平移模式：單指拖曳移動地圖、雙指左右滑可旋轉");
    };
    document.getElementById("btn-rot-left").onclick = () => { this.targetCamYaw += Math.PI / 4; };
    document.getElementById("btn-rot-right").onclick = () => { this.targetCamYaw -= Math.PI / 4; };
    document.getElementById("btn-focus-unit").onclick = () => this.cycleNextAlly();
    document.getElementById("btn-next-ally").onclick = () => this.cycleNextAlly();

    document.getElementById("btn-open-unit-detail").onclick = () => {
      if (!this.selectedUnit) return;
      document.getElementById("stats-modal-title").textContent = `${this.selectedUnit.name} Lv.${this.selectedUnit.level} · ${this.selectedUnit.classNameZh}`;
      document.getElementById("stats-modal").classList.remove("hidden");
    };
    document.getElementById("btn-close-stats").onclick = () => {
      document.getElementById("stats-modal").classList.add("hidden");
    };

    document.getElementById("btn-move").onclick = () => {
      document.getElementById("skill-popover").classList.add("hidden");
      this.enterMoveMode();
    };
    document.getElementById("btn-undo-move").onclick = () => {
      document.getElementById("skill-popover").classList.add("hidden");
      this.undoMove();
    };
    document.getElementById("btn-attack").onclick = () => {
      document.getElementById("skill-popover").classList.add("hidden");
      this.enterAttackMode();
    };
    document.getElementById("btn-skills-open").onclick = () => {
      if (!this.selectedUnit || this.selectedUnit.hasActed || this.mode === "BUSY") return;
      document.getElementById("skill-popover").classList.toggle("hidden");
    };
    document.getElementById("btn-close-skills").onclick = () => {
      document.getElementById("skill-popover").classList.add("hidden");
    };
    document.getElementById("btn-equip").onclick = () => {
      document.getElementById("skill-popover").classList.add("hidden");
      this.openEquipModal();
    };
    document.getElementById("btn-wait").onclick = () => {
      document.getElementById("skill-popover").classList.add("hidden");
      this.waitUnit();
    };
    document.getElementById("btn-close-equip").onclick = () => {
      document.getElementById("equip-modal").classList.add("hidden");
    };

    document.getElementById("btn-confirm-cancel").onclick = () => this.clearPendingAction();
    document.getElementById("btn-confirm-ok").onclick = () => this.commitPendingAction();

    document.getElementById("btn-skip-dialogue").onclick = (e) => {
      e.stopPropagation();
      this.finishDialogue();
    };
    document.getElementById("dialogue-overlay").onclick = () => this.advanceDialogue();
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
      } else if (this.activePointers.size === 2) {
        this.wasMultiTouch = true;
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
        if (this.dragMoved > 10) {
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
        if (!this.wasMultiTouch && this.dragMoved <= 14 && this.isPlayerPhase && this.mode !== "BUSY" && this.mode !== "TITLE" && !this.battleEnded) {
          const hit = this.raycastBoard(e.clientX, e.clientY);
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
    this.mode = "BUSY";
    this.battleEnded = false;
    this.turnNumber = 1;
    this.isPlayerPhase = true;
    document.getElementById("title-screen").classList.add("hidden");
    document.getElementById("phase-banner").classList.add("hidden");
    document.getElementById("top-bar").classList.remove("hidden");
    document.getElementById("cam-controls").classList.remove("hidden");
    document.getElementById("mini-unit-card").classList.remove("hidden");

    await this.loadStageDataOnly(stageId);
    document.getElementById("stage-select").value = stageId;
    this.updateHeader();
    this.renderAllyRoster();

    const openingKey = stageId === "ch01_dawn_bridge" ? "opening" : `${stageId}_opening`;
    const lines = this.dialogueData.scenes[openingKey] || [];
    if (lines.length > 0) await this.playDialogue(lines);

    await this.showBanner(`${this.mapData.title}`, "#7dd3fc");
    this.mode = "IDLE";
    const firstAlly = this.units.find((u) => u.alive && u.team === "player");
    if (firstAlly) {
      this.focusCameraOn(firstAlly.gx, firstAlly.gy);
      this.selectUnit(firstAlly, true);
    }
  }

  updateHeader() {
    document.getElementById("turn-badge").textContent = `T${this.turnNumber}`;
    const pb = document.getElementById("phase-badge");
    pb.textContent = this.isPlayerPhase ? "我方" : "敵方";
    pb.className = `badge ${this.isPlayerPhase ? "badge-player" : "badge-enemy"}`;
    document.getElementById("btn-end-turn").disabled = !this.isPlayerPhase;
  }

  renderAllyRoster() {
    const readyCount = this.units.filter((u) => u.alive && u.team === "player" && !u.hasActed).length;
    const btn = document.getElementById("btn-next-ally");
    if (btn) btn.textContent = readyCount > 0 ? `下一位(${readyCount}) ▸` : "全員待機";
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
    const info = TERRAIN_INFO[tile.terrain] || TERRAIN_INFO.grass;
    document.getElementById("terrain-name").textContent = `${info.name} 防+${info.def}`;
    document.getElementById("terrain-elev").textContent = `Lv.${tile.elevation}`;
  }

  raycastBoard(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const aliveHitboxes = this.units.filter((u) => u.alive).map((u) => u.hitbox);
    const unitHits = this.raycaster.intersectObjects(aliveHitboxes, false);
    if (unitHits.length > 0) {
      const u = unitHits[0].object.userData.unit;
      return { gx: u.gx, gy: u.gy, unit: u };
    }

    const tileHits = this.raycaster.intersectObjects(this.tileMeshes, false);
    if (tileHits.length > 0) {
      const { gx, gy } = tileHits[0].object.userData;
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
    document.getElementById("confirm-bar").classList.add("hidden");
  }

  showConfirmBar(title, sub, okLabel, isCombat = false) {
    const bar = document.getElementById("confirm-bar");
    bar.classList.remove("hidden");
    bar.classList.toggle("combat", isCombat);
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-sub").textContent = sub;
    document.getElementById("btn-confirm-ok").textContent = okLabel;
  }

  async commitPendingAction() {
    if (!this.pendingAction || this.mode === "BUSY") return;
    const act = this.pendingAction;
    this.clearPendingAction();
    if (act.type === "MOVE") {
      await this.executeMove(this.selectedUnit, act.gx, act.gy);
    } else if (act.type === "ATTACK") {
      await this.executeBasicAttack(this.selectedUnit, act.targetUnit);
    } else if (act.type === "SKILL") {
      await this.executeSkill(this.selectedUnit, act.skillId, act.gx, act.gy);
    }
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
    document.getElementById("unit-portrait").src = `./assets/portraits/${unit.spriteKey}.png`;
    document.getElementById("unit-name").textContent = unit.name;
    document.getElementById("unit-class").textContent = unit.classNameZh;
    document.getElementById("hp-bar-fill").style.width = `${Math.round((unit.hp / maxHp) * 100)}%`;
    document.getElementById("hp-text").textContent = `${unit.hp}`;
    document.getElementById("mp-bar-fill").style.width = `${Math.round((unit.mp / maxMp) * 100)}%`;
    document.getElementById("mp-text").textContent = `${unit.mp}`;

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
    for (const sid of unit.skills) {
      const s = this.skills[sid];
      if (!s) continue;
      const btn = document.createElement("button");
      btn.className = `skill-btn ${this.mode === "SKILL" && this.activeSkillId === sid ? "active" : ""}`;
      btn.disabled = unit.mp < s.mp_cost;
      const aoe = s.aoe_radius > 0 ? "✦" : "";
      btn.innerHTML = `<span>${aoe}${s.name}</span><span>MP ${s.mp_cost}</span>`;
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
    u.hasMoved = false;
    u.preMovePos = null;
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
        this.selectUnit(this.selectedUnit, !this.selectedUnit.hasMoved);
      };
      list.appendChild(btn);
    }
    document.getElementById("equip-modal").classList.remove("hidden");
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
   * Mobile Two-Step Tap Handler:
   * - Tap 1 on a valid move/attack/skill tile: previews path/AoE & opens Confirm Bar with Damage Forecast.
   * - Tap 2 on the SAME tile (or tap the big Confirm button): executes immediately!
   */
  async onBoardTap(gx, gy, clickedUnit) {
    this.updateTerrainChip(gx, gy);
    const tile = this.tileMap.get(keyOf(gx, gy));
    const k = keyOf(gx, gy);

    if (this.mode === "MOVE") {
      if (this.reachableCache?.destSet.has(k)) {
        // Second tap on same destination confirms immediately!
        if (this.pendingAction?.type === "MOVE" && this.pendingAction.gx === gx && this.pendingAction.gy === gy) {
          await this.commitPendingAction();
          return;
        }
        this.clearPendingAction();
        this.pendingAction = { type: "MOVE", gx, gy };
        this.cursorGroup.position.copy(tile.worldPos);
        this.cursorGroup.visible = true;
        const path = this.reconstructPath(this.reachableCache.cameFrom, k);
        this.drawPathPreview(path);
        const info = TERRAIN_INFO[tile.terrain] || TERRAIN_INFO.grass;
        this.showConfirmBar(
          `移動至 ${info.name}（高度 Lv.${tile.elevation}）`,
          `防禦 +${info.def}｜閃避 +${info.evade}%（再點此格或按確認）`,
          "✓ 確認移動",
          false
        );
        return;
      }

      // Direct attack preview if tapping an enemy in range while in MOVE mode
      if (clickedUnit && clickedUnit.team !== this.selectedUnit.team && this.isInBasicAttackRange(this.selectedUnit, clickedUnit)) {
        if (this.pendingAction?.type === "ATTACK" && this.pendingAction.targetUnit === clickedUnit) {
          await this.commitPendingAction();
          return;
        }
        this.previewAttackConfirm(clickedUnit, this.makeBasicSkill(this.selectedUnit), "ATTACK", gx, gy);
        return;
      }
    } else if (this.mode === "ATTACK") {
      if (this.targetTiles.has(k) && clickedUnit && clickedUnit.team !== this.selectedUnit.team) {
        if (this.pendingAction?.type === "ATTACK" && this.pendingAction.targetUnit === clickedUnit) {
          await this.commitPendingAction();
          return;
        }
        this.previewAttackConfirm(clickedUnit, this.makeBasicSkill(this.selectedUnit), "ATTACK", gx, gy);
        return;
      }
    } else if (this.mode === "SKILL") {
      if (this.targetTiles.has(k)) {
        if (this.pendingAction?.type === "SKILL" && this.pendingAction.gx === gx && this.pendingAction.gy === gy) {
          await this.commitPendingAction();
          return;
        }
        const s = this.skills[this.activeSkillId];
        this.clearPendingAction();
        this.pendingAction = { type: "SKILL", skillId: this.activeSkillId, gx, gy };
        this.cursorGroup.position.copy(tile.worldPos);
        this.cursorGroup.visible = true;
        if (s.aoe_radius > 0) this.drawAoePreview(gx, gy, s.aoe_radius);

        if (s.type === "damage" && clickedUnit && clickedUnit.team !== this.selectedUnit.team) {
          const f = this.calcDamage(this.selectedUnit, clickedUnit, s, true);
          const rem = Math.max(0, clickedUnit.hp - f.amount);
          const extra = [f.elevDiff > 0 ? `高地+${Math.min(36, f.elevDiff * 12)}%` : "", f.elemAdv ? "光暗1.25x" : "", `暴擊${f.critChance}%`].filter(Boolean).join("｜");
          this.showConfirmBar(`✨ ${s.name} ➔ ${clickedUnit.name}（傷害 ${f.amount}）`, `HP ${clickedUnit.hp}→${rem}｜${extra}`, "✨ 確認施放", true);
        } else if (s.type === "heal") {
          const healAmt = Math.max(15, Math.round((this.getStat(this.selectedUnit, "mag") * 1.3 + 12) * (s.power || 1.4)));
          this.showConfirmBar(`✨ ${s.name}（預計回復 +${healAmt} HP）`, s.aoe_radius > 0 ? "橘色範圍內友軍皆受惠" : "治療指定友軍", "✨ 確認治療", false);
        } else {
          this.showConfirmBar(`✨ 施放【${s.name}】於 (${gx},${gy})`, s.description, "✨ 確認施放", s.type === "damage");
        }
        return;
      }
    }

    // Otherwise select tapped unit (or clear selection)
    if (clickedUnit) {
      this.selectUnit(clickedUnit, clickedUnit.team === "player" && !clickedUnit.hasMoved);
    } else {
      this.selectUnit(null);
    }
  }

  previewAttackConfirm(defender, skill, type, gx, gy) {
    this.clearPendingAction();
    this.pendingAction = { type, targetUnit: defender, gx, gy };
    const tile = this.tileMap.get(keyOf(gx, gy));
    this.cursorGroup.position.copy(tile.worldPos);
    this.cursorGroup.visible = true;
    const f = this.calcDamage(this.selectedUnit, defender, skill, true);
    const rem = Math.max(0, defender.hp - f.amount);
    const tags = [];
    if (f.elevDiff > 0) tags.push(`高地+${Math.min(36, f.elevDiff * 12)}%`);
    else if (f.elevDiff < 0) tags.push(`低地${Math.max(-30, f.elevDiff * 10)}%`);
    if (f.elemAdv) tags.push("光暗1.25x");
    tags.push(`暴擊${f.critChance}%`);
    this.showConfirmBar(
      `⚔ 攻擊 ${defender.name}（預計傷害 ${f.amount}）`,
      `HP ${defender.hp} → ${rem}${rem === 0 ? "【擊倒】" : ""}｜${tags.join("｜")}`,
      "⚔ 確認攻擊",
      true
    );
  }

  async animateMoveAlongPath(unit, path) {
    unit.busyAnim = true;
    for (const [nx, ny] of path) {
      const targetPos = this.tileMap.get(keyOf(nx, ny)).worldPos;
      if (targetPos.x < unit.group.position.x) unit.sprite.scale.x = -1.38;
      else if (targetPos.x > unit.group.position.x) unit.sprite.scale.x = 1.38;
      unit.spriteTex.offset.x = 0.25;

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
    unit.spriteTex.offset.x = 0;
    unit.busyAnim = false;
  }

  async executeMove(unit, gx, gy) {
    this.mode = "BUSY";
    this.clearHighlights();
    unit.preMovePos = [unit.gx, unit.gy];
    const path = this.reconstructPath(this.reachableCache.cameFrom, keyOf(gx, gy));
    await this.animateMoveAlongPath(unit, path);
    unit.hasMoved = true;
    this.mode = "IDLE";
    this.selectUnit(unit, false);
  }

  makeBasicSkill(attacker) {
    return {
      damage_kind: ["priestess", "arcane_mage", "dark_mage"].includes(attacker.class_id) ? "magic" : "physical",
      element: attacker.element,
      power: 1.0,
      vfx: attacker.element === "light" ? "holy_slash" : "shadow_slash"
    };
  }

  async playAttackAnim(unit, targetPos) {
    unit.busyAnim = true;
    if (targetPos.x < unit.group.position.x) unit.sprite.scale.x = -1.38;
    else if (targetPos.x > unit.group.position.x) unit.sprite.scale.x = 1.38;
    unit.spriteTex.offset.x = 0.5;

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
    unit.spriteTex.offset.x = 0;
    unit.busyAnim = false;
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

    const critChance = Math.min(75, Math.max(5, this.getStat(attacker, "crit")));
    const isCrit = deterministic ? false : (Math.random() * 100 <= critChance);
    const amount = Math.max(4, Math.round(raw * elevMult * elemMult * (isCrit ? 1.5 : 1.0)));
    return { amount, isCrit, elevDiff, elemAdv, critChance };
  }

  async playVFX(vfxType, worldPos) {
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

  async applyDamage(unit, amount) {
    unit.hp = Math.max(0, unit.hp - amount);
    this.redrawHpBar(unit);
    unit.busyAnim = true;
    unit.spriteTex.offset.x = 0.75;
    unit.spriteMat.color.setHex(0xff5555);
    await sleep(230);
    unit.spriteMat.color.setHex(unit.hasActed ? 0x8c8ca6 : 0xffffff);
    unit.spriteTex.offset.x = 0;
    unit.busyAnim = false;

    if (unit.hp <= 0 && unit.alive) {
      unit.alive = false;
      unit.group.visible = false;
      this.renderAllyRoster();
      await this.checkBattleEnd(unit);
    }
  }

  async executeBasicAttack(attacker, defender) {
    this.mode = "BUSY";
    this.clearHighlights();
    const skill = this.makeBasicSkill(attacker);
    await this.playAttackAnim(attacker, defender.group.position);
    await this.playVFX(skill.vfx, defender.group.position);
    const res = this.calcDamage(attacker, defender, skill);
    this.spawnFloatingText(defender.group.position, `-${res.amount}${res.isCrit ? " 暴擊!" : ""}`, res.isCrit ? "#ffe159" : "#ff636e");
    await this.applyDamage(defender, res.amount);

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
    this.selectUnit(caster, false);
    if (!this.battleEnded && caster.team === "player") this.checkAutoEndPlayerPhase();
  }

  checkAutoEndPlayerPhase() {
    const nextReady = this.units.find((u) => u.alive && u.team === "player" && !u.hasActed);
    if (!nextReady) {
      this.startEnemyPhase();
    } else {
      this.setModeHint(`點上方角色列可切換下一位可行動隊友`);
    }
  }

  async startEnemyPhase() {
    this.isPlayerPhase = false;
    this.mode = "BUSY";
    this.clearHighlights();
    this.selectUnit(null);
    this.updateHeader();
    this.setModeHint("敵軍行動中...");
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
    if (this.currentStageId === "ch01_dawn_bridge" && this.turnNumber === 2 && this.dialogueData.scenes.turn_2) {
      await this.playDialogue(this.dialogueData.scenes.turn_2);
    }
    await this.showBanner(`第 ${this.turnNumber} 回合 — 我方回合`, "#7dd3fc");
    this.mode = "IDLE";
    const firstReady = this.units.find((u) => u.alive && u.team === "player");
    if (firstReady) {
      this.focusCameraOn(firstReady.gx, firstReady.gy);
      this.selectUnit(firstReady, true);
    }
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
      const vicKey = this.currentStageId === "ch01_dawn_bridge" ? "victory" : `${this.currentStageId}_victory`;
      await this.playDialogue(this.dialogueData.scenes[vicKey] || []);
      await this.showBanner(`VICTORY — 戰鬥勝利！`, "#ffe26a", true, Boolean(this.mapData.next_map_id));
    } else if (playersAlive === 0) {
      this.battleEnded = true;
      this.mode = "BUSY";
      await this.showBanner("DEFEAT — 我方全軍覆沒", "#ff4d6d", true, false);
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
      nextBtn.textContent = nextMeta ? `▶ 下一戰：${nextMeta.title}` : "▶ 前往下一戰役";
    }
    if (!sticky) {
      await sleep(1000);
      banner.classList.add("hidden");
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    if (this.mode === "TITLE") {
      this.targetCamYaw += dt * 0.14;
    }

    // Smooth camera damping for mobile pan, pitch tilt & 360° rotation
    this.camPivot.lerp(this.targetCamPivot, Math.min(1, dt * 10.0));
    this.camYaw += (this.targetCamYaw - this.camYaw) * Math.min(1, dt * 10.0);
    this.camPitch += (this.targetCamPitch - this.camPitch) * Math.min(1, dt * 10.0);
    this.updateCamera();

    const cone = this.cursorGroup.getObjectByName("pointerCone");
    if (cone) cone.position.y = 1.68 + Math.sin(elapsed * 5.2) * 0.14;
    if (this.selectedRing.visible) {
      const s = 1.0 + Math.sin(elapsed * 4.5) * 0.08;
      this.selectedRing.scale.set(s, s, 1);
    }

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

const game = new EclipseMobileGame();
game.init().catch((err) => {
  console.error("Failed to initialize Eclipse Chronicles:", err);
  alert("遊戲載入失敗，請確認手機瀏覽器支援 WebGL 並重新整理。");
});
