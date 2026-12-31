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
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};

  const snowCanvas = document.createElement('canvas');
  snowCanvas.id = 'snowfall';
  snowCanvas.setAttribute('aria-hidden', 'true');
  document.body.append(snowCanvas);
  const ctx = snowCanvas.getContext('2d', { alpha: true });
  if (!ctx) {
    snowCanvas.remove();
    return () => {};
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let lastTime = 0;
  let frame = 0;
  let stopped = false;
  const flakes = [];
  const mobile = window.matchMedia?.('(max-width: 820px)').matches || navigator.maxTouchPoints > 0;
  const targetCount = mobile ? 190 : 300;
  const random = (min, max) => min + Math.random() * (max - min);

  const makeFlake = (initial = false) => {
    const depth = Math.random();
    return {
      x: random(0, width || window.innerWidth),
      y: initial ? random(0, height || window.innerHeight) : random(-25, -5),
      radius: 0.55 + depth * 1.05,
      fall: 13 + depth * 30,
      drift: random(-10, 10),
      sway: random(5, 17),
      phase: random(0, Math.PI * 2),
      frequency: random(0.00045, 0.00105),
      alpha: 0.28 + depth * 0.48,
    };
  };

  const resize = () => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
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
    const dt = Math.min((time - (lastTime || time)) / 1000, 0.04);
    lastTime = time;
    ctx.clearRect(0, 0, width, height);

    // Each flake drifts independently, gently swaying as it falls.
    const softBreeze = Math.sin(time * 0.00016) * 5 + Math.sin(time * 0.00031 + 1.4) * 3;
    for (const flake of flakes) {
      const sway = Math.sin(time * flake.frequency + flake.phase) * flake.sway;
      const vx = flake.drift + sway + softBreeze;
      flake.x += vx * dt;
      flake.y += flake.fall * dt;

      if (flake.y > height + 8 || flake.x < -20 || flake.x > width + 20) {
        Object.assign(flake, makeFlake());
        if (flake.x < -20) flake.x = width + 5;
        else if (flake.x > width + 20) flake.x = -5;
      }

      // Soft, round flakes only: no long trails or meteor-like streaks.
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${flake.alpha})`;
      ctx.shadowColor = 'rgba(235,245,255,0.45)';
      ctx.shadowBlur = flake.radius > 1.25 ? 3 : 1.2;
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    frame = window.requestAnimationFrame(draw);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  const onVisibility = () => {
    if (!document.hidden && !frame && !stopped) {
      lastTime = 0;
      frame = window.requestAnimationFrame(draw);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  frame = window.requestAnimationFrame(draw);
  return () => {
    stopped = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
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
  // Restore the complete particle-fireworks message for this already-published greeting.
  if (sharedTree?.blessing && sharedId === '4936cfaa-0ce9-4523-ae26-dcacc2a9df7d') {
    sharedTree.blessing.fireworkText = 'Хвала ти што постојиш и што си део мог живота';
  }
    // The share URL carries the custom song so it works even when the older share backend omits musicUrl.
    const shareParams = new URL(location.href).searchParams;
    const sharedMusicUrls = [shareParams.get('music'), shareParams.get('music2')].filter((url) =>
      typeof url === 'string' && url.startsWith('https://emkrbytpybzqdtkzxghd.supabase.co/storage/v1/object/public/Muzika/')
    );
    if (sharedMusicUrls.length) sharedTree.blessing = { ...(sharedTree.blessing || {}), musicUrl: sharedMusicUrls[0], musicUrls: sharedMusicUrls };
    const orderKey = 'galaxy_tree_music_order_' + sharedId;
    const startIndex = Number(localStorage.getItem(orderKey) || 0) % Math.max(1, sharedTree.blessing?.musicUrls?.length || (sharedTree.blessing?.musicUrl ? 1 : 0));
    if ((sharedTree.blessing?.musicUrls?.length || 0) > 1) localStorage.setItem(orderKey, String((startIndex + 1) % 2));
    sharedTree.blessing = { ...(sharedTree.blessing || {}), musicStartIndex: startIndex };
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
    onPhotoFireworksChange: (playing, failed, completion) => {
      controls?.syncPhotoFireworksUI(playing, failed);
      syncPlayback();
      if (!playing && completion?.hadPhotos) {
        const gestureHint = document.getElementById('tree-gesture-hint');
        if (gestureHint) {
          gestureHint.classList.remove('is-visible');
          void gestureHint.offsetWidth;
          gestureHint.classList.add('is-visible');
          window.setTimeout(() => gestureHint.classList.remove('is-visible'), 3900);
        }
      }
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
    const sparkBurst = document.createElement('span');
    sparkBurst.className = 'welcome-spark-burst';
    sparkBurst.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 24; i++) {
      const spark = document.createElement('i');
      const angle = (i * 15) + (Math.random() * 8 - 4);
      const distance = 58 + Math.random() * 82;
      spark.style.setProperty('--spark-angle', angle + 'deg');
      spark.style.setProperty('--spark-distance', distance + 'px');
      spark.style.setProperty('--spark-delay', (Math.random() * 65) + 'ms');
      spark.style.setProperty('--spark-length', (7 + Math.random() * 10) + 'px');
      sparkBurst.append(spark);
    }
    welcomeGate.querySelector('.welcome-card')?.append(sparkBurst);
    welcomeGate.classList.add('is-opening');
    welcomeGate.classList.add('is-leaving');
    stopWelcomeSnowfall();
    sound.unlock({ fromGesture: true });
    experience.startIntro();
    window.setTimeout(() => welcomeGate.remove(), 850);
  };
  welcomeGate.querySelector('.welcome-card')?.addEventListener('pointerdown', beginWelcome, { once: true });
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
