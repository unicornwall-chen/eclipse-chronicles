import * as THREE from "three";

const lerp = (a, b, t) => a + (b - a) * t;

export class EclipseVFXEngine {
  constructor(scene, texLoader, onShake) {
    this.scene = scene;
    this.texLoader = texLoader;
    this.onShake = onShake || (() => {});
    this.textures = {};
    this._preloadTextures();
  }

  _loadCrisp(url) {
    const tex = this.texLoader.load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _preloadTextures() {
    this.textures.circleLight = this._loadCrisp("./assets/vfx/vfx_circle_light.png?v=px4");
    this.textures.circleDark = this._loadCrisp("./assets/vfx/vfx_circle_dark.png?v=px4");
    this.textures.circleStar = this._loadCrisp("./assets/vfx/vfx_circle_star.png?v=px4");
    this.textures.slashArc = this._loadCrisp("./assets/vfx/vfx_slash_arc.png?v=px4");
    this.textures.spark = this._loadCrisp("./assets/vfx/vfx_spark.png?v=px4");
  }

  showSkillBanner(caster, skillName, element = "light") {
    const el = document.getElementById("skill-cutin");
    if (!el || !skillName) return;
    const port = document.getElementById("cutin-portrait");
    const nameEl = document.getElementById("cutin-name");
    const casterEl = document.getElementById("cutin-caster");
    const badge = element === "light" ? "☀" : element === "dark" ? "☾" : "✦";
    port.src = `./assets/portraits/${caster.spriteKey}.png?v=hd2d3`;
    casterEl.textContent = `${caster.name} · ${caster.classNameZh}`;
    nameEl.textContent = `${badge} ${skillName} ${badge}`;
    el.className = `skill-cutin ${element}`;
    clearTimeout(this._cutinTimer);
    this._cutinTimer = setTimeout(() => {
      el.classList.add("hidden");
    }, 820);
  }

  _spawnAfterimage(unit, pos, tintHex) {
    const mat = new THREE.SpriteMaterial({
      map: unit.spriteTex,
      color: tintHex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    const ghost = new THREE.Sprite(mat);
    ghost.scale.copy(unit.sprite.scale);
    ghost.position.set(pos.x, pos.y + 0.76, pos.z);
    this.scene.add(ghost);

    const t0 = performance.now();
    const fade = (now) => {
      const p = Math.min(1, (now - t0) / 260);
      mat.opacity = 0.65 * (1 - p);
      if (p < 1) requestAnimationFrame(fade);
      else {
        this.scene.remove(ghost);
        mat.dispose();
      }
    };
    requestAnimationFrame(fade);
  }

  _spawnPixelSparks(centerPos, count, colorHex, opts = {}) {
    const speed = opts.speed || 2.4;
    const rise = opts.rise || 1.8;
    const dur = opts.duration || 460;
    const size = opts.size || 0.24;
    const sparks = [];

    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.spark,
        color: colorHex,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const rad = 0.15 + Math.random() * 0.35;
      sp.position.set(centerPos.x + Math.cos(ang) * rad, centerPos.y + 0.4 + Math.random() * 0.5, centerPos.z + Math.sin(ang) * rad);
      const sc = size * (0.7 + Math.random() * 0.7);
      sp.scale.set(sc, sc, 1);
      this.scene.add(sp);
      sparks.push({
        sp, mat,
        vx: Math.cos(ang) * speed * (0.4 + Math.random() * 0.8),
        vy: rise * (0.4 + Math.random() * 0.9),
        vz: Math.sin(ang) * speed * (0.4 + Math.random() * 0.8),
        gravity: opts.gravity ?? -3.2
      });
    }

    const t0 = performance.now();
    let prev = t0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const p = Math.min(1, (now - t0) / dur);
      for (const s of sparks) {
        s.vy += s.gravity * dt;
        s.sp.position.x += s.vx * dt;
        s.sp.position.y += s.vy * dt;
        s.sp.position.z += s.vz * dt;
        s.mat.opacity = 1 - p;
        s.sp.scale.multiplyScalar(1 - dt * 0.8);
      }
      if (p < 1) requestAnimationFrame(tick);
      else {
        for (const s of sparks) {
          this.scene.remove(s.sp);
          s.mat.dispose();
        }
      }
    };
    requestAnimationFrame(tick);
  }

  _spawnMagicCircle(pos, tex, radius, dur = 580) {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(pos.x, pos.y + 0.06, pos.z);
    plane.scale.setScalar(0.2);
    this.scene.add(plane);

    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const scaleIn = p < 0.25 ? lerp(0.2, 1.05, p / 0.25) : lerp(1.05, 1.18, (p - 0.25) / 0.75);
      plane.scale.setScalar(scaleIn);
      plane.rotation.z = p * Math.PI * 1.4;
      mat.opacity = p < 0.7 ? 0.95 : (1 - (p - 0.7) / 0.3) * 0.95;
      if (p < 1) requestAnimationFrame(tick);
      else {
        this.scene.remove(plane);
        plane.geometry.dispose();
        mat.dispose();
      }
    };
    requestAnimationFrame(tick);
  }

