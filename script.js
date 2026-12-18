/* ==========================================================================
   Floating Hearts JS — Interactive Neon Heart Animation
   Features:
   - High-DPI full-viewport HTML5 Canvas (locked at 60fps with cached sprites)
   - Synchronized lub-dub heartbeat & expanding heart-shaped energy waves
   - Floating glowing mini hearts & twinkling stardust background
   - Interactive mouse/touch sparkle trail & click/tap heart bursts
   - Local background music (music.mp3) with fade-in, mute toggle &
     audio-reactive glow (Web Audio API with file:// safe fallback)
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Configuration & Palette
     ------------------------------------------------------------------------ */
  const PALETTE = ['#ff0a78', '#ff4d94', '#ff80b3', '#ffb3d1'];
  const HEART_COLORS = ['#ff0a78', '#ff2e86', '#ff4d94', '#ff80b3', '#ffb3d1'];

  // Motion preference (updates live if user toggles OS accessibility settings)
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = motionQuery.matches;

  // Heartbeat cycle timing (in seconds)
  const BEAT_CYCLE_SECONDS = 1.42;

  /* ------------------------------------------------------------------------
     2. DOM References
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const rootStyle = document.documentElement.style;
  const heartWrapper = document.getElementById('heart-wrapper');
  const audioEl = document.getElementById('bg-music');
  const audioToggle = document.getElementById('audio-toggle');
  const soundHint = document.getElementById('sound-hint');

  /* ------------------------------------------------------------------------
     3. Viewport & HiDPI Canvas Sizing
     ------------------------------------------------------------------------ */
  let width = 0;
  let height = 0;
  let dpr = 1;
  let centerX = 0;
  let centerY = 0;
  let heartBaseSize = 240;

  function updateHeartMetrics() {
    const rect = heartWrapper.getBoundingClientRect();
    centerX = rect.left + rect.width * 0.5;
    centerY = rect.top + rect.height * 0.5;
    heartBaseSize = Math.max(rect.width, 120);
  }

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    updateHeartMetrics();
    rebalanceAmbientParticles();
  }

  /* ------------------------------------------------------------------------
     4. Heart Path Helper (Normalized for Ripples & Offscreen Sprites)
     ------------------------------------------------------------------------ */
  function traceHeartPath(targetCtx, size) {
    const s = size / 240;
    targetCtx.beginPath();
    targetCtx.moveTo(0, 92 * s);
    targetCtx.bezierCurveTo(-2 * s, 92 * s, -98 * s, 32 * s, -98 * s, -38 * s);
    targetCtx.bezierCurveTo(-98 * s, -76 * s, -68 * s, -96 * s, -38 * s, -96 * s);
    targetCtx.bezierCurveTo(-19 * s, -96 * s, -7 * s, -86 * s, 0, -71 * s);
    targetCtx.bezierCurveTo(7 * s, -86 * s, 19 * s, -96 * s, 38 * s, -96 * s);
    targetCtx.bezierCurveTo(68 * s, -96 * s, 98 * s, -76 * s, 98 * s, -38 * s);
    targetCtx.bezierCurveTo(98 * s, 32 * s, 2 * s, 92 * s, 0, 92 * s);
    targetCtx.closePath();
  }

  /* ------------------------------------------------------------------------
     5. Pre-Rendered Glow Sprites (Ultra-Fast 60fps Alternative to shadowBlur)
     ------------------------------------------------------------------------ */
  function createHeartSprite(color, size = 96) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');

    octx.translate(size / 2, size / 2);

    // Outer soft neon glow pass
    octx.save();
    octx.shadowColor = color;
    octx.shadowBlur = size * 0.22;
    octx.fillStyle = color;
    octx.globalAlpha = 0.85;
    traceHeartPath(octx, size * 0.56);
    octx.fill();
    octx.restore();

    // Inner luminous highlight core
    const grad = octx.createRadialGradient(-size * 0.08, -size * 0.1, 1, 0, 0, size * 0.34);
    grad.addColorStop(0, '#fff2f7');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, color);
    octx.fillStyle = grad;
    traceHeartPath(octx, size * 0.5);
    octx.fill();

    return off;
  }

  function createOrbSprite(color, size = 48) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    const half = size / 2;

    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.18, '#ffe6f0');
    grad.addColorStop(0.42, color);
    grad.addColorStop(1, 'rgba(255, 10, 120, 0)');

    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(half, half, half, 0, Math.PI * 2);
    octx.fill();
    return off;
  }

  function createSparkleSprite(color, size = 56) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    const half = size / 2;

    // Soft halo behind the star
    const halo = octx.createRadialGradient(half, half, 0, half, half, half * 0.85);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.28, color);
    halo.addColorStop(1, 'rgba(255, 10, 120, 0)');
    octx.fillStyle = halo;
    octx.beginPath();
    octx.arc(half, half, half * 0.85, 0, Math.PI * 2);
    octx.fill();

    // Crisp 4-point diamond star gleam
    octx.translate(half, half);
    octx.fillStyle = '#fff8fb';
    octx.beginPath();
    const outer = half * 0.72;
    const inner = half * 0.11;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const angle = (i * Math.PI) / 4;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) octx.moveTo(x, y);
      else octx.lineTo(x, y);
    }
    octx.closePath();
    octx.fill();

    return off;
  }

  const heartSprites = HEART_COLORS.map((c) => createHeartSprite(c, 92));
  const orbSprites = PALETTE.map((c) => createOrbSprite(c, 42));
  const sparkleSprites = PALETTE.map((c) => createSparkleSprite(c, 52));

  /* ------------------------------------------------------------------------
     6. Particle Collections & Utilities
     ------------------------------------------------------------------------ */
  const ambientHearts = [];
  const stardust = [];
  const burstParticles = [];
  const trailSparkles = [];
  const energyWaves = [];

  const rand = (min, max) => min + Math.random() * (max - min);
  const pickIndex = (arr) => Math.floor(Math.random() * arr.length);

  function createAmbientHeart(randomY = false) {
    const depth = rand(0.35, 1); // Parallax depth factor
    return {
      x: rand(0, width || window.innerWidth),
      y: randomY ? rand(0, height || window.innerHeight) : (height || window.innerHeight) + rand(20, 90),
      size: rand(12, 34) * depth + 6,
      speedY: rand(18, 48) * (0.65 + depth * 0.55),
      swayAmp: rand(14, 42) * depth,
      swayFreq: rand(0.45, 1.15),
      phase: rand(0, Math.PI * 2),
      rot: rand(-0.28, 0.28),
      rotSpeed: rand(-0.35, 0.35),
      alpha: rand(0.18, 0.62) * depth + 0.08,
      spriteIndex: pickIndex(heartSprites),
    };
  }

  function createStardust(randomY = false) {
    return {
      x: rand(0, width || window.innerWidth),
      y: randomY ? rand(0, height || window.innerHeight) : (height || window.innerHeight) + rand(10, 60),
      size: rand(5, 18),
      speedY: rand(8, 28),
      speedX: rand(-6, 6),
      twinkleSpeed: rand(1.4, 3.6),
      phase: rand(0, Math.PI * 2),
      baseAlpha: rand(0.18, 0.68),
      spriteIndex: pickIndex(orbSprites),
    };
  }

  function rebalanceAmbientParticles() {
    const area = width * height;
    const densityScale = prefersReducedMotion ? 0.5 : 1;
    const targetHearts = Math.max(16, Math.min(44, Math.round((area / 32000) * densityScale)));
    const targetDust = Math.max(42, Math.min(115, Math.round((area / 12000) * densityScale)));

    while (ambientHearts.length < targetHearts) {
      ambientHearts.push(createAmbientHeart(true));
    }
    if (ambientHearts.length > targetHearts) {
      ambientHearts.length = targetHearts;
    }

    while (stardust.length < targetDust) {
      stardust.push(createStardust(true));
    }
    if (stardust.length > targetDust) {
      stardust.length = targetDust;
    }
  }

  /* ------------------------------------------------------------------------
     7. Expanding Heart-Shaped Energy Waves (Synced to Lub-Dub Pulse)
     ------------------------------------------------------------------------ */
  function spawnEnergyWave(strength = 1) {
    if (prefersReducedMotion) return;
    energyWaves.push({
      scale: 0.96,
      maxScale: 1.55 + strength * 0.42,
      life: 0,
      duration: 0.92 + strength * 0.25,
      alpha: 0.48 * strength,
      lineWidth: 2.2 + strength * 1.4,
      color: strength >= 0.9 ? '#ff4d94' : '#ff80b3',
    });

    // Cap wave list to keep rendering bounded
    if (energyWaves.length > 8) energyWaves.shift();
  }

  /* ------------------------------------------------------------------------
     8. Mouse/Touch Interactivity: Sparkle Trail & Heart Burst
     ------------------------------------------------------------------------ */
  let lastTrailTime = 0;

  function spawnTrailSparkle(x, y) {
    if (prefersReducedMotion) return;
    const now = performance.now();
    if (now - lastTrailTime < 22) return;
    lastTrailTime = now;

    const count = Math.random() > 0.45 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      trailSparkles.push({
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: rand(-26, 26),
        vy: rand(-42, 6),
        size: rand(10, 22),
        life: 0,
        maxLife: rand(0.45, 0.9),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-3.5, 3.5),
        spriteIndex: pickIndex(sparkleSprites),
        isOrb: Math.random() < 0.35,
      });
    }

    if (trailSparkles.length > 90) {
      trailSparkles.splice(0, trailSparkles.length - 90);
    }
  }

  function spawnHeartBurst(x, y, amount = 14) {
    if (prefersReducedMotion) return;

    // Mini glowing hearts fanning outward
    for (let i = 0; i < amount; i++) {
      const angle = (Math.PI * 2 * i) / amount + rand(-0.24, 0.24);
      const speed = rand(65, 190);
      burstParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(20, 55),
        size: rand(14, 30),
        life: 0,
        maxLife: rand(0.85, 1.45),
        rotation: rand(-0.5, 0.5),
        rotSpeed: rand(-2.2, 2.2),
        spriteIndex: pickIndex(heartSprites),
        type: 'heart',
      });
    }

    // Accompanying stardust sparkles
    const sparkleCount = Math.round(amount * 0.9);
    for (let i = 0; i < sparkleCount; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(40, 210);
      burstParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(10, 40),
        size: rand(10, 22),
        life: 0,
        maxLife: rand(0.55, 1.05),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-4, 4),
        spriteIndex: pickIndex(sparkleSprites),
        type: 'sparkle',
      });
    }

    if (burstParticles.length > 180) {
      burstParticles.splice(0, burstParticles.length - 180);
    }
  }

  /* ------------------------------------------------------------------------
     9. Background Music Controller & Audio-Reactive Glow
     ------------------------------------------------------------------------ */
  const TARGET_VOLUME = 0.85;
  let audioInitialized = false;
  let audioWanted = false;
  let audioMissing = false;
  let hasInteractedOnce = false;
  let fadeRafId = null;

  // Web Audio analyser state (only used over http/https to stay file:// safe)
  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  let audioGlowSmoothed = 0;

  function canUseWebAudioAnalyser() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  function setupAudioAnalyser() {
    if (analyser || !canUseWebAudioAnalyser()) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
      const source = audioCtx.createMediaElementSource(audioEl);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch {
      // Gracefully continue without analyser if blocked by browser policy
      analyser = null;
      freqData = null;
    }
  }

  function setButtonUI(isPlaying) {
    audioToggle.classList.toggle('is-playing', isPlaying);
    audioToggle.classList.toggle('is-unavailable', audioMissing);

    if (audioMissing) {
      const label = 'Add music.mp3 to enable audio';
      audioToggle.setAttribute('aria-label', label);
      audioToggle.setAttribute('title', label);
      return;
    }

    const label = isPlaying ? 'Mute music' : 'Unmute music';
    audioToggle.setAttribute('aria-label', label);
    audioToggle.setAttribute('title', label);
  }

  function hideSoundHint() {
    if (soundHint) {
      soundHint.classList.add('is-hidden');
    }
  }

  function fadeVolumeTo(target, durationMs, onComplete) {
    if (fadeRafId) cancelAnimationFrame(fadeRafId);
    const startVol = audioEl.volume;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min(1, (now - startTime) / durationMs);
      // Smooth ease-out curve
      const eased = 1 - Math.pow(1 - progress, 3);
      audioEl.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));

      if (progress < 1) {
        fadeRafId = requestAnimationFrame(step);
      } else {
        fadeRafId = null;
        if (onComplete) onComplete();
      }
    }

    fadeRafId = requestAnimationFrame(step);
  }

  async function startMusic() {
    if (audioMissing) {
      setButtonUI(false);
      return;
    }

    audioInitialized = true;
    audioWanted = true;

    try {
      if (!analyser) setupAudioAnalyser();
      if (audioCtx && audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      if (audioEl.paused) {
        audioEl.muted = false;
        audioEl.volume = 0;
        await audioEl.play();
      } else {
        audioEl.muted = false;
      }

      fadeVolumeTo(TARGET_VOLUME, 1100);
      setButtonUI(true);
      hideSoundHint();
    } catch (err) {
      // Distinguish missing local file from temporary autoplay block
      if (err && (err.name === 'NotSupportedError' || audioEl.error)) {
        audioMissing = true;
        hideSoundHint();
      }
      setButtonUI(false);
    }
  }

  function pauseMusic() {
    audioWanted = false;
    fadeVolumeTo(0, 320, () => {
      if (!audioWanted) audioEl.pause();
    });
    setButtonUI(false);
  }

  // Handle missing music.mp3 gracefully
  audioEl.addEventListener('error', () => {
    audioMissing = true;
    setButtonUI(false);
    hideSoundHint();
  });

  // Floating mute/unmute button toggle
  audioToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    hasInteractedOnce = true;
    hideSoundHint();

    // Subtle burst from button center for tactile delight
    const rect = audioToggle.getBoundingClientRect();
    spawnHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 7);

    if (audioEl.paused || audioEl.muted || !audioWanted) {
      startMusic();
    } else {
      pauseMusic();
    }
  });

  function sampleAudioEnergy(elapsedSeconds) {
    if (!audioWanted || audioEl.paused || audioEl.muted) {
      audioGlowSmoothed += (0 - audioGlowSmoothed) * 0.08;
      return audioGlowSmoothed;
    }

    let rawEnergy = 0;
    if (analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      // Focus on bass & kick-drum band (where "Can't Get You Out of My Head" pulses!)
      let sum = 0;
      const bins = Math.min(12, freqData.length);
      for (let i = 0; i < bins; i++) {
        sum += freqData[i];
      }
      rawEnergy = sum / (bins * 255);
      // Shape contrast slightly so beats feel vivid yet smooth
      rawEnergy = Math.min(1, Math.max(0, (rawEnergy - 0.14) * 1.45));
    } else {
      // Gentle synthetic 126 BPM fallback when opened directly via file://
      const beatPhase = (elapsedSeconds * (126 / 60)) % 1;
      rawEnergy = Math.pow(Math.max(0, 1 - beatPhase * 2.2), 2.1) * 0.7;
    }

    // Fast attack, smooth silky release
    const factor = rawEnergy > audioGlowSmoothed ? 0.28 : 0.09;
    audioGlowSmoothed += (rawEnergy - audioGlowSmoothed) * factor;
    return audioGlowSmoothed;
  }

  /* ------------------------------------------------------------------------
     10. Global Pointer & Keyboard Interactions
     ------------------------------------------------------------------------ */
  window.addEventListener(
    'pointermove',
    (event) => {
      spawnTrailSparkle(event.clientX, event.clientY);
    },
    { passive: true }
  );

  window.addEventListener('pointerdown', (event) => {
    // Let the audio toggle handle its own click without double-triggering
    if (event.target.closest('#audio-toggle')) return;

    const isHeartClick = Boolean(event.target.closest('#heart-wrapper'));
    spawnHeartBurst(event.clientX, event.clientY, isHeartClick ? 20 : 12);

    if (isHeartClick) {
      spawnEnergyWave(1.15);
      spawnEnergyWave(0.75);
      clickPulseBoost = 0.085;
    }

    // Trigger music smoothly on very first user click anywhere on screen
    if (!hasInteractedOnce) {
      hasInteractedOnce = true;
      hideSoundHint();
      if (!audioInitialized) {
        startMusic();
      }
    }
  });

  // Keyboard accessibility for the interactive centerpiece heart
  heartWrapper.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      updateHeartMetrics();
      spawnHeartBurst(centerX, centerY, 20);
      spawnEnergyWave(1.12);
      clickPulseBoost = 0.085;
      if (!hasInteractedOnce) {
        hasInteractedOnce = true;
        hideSoundHint();
        if (!audioInitialized) startMusic();
      }
    }
  });

  /* ------------------------------------------------------------------------
     11. Realistic Lub-Dub Heartbeat Curve
     ------------------------------------------------------------------------ */
  let beatClock = 0;
  let lastBeatPhase = 0;
  let clickPulseBoost = 0;

  function computeHeartbeatScale(phase, audioGlow) {
    if (prefersReducedMotion) return 1;

    // Lub (primary peak) centered around phase ~0.09
    const lub = Math.exp(-Math.pow((phase - 0.09) / 0.048, 2)) * 0.088;
    // Dub (secondary softer peak) centered around phase ~0.27
    const dub = Math.exp(-Math.pow((phase - 0.27) / 0.056, 2)) * 0.048;

    return 1 + lub + dub + audioGlow * 0.045 + clickPulseBoost;
  }

  /* ------------------------------------------------------------------------
     12. Main 60fps Animation Loop
     ------------------------------------------------------------------------ */
  let rafId = null;
  let lastFrameTime = performance.now();
  let elapsed = 0;
  let isPaused = false;

  function updateAndDraw(now) {
    if (isPaused) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    elapsed += dt;

    // Decay extra click pulse smoothly
    if (clickPulseBoost > 0.0005) {
      clickPulseBoost *= Math.pow(0.04, dt);
    } else {
      clickPulseBoost = 0;
    }

    // Audio energy & synchronized lub-dub heartbeat
    const audioGlow = sampleAudioEnergy(elapsed);
    const beatSpeedMultiplier = 1 + audioGlow * 0.14;
    beatClock = (beatClock + dt * beatSpeedMultiplier) % BEAT_CYCLE_SECONDS;
    const phase = beatClock / BEAT_CYCLE_SECONDS;

    // Trigger outer heart energy waves right at the exact start of lub & dub
    if (lastBeatPhase > phase || (lastBeatPhase < 0.03 && phase >= 0.03)) {
      spawnEnergyWave(1.0 + audioGlow * 0.22);
    }
    if (lastBeatPhase < 0.21 && phase >= 0.21) {
      spawnEnergyWave(0.62 + audioGlow * 0.15);
    }
    lastBeatPhase = phase;

    const beatScale = computeHeartbeatScale(phase, audioGlow);
    rootStyle.setProperty('--beat-scale', beatScale.toFixed(4));
    rootStyle.setProperty('--audio-glow', audioGlow.toFixed(3));

    // Clear full canvas
    ctx.clearRect(0, 0, width, height);

    // 1. Background Stardust (delicate drifting & twinkling)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < stardust.length; i++) {
      const p = stardust[i];
      if (!prefersReducedMotion) {
        p.y -= p.speedY * dt;
        p.x += p.speedX * dt;
        if (p.y < -25) {
          p.y = height + rand(10, 40);
          p.x = rand(0, width);
        }
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;
      }

      const twinkle = 0.55 + 0.45 * Math.sin(elapsed * p.twinkleSpeed + p.phase);
      const alpha = p.baseAlpha * twinkle * (0.9 + audioGlow * 0.3);
      ctx.globalAlpha = Math.min(1, alpha);
      const sprite = orbSprites[p.spriteIndex];
      ctx.drawImage(sprite, p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
    ctx.restore();

    // 2. Floating Glowing Mini Hearts drifting upward
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ambientHearts.length; i++) {
      const h = ambientHearts[i];
      if (!prefersReducedMotion) {
        h.y -= h.speedY * dt;
        h.rot += h.rotSpeed * dt;
        if (h.y < -50) {
          ambientHearts[i] = createAmbientHeart(false);
          continue;
        }
      }

      const swayX = Math.sin(elapsed * h.swayFreq + h.phase) * h.swayAmp;
      // Smooth fade-in near bottom edge & fade-out near top edge
      const bottomFade = Math.min(1, (height - h.y + 30) / 140);
      const topFade = Math.min(1, (h.y + 20) / 140);
      const alpha = Math.max(0, h.alpha * Math.min(bottomFade, topFade));

      ctx.save();
      ctx.globalAlpha = alpha * (0.92 + audioGlow * 0.25);
      ctx.translate(h.x + swayX, h.y);
      ctx.rotate(Math.sin(h.rot) * 0.22);
      const sprite = heartSprites[h.spriteIndex];
      ctx.drawImage(sprite, -h.size * 0.5, -h.size * 0.5, h.size, h.size);
      ctx.restore();
    }
    ctx.restore();

    // 3. Expanding Heart-Shaped Energy Waves emanating behind the centerpiece
    if (energyWaves.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = energyWaves.length - 1; i >= 0; i--) {
        const w = energyWaves[i];
        w.life += dt;
        const progress = w.life / w.duration;
        if (progress >= 1) {
          energyWaves.splice(i, 1);
          continue;
        }

        // Smooth cubic ease-out expansion
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentScale = w.scale + (w.maxScale - w.scale) * eased;
        const currentAlpha = w.alpha * Math.pow(1 - progress, 1.85);

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.strokeStyle = w.color;
        ctx.globalAlpha = currentAlpha;
        ctx.lineWidth = w.lineWidth * (1 - progress * 0.55);
        traceHeartPath(ctx, heartBaseSize * currentScale);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 4. Interactive Cursor / Touch Sparkle Trail
    if (trailSparkles.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = trailSparkles.length - 1; i >= 0; i--) {
        const s = trailSparkles[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          trailSparkles.splice(i, 1);
          continue;
        }

        const t = s.life / s.maxLife;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.rotation += s.rotSpeed * dt;

        const size = s.size * (1 - t * 0.45);
        ctx.save();
        ctx.globalAlpha = Math.pow(1 - t, 1.45);
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);
        const sprite = s.isOrb ? orbSprites[s.spriteIndex] : sparkleSprites[s.spriteIndex];
        ctx.drawImage(sprite, -size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      }
      ctx.restore();
    }

    // 5. Click / Tap Heart Burst Particles
    if (burstParticles.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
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
        // Soft drag + gentle upward buoyancy
        const damping = Math.pow(0.24, dt);
        b.vx *= damping;
        b.vy = b.vy * damping - 34 * dt;
        b.rotation += b.rotSpeed * dt;

        const scalePop = t < 0.14 ? 0.55 + (t / 0.14) * 0.55 : 1.1 - t * 0.35;
        const size = b.size * scalePop;

        ctx.save();
        ctx.globalAlpha = Math.pow(1 - t, 1.35);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rotation);
        const sprite = b.type === 'heart' ? heartSprites[b.spriteIndex] : sparkleSprites[b.spriteIndex];
        ctx.drawImage(sprite, -size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      }
      ctx.restore();
    }

    rafId = requestAnimationFrame(updateAndDraw);
  }

  /* ------------------------------------------------------------------------
     13. Lifecycle Events (Resize, Visibility, Reduced Motion)
     ------------------------------------------------------------------------ */
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 60);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      isPaused = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    } else {
      isPaused = false;
      lastFrameTime = performance.now();
      rafId = requestAnimationFrame(updateAndDraw);
    }
  });

  motionQuery.addEventListener('change', (event) => {
    prefersReducedMotion = event.matches;
    if (prefersReducedMotion) {
      energyWaves.length = 0;
      trailSparkles.length = 0;
      burstParticles.length = 0;
      rootStyle.setProperty('--beat-scale', '1');
    }
    rebalanceAmbientParticles();
  });

  /* ------------------------------------------------------------------------
     14. Initialize & Launch
     ------------------------------------------------------------------------ */
  resizeCanvas();
  setButtonUI(false);

  // Start the first subtle heartbeat ripple after a brief breath
  setTimeout(() => {
    updateHeartMetrics();
    spawnEnergyWave(0.95);
  }, 240);

  rafId = requestAnimationFrame(updateAndDraw);
})();
