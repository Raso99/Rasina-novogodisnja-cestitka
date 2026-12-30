import './style.css';
import { Experience } from './scene/Experience.js';
import { HandController } from './interaction/HandController.js';
import { Controls } from './ui/Controls.js';
import { setupMobileLandscape } from './ui/MobileLandscape.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { PhotoStore } from './storage/PhotoStore.js';
import { readTreeShare, treeShareUrl } from './storage/TreeShare.js';

const canvas = document.getElementById('scene');
const errorOverlay = document.getElementById('webgl-error');
const errorTitle = document.getElementById('webgl-error-title');
const errorText = document.getElementById('webgl-error-text');
const sharedId = new URL(location.href).searchParams.get('s');
let sharedTree;

function startSnowfall() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const snowCanvas = document.createElement('canvas');
  snowCanvas.id = 'snowfall';
  snowCanvas.setAttribute('aria-hidden', 'true');
  document.body.append(snowCanvas);

  const ctx = snowCanvas.getContext('2d', { alpha: true });
  if (!ctx) {
    snowCanvas.remove();
    return;
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let lastTime = 0;
  let frame = 0;
  let stopped = false;
  const flakes = [];
  const mobile = window.matchMedia?.('(max-width: 820px)').matches || navigator.maxTouchPoints > 0;
  // A dense, layered field: tiny distant grains plus larger nearby flakes.
  const targetCount = mobile ? 115 : 190;

  const random = (min, max) => min + Math.random() * (max - min);
  const makeFlake = (initial = false) => {
    const depth = Math.pow(Math.random(), 1.45);
    return {
      x: random(-30, (width || window.innerWidth) + 30),
      y: initial ? random(-height, height) : random(-45, -8),
      radius: 0.55 + depth * (mobile ? 2.0 : 2.7),
      fall: 24 + depth * 76,
      windFactor: 0.48 + depth * 0.9,
      phase: random(0, Math.PI * 2),
      flutter: random(7, 28),
      alpha: 0.22 + depth * 0.68,
      depth,
      angle: random(-0.25, 0.25),
    };
  };

  const resize = () => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.35 : 1.7);
    snowCanvas.width = Math.round(width * dpr);
    snowCanvas.height = Math.round(height * dpr);
    snowCanvas.style.width = width + 'px';
    snowCanvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flakes.length = 0;
    for (let i = 0; i < targetCount; i++) flakes.push(makeFlake(true));
  };

  const draw = (time) => {
    if (stopped) return;
    if (document.hidden) {
      lastTime = 0;
      frame = 0;
      return;
    }
    const dt = Math.min((time - (lastTime || time)) / 1000, 0.035);
    lastTime = time;
    ctx.clearRect(0, 0, width, height);

    // Wind comes in broad, shifting gusts rather than a constant sideways drift.
    const gust = Math.sin(time * 0.00019) * 48
      + Math.sin(time * 0.000071 + 1.7) * 34
      + Math.sin(time * 0.00043 + 0.8) * 17;
    const gustChange = Math.sin(time * 0.00011 + 2.2) * 0.34;

    for (const flake of flakes) {
      const flutter = Math.sin(time * 0.0012 + flake.phase) * flake.flutter;
      const vx = (gust + flutter + gustChange * 32) * flake.windFactor;
      const vy = flake.fall;
      flake.x += vx * dt;
      flake.y += vy * dt;
      const speed = Math.hypot(vx, vy);
      const streak = Math.min(13, speed * 0.075) * (0.35 + flake.depth);

      if (flake.y > height + 24 || flake.x < -45 || flake.x > width + 45) {
        Object.assign(flake, makeFlake());
        // Let wind carry replacement flakes in from the upwind edge.
        if (vx > 0) flake.x = random(-35, width * 0.25);
        else flake.x = random(width * 0.75, width + 35);
      }

      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255,255,255,${flake.alpha * 0.72})`;
      ctx.lineWidth = Math.max(0.65, flake.radius * 0.72);
      ctx.moveTo(flake.x - vx / (speed || 1) * streak, flake.y - vy / (speed || 1) * streak);
      ctx.lineTo(flake.x, flake.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${flake.alpha})`;
      ctx.shadowColor = 'rgba(225,240,255,0.72)';
      ctx.shadowBlur = flake.radius > 1.7 ? 7 : 2.5;
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    frame = window.requestAnimationFrame(draw);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('orientationchange', () => window.setTimeout(resize, 180), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !frame) {
      lastTime = 0;
      frame = window.requestAnimationFrame(draw);
    }
  });
  frame = window.requestAnimationFrame(draw);
  return () => {
    stopped = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    snowCanvas.remove();
  };
}