  _spawnFlashLight(pos, colorHex, intensity = 4.2, dur = 360) {
    const light = new THREE.PointLight(colorHex, intensity, 6.5);
    light.position.set(pos.x, pos.y + 1.2, pos.z);
    this.scene.add(light);
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      light.intensity = intensity * (1 - p);
      if (p < 1) requestAnimationFrame(tick);
      else this.scene.remove(light);
    };
    requestAnimationFrame(tick);
  }

  /**
   * Plays full choreographed animation:
   * 1. Cut-in banner (if named skill)
   * 2. Caster dash/blink/cast animation with afterimages or ground magic circle
   * 3. Multi-layered pixel-art VFX + camera shake + sparks
   */
  async playChoreographedSkill(caster, targetPos, skill, isNamedSkill = true) {
    const vfxType = skill.vfx || (caster.element === "light" ? "holy_slash" : "shadow_slash");
    const element = skill.element || caster.element || "light";

    if (isNamedSkill && skill.name) {
      this.showSkillBanner(caster, skill.name, element);
    }

    caster.busyAnim = true;
    const orig = caster.group.position.clone();
    const dist = orig.distanceTo(targetPos);

    // Phase A: Caster windup / dash / blink / cast
    if (skill.id === "shadow_step" || skill.id === "phantom_barrage") {
      // Shadow Blink teleport animation (double strike for Tier-2 phantom_barrage!)
      const strikes = skill.id === "phantom_barrage" ? 2 : 1;
      this._spawnPixelSparks(orig, 14, 0xc24eff, { speed: 1.9, rise: 1.5, duration: 300 });
      this._spawnAfterimage(caster, orig, 0x9b30ff);
      const dir = targetPos.clone().sub(orig);
      dir.y = 0;
      if (dir.lengthSq() > 0.01) dir.normalize();
      for (let s = 0; s < strikes; s++) {
        const side = s === 0 ? -0.58 : 0.58;
        const strikePos = targetPos.clone().addScaledVector(dir, side);
        caster.group.position.copy(strikePos);
        caster.spriteTex.offset.x = 0.5;
        await this._playShadowCrossSlash(targetPos);
        this._spawnAfterimage(caster, strikePos, 0xd86bff);
        if (s < strikes - 1) await this._wait(70);
      }
      await this._wait(80);
      caster.group.position.copy(orig);
    } else if (skill.id === "shadow_arrow" || skill.vfx === "arrow_shot") {
      // Bow draw + luminous arrow projectile!
      caster.spriteTex.offset.x = 0.5;
      await this._playArrowProjectile(orig, targetPos, element === "light" ? 0xffe470 : 0xc95cff);
    } else if (vfxType === "holy_slash" || (vfxType === "shadow_slash" && dist <= 1.65)) {
      // Melee Dash + Afterimages + Slash
      const dir = targetPos.clone().sub(orig);
      dir.y = 0;
      if (dir.lengthSq() > 0.01) dir.normalize();
      const dashPos = dist > 0.8 ? targetPos.clone().addScaledVector(dir, -0.52) : orig.clone().addScaledVector(dir, 0.36);
      caster.spriteTex.offset.x = 0.5;
      const tint = element === "light" ? 0xffe478 : 0xc052ff;

      await this._tween(150, (p) => {
        caster.group.position.lerpVectors(orig, dashPos, p);
        caster.group.position.y += Math.sin(p * Math.PI) * 0.28;
        if (Math.abs(p - 0.35) < 0.08 || Math.abs(p - 0.7) < 0.08) {
          this._spawnAfterimage(caster, caster.group.position, tint);
        }
      });

      if (vfxType === "holy_slash") await this._playHolySlash(targetPos);
      else await this._playShadowCrossSlash(targetPos);

      await this._tween(160, (p) => {
        caster.group.position.lerpVectors(dashPos, orig, p);
      });
    } else {
      // Magic / AoE Cast: spin circle under caster + levitate + unleash spell!
      const castTex = element === "light" ? this.textures.circleLight : element === "dark" ? this.textures.circleDark : this.textures.circleStar;
      this._spawnMagicCircle(orig, castTex, 0.85, 520);
      caster.spriteTex.offset.x = 0.5;
      await this._tween(180, (p) => {
        caster.group.position.y = orig.y + Math.sin(p * Math.PI * 0.5) * 0.26;
      });

      if (vfxType === "radiant_pillar") await this._playRadiantPillar(targetPos);
      else if (vfxType === "dark_nova") await this._playDarkNova(targetPos);
      else if (vfxType === "starfall") await this._playStarfall(targetPos);
      else if (vfxType === "heal_aura") await this._playHealAura(targetPos);
      else await this._playHolySlash(targetPos);

      await this._tween(140, (p) => {
        caster.group.position.y = lerp(orig.y + 0.26, orig.y, p);
      });
    }

    caster.group.position.copy(orig);
    caster.spriteTex.offset.x = 0;
    caster.busyAnim = false;
  }

  async playLevelUpAura(pos, isPromotion = false) {
    this._spawnMagicCircle(pos, isPromotion ? this.textures.circleStar : this.textures.circleLight, isPromotion ? 1.55 : 1.15, 760);
    this._spawnFlashLight(pos, isPromotion ? 0xfff099 : 0xffe46b, isPromotion ? 6.2 : 4.2, 620);
    this._spawnPixelSparks(pos, isPromotion ? 34 : 20, isPromotion ? 0xfff2a6 : 0xffe066, {
      speed: isPromotion ? 2.5 : 1.6,
      rise: isPromotion ? 3.8 : 2.9,
      gravity: -0.3,
      duration: 720,
      size: isPromotion ? 0.28 : 0.22
    });
    if (isPromotion) {
      this.onShake(0.24);
      await this._playRadiantPillar(pos);
    } else {
      await this._playHealAura(pos);
    }
  }

  async _playHolySlash(pos) {
    this.onShake(0.22);
    this._spawnFlashLight(pos, 0xffe270, 4.5, 340);
    this._spawnPixelSparks(pos, 18, 0xffe878, { speed: 2.8, rise: 2.2, size: 0.25 });

    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.slashArc,
      color: 0xffe46b,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const arc = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), mat);
    arc.position.set(pos.x, pos.y + 0.82, pos.z);
    arc.rotation.set(0.3, 0.4, -1.2);
    this.scene.add(arc);

    await this._tween(280, (p) => {
      arc.rotation.z = lerp(-1.2, 1.4, p);
      arc.scale.setScalar(lerp(0.75, 1.45, p));
      mat.opacity = 1 - p * p;
    });
    this.scene.remove(arc);
    arc.geometry.dispose();
    mat.dispose();
  }

  async _playShadowCrossSlash(pos) {
    this.onShake(0.26);
    this._spawnFlashLight(pos, 0xc23bff, 4.5, 360);
    this._spawnPixelSparks(pos, 22, 0xd86bff, { speed: 3.1, rise: 2.0, size: 0.24 });

    const makeSlash = (col, rotZ0, rotZ1) => {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.slashArc,
        color: col,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), mat);
      m.position.set(pos.x, pos.y + 0.82, pos.z);
      m.rotation.set(0.2, 0.2, rotZ0);
      this.scene.add(m);
      return { m, mat, rotZ0, rotZ1 };
    };
    const s1 = makeSlash(0xb838ff, -1.4, 0.8);
    const s2 = makeSlash(0xff3874, 2.2, 0.1);

    await this._tween(300, (p) => {
      s1.m.rotation.z = lerp(s1.rotZ0, s1.rotZ1, p);
      s2.m.rotation.z = lerp(s2.rotZ0, s2.rotZ1, p);
      s1.m.scale.setScalar(lerp(0.7, 1.4, p));
      s2.m.scale.setScalar(lerp(0.7, 1.4, p));
      s1.mat.opacity = 1 - p * p;
      s2.mat.opacity = 1 - p * p;
    });
    for (const s of [s1, s2]) {
      this.scene.remove(s.m);
      s.m.geometry.dispose();
      s.mat.dispose();
    }
  }

  async _playRadiantPillar(pos) {
    this._spawnMagicCircle(pos, this.textures.circleLight, 1.25, 620);
    await this._wait(100);
    this.onShake(0.32);
    this._spawnFlashLight(pos, 0xfff099, 6.0, 480);
    this._spawnPixelSparks(pos, 26, 0xfff099, { speed: 2.2, rise: 3.6, gravity: -0.5, duration: 580, size: 0.26 });

    const outerMat = new THREE.MeshBasicMaterial({ color: 0xffdf66, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 7.5, 16), outerMat);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 7.5, 12), coreMat);
    outer.position.set(pos.x, pos.y + 3.75, pos.z);
    core.position.set(pos.x, pos.y + 3.75, pos.z);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe878, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.65, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.14, pos.z);

    this.scene.add(outer, core, ring);

    await this._tween(440, (p) => {
      const w = p < 0.25 ? lerp(0.15, 1.3, p / 0.25) : lerp(1.3, 0.2, (p - 0.25) / 0.75);
      outer.scale.set(w, 1, w);
      core.scale.set(w * 0.9, 1, w * 0.9);
      outerMat.opacity = (1 - p) * 0.9;
      coreMat.opacity = 1 - p * p;
      ring.scale.setScalar(lerp(0.5, 3.2, p));
      ring.position.y = pos.y + 0.14 + p * 1.4;
      ringMat.opacity = 1 - p;
    });

    for (const m of [outer, core, ring]) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
  }

  async _playDarkNova(pos) {
    this._spawnMagicCircle(pos, this.textures.circleDark, 1.45, 620);
    await this._wait(90);
    this.onShake(0.36);
    this._spawnFlashLight(pos, 0xb828ff, 5.8, 480);
    this._spawnPixelSparks(pos, 28, 0xe058ff, { speed: 3.6, rise: 2.4, duration: 540, size: 0.26 });

    const sphereMat = new THREE.MeshBasicMaterial({ color: 0x7b18c9, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), sphereMat);
    sphere.position.set(pos.x, pos.y + 0.65, pos.z);

    const waveMat = new THREE.MeshBasicMaterial({ color: 0xff42b8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.58, 24), waveMat);
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(pos.x, pos.y + 0.15, pos.z);

    this.scene.add(sphere, wave);

    await this._tween(420, (p) => {
      const s = lerp(0.3, 3.2, p);
      sphere.scale.set(s, s * 0.68, s);
      sphereMat.opacity = (1 - p) * 0.9;
      wave.scale.setScalar(lerp(0.4, 3.8, p));
      waveMat.opacity = 1 - p;
    });

    for (const m of [sphere, wave]) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
  }

  async _playStarfall(pos) {
    this._spawnMagicCircle(pos, this.textures.circleStar, 1.5, 720);
    const offsets = [[0, 0], [-0.7, -0.5], [0.75, -0.35], [-0.45, 0.7], [0.6, 0.65]];

    const dropMeteor = async ([ox, oz], delay) => {
      await this._wait(delay);
      const impact = new THREE.Vector3(pos.x + ox, pos.y + 0.2, pos.z + oz);
      const start = impact.clone().add(new THREE.Vector3(-2.4, 5.4, -1.6));

      const mMat = new THREE.MeshBasicMaterial({ color: 0x7ce8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
      const meteor = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mMat);
      meteor.position.copy(start);
      this.scene.add(meteor);

      await this._tween(210, (p) => {
        meteor.position.lerpVectors(start, impact, p);
        meteor.rotation.x += 0.3;
        meteor.rotation.y += 0.25;
      });

      this.scene.remove(meteor);
      meteor.geometry.dispose();
      mMat.dispose();

      this.onShake(0.18);
      this._spawnFlashLight(impact, 0x62e2ff, 3.5, 240);
      this._spawnPixelSparks(impact, 10, 0x8cecff, { speed: 2.6, rise: 1.9, duration: 360, size: 0.22 });

      const rMat = new THREE.MeshBasicMaterial({ color: 0x78ecff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.34, 18), rMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(impact.x, impact.y + 0.05, impact.z);
      this.scene.add(ring);
      await this._tween(220, (p) => {
        ring.scale.setScalar(lerp(0.5, 2.5, p));
        rMat.opacity = 1 - p;
      });
      this.scene.remove(ring);
      ring.geometry.dispose();
      rMat.dispose();
    };

    await Promise.all(offsets.map((off, idx) => dropMeteor(off, idx * 75)));
  }

  async _playHealAura(pos) {
    this._spawnMagicCircle(pos, this.textures.circleLight, 1.25, 620);
    this._spawnFlashLight(pos, 0x52ffa4, 3.4, 480);
    this._spawnPixelSparks(pos, 22, 0x6effb4, { speed: 1.2, rise: 2.8, gravity: 0.4, duration: 600, size: 0.24 });

    const rings = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x4ef597 : 0xffe680, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.55 + i * 0.12, 0.055, 8, 24), mat);
      r.rotation.x = Math.PI / 2;
      r.position.set(pos.x, pos.y + 0.12 + i * 0.2, pos.z);
      this.scene.add(r);
      rings.push({ r, mat, idx: i });
    }

    await this._tween(480, (p) => {
      for (const item of rings) {
        item.r.position.y = pos.y + 0.15 + p * 1.45 + item.idx * 0.18;
        item.r.rotation.z = p * Math.PI * 2;
        item.mat.opacity = 1 - p;
      }
    });
    for (const item of rings) {
      this.scene.remove(item.r);
      item.r.geometry.dispose();
      item.mat.dispose();
    }
  }

  async _playArrowProjectile(fromPos, toPos, colorHex) {
    const start = fromPos.clone().add(new THREE.Vector3(0, 0.9, 0));
    const end = toPos.clone().add(new THREE.Vector3(0, 0.85, 0));
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, blending: THREE.AdditiveBlending });
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.72, 6), mat);
    bolt.position.copy(start);
    bolt.lookAt(end);
    bolt.rotateX(Math.PI / 2);
    this.scene.add(bolt);

    await this._tween(220, (p) => {
      bolt.position.lerpVectors(start, end, p);
      bolt.position.y += Math.sin(p * Math.PI) * 0.45;
    });
    this.scene.remove(bolt);
    bolt.geometry.dispose();
    mat.dispose();

    this.onShake(0.2);
    this._spawnFlashLight(toPos, colorHex, 3.8, 260);
    this._spawnPixelSparks(toPos, 16, colorHex, { speed: 2.8, rise: 1.8, duration: 360, size: 0.22 });
  }

  _wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  _tween(durMs, onStep) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / durMs);
        onStep(p);
        if (p < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }
}
