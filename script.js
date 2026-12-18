/* ==========================================================================
   Interactive 3D Crystal-Glass Heart & Liquid-Gold "A"
   Stack: Three.js (r147 WebGL) + High-DPI 2D Canvas FX Layer
   - Faceted crystal-glass heart with procedural studio HDR-like reflections
   - Molten liquid-gold sculpted 3D serif letter "A" suspended inside
   - Ethereal pink/magenta volumetric light rays & golden bokeh stardust
   - Smooth mouse-hover 3D parallax, lub-dub heartbeat & click heart bursts
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Motion Preference & DOM References
     ------------------------------------------------------------------------ */
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = motionQuery.matches;

  const webglCanvas = document.getElementById('webgl-canvas');
  const fxCanvas = document.getElementById('fx-canvas');
  const fxCtx = fxCanvas.getContext('2d', { alpha: true });
  const heartHitbox = document.getElementById('heart-hitbox');
  const hintEl = document.getElementById('interaction-hint');
  const fallbackNotice = document.getElementById('webgl-fallback');

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Normalized pointer coordinates (-1..1) for smooth 3D parallax
  const pointer = {
    nx: 0,
    ny: 0,
    smoothX: 0,
    smoothY: 0,
    active: false,
  };

  let hasInteracted = false;
  let clickPulseBoost = 0;

  /* ------------------------------------------------------------------------
     2. Shared Utility Helpers
     ------------------------------------------------------------------------ */
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

  function hideHint() {
    if (!hasInteracted) {
      hasInteracted = true;
      if (hintEl) hintEl.classList.add('is-hidden');
    }
  }

  /* ------------------------------------------------------------------------
     3. 2D FX Canvas: Cached Glow Sprites, Trails & Click/Tap Heart Bursts
     ------------------------------------------------------------------------ */
  function traceHeart2D(ctx, size) {
    const s = size / 240;
    ctx.beginPath();
    ctx.moveTo(0, 92 * s);
    ctx.bezierCurveTo(-2 * s, 92 * s, -98 * s, 32 * s, -98 * s, -38 * s);
    ctx.bezierCurveTo(-98 * s, -76 * s, -68 * s, -96 * s, -38 * s, -96 * s);
    ctx.bezierCurveTo(-19 * s, -96 * s, -7 * s, -86 * s, 0, -71 * s);
    ctx.bezierCurveTo(7 * s, -86 * s, 19 * s, -96 * s, 38 * s, -96 * s);
    ctx.bezierCurveTo(68 * s, -96 * s, 98 * s, -76 * s, 98 * s, -38 * s);
    ctx.bezierCurveTo(98 * s, 32 * s, 2 * s, 92 * s, 0, 92 * s);
    ctx.closePath();
  }

  function makeHeartSprite(color, coreColor = '#fff6fa', size = 84) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.translate(size / 2, size / 2);

    g.save();
    g.shadowColor = color;
    g.shadowBlur = size * 0.24;
    g.fillStyle = color;
    g.globalAlpha = 0.9;
    traceHeart2D(g, size * 0.54);
    g.fill();
    g.restore();

    const grad = g.createRadialGradient(-size * 0.08, -size * 0.1, 1, 0, 0, size * 0.34);
    grad.addColorStop(0, coreColor);
    grad.addColorStop(0.38, color);
    grad.addColorStop(1, color);
    g.fillStyle = grad;
    traceHeart2D(g, size * 0.48);
    g.fill();
    return c;
  }

  function makeSparkleSprite(color, size = 56) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const half = size / 2;

    const halo = g.createRadialGradient(half, half, 0, half, half, half * 0.9);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.28, color);
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(half, half, half * 0.9, 0, Math.PI * 2);
    g.fill();

    g.translate(half, half);
    g.fillStyle = '#fffdf8';
    g.beginPath();
    const outer = half * 0.72;
    const inner = half * 0.1;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    return c;
  }

  function makeBokehSprite(innerRgb, outerRgba, size = 64) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${innerRgb}, 1)`);
    grad.addColorStop(0.32, `rgba(${innerRgb}, 0.72)`);
    grad.addColorStop(0.68, outerRgba);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(half, half, half, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  const fxHeartSprites = [
    makeHeartSprite('#ff1e8a', '#fff0f7'),
    makeHeartSprite('#ff6cb2', '#fff6fa'),
    makeHeartSprite('#ffb3d9', '#ffffff'),
    makeHeartSprite('#ffbe4f', '#fffaf0'),
  ];

  const fxSparkleSprites = [
    makeSparkleSprite('rgba(255, 198, 92, 0.85)'),
    makeSparkleSprite('rgba(255, 62, 152, 0.85)'),
    makeSparkleSprite('rgba(255, 179, 217, 0.85)'),
    makeSparkleSprite('rgba(220, 230, 255, 0.85)'),
  ];

  const fxOrbSprites = [
    makeBokehSprite('255, 224, 148', 'rgba(255, 158, 52, 0.22)', 48),
    makeBokehSprite('255, 160, 210', 'rgba(255, 30, 138, 0.24)', 48),
  ];

  const trailParticles = [];
  const burstParticles = [];
  const shockRings = [];
  let lastTrailAt = 0;

  function spawnTrail(x, y) {
    if (prefersReducedMotion) return;
    const now = performance.now();
    if (now - lastTrailAt < 18) return;
    lastTrailAt = now;

    const count = Math.random() > 0.35 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      trailParticles.push({
        x: x + rand(-7, 7),
        y: y + rand(-7, 7),
        vx: rand(-24, 24),
        vy: rand(-46, 6),
        size: rand(10, 24),
        life: 0,
        maxLife: rand(0.42, 0.85),
        rot: rand(0, Math.PI * 2),
        rotSpeed: rand(-3.2, 3.2),
        sprite: fxSparkleSprites[Math.floor(Math.random() * fxSparkleSprites.length)],
        isOrb: Math.random() < 0.35,
        orb: fxOrbSprites[Math.floor(Math.random() * fxOrbSprites.length)],
      });
    }
    if (trailParticles.length > 100) {
      trailParticles.splice(0, trailParticles.length - 100);
    }
  }

  function spawnBurst(x, y, heartCount = 14) {
    if (prefersReducedMotion) return;

    // Expanding glowing neon-gold ring at tap location
    shockRings.push({
      x,
      y,
      radius: 10,
      maxRadius: heartCount > 15 ? 140 : 95,
      life: 0,
      maxLife: 0.65,
      color: Math.random() > 0.4 ? '#ff6cb2' : '#ffcf6e',
    });

    for (let i = 0; i < heartCount; i++) {
      const angle = (Math.PI * 2 * i) / heartCount + rand(-0.22, 0.22);
      const speed = rand(70, 210);
      burstParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(22, 58),
        size: rand(14, 30),
        life: 0,
        maxLife: rand(0.85, 1.45),
        rot: rand(-0.45, 0.45),
        rotSpeed: rand(-2.2, 2.2),
        sprite: fxHeartSprites[Math.floor(Math.random() * fxHeartSprites.length)],
      });
    }

    const sparkles = Math.round(heartCount * 1.1);
    for (let i = 0; i < sparkles; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(45, 240);
      burstParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(14, 42),
        size: rand(10, 24),
        life: 0,
        maxLife: rand(0.5, 1.05),
        rot: rand(0, Math.PI * 2),
        rotSpeed: rand(-4.5, 4.5),
        sprite: fxSparkleSprites[Math.floor(Math.random() * fxSparkleSprites.length)],
      });
    }

    if (burstParticles.length > 220) {
      burstParticles.splice(0, burstParticles.length - 220);
    }
  }

  /* ------------------------------------------------------------------------
     4. Three.js Procedural 3D Scene Builder
     ------------------------------------------------------------------------ */
  let renderer = null;
  let scene = null;
  let camera = null;
  let heartPivot = null;
  let letterGroup = null;
  let innerLight = null;
  let pinkRimLight = null;
  let goldAuraSprite = null;
  let rayPlaneA = null;
  let rayPlaneB = null;
  let starField = null;
  let bokehGold = null;
  let bokehPink = null;
  let crystalEdgeMat = null;
  let crystalFrontMat = null;
  let webglReady = false;

  // Store initial bokeh coordinates for smooth upward drift + wrap
  let goldBokehData = null;
  let pinkBokehData = null;

  function createCosmicEnvMap(threeRenderer) {
    const pmrem = new THREE.PMREMGenerator(threeRenderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b0414);

    const panelGeo = new THREE.PlaneGeometry(1, 1);
    const panels = [
      // Overhead crisp white diamond-sparkle softbox
      { pos: [0, 7, 2], scale: [10, 4], color: 0xffffff, intensity: 2.2, lookAt: [0, 0, 0] },
      // Front-left icy silver rim strip
      { pos: [-7, 2.5, 5], scale: [3.2, 10], color: 0xffe0f2, intensity: 1.9, lookAt: [0, 0, 0] },
      // Front-right neon magenta strip
      { pos: [7, 1.5, 4], scale: [3.8, 11], color: 0xff2b96, intensity: 2.1, lookAt: [0, 0, 0] },
      // Lower warm liquid-gold bounce panel
      { pos: [0, -6.5, 3], scale: [10, 4.5], color: 0xffbe52, intensity: 1.7, lookAt: [0, 0, 0] },
      // Rear cool violet-pink backlight panel (creates authentic faceted glints)
      { pos: [-4, 3, -6], scale: [7, 7], color: 0xff70c2, intensity: 1.8, lookAt: [0, 0, 0] },
      { pos: [4.5, -2.5, -6], scale: [6.5, 6.5], color: 0xffd27a, intensity: 1.5, lookAt: [0, 0, 0] },
      // High-contrast prismatic highlight accents
      { pos: [-3.5, 5.5, 6], scale: [2.2, 2.2], color: 0xd4e8ff, intensity: 2.6, lookAt: [0, 0, 0] },
      { pos: [3.8, 4.5, 5.5], scale: [2.0, 2.0], color: 0xffd896, intensity: 2.4, lookAt: [0, 0, 0] },
    ];

    panels.forEach((p) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(p.color).multiplyScalar(p.intensity),
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(panelGeo, mat);
      mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
      mesh.scale.set(p.scale[0], p.scale[1], 1);
      mesh.lookAt(p.lookAt[0], p.lookAt[1], p.lookAt[2]);
      envScene.add(mesh);
    });

    const rt = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return rt.texture;
  }

  /**
   * Generates a luxury diamond-cut faceted crystal heart BufferGeometry.
   * Uses alternating half-step ring offsets so triangular facets catch
   * sharp pink, magenta, silver, and gold glints like real ray-traced glass.
   */
  function createCrystalHeartGeometry(segments = 36) {
    const scale = 0.098;
    const rings = [
      { r: 0.56, z: 0.80, twist: 0.0 },   // Inner crystal table
      { r: 0.78, z: 0.58, twist: 0.5 },   // Star facets ring
      { r: 0.94, z: 0.25, twist: 0.0 },   // Outer crown bevel
      { r: 1.00, z: 0.00, twist: 0.5 },   // Sharp girdle equator
    ];

    function heartPoint(t, rFactor, z) {
      const sinT = Math.sin(t);
      const x = 16 * sinT * sinT * sinT * scale * rFactor;
      // Offset +2.5 centers the parametric heart curve vertically around y = 0
      const y =
        (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) *
        scale *
        rFactor;
      return [x, y, z];
    }

    const positions = [];
    const pushTri = (a, b, c) => {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };

    const frontApex = [0, 0.04, 0.90];
    const backApex = [0, 0.04, -0.90];

    const ringPtsFront = rings.map((cfg) => {
      const arr = [];
      for (let i = 0; i < segments; i++) {
        const t = ((i + cfg.twist) / segments) * Math.PI * 2;
        arr.push(heartPoint(t, cfg.r, cfg.z));
      }
      return arr;
    });

    const ringPtsBack = rings.map((cfg) => {
      const arr = [];
      for (let i = 0; i < segments; i++) {
        const t = ((i + cfg.twist) / segments) * Math.PI * 2;
        arr.push(heartPoint(t, cfg.r, -cfg.z));
      }
      return arr;
    });

    // Front dome (+Z) — CW heart curve means (outer[i], inner[i], outer[i+1]) faces outward +Z
    const innerF = ringPtsFront[0];
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      pushTri(innerF[i], frontApex, innerF[next]);
    }
    for (let r = 0; r < rings.length - 1; r++) {
      const inn = ringPtsFront[r];
      const out = ringPtsFront[r + 1];
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        pushTri(out[i], inn[i], out[next]);
        pushTri(inn[i], inn[next], out[next]);
      }
    }

    // Back dome (-Z) — reversed winding so normals point cleanly outward -Z
    const innerB = ringPtsBack[0];
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      pushTri(innerB[i], innerB[next], backApex);
    }
    for (let r = 0; r < rings.length - 1; r++) {
      const inn = ringPtsBack[r];
      const out = ringPtsBack[r + 1];
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        pushTri(out[i], out[next], inn[i]);
        pushTri(inn[i], out[next], inn[next]);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals(); // Non-indexed -> crisp razor-sharp diamond facets!
    return geo;
  }

  /**
   * Sculpted high-contrast classical serif uppercase "A" extruded in 3D
   * with smooth rounded bevels to gleam like poured liquid gold.
   */
  function createGoldAGeometry() {
    const shape = new THREE.Shape();

    // Outer contour (counter-clockwise)
    shape.moveTo(-0.56, -0.66);
    shape.lineTo(-0.18, -0.66);
    shape.lineTo(-0.18, -0.59);
    shape.lineTo(-0.30, -0.56);
    shape.lineTo(-0.17, -0.17);
    shape.lineTo(0.11, -0.17);
    shape.lineTo(0.22, -0.56);
    shape.lineTo(0.11, -0.59);
    shape.lineTo(0.11, -0.66);
    shape.lineTo(0.56, -0.66);
    shape.lineTo(0.56, -0.59);
    shape.lineTo(0.43, -0.56);
    shape.lineTo(0.05, 0.68);
    shape.lineTo(-0.05, 0.68);
    shape.lineTo(-0.43, -0.56);
    shape.lineTo(-0.56, -0.59);
    shape.closePath();

    // Inner triangular counter hole (clockwise)
    const hole = new THREE.Path();
    hole.moveTo(-0.025, 0.29);
    hole.lineTo(0.085, -0.07);
    hole.lineTo(-0.14, -0.07);
    hole.closePath();
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.058,
      bevelSize: 0.02,
      bevelSegments: 5,
      curveSegments: 16,
    });

    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const cx = (bb.max.x + bb.min.x) * 0.5;
    const cy = (bb.max.y + bb.min.y) * 0.5;
    const cz = (bb.max.z + bb.min.z) * 0.5;
    geo.translate(-cx, -cy, -cz);
    geo.computeVertexNormals();
    return geo;
  }

  function createVolumetricRaysTexture(size = 512, rayCount = 16, warmTint = false) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const half = size / 2;

    // Soft central ambient glow core
    const core = g.createRadialGradient(half, half, 0, half, half, half * 0.88);
    if (warmTint) {
      core.addColorStop(0, 'rgba(255, 224, 150, 0.42)');
      core.addColorStop(0.24, 'rgba(255, 118, 178, 0.22)');
      core.addColorStop(0.55, 'rgba(180, 26, 110, 0.07)');
      core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      core.addColorStop(0, 'rgba(255, 128, 192, 0.36)');
      core.addColorStop(0.28, 'rgba(255, 30, 138, 0.16)');
      core.addColorStop(0.62, 'rgba(120, 18, 86, 0.05)');
      core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    g.fillStyle = core;
    g.fillRect(0, 0, size, size);

    // Tapered volumetric god-rays radiating outward
    g.save();
    g.translate(half, half);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < rayCount; i++) {
      const angle = (i / rayCount) * Math.PI * 2 + rand(-0.08, 0.08);
      const spread = rand(0.05, 0.13);
      const length = half * rand(0.68, 0.98);
      const alpha = rand(0.08, 0.24);

      const grad = g.createRadialGradient(0, 0, half * 0.06, 0, 0, length);
      if (warmTint || i % 4 === 0) {
        grad.addColorStop(0, `rgba(255, 212, 148, ${alpha})`);
        grad.addColorStop(0.45, `rgba(255, 86, 162, ${alpha * 0.55})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 120, 188, ${alpha})`);
        grad.addColorStop(0.5, `rgba(217, 28, 125, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }

      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, length, angle - spread, angle + spread);
      g.closePath();
      g.fill();
    }
    g.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function createPointTexture(innerRgb, midRgba, size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const half = size / 2;

    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${innerRgb}, 1)`);
    grad.addColorStop(0.24, `rgba(${innerRgb}, 0.85)`);
    grad.addColorStop(0.56, midRgba);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    g.fillStyle = grad;
    g.beginPath();
    g.arc(half, half, half, 0, Math.PI * 2);
    g.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function initThreeScene() {
    if (typeof THREE === 'undefined') return false;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: webglCanvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return false;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewW, viewH, false);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;

    scene = new THREE.Scene();
    scene.environment = createCosmicEnvMap(renderer);

    // Camera positioned to frame the crystal heart cleanly above the typography
    camera = new THREE.PerspectiveCamera(40, viewW / viewH, 0.1, 100);
    camera.position.set(0, 0, 6.8);

    // Dramatic Octane-inspired cosmic lighting rig
    const ambient = new THREE.AmbientLight(0x2d102a, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff0f6, 1.85);
    keyLight.position.set(-4.5, 5.5, 6);
    scene.add(keyLight);

    pinkRimLight = new THREE.PointLight(0xff1e8a, 4.4, 18);
    pinkRimLight.position.set(4.2, 2.2, 2.8);
    scene.add(pinkRimLight);

    const magentaBackLight = new THREE.PointLight(0xd91c7d, 4.0, 18);
    magentaBackLight.position.set(-4.2, -1.6, -2.6);
    scene.add(magentaBackLight);

    const coolEdgeLight = new THREE.PointLight(0xcbe0ff, 2.2, 16);
    coolEdgeLight.position.set(-3.2, 4.4, 1.5);
    scene.add(coolEdgeLight);

    // Volumetric pink/magenta & warm-gold god-rays suspended behind the crystal heart
    const raysTexA = createVolumetricRaysTexture(512, 18, false);
    const raysTexB = createVolumetricRaysTexture(512, 12, true);

    rayPlaneA = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 8.2),
      new THREE.MeshBasicMaterial({
        map: raysTexA,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rayPlaneA.position.set(0, 0.32, -1.55);
    scene.add(rayPlaneA);

    rayPlaneB = new THREE.Mesh(
      new THREE.PlaneGeometry(7.0, 7.0),
      new THREE.MeshBasicMaterial({
        map: raysTexB,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rayPlaneB.position.set(0, 0.32, -1.35);
    scene.add(rayPlaneB);

    // Main Heart Pivot Group (centered gracefully above typography)
    heartPivot = new THREE.Group();
    heartPivot.position.set(0, 0.58, 0);
    scene.add(heartPivot);

    // Soft warm golden glow sprite directly behind the liquid-gold "A"
    const goldAuraTex = createPointTexture('255, 214, 128', 'rgba(255, 92, 160, 0.32)', 256);
    goldAuraSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: goldAuraTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    goldAuraSprite.position.set(0, 0.04, -0.18);
    goldAuraSprite.scale.set(2.55, 2.55, 1);
    heartPivot.add(goldAuraSprite);

    // Luminous internal golden caustic light casting warm bounce onto crystal facets
    innerLight = new THREE.PointLight(0xffb84d, 4.2, 9);
    innerLight.position.set(0, 0.06, 0.25);
    heartPivot.add(innerLight);

    // Liquid-Gold 3D Serif Letter "A" suspended inside the crystal cavity
    letterGroup = new THREE.Group();
    letterGroup.position.set(0, 0.04, 0.02);
    const goldAGeo = createGoldAGeometry();
    const goldAMat = new THREE.MeshPhysicalMaterial({
      color: 0xffc852,
      metalness: 1.0,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: 0xff7b1c,
      emissiveIntensity: 0.42,
      envMapIntensity: 2.8,
    });
    const letterMesh = new THREE.Mesh(goldAGeo, goldAMat);
    letterMesh.scale.setScalar(0.86);
    letterGroup.add(letterMesh);
    heartPivot.add(letterGroup);

    // Sculpted Diamond-Cut Crystal Heart Shells (Back + Front + Crisp Edge Glints)
    const crystalGeo = createCrystalHeartGeometry(36);

    const crystalBackMat = new THREE.MeshPhysicalMaterial({
      color: 0xffc2df,
      transparent: true,
      opacity: 0.26,
      roughness: 0.12,
      metalness: 0.18,
      ior: 1.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 1.0,
      iridescenceIOR: 1.55,
      iridescenceThicknessRange: [180, 560],
      envMapIntensity: 2.1,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const crystalBackMesh = new THREE.Mesh(crystalGeo, crystalBackMat);
    crystalBackMesh.renderOrder = 1;
    heartPivot.add(crystalBackMesh);

    crystalFrontMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff0f7,
      transparent: true,
      opacity: 0.34,
      roughness: 0.05,
      metalness: 0.14,
      ior: 1.78,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      iridescence: 1.0,
      iridescenceIOR: 1.65,
      iridescenceThicknessRange: [160, 620],
      envMapIntensity: 2.75,
      side: THREE.FrontSide,
      depthWrite: false,
    });
    const crystalFrontMesh = new THREE.Mesh(crystalGeo, crystalFrontMat);
    crystalFrontMesh.renderOrder = 3;
    heartPivot.add(crystalFrontMesh);

    // Subtle glowing diamond facet edges for crisp photorealistic bevel gleam
    const edgesGeo = new THREE.EdgesGeometry(crystalGeo, 14);
    crystalEdgeMat = new THREE.LineBasicMaterial({
      color: 0xffb3da,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const crystalEdges = new THREE.LineSegments(edgesGeo, crystalEdgeMat);
    crystalEdges.scale.setScalar(1.002);
    crystalEdges.renderOrder = 4;
    heartPivot.add(crystalEdges);

    // Make sure the golden "A" renders between back shell and front shell
    letterMesh.renderOrder = 2;

    // 3D Cosmic Background Particles: Distant Stardust + Golden Bokeh + Pink Dust
    const starTex = createPointTexture('255, 246, 252', 'rgba(255, 198, 224, 0.35)', 64);
    const goldBokehTex = createPointTexture('255, 224, 138', 'rgba(255, 148, 42, 0.28)', 128);
    const pinkBokehTex = createPointTexture('255, 128, 196', 'rgba(217, 28, 125, 0.22)', 128);

    // 1. Distant cosmic starfield
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = rand(-11, 11);
      starPos[i * 3 + 1] = rand(-6.5, 6.5);
      starPos[i * 3 + 2] = rand(-11, -2.5);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: starTex,
        size: 0.14,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(starField);

    // 2. Floating golden bokeh particles drifting slowly upward
    const goldCount = 72;
    const goldPos = new Float32Array(goldCount * 3);
    goldBokehData = [];
    for (let i = 0; i < goldCount; i++) {
      const x = rand(-6.2, 6.2);
      const y = rand(-4.2, 4.4);
      const z = rand(-3.5, 3.1);
      goldPos[i * 3] = x;
      goldPos[i * 3 + 1] = y;
      goldPos[i * 3 + 2] = z;
      goldBokehData.push({
        baseX: x,
        y,
        z,
        speed: rand(0.12, 0.36),
        swayAmp: rand(0.08, 0.28),
        swayFreq: rand(0.35, 0.85),
        phase: rand(0, Math.PI * 2),
      });
    }
    const goldGeo = new THREE.BufferGeometry();
    goldGeo.setAttribute('position', new THREE.BufferAttribute(goldPos, 3));
    bokehGold = new THREE.Points(
      goldGeo,
      new THREE.PointsMaterial({
        map: goldBokehTex,
        size: 0.34,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(bokehGold);

    // 3. Ethereal pink/magenta cosmic stardust layer
    const pinkCount = 65;
    const pinkPos = new Float32Array(pinkCount * 3);
    pinkBokehData = [];
    for (let i = 0; i < pinkCount; i++) {
      const x = rand(-6.8, 6.8);
      const y = rand(-4.5, 4.5);
      const z = rand(-4.5, 2.5);
      pinkPos[i * 3] = x;
      pinkPos[i * 3 + 1] = y;
      pinkPos[i * 3 + 2] = z;
      pinkBokehData.push({
        baseX: x,
        y,
        z,
        speed: rand(0.08, 0.26),
        swayAmp: rand(0.1, 0.34),
        swayFreq: rand(0.3, 0.72),
        phase: rand(0, Math.PI * 2),
      });
    }
    const pinkGeo = new THREE.BufferGeometry();
    pinkGeo.setAttribute('position', new THREE.BufferAttribute(pinkPos, 3));
    bokehPink = new THREE.Points(
      pinkGeo,
      new THREE.PointsMaterial({
        map: pinkBokehTex,
        size: 0.42,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(bokehPink);

    updateResponsiveCamera();
    return true;
  }

  function updateResponsiveCamera() {
    if (!camera || !renderer || !heartPivot) return;
    const aspect = viewW / Math.max(1, viewH);
    camera.aspect = aspect;

    // Fit heart comfortably above typography on narrow phones, tablets, laptops & ultrawides
    if (aspect < 0.72) {
      camera.position.z = 8.4;
      heartPivot.position.y = 0.62;
      heartPivot.scale.setScalar(0.88);
    } else if (aspect < 1.1) {
      camera.position.z = 7.6;
      heartPivot.position.y = 0.60;
      heartPivot.scale.setScalar(0.92);
    } else {
      camera.position.z = 6.8;
      heartPivot.position.y = 0.58;
      heartPivot.scale.setScalar(0.92);
    }

    if (rayPlaneA && rayPlaneB) {
      rayPlaneA.position.y = heartPivot.position.y;
      rayPlaneB.position.y = heartPivot.position.y;
    }

    camera.updateProjectionMatrix();
    renderer.setSize(viewW, viewH, false);
  }

  /* ------------------------------------------------------------------------
     5. Fallback Ambient Hearts (Only Used if WebGL Fails)
     ------------------------------------------------------------------------ */
  const fallbackDust = [];
  function ensureFallbackDust() {
    if (fallbackDust.length > 0) return;
    for (let i = 0; i < 65; i++) {
      fallbackDust.push({
        x: rand(0, viewW),
        y: rand(0, viewH),
        size: rand(8, 22),
        speed: rand(12, 34),
        sprite: fxOrbSprites[i % fxOrbSprites.length],
        phase: rand(0, Math.PI * 2),
      });
    }
  }

  /* ------------------------------------------------------------------------
     6. Sizing & Pointer / Keyboard Event Listeners
     ------------------------------------------------------------------------ */
  function resizeAll() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    fxCanvas.width = Math.round(viewW * dpr);
    fxCanvas.height = Math.round(viewH * dpr);
    fxCanvas.style.width = `${viewW}px`;
    fxCanvas.style.height = `${viewH}px`;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (webglReady) {
      renderer.setPixelRatio(dpr);
      updateResponsiveCamera();
    }
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.nx = clamp((e.clientX / Math.max(1, viewW)) * 2 - 1, -1, 1);
      pointer.ny = clamp((e.clientY / Math.max(1, viewH)) * 2 - 1, -1, 1);
      pointer.active = true;
      spawnTrail(e.clientX, e.clientY);
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerleave',
    () => {
      pointer.active = false;
    },
    { passive: true }
  );

  function triggerHeartPulse(clientX, clientY, isHeartTarget) {
    hideHint();
    spawnBurst(clientX, clientY, isHeartTarget ? 22 : 13);
    clickPulseBoost = isHeartTarget ? 0.12 : 0.065;
  }

  window.addEventListener('pointerdown', (e) => {
    const isHeart = Boolean(e.target.closest('#heart-hitbox'));
    triggerHeartPulse(e.clientX, e.clientY, isHeart);
  });

  if (heartHitbox) {
    heartHitbox.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const rect = heartHitbox.getBoundingClientRect();
        triggerHeartPulse(rect.left + rect.width / 2, rect.top + rect.height / 2, true);
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Lub-Dub Heartbeat Curve & Main 60fps Loop
     ------------------------------------------------------------------------ */
  const BEAT_CYCLE_SECONDS = 1.48;
  let elapsed = 0;
  let lastTime = performance.now();
  let rafId = null;
  let isPaused = false;

  function computeHeartbeat(t) {
    if (prefersReducedMotion) return 0;
    const phase = (t % BEAT_CYCLE_SECONDS) / BEAT_CYCLE_SECONDS;
    const lub = Math.exp(-Math.pow((phase - 0.09) / 0.05, 2)) * 0.085;
    const dub = Math.exp(-Math.pow((phase - 0.27) / 0.058, 2)) * 0.048;
    return lub + dub;
  }

  function animate(now) {
    if (isPaused) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    // Smooth click pulse decay
    if (clickPulseBoost > 0.0005) {
      clickPulseBoost *= Math.pow(0.035, dt);
    } else {
      clickPulseBoost = 0;
    }

    const beat = computeHeartbeat(elapsed) + clickPulseBoost;

    // Smooth inertial pointer tracking for 3D parallax
    const targetX = pointer.active ? pointer.nx : 0;
    const targetY = pointer.active ? pointer.ny : 0;
    const ease = 1 - Math.pow(0.06, dt);
    pointer.smoothX += (targetX - pointer.smoothX) * ease;
    pointer.smoothY += (targetY - pointer.smoothY) * ease;

    // --- Render Three.js 3D Crystal Heart & Cosmic Scene ---
    if (webglReady) {
      const idleSwayY = prefersReducedMotion ? 0 : Math.sin(elapsed * 0.52) * 0.19;
      const idleSwayX = prefersReducedMotion ? 0 : Math.cos(elapsed * 0.38) * 0.055;
      const idleFloatY = prefersReducedMotion ? 0 : Math.sin(elapsed * 0.95) * 0.055;

      // Heart tilts smoothly toward cursor with gentle idle hover motion
      heartPivot.rotation.y = idleSwayY + pointer.smoothX * 0.48;
      heartPivot.rotation.x = idleSwayX + pointer.smoothY * 0.28;

      const baseScale = camera.aspect < 0.72 ? 0.88 : 0.92;
      heartPivot.scale.setScalar(baseScale * (1 + beat));
      heartPivot.position.y =
        (camera.aspect < 0.72 ? 0.62 : camera.aspect < 1.1 ? 0.6 : 0.58) + idleFloatY;

      // Suspended liquid-gold "A" floats with deeper subtle parallax + gentle spin glint
      letterGroup.rotation.y =
        (prefersReducedMotion ? 0 : Math.sin(elapsed * 0.78) * 0.22) + pointer.smoothX * 0.32;
      letterGroup.rotation.x = pointer.smoothY * 0.16;
      letterGroup.position.x = -pointer.smoothX * 0.08;
      letterGroup.position.y =
        0.04 + (prefersReducedMotion ? 0 : Math.sin(elapsed * 1.15 + 0.6) * 0.025) + pointer.smoothY * 0.05;

      // Dynamic internal & rim light pulse matching the heartbeat
      innerLight.intensity = 4.0 + beat * 24;
      pinkRimLight.intensity = 4.2 + beat * 16;
      goldAuraSprite.scale.setScalar(2.45 + beat * 4.5);
      goldAuraSprite.material.opacity = 0.78 + beat * 1.3;
      crystalEdgeMat.opacity = 0.24 + beat * 1.1;
      crystalFrontMat.opacity = 0.32 + beat * 0.35;

      // Slowly rotate volumetric pink/magenta light rays behind the heart
      if (!prefersReducedMotion) {
        rayPlaneA.rotation.z = elapsed * 0.045;
        rayPlaneB.rotation.z = -elapsed * 0.032;
        rayPlaneA.scale.setScalar(1 + beat * 1.3);
        rayPlaneB.scale.setScalar(1 + beat * 1.8);
        rayPlaneA.material.opacity = 0.7 + beat * 1.15;
        rayPlaneB.material.opacity = 0.58 + beat * 1.25;
        starField.rotation.z = elapsed * 0.008;
      }

      // Gentle camera parallax depth
      camera.position.x = pointer.smoothX * 0.35;
      camera.position.y = -pointer.smoothY * 0.18;
      camera.lookAt(0, 0, 0);

      // Drift golden bokeh upward smoothly
      if (!prefersReducedMotion && bokehGold && goldBokehData) {
        const arr = bokehGold.geometry.attributes.position.array;
        for (let i = 0; i < goldBokehData.length; i++) {
          const d = goldBokehData[i];
          d.y += d.speed * dt;
          if (d.y > 4.6) d.y = -4.2;
          arr[i * 3] = d.baseX + Math.sin(elapsed * d.swayFreq + d.phase) * d.swayAmp;
          arr[i * 3 + 1] = d.y;
        }
        bokehGold.geometry.attributes.position.needsUpdate = true;
      }

      // Drift pink cosmic dust upward smoothly
      if (!prefersReducedMotion && bokehPink && pinkBokehData) {
        const arr = bokehPink.geometry.attributes.position.array;
        for (let i = 0; i < pinkBokehData.length; i++) {
          const d = pinkBokehData[i];
          d.y += d.speed * dt;
          if (d.y > 4.8) d.y = -4.5;
          arr[i * 3] = d.baseX + Math.cos(elapsed * d.swayFreq + d.phase) * d.swayAmp;
          arr[i * 3 + 1] = d.y;
        }
        bokehPink.geometry.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
    }

    // --- Render 2D Interactive Overlay Canvas ---
    fxCtx.clearRect(0, 0, viewW, viewH);

    // Fallback ambient bokeh if WebGL is unavailable
    if (!webglReady) {
      ensureFallbackDust();
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < fallbackDust.length; i++) {
        const p = fallbackDust[i];
        if (!prefersReducedMotion) {
          p.y -= p.speed * dt;
          if (p.y < -30) {
            p.y = viewH + 25;
            p.x = rand(0, viewW);
          }
        }
        fxCtx.globalAlpha = 0.45 + 0.35 * Math.sin(elapsed * 1.6 + p.phase);
        fxCtx.drawImage(p.sprite, p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      fxCtx.restore();
    }

    // Expanding shock rings on click/tap
    if (shockRings.length > 0) {
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'lighter';
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const r = shockRings[i];
        r.life += dt;
        const t = r.life / r.maxLife;
        if (t >= 1) {
          shockRings.splice(i, 1);
          continue;
        }
        const eased = 1 - Math.pow(1 - t, 3);
        const radius = r.radius + (r.maxRadius - r.radius) * eased;
        fxCtx.globalAlpha = (1 - t) * 0.52;
        fxCtx.strokeStyle = r.color;
        fxCtx.lineWidth = 2.4 * (1 - t * 0.65);
        fxCtx.beginPath();
        fxCtx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        fxCtx.stroke();
      }
      fxCtx.restore();
    }

    // Cursor / touch sparkle light trail
    if (trailParticles.length > 0) {
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'lighter';
      for (let i = trailParticles.length - 1; i >= 0; i--) {
        const s = trailParticles[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          trailParticles.splice(i, 1);
          continue;
        }
        const t = s.life / s.maxLife;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.rot += s.rotSpeed * dt;
        const size = s.size * (1 - t * 0.45);
        fxCtx.save();
        fxCtx.globalAlpha = Math.pow(1 - t, 1.45);
        fxCtx.translate(s.x, s.y);
        fxCtx.rotate(s.rot);
        fxCtx.drawImage(s.isOrb ? s.orb : s.sprite, -size * 0.5, -size * 0.5, size, size);
        fxCtx.restore();
      }
      fxCtx.restore();
    }

    // Click / tap glowing heart burst particles
    if (burstParticles.length > 0) {
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'lighter';
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const b = burstParticles[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          burstParticles.splice(i, 1);
          continue;
        }
        const t = b.life / b.maxLife;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const drag = Math.pow(0.24, dt);
        b.vx *= drag;
        b.vy = b.vy * drag - 38 * dt;
        b.rot += b.rotSpeed * dt;
        const pop = t < 0.14 ? 0.55 + (t / 0.14) * 0.55 : 1.1 - t * 0.35;
        const size = b.size * pop;
        fxCtx.save();
        fxCtx.globalAlpha = Math.pow(1 - t, 1.32);
        fxCtx.translate(b.x, b.y);
        fxCtx.rotate(b.rot);
        fxCtx.drawImage(b.sprite, -size * 0.5, -size * 0.5, size, size);
        fxCtx.restore();
      }
      fxCtx.restore();
    }

    rafId = requestAnimationFrame(animate);
  }

  /* ------------------------------------------------------------------------
     8. Lifecycle Events (Resize, Visibility, Reduced Motion)
     ------------------------------------------------------------------------ */
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeAll, 60);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      isPaused = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    } else {
      isPaused = false;
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    }
  });

  motionQuery.addEventListener('change', (e) => {
    prefersReducedMotion = e.matches;
    if (prefersReducedMotion) {
      trailParticles.length = 0;
      burstParticles.length = 0;
      shockRings.length = 0;
    }
  });

  /* ------------------------------------------------------------------------
     9. Initialize & Launch
     ------------------------------------------------------------------------ */
  webglReady = initThreeScene();
  if (!webglReady && fallbackNotice) {
    fallbackNotice.hidden = false;
  }

  resizeAll();
  rafId = requestAnimationFrame(animate);
})();