function showFatalError(msg) {
  errorText.textContent = msg;
  errorOverlay.classList.remove('hidden');
  if (sharedId === null) return;

  const fallback = document.getElementById('share-fallback');
  fallback.classList.remove('hidden');
  const makeTree = document.createElement('a');
  makeTree.href = treeShareUrl();
  makeTree.className = 'tool-btn';
  makeTree.textContent = 'Napravi svoju jelku';
  errorTitle.textContent = sharedTree?.greeting || 'Nije moguće otvoriti deljenu jelku';
  fallback.replaceChildren();
  if (sharedTree) {
    const blessing = document.createElement('p');
    blessing.textContent = [sharedTree.blessing?.to, ...(sharedTree.blessing?.lines || [])].filter(Boolean).join('\n');
    const grid = document.createElement('div');
    grid.className = 'photo-grid';
    for (const photo of sharedTree.photos) {
      const original = document.createElement('a');
      original.className = 'photo-thumb-card';
      original.href = photo.url;
      const img = document.createElement('img');
      img.src = photo.url;
      img.alt = 'Pogledaj deljenu fotografiju';
      img.loading = 'lazy';
      original.append(img);
      grid.append(original);
    }
    fallback.append(blessing, grid);
  }
  fallback.append(makeTree);
}

async function start() {
  const sound = new SoundEngine({ deferStart: true });
  const tryUnlockAudio = (e) => {
    if (e.target?.closest?.('#btn-sound, #btn-music-next')) return;
    sound.unlock({ fromGesture: true });
  };
  for (const evt of ['touchend', 'click', 'keydown']) {
    window.addEventListener(evt, tryUnlockAudio, { capture: true, passive: true });
  }
  const unlockInWeChat = () => {
    if (!sound.readyToPlay) return;
    if (typeof window.WeixinJSBridge?.invoke === 'function') {
      window.WeixinJSBridge.invoke('getNetworkType', {}, () => sound.unlock({ fromGesture: true }));
    } else {
      sound.unlock({ fromGesture: true });
    }
  };
  if (typeof window.WeixinJSBridge?.invoke !== 'function') {
    document.addEventListener('WeixinJSBridgeReady', unlockInWeChat, { once: true });
  }
  document.addEventListener('visibilitychange', () => sound.setPageHidden(document.hidden));

  if (sharedId !== null) {
    errorTitle.textContent = 'Otvaranje deljene jelke';
    errorText.textContent = 'Učitavanje fotografija i čestitke…';
    errorOverlay.classList.remove('hidden');
    sharedTree = await readTreeShare(sharedId);
    // The share URL carries the custom song so it works even when the older share backend omits musicUrl.
    const sharedMusicUrl = new URL(location.href).searchParams.get('music') || '';
    if (sharedMusicUrl.startsWith('https://emkrbytpybzqdtkzxghd.supabase.co/storage/v1/object/public/Muzika/')) {
      sharedTree.blessing = { ...(sharedTree.blessing || {}), musicUrl: sharedMusicUrl };
    }
    errorOverlay.classList.add('hidden');
  }
  let controls = null;
  let landscape;
  const syncPlayback = () => landscape?.setPlaying(
    !experience.introCompleted || Boolean(controls?.openingPlaying) || experience.photoFireworks.playing
  );

  const photoStore = sharedTree ? null : new PhotoStore();

  const experience = new Experience(canvas, {
    onStatus: (info) => controls?.updateStatus(info),
    onError: (msg) => showFatalError(msg),
    onSpark: () => sound.playSpark((experience._ndc?.x || 0) * 0.65),
    onFireworkSound: (type, detail) => sound.playFireworkEvent(type, detail),
    onFirstFrame: () => {
      sound.markSceneReady();
      setTimeout(() => {
        if (sound.isPendingUnlock) controls?.showAutoplayHint();
      }, 450);
    },
    onIntroStart: () => {
      document.body.classList.add('intro-pending');
      controls?.cancelIntroPoetry();
      syncPlayback();
    },
    onIntroReveal: () => document.body.classList.remove('intro-pending'),
    onIntroComplete: () => {
      controls?.playIntroPoetry();
      syncPlayback();
      handController.schedulePreload();
    },
    onFocusChange: (photoId) => {
      controls?.syncModeUI();
      if (photoId) sound.playSfx('flip');
    },
    onReticleUpdate: (st) => controls?.updateReticle(st),
    onCanvasTap: () => landscape?.toggleControls(),
    onPhotoFireworksChange: (playing, failed) => {
      controls?.syncPhotoFireworksUI(playing, failed);
      syncPlayback();
    },
    playFireworksWithoutPhotos: (complete) => controls.playFireworksWithoutPhotos(complete),
  });

  const handController = new HandController({
    video: document.getElementById('webcam-video'),
    previewCanvas: document.getElementById('webcam-canvas'),
    onStateChange: (st) => controls?.handleCamState(st),
    onGestureLabel: (text, active) => controls?.handleGestureLabel(text, active),
    onFireworksGesture: () => controls?.startFireworks(),
    onModeCommand: (mode) => {
      if (experience.photoFireworks.playing) return;
      if (mode === 'SCATTER' && experience.mode === 'FOCUS') return;
      if (experience.mode !== mode) {
        experience.setMode(mode);
        controls?.syncModeUI();
        sound.playSfx(mode === 'SCATTER' ? 'explode' : 'gather');
      }
    },
    hasPhotos: () =>
      experience.photoWall.hasVisiblePhotos() &&
      (experience.mode === 'SCATTER' || experience.mode === 'FOCUS'),
    onPinchGrab: (ndcX, ndcY) => {
      experience.grabNearestPhoto(ndcX, ndcY, true);
    },
    onPinchRelease: () => experience.releasePinchedPhoto(),
    onPinchSpark: (ndcX, ndcY) => {
      experience.triggerSparkAtNDC(ndcX, ndcY);
    },
    onFrame: (handState, dt) => {
      experience.applyHandInput(handState, dt);
    },
  });

  controls = new Controls({
    experience,
    handController,
    photoStore,
    sharedTree,
    sound,
    onOpeningPlaybackChange: syncPlayback,
  });

  landscape = setupMobileLandscape(
    document.getElementById('btn-landscape'),
    document.getElementById('btn-toolbar-landscape'),
    experience.mobile,
    () => controls.setToolbarHidden(true)
  );
  const welcomeGate = document.getElementById('welcome-gate');
  const stopWelcomeSnowfall = startSnowfall();
  let welcomeStarted = false;
  const beginWelcome = () => {
    if (welcomeStarted) return;
    welcomeStarted = true;
    welcomeGate.classList.add('is-leaving');
    stopWelcomeSnowfall();
    sound.unlock({ fromGesture: true });
    experience.startIntro();
    window.setTimeout(() => welcomeGate.remove(), 850);
  };
  welcomeGate.addEventListener('pointerdown', beginWelcome, { once: true });
  welcomeGate.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); beginWelcome(); }
  });
  syncPlayback();
  controls.updateStatus({
    count: experience.treeParticles.particleCount,
    mode: experience.mode,
    theme: experience.targetTheme.name,
  });
}

start().catch((err) => {
  console.error(err);
  showFatalError(err?.message || 'Pokretanje WebGL okruženja nije uspelo. Proverite da li je u pregledaču uključeno hardversko ubrzanje.');
});
