import { THEMES, THEME_ORDER } from '../config/themes.js';
import { normalizeImageFile } from '../storage/PhotoStore.js';
import { uploadBlessingMusic } from '../storage/MusicStore.js';
import { MAX_SHARE_PHOTOS, treeShareUrl } from '../storage/TreeShare.js';
import { TreeShareDialog } from './TreeShareDialog.js';
import { BlessingFinale } from './BlessingFinale.js';
import {
  getFullscreenElement,
  isFullscreenSupported,
  enterFullscreen,
  exitFullscreen,
} from './MobileLandscape.js';

const GREETING_STORAGE_KEY = 'galaxy_tree_greeting';
const BLESSING_STORAGE_KEY = 'galaxy_tree_blessing';
const DEFAULT_GREETING = 'Merry Christmas';

const DEFAULT_BLESSING = {
  to: 'Draga Jano,',
  lines: [
    'Srećni praznici！',
    'Neka ove zime ljubav i sreća budu uz vas,',
    'i u nepredvidivim danima koji dolaze,',
    'najvažnije je da smo živi i zdravi.',
    'Neka vam lice uvek krasi osmeh i neka vam zima bude mirna.',
  ],
};

export class Controls {
  constructor({ experience, handController, photoStore, sharedTree, sound = null, onOpeningPlaybackChange }) {
    this.experience = experience;
    this.handController = handController;
    this.photoStore = photoStore;
    this.sound = sound;
    this.shared = Boolean(sharedTree);
    this.openingPlaying = false;
    this.onOpeningPlaybackChange = onOpeningPlaybackChange;

    this.greetingEl = document.getElementById('greeting');
    this.btnRotate = document.getElementById('btn-rotate');
    this.btnReplay = document.getElementById('btn-replay');
    this.btnMode = document.getElementById('btn-mode');
    this.btnPhotoFireworks = document.getElementById('btn-photo-fireworks');
    this.modeLabel = document.getElementById('mode-label');
    this.themeGroup = document.getElementById('theme-group');
    this.selectQuality = document.getElementById('select-quality');
    this.btnCam = document.getElementById('btn-cam');
    this.btnPhotos = document.getElementById('btn-photos');
    this.photoBadge = document.getElementById('photo-badge');
    this.btnBlessing = document.getElementById('btn-blessing');
    this.btnReset = document.getElementById('btn-reset');
    this.btnFull = document.getElementById('btn-full');
    this.btnToolbarHide = document.getElementById('btn-toolbar-hide');
    this.btnToolbarShow = document.getElementById('btn-toolbar-show');
    this.btnSound = document.getElementById('btn-sound');
    this.btnMusicNext = document.getElementById('btn-music-next');
    this.toolbarHidden = false;

    this.photoInput = document.getElementById('photo-input');
    this.photoModal = document.getElementById('photo-modal');
    this.photoModalTitle = document.getElementById('photo-modal-title');
    this.photoModalStatus = document.getElementById('photo-modal-status');
    this.btnPhotoClose = document.getElementById('btn-photo-close');
    this.btnPhotoUpload = document.getElementById('btn-photo-upload');
    this.btnPhotoClear = document.getElementById('btn-photo-clear');
    this.photoGrid = document.getElementById('photo-grid');

    this.camHud = document.getElementById('cam-hud');
    this.handReticle = document.getElementById('hand-reticle');
    this.btnCamCollapse = document.getElementById('btn-cam-collapse');
    this.btnCamClose = document.getElementById('btn-cam-close');
    this.camCollapsed = false;
    this._lastReticle = { visible: false, px: -1, py: -1, locked: false, pinching: false };
    this.gestureBadge = document.getElementById('gesture-badge');
    this.camProgress = document.getElementById('cam-progress');
    this.camProgressBar = document.getElementById('cam-progress-bar');
    this.camError = document.getElementById('cam-error');
    this.statusEl = document.getElementById('status');
    this.hintEl = document.getElementById('hint');

    this.introPoetry = document.getElementById('intro-poetry');
    this.poetryLetter = document.getElementById('poetry-letter');
    this.poetryToEl = document.getElementById('poetry-to');
    this.poetryLinesEl = document.getElementById('poetry-lines');
    this.poetryTimers = [];
    this.poetryRunId = 0;
    this.finale = new BlessingFinale(
      document.getElementById('blessing-finale'),
      () => this.experience.targetTheme,
      (type, detail) => this.sound?.playFireworkEvent(type, detail)
    );
    this.plainFireworksActive = false;
    this._finaleFireworksActive = false;
    this._fontPreloadKey = '';
    this._fontPreloadPromise = null;

    this.blessingModal = document.getElementById('blessing-modal');
    this.btnBlessingClose = document.getElementById('btn-blessing-close');
    this.inputBlessingTo = document.getElementById('input-blessing-to');
    this.inputBlessingBody = document.getElementById('input-blessing-body');
    this.inputBlessingSender = document.getElementById('input-blessing-sender');
    this.inputBlessingFirework = document.getElementById('input-blessing-firework');
    this.inputBlessingMusic = document.getElementById('input-blessing-music');
    this.inputBlessingMusic2 = document.getElementById('input-blessing-music-2');
    this.pendingBlessingMusicUrls = ['', ''];
    this.blessingMusicStatus = document.getElementById('blessing-music-status');
    this._resetBlessingToDefault = false;
    this.pendingBlessingMusicUrl = '';
    this.blessingMusicUploadIds = [0, 0];
    this.blessingMusicUploadingSlots = [false, false];
    this.btnBlessingSave = document.getElementById('btn-blessing-save');
    this.btnBlessingReset = document.getElementById('btn-blessing-reset');
    this.btnBlessingCancel = document.getElementById('btn-blessing-cancel');

    this.blessing = sharedTree ? sharedTree.blessing : this._loadBlessing();
    this.sound?.setCustomTracks?.(this.blessing?.musicUrls?.length ? this.blessing.musicUrls : (this.blessing?.musicUrl ? [this.blessing.musicUrl] : []), this.blessing?.musicStartIndex || 0);
    this._preloadBlessingFonts(this.blessing);

    this.themeButtons = new Map();
    this.editingGreeting = false;
    this.savedGreeting = (sharedTree ? sharedTree.greeting : localStorage.getItem(GREETING_STORAGE_KEY)) || DEFAULT_GREETING;

    this._initGreeting();
    this._initThemeDots();
    this._initHintText();
    document.addEventListener('visibilitychange', () => {
      if (this.openingPlaying && !document.hidden) this._requestScreenWakeLock();
      else if (document.hidden) this._releaseScreenWakeLock();
    });
    this._bindEvents();
    this.applyThemeUI(this.experience.themeId);
    this.syncRotateUI();
    this.syncModeUI();
    this.syncFullscreenUI();
    this.syncSoundUI();
    this.sound?.setOnChange?.(() => this.syncSoundUI());
    if (sharedTree) {
      document.body.classList.add('shared-mode');
      this.experience.setTheme(sharedTree.themeId);
      this.applyThemeUI(this.experience.themeId);
      this.btnBlessing.classList.add('hidden');
      this.greetingEl.removeAttribute('title');
      this.greetingEl.removeAttribute('aria-label');
      this.poetryLetter.removeAttribute('title');
      // Deljena čestitka je samo za čitanje: primaoc ne može menjati naslov ili poruku.
      this.greetingEl.contentEditable = 'false';
      this.greetingEl.setAttribute('aria-readonly', 'true');
      this.greetingEl.tabIndex = -1;
      this.poetryLetter.contentEditable = 'false';
      this.poetryLetter.setAttribute('aria-readonly', 'true');
      this.poetryLetter.tabIndex = -1;
      document.getElementById('photo-edit-actions').classList.add('hidden');
      const makeTree = document.getElementById('make-own-tree');
      makeTree.href = treeShareUrl();
      makeTree.classList.remove('hidden');
      for (const photo of sharedTree.photos) {
        this.experience.photoWall.addPhoto({ id: photo.id, dataUrl: photo.url });
      }
      this.refreshPhotoUI();
    } else {
      this.storedPhotosReady = this._loadStoredPhotos();
      new TreeShareDialog(() => ({
        greeting: this.savedGreeting,
        blessing: this.blessing,
        themeId: this.experience.themeId,
        photos: this.experience.photoWall.items.map((photo) => photo.dataUrl),
        captureTree: () => this.experience.captureTreePosterFrame(),
      }));
    }

    this.setToolbarHidden(true);
  }

  _loadBlessing() {
    try {
      const raw = localStorage.getItem(BLESSING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const to = typeof parsed?.to === 'string' ? parsed.to : DEFAULT_BLESSING.to;
        const lines = Array.isArray(parsed?.lines)
          ? parsed.lines.filter((s) => typeof s === 'string')
          : DEFAULT_BLESSING.lines;
        if (to || lines.length) {
          return {
            to,
            lines,
            sender: typeof parsed.sender === 'string' ? parsed.sender : '',
            fireworkText: typeof parsed.fireworkText === 'string' ? parsed.fireworkText : '',
            musicUrl: typeof parsed.musicUrl === 'string' ? parsed.musicUrl : '',
            musicUrls: Array.isArray(parsed.musicUrls) ? parsed.musicUrls.filter((url) => typeof url === 'string').slice(0, 2) : [],
          };
        }
      }
    } catch {
      // 忽略损坏的本地缓存
    }
    return { to: DEFAULT_BLESSING.to, lines: [...DEFAULT_BLESSING.lines] };
  }

  _hasCustomBlessing() {
    const greeting = this.savedGreeting?.trim();
    const { to, lines, sender, fireworkText } = this.blessing;
    const recipient = to.trim();
    const message = lines.map(line => line.trim()).filter(Boolean).join('\n');
    return Boolean(
      sender?.trim() || fireworkText?.trim() ||
      (greeting && greeting !== DEFAULT_GREETING) ||
      (recipient && recipient !== DEFAULT_BLESSING.to) ||
      (message && message !== DEFAULT_BLESSING.lines.join('\n'))
    );
  }

  openBlessingModal() {
    if (this.shared) return;
    this.cancelIntroPoetry();
    this.inputBlessingTo.value = this.blessing.to;
    this.inputBlessingBody.value = this.blessing.lines.join('\n');
    this.inputBlessingSender.value = this.blessing.sender || '';
    this.inputBlessingFirework.value = this.blessing.fireworkText || '';
    this._resetBlessingToDefault = false;
    this.btnBlessingSave.disabled = false;
    this.btnBlessingSave.textContent = 'Сачувај и затвори';
    const existingSongs = this.blessing.musicUrls?.length ? this.blessing.musicUrls : (this.blessing.musicUrl ? [this.blessing.musicUrl] : []);
    this.blessingMusicStatus.textContent = existingSongs.length
      ? `Постављено песама: ${existingSongs.length} ✅ Можете изабрати до две нове песме.`
      : 'Ako ne izaberete pesmu, sviraće postojeća muzika.';
    this.blessingModal.classList.remove('hidden');
    this.inputBlessingBody.focus();
  }

  closeBlessingModal() {
    this.blessingModal.classList.add('hidden');
  }

  _getBlessingChars(blessing = this.blessing) {
    const text = [blessing?.to, ...(blessing?.lines || []), blessing?.sender, blessing?.fireworkText || 'Srećni praznici']
      .join('').replace(/\s+/g, '');
    return Array.from(new Set(text));
  }

  _preloadBlessingFonts(blessing = this.blessing) {
    const chars = this._getBlessingChars(blessing);
    const key = chars.join('');
    if (!key || !document.fonts?.load) {
      return Promise.resolve(false);
    }
    if (this._fontPreloadKey === key && this._fontPreloadPromise) {
      return this._fontPreloadPromise;
    }

    const promise = Promise.all(chars.map((ch) => document.fonts.load('400 24px "Long Cang"', ch)))
      .then((results) => {
        const faces = new Set();
        for (const list of results) {
          for (const face of list || []) {
            faces.add(face);
          }
        }
        const allLoaded = faces.size > 0 && Array.from(faces).every((face) => face.status === 'loaded');
        if (!allLoaded && this._fontPreloadPromise === promise) {
          this._fontPreloadKey = '';
          this._fontPreloadPromise = null;
        }
        return allLoaded;
      })
      .catch(() => {
        if (this._fontPreloadPromise === promise) {
          this._fontPreloadKey = '';
          this._fontPreloadPromise = null;
        }
        return false;
      });

    this._fontPreloadKey = key;
    this._fontPreloadPromise = promise;
    return promise;
  }

  _waitForBlessingFonts(blessing, timeoutMs = 2200) {
    const preload = this._preloadBlessingFonts(blessing);
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      }, timeoutMs);

      preload.then((ready) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(ready);
        }
      });
    });
  }

  _syncFireworksAudioDuck() {
    this.sound?.setFireworksActive(
      Boolean(this._finaleFireworksActive || this.experience.photoFireworks.playing)
    );
  }

  cancelIntroPoetry() {
    if (!this.plainFireworksActive) {
      this.finale.cancel();
      this._finaleFireworksActive = false;
      this._syncFireworksAudioDuck();
    }
    if (!this.experience.fireworkCountdown) this.experience.cancelCountdown();
    this._clearIntroPoetry();
    this._setOpeningPlaying(false);
  }

  _clearIntroPoetry() {
    this.poetryRunId += 1;
    for (const id of this.poetryTimers) {
      clearTimeout(id);
    }
    this.poetryTimers = [];
    if (!this.introPoetry) return;
    this.introPoetry.classList.add('hidden');
    this.introPoetry.classList.remove('is-visible', 'is-fading');
    this.poetryToEl.textContent = '';
    this.poetryLinesEl.innerHTML = '';
  }

  _setOpeningPlaying(playing) {
    if (Boolean(this.openingPlaying) === playing) return;
    this.openingPlaying = playing;
    if (playing) this._requestScreenWakeLock();
    else this._releaseScreenWakeLock();
    this.onOpeningPlaybackChange?.();
  }

  async _requestScreenWakeLock() {
    if (!('wakeLock' in navigator) || document.hidden || !this.openingPlaying) return;
    try {
      if (!this.screenWakeLock || this.screenWakeLock.released) {
        this.screenWakeLock = await navigator.wakeLock.request('screen');
        this.screenWakeLock.addEventListener('release', () => {
          this.screenWakeLock = null;
        }, { once: true });
      }
    } catch {
      // Pregledač ili sistem može odbiti Wake Lock; čitanje nastavlja normalno.
    }
  }

  _releaseScreenWakeLock() {
    const lock = this.screenWakeLock;
    this.screenWakeLock = null;
    if (lock && !lock.released) lock.release().catch(() => {});
  }

  async playIntroPoetry() {
    if (
      !this.introPoetry || this.experience.mode !== 'TREE' || this.experience.photoFireworks.playing ||
      !this.blessingModal.classList.contains('hidden')
    ) return;
    this.cancelIntroPoetry();
    this._setOpeningPlaying(true);
    const runId = this.poetryRunId;

    const preloadPromise = this._preloadBlessingFonts(this.blessing);
    const fontReady = await this._waitForBlessingFonts(this.blessing, 2200);
    if (runId !== this.poetryRunId || !this.introPoetry) return;

    this.introPoetry.classList.toggle('poetry-font-ready', fontReady);
    if (!fontReady) {
      preloadPromise.then((ready) => {
        if (
          ready &&
          runId === this.poetryRunId &&
          this.introPoetry &&
          !this.introPoetry.classList.contains('hidden') &&
          !this.introPoetry.classList.contains('is-fading')
        ) {
          this.introPoetry.classList.add('poetry-font-ready');
        }
      });
    }

    const schedule = (fn, delay) => {
      const id = setTimeout(fn, delay);
      this.poetryTimers.push(id);
      return id;
    };

    const toText = this.blessing.to || '';
    const lines = Array.isArray(this.blessing.lines) ? this.blessing.lines : [];
    const totalLength = Array.from(toText).length + lines.reduce((sum, line) => sum + Array.from(line || '').length, 0);
    const hasLongBlessing = totalLength > 180 || lines.length > 5;
    this.poetryLetter.classList.toggle('has-long-content', hasLongBlessing);
    this.poetryLetter.scrollTop = 0;
    this.poetryToEl.textContent = '';
    this.poetryLinesEl.replaceChildren();

    // Najpre napravi kompletan prazan raspored pisma prema celom tekstu.
    // Tako papir odmah dobija prirodnu visinu sadržaja, a tekst se dopisuje u njega.
    const lineElements = lines.map((text) => {
      const line = document.createElement('div');
      line.className = 'poetry-line';
      const placeholder = document.createElement('span');
      placeholder.className = 'poetry-placeholder';
      placeholder.setAttribute('aria-hidden', 'true');
      placeholder.textContent = text || '\u00a0';
      const typed = document.createElement('span');
      typed.className = 'poetry-typed';
      line.append(placeholder, typed);
      this.poetryLinesEl.appendChild(line);
      return { line, typed };
    });

    this.introPoetry.classList.remove('hidden', 'is-fading');
    requestAnimationFrame(() => {
      if (runId === this.poetryRunId) this.introPoetry.classList.add('is-visible');
    });

    const cursor = document.createElement('span');
    cursor.className = 'typing-cursor';

    // Glatko prati kursor, ali nikada ne preuzima kontrolu od čitaoca.
    const letter = this.poetryLetter;
    let autoFollow = true;
    let scrollFrame = 0;
    let touchY = null;
    let scrollTarget = letter.scrollTop;
    this._poetryScrollAbort?.abort();
    const scrollAbort = new AbortController();
    this._poetryScrollAbort = scrollAbort;
    const stopAutoScroll = () => {
      autoFollow = false;
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollFrame = 0;
    };
    const nearBottom = () => letter.scrollHeight - letter.scrollTop - letter.clientHeight < 48;
    letter.addEventListener('wheel', (event) => {
      if (event.deltaY < 0) stopAutoScroll();
      else if (event.deltaY > 0 && nearBottom()) autoFollow = true;
    }, { passive: true, signal: scrollAbort.signal });
    letter.addEventListener('touchstart', (event) => {
      touchY = event.touches[0]?.clientY ?? null;
    }, { passive: true, signal: scrollAbort.signal });
    letter.addEventListener('touchmove', (event) => {
      const nextY = event.touches[0]?.clientY;
      if (touchY !== null && nextY !== undefined) {
        if (nextY > touchY + 2) stopAutoScroll();
        else if (nextY < touchY - 2 && nearBottom()) autoFollow = true;
      }
      touchY = nextY ?? touchY;
    }, { passive: true, signal: scrollAbort.signal });

    const followTypingCursor = () => {
      if (!autoFollow) return;
      const cursorRect = cursor.getBoundingClientRect();
      const letterRect = letter.getBoundingClientRect();
      const visibleBottom = letterRect.bottom - letter.clientTop - 28;
      const overflow = cursorRect.bottom - visibleBottom;
      if (overflow <= 0 || letter.scrollHeight <= letter.clientHeight) return;
      scrollTarget = Math.min(letter.scrollHeight - letter.clientHeight, letter.scrollTop + overflow);
      if (scrollFrame) return;
      const animateScroll = () => {
        if (!autoFollow) { scrollFrame = 0; return; }
        const remaining = scrollTarget - letter.scrollTop;
        if (Math.abs(remaining) < 0.7) {
          letter.scrollTop = scrollTarget;
          scrollFrame = 0;
          return;
        }
        letter.scrollTop += remaining * 0.16;
        scrollFrame = requestAnimationFrame(animateScroll);
      };
      scrollFrame = requestAnimationFrame(animateScroll);
    };

    const chars = Array.from(toText);
    let lineIndex = 0;
    let charIndex = 0;
    let phase = 'to';
    let currentLineChars = [];
    // Sporije ispisivanje u oba režima: autor i primalac koriste isti tok.
    const typeDelay = 115;

    const finishTyping = () => {
      cursor.remove();
      schedule(() => {
        if (runId !== this.poetryRunId) return;
        this.introPoetry.classList.add('is-fading');
        this.introPoetry.classList.remove('is-visible');
        schedule(async () => {
          this._clearIntroPoetry();
          if (!this._hasCustomBlessing()) {
            const finaleRunId = this.poetryRunId;
            await this.storedPhotosReady;
            if (finaleRunId !== this.poetryRunId) return;
            if (this.experience.mode !== 'TREE' || !this.experience.photoWall.items.some(photo => photo.dataUrl)) {
              this._setOpeningPlaying(false);
              return;
            }
          }
          this._finaleFireworksActive = true;
          this._syncFireworksAudioDuck();
          this.finale.play(this.blessing, () => {
            if (this.experience.mode === 'TREE') this.experience.startPhotoFireworks();
            this._finaleFireworksActive = false;
            this._syncFireworksAudioDuck();
            this._setOpeningPlaying(false);
          });
        }, 1000);
      }, 2000);
    };

    // Jedan tajmer u datom trenutku: dugačke poruke se ne oslanjaju
    // na unapred zakazane hiljade timeout-a koji mogu biti odbačeni.
    const typeNext = () => {
      if (runId !== this.poetryRunId) return;
      if (phase === 'to') {
        if (charIndex < chars.length) {
          this.poetryToEl.textContent += chars[charIndex++];
          this.poetryToEl.appendChild(cursor);
          schedule(typeNext, typeDelay);
          return;
        }
        phase = 'lines';
        charIndex = 0;
        schedule(typeNext, chars.length ? 220 : 0);
        return;
      }

      while (lineIndex < lines.length) {
        const lineChars = Array.from(lines[lineIndex] || '');
        const { line: lineEl, typed } = lineElements[lineIndex];
        if (charIndex < lineChars.length) {
          currentLineChars.push(lineChars[charIndex++]);
          typed.textContent = currentLineChars.join('');
          typed.appendChild(cursor);
          followTypingCursor();
          schedule(typeNext, typeDelay);
          return;
        }
        lineIndex += 1;
        charIndex = 0;
        currentLineChars = [];
        schedule(typeNext, 150);
        return;
      }
      finishTyping();
    };

    // Pismo je već prikazano kao prazan, skrolabilan papir pre prvog slova.
    schedule(typeNext, 120);
  }

  _initGreeting() {
    this.greetingEl.textContent = this.savedGreeting;
  }

  _initThemeDots() {
    this.themeGroup.innerHTML = '';
    for (const id of THEME_ORDER) {
      const theme = THEMES[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-dot';
      btn.style.background = theme.swatch;
      btn.title = theme.name;
      btn.setAttribute('aria-label', `Promeni temu: ${theme.name}`);
      btn.dataset.themeId = id;
      btn.addEventListener('click', () => {
        this.experience.setTheme(id);
        this.applyThemeUI(id);
        this.sound?.playSfx('theme');
      });
      this.themeGroup.appendChild(btn);
      this.themeButtons.set(id, btn);
    }
  }

  _initHintText() {
    this._hintTipTimer = 0;
    this._autoplayHintActive = false;
    this._updateHintText = () => {
      this.viewportW = this.experience.canvas.clientWidth || window.innerWidth;
      this.viewportH = this.experience.canvas.clientHeight || window.innerHeight;
      if (!this.hintEl || this.hintEl.classList.contains('is-toast')) return;
      const compact = this.experience.mobile || this.viewportW <= 820;
      if (compact) {
        this.hintEl.textContent = this.shared
          ? 'Okrećite jelku prstom · Tapnite svetleću kuglu da otvorite fotografiju'
          : 'Okrećite jelku prstom · Tapnite svetleću kuglu da otvorite fotografiju';
      } else {
        this.hintEl.textContent =
          'Prevucite za okretanje · Točkićem uvećajte · Kliknite na svetleću kuglu da otvorite fotografiju';
      }
    };
    this._updateHintText();
    window.addEventListener('resize', this._updateHintText);
  }

  _showToast(message, durationMs = 2600) {
    if (!this.hintEl || !message) return;
    clearTimeout(this._hintTipTimer);
    this._autoplayHintActive = false;
    this.hintEl.textContent = message;
    this.hintEl.classList.add('is-toast');
    this._hintTipTimer = setTimeout(() => {
      this._autoplayHintActive = false;
      this.hintEl.classList.remove('is-toast');
      this._updateHintText?.();
    }, durationMs);
  }

  showAutoplayHint() {
    if (!this.sound?.isPendingUnlock) return;
    this._showToast('Muzika je podrazumevano uključena · kliknite bilo gde da započne reprodukcija', 4200);
    this._autoplayHintActive = true;
  }

  _showFullscreenFallbackTip() {
    const ua = navigator?.userAgent || '';
    const message = /MicroMessenger/i.test(ua)
      ? 'Unutar WeChat-a nije podržan prikaz preko celog ekrana. Otvorite stranicu u pregledaču preko menija „···“.'
      : /iPhone|iPod/i.test(ua)
        ? 'Pregledač na iPhone-u ne podržava dugme za ceo ekran. Dodajte stranicu na početni ekran ili sakrijte traku sa alatkama.'
        : 'Ovaj pregledač ne podržava prikaz preko celog ekrana';
    this._showToast(message, 4500);
  }

  applyThemeUI(themeId) {
    const theme = THEMES[themeId];
    if (!theme) return;
    const root = document.documentElement.style;
    root.setProperty('--accent', theme.accent);
    root.setProperty('--accent-soft', theme.accentSoft);
    root.setProperty('--greeting-color', theme.textColor);
    root.setProperty('--greeting-shadow', theme.textShadow);

    for (const [id, btn] of this.themeButtons) {
      btn.classList.toggle('active', id === themeId);
    }
  }

  syncRotateUI() {
    const auto = this.experience.autoRotate;
    this.btnRotate.textContent = auto ? '❚❚' : '▶';
    this.btnRotate.setAttribute('aria-label', auto ? 'Zaustavi automatsko okretanje' : 'Nastavi automatsko okretanje');
  }

  syncModeUI() {
    const isScatter = this.experience.mode === 'SCATTER';
    const isFocus = this.experience.mode === 'FOCUS';
    const hideGreeting = isScatter || isFocus;
    this._syncGreetingVisibility();
    if (hideGreeting && this.openingPlaying) {
      this.cancelIntroPoetry();
    }
    this.modeLabel.textContent = isScatter ? 'Skupi u jelku' : 'Zvezdana maglina';
    this.btnMode.classList.toggle('active', hideGreeting);
  }

  _syncGreetingVisibility() {
    const hidden = this.experience.mode !== 'TREE' || this.experience.photoFireworks.hasPhotos;
    if (hidden && this.editingGreeting) this._finishEditGreeting(true);
    this.greetingEl.inert = hidden;
    this.greetingEl.classList.toggle('greeting-hidden', hidden);
  }

  updateStatus({ count, ms, mode, theme, fps }) {
    const modeText =
      mode === 'SCATTER' ? 'Prikaz zvezdane magline' : mode === 'FOCUS' ? 'Uvećana fotografija' : 'Novogodišnja jelka';
    const fpsPart = fps ? ` · ${fps} FPS` : '';
    const timePart = ms !== undefined ? ` · ${ms} ms` : '';
    this.statusEl.textContent = `${count.toLocaleString()} čestica · ${theme} · ${modeText}${fpsPart}${timePart}`;
  }

  syncPhotoFireworksUI(playing, failed) {
    this.btnPhotoFireworks.classList.toggle('active', playing);
    this.btnPhotoFireworks.setAttribute('aria-pressed', String(playing));
    this.btnPhotoFireworks.textContent = playing ? 'Zaustavi vatromet' : 'Vatromet';
    this._syncGreetingVisibility();
    if (!playing && this.plainFireworksActive) {
      this.plainFireworksActive = false;
      this.finale.cancel();
    }
    this._syncFireworksAudioDuck();
    if (failed) {
      this.openPhotoModal();
      this._setPhotoModalStatus('Ove fotografije trenutno nije moguće učitati. Vatromet nije pokrenut.');
    }
  }

  playFireworksWithoutPhotos(complete) {
    this.plainFireworksActive = true;
    this.finale.play(this.blessing, complete, { standalone: true });
  }

  async _loadStoredPhotos() {
    if (!this.photoStore) return;
    await this.photoStore.init();
    const list = await this.photoStore.getAll();
    for (const item of list) {
      this.experience.photoWall.addPhoto(item);
    }
    this.refreshPhotoUI();
  }

  _setPhotoModalStatus(message) {
    if (!this.photoModalStatus) return;
    this.photoModalStatus.textContent = message || '';
    this.photoModalStatus.classList.toggle('hidden', !message);
  }

  refreshPhotoUI() {
    const items = this.experience.photoWall.items;
    const count = items.length;
    this.photoBadge.textContent = String(count);
    this.photoBadge.classList.toggle('hidden', count === 0);

    if (this.photoModalTitle) {
      this.photoModalTitle.textContent = this.shared
        ? 'Fotografije na jelci'
        : `Fotografije na jelci（${count} / ${MAX_SHARE_PHOTOS}）`;
    }
    if (!this.shared) {
      if (this.btnPhotoUpload) {
        this.btnPhotoUpload.disabled = count >= MAX_SHARE_PHOTOS;
      }
      if (count >= MAX_SHARE_PHOTOS && !this.photoModalStatus?.textContent) {
        this._setPhotoModalStatus(
          `Svaki korisnik može da otpremi najviše ${MAX_SHARE_PHOTOS} fotografija. Da biste ih zamenili, prvo obrišite postojeće fotografije.`
        );
      } else if (
        count < MAX_SHARE_PHOTOS &&
        this.photoModalStatus?.textContent?.includes('Da biste ih zamenili')
      ) {
        this._setPhotoModalStatus('');
      }
    }

    this.photoGrid.innerHTML = '';
    if (!count) {
      const empty = document.createElement('div');
      empty.className = 'photo-empty';
      empty.textContent = 'Još nema fotografija. Kliknite na „Otpremi fotografije“ da ih dodate na jelku.';
      this.photoGrid.appendChild(empty);
      return;
    }

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'photo-thumb-card';
      card.title = 'Kliknite da uvećate fotografiju u 3D sceni';

      const img = document.createElement('img');
      img.src = item.dataUrl;
      img.alt = 'Fotografija';

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'photo-thumb-del';
      del.textContent = '×';
      del.title = 'Obriši fotografiju';
      del.addEventListener('click', async (e) => {
        e.stopPropagation();
        await this.photoStore?.remove(item.id);
        this.experience.photoWall.removePhoto(item.id);
        if (this.experience.focusedPhotoId === item.id) {
          this.experience.exitFocus();
        }
        this.refreshPhotoUI();
      });

      card.addEventListener('click', () => {
        if (!this.experience.photoWall.visible) {
          this.experience.photoWall.setVisible(true);
        }
        this.closePhotoModal();
        this.experience.focusPhoto(item.id);
        this.syncModeUI();
      });

      card.appendChild(img);
      if (!this.shared) card.appendChild(del);
      this.photoGrid.appendChild(card);
    }
  }

  openPhotoModal() {
    this._setPhotoModalStatus('');
    this.refreshPhotoUI();
    this.photoModal.classList.remove('hidden');
  }

  closePhotoModal() {
    this.photoModal.classList.add('hidden');
  }

  setCamCollapsed(collapsed) {
    this.camCollapsed = Boolean(collapsed);
    this.camHud?.classList.toggle('is-collapsed', this.camCollapsed);
    this.handController?.setPreviewVisible(!this.camCollapsed);
    if (this.btnCamCollapse) {
      this.btnCamCollapse.textContent = this.camCollapsed ? 'Prikaži' : 'Sakrij';
      this.btnCamCollapse.setAttribute('aria-label', this.camCollapsed ? 'Prikaži prikaz kamere' : 'Sakrij prikaz kamere');
    }
  }

  handleCamState({ active, loading, message, error, progress }) {
    const isActive = Boolean(active);
    this.btnCam.classList.toggle('active', isActive);
    document.body.classList.toggle('gesture-active', isActive);
    this.experience.setGesturePerformanceMode(isActive);
    if (isActive) {
      this.handController?.setPreviewVisible(!this.camCollapsed);
    } else {
      this.updateReticle({ visible: false });
    }
    if (active || loading || error) {
      this.camHud.classList.remove('hidden');
    } else {
      this.camHud.classList.add('hidden');
    }
    if (this.camProgress && this.camProgressBar) {
      if (loading && typeof progress === 'number') {
        this.camProgress.classList.remove('hidden');
        this.camProgressBar.style.width = `${Math.max(4, Math.min(100, progress))}%`;
      } else {
        this.camProgress.classList.add('hidden');
        this.camProgressBar.style.width = '0%';
      }
    }
    if (error) {
      this.setCamCollapsed(false);
      this.camError.textContent = error;
      this.camError.classList.remove('hidden');
      this.gestureBadge.textContent = 'Upravljanje pokretima nije dostupno';
      this.gestureBadge.classList.remove('active');
    } else {
      this.camError.classList.add('hidden');
      if (message) {
        this.gestureBadge.textContent = message;
      }
    }
  }

  handleGestureLabel(text, detected) {
    this.gestureBadge.textContent = text;
    this.gestureBadge.classList.toggle('active', Boolean(detected));
    if (!detected) {
      this.updateReticle({ visible: false });
    }
  }

  updateReticle({ visible, x = 0.5, y = 0.5, locked = false, pinching = false }) {
    if (!this.handReticle) return;
    const prev = this._lastReticle;
    if (!visible) {
      if (!prev.visible) return;
      prev.visible = false;
      prev.locked = false;
      prev.pinching = false;
      this.handReticle.classList.add('hidden');
      this.handReticle.classList.remove('is-locked', 'is-pinching');
      return;
    }

    if (!prev.visible) {
      this.handReticle.classList.remove('hidden');
    }
    const nextLocked = Boolean(locked);
    if (nextLocked !== prev.locked) {
      this.handReticle.classList.toggle('is-locked', nextLocked);
      prev.locked = nextLocked;
    }
    const nextPinching = Boolean(pinching);
    if (nextPinching !== prev.pinching) {
      this.handReticle.classList.toggle('is-pinching', nextPinching);
      prev.pinching = nextPinching;
    }
    const px = (x * this.viewportW).toFixed(1);
    const py = (y * this.viewportH).toFixed(1);
    if (!prev.visible || px !== prev.px || py !== prev.py) {
      this.handReticle.style.translate = `calc(${px}px - 50%) calc(${py}px - 50%)`;
      prev.px = px;
      prev.py = py;
    }
    prev.visible = true;
  }

  _beginEditGreeting() {
    if (this.shared || this.editingGreeting) return;
    this.editingGreeting = true;
    this.savedGreeting = this.greetingEl.textContent.trim() || DEFAULT_GREETING;
    this.greetingEl.contentEditable = 'true';
    this.greetingEl.focus();

    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(this.greetingEl);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  _finishEditGreeting(save) {
    if (!this.editingGreeting) return;
    this.editingGreeting = false;
    this.greetingEl.contentEditable = 'false';

    if (save) {
      const next = this.greetingEl.textContent.replace(/\s+/g, ' ').trim();
      this.savedGreeting = next || DEFAULT_GREETING;
      this.greetingEl.textContent = this.savedGreeting;
      localStorage.setItem(GREETING_STORAGE_KEY, this.savedGreeting);
    } else {
      this.greetingEl.textContent = this.savedGreeting;
    }
  }

  syncFullscreenUI() {
    if (!this.btnFull) return;
    const active = Boolean(getFullscreenElement());
    this.btnFull.classList.toggle('active', active);
    this.btnFull.textContent = active ? 'Izađi iz celog ekrana' : 'Ceo ekran';
    this.btnFull.setAttribute('aria-label', active ? 'Izađi iz celog ekrana' : 'Promeni prikaz celog ekrana');
  }

  syncSoundUI() {
    const playing = Boolean(this.sound?.isPlaying);
    const pending = Boolean(this.sound?.isPendingUnlock);
    const on = playing || pending;
    const trackName = this.sound?.currentTrackName || this.sound?.currentTrack?.name || '';
    if (this.btnSound) {
      this.btnSound.classList.toggle('active', playing);
      this.btnSound.classList.toggle('pending', pending);
      this.btnSound.setAttribute('aria-pressed', String(on));
      this.btnSound.setAttribute(
        'aria-label',
        playing ? 'Isključi muziku i zvučne efekte' : pending ? 'Muzika je podrazumevano uključena — kliknite za početak' : 'Uključi muziku i zvučne efekte'
      );
      this.btnSound.title = pending
        ? `Muzika je podrazumevano uključena — kliknite za početak${trackName ? ` · ${trackName}` : ''} (M)`
        : `${playing ? 'Isključi' : 'Uključi'}muziku i zvučne efekte${trackName ? ` · ${trackName}` : ''} (M)`;
    }
    if (playing && this._autoplayHintActive && this.hintEl?.classList.contains('is-toast')) {
      this._autoplayHintActive = false;
      clearTimeout(this._hintTipTimer);
      this.hintEl.classList.remove('is-toast');
      this._updateHintText?.();
    }
    if (this.btnMusicNext) {
      this.btnMusicNext.title = `Promeni ugrađenu melodiju${trackName ? `：${trackName}` : ''} (N)`;
    }
  }

  async _switchTrack() {
    const track = await this.sound?.nextTrack();
    if (track?.name) this._showToast(`Sada se pušta: ${track.name}`);
  }

  _toggleFullscreen() {
    if (getFullscreenElement()) {
      exitFullscreen();
      return;
    }
    if (!isFullscreenSupported()) {
      this._showFullscreenFallbackTip();
      return;
    }
    enterFullscreen().then((ok) => {
      if (!ok) this._showFullscreenFallbackTip();
    });
  }

  setToolbarHidden(hidden) {
    const toolbar = this.btnToolbarHide.closest('.toolbar');
    const moveFocus = hidden ? toolbar.contains(document.activeElement) : document.activeElement === this.btnToolbarShow;
    this.toolbarHidden = Boolean(hidden);
    toolbar.inert = this.toolbarHidden;
    document.body.classList.toggle('toolbar-hidden', this.toolbarHidden);
    this.btnToolbarShow.classList.toggle('hidden', !this.toolbarHidden);
    if (moveFocus) (hidden ? this.btnToolbarShow : this.btnRotate).focus({ preventScroll: true });
  }

  startFireworks() {
    if (this.experience.photoFireworks.playing || !this.experience.startPhotoFireworks()) return;
    this.cancelIntroPoetry();
    if (this.experience.mobile || this.viewportW <= 820) this.setToolbarHidden(true);
  }

  _bindEvents() {
    this.btnRotate.addEventListener('click', () => {
      this.experience.setAutoRotate(!this.experience.autoRotate);
      this.syncRotateUI();
    });

    this.btnReplay?.addEventListener('click', () => {
      this.experience.replayIntro();
      this.syncModeUI();
    });

    this.btnMode.addEventListener('click', () => {
      const nextMode = this.experience.mode === 'TREE' ? 'SCATTER' : 'TREE';
      this.experience.setMode(nextMode);
      this.syncModeUI();
      this.sound?.playSfx(nextMode === 'SCATTER' ? 'explode' : 'gather');
    });
    this.btnPhotoFireworks.addEventListener('click', () => {
      if (this.experience.photoFireworks.playing) {
        this.experience.photoFireworks.stop();
        return;
      }
      this.startFireworks();
    });

    this.selectQuality.addEventListener('change', (e) => {
      this.experience.setQuality(e.target.value);
    });

    this.btnCam.addEventListener('click', () => {
      this.handController.toggle();
    });

    this.btnCamCollapse?.addEventListener('click', () => {
      this.setCamCollapsed(!this.camCollapsed);
    });

    this.btnCamClose.addEventListener('click', () => {
      this.handController.stop();
    });

    this.btnPhotos?.addEventListener('click', () => this.openPhotoModal());
    this.btnBlessing?.addEventListener('click', () => this.openBlessingModal());
    document.getElementById('btn-exit-greeting')?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.cancelIntroPoetry();
    });
    this.poetryLetter?.addEventListener('click', () => this.openBlessingModal());
    this.btnBlessingClose?.addEventListener('click', () => this.closeBlessingModal());
    this.btnBlessingCancel?.addEventListener('click', () => this.closeBlessingModal());
    this.blessingModal?.addEventListener('click', (e) => {
      if (e.target === this.blessingModal) this.closeBlessingModal();
    });
    const uploadBlessingSong = async (input, slot) => {
      const file = input?.files?.[0];
      if (!file) return;

      this.pendingBlessingMusicUrls[slot] = '';
      this._resetBlessingToDefault = false;
      const uploadId = ++this.blessingMusicUploadIds[slot];
      if (file.size > 10 * 1024 * 1024) {
        this.blessingMusicStatus.textContent = 'Песма је већа од 10 MB. Изаберите мању MP3 датотеку.';
        input.value = '';
        return;
      }

      this.blessingMusicUploadingSlots[slot] = true;
      this.btnBlessingSave.disabled = true;
      this.btnBlessingSave.textContent = 'Отпремање песме…';
      this.blessingMusicStatus.textContent = `Отпремање MP3 песме: 0% · ${file.name}`;
      try {
        const musicUrl = await uploadBlessingMusic(file, (percent) => {
          if (uploadId === this.blessingMusicUploadIds[slot]) {
            this.blessingMusicStatus.textContent = `Отпремање MP3 песме: ${percent}%`;
          }
        });
        if (uploadId !== this.blessingMusicUploadIds[slot]) return;
        this.pendingBlessingMusicUrls[slot] = musicUrl;
        this.blessingMusicStatus.textContent = 'Песма је успешно отпремљена ✅ Сада притисните „Сачувај и затвори“.';
      } catch (error) {
        if (uploadId !== this.blessingMusicUploadIds[slot]) return;
        this.blessingMusicStatus.textContent = error?.message || 'Отпремање песме није успело. Покушајте поново.';
        input.value = '';
      } finally {
        if (uploadId === this.blessingMusicUploadIds[slot]) {
          this.blessingMusicUploadingSlots[slot] = false;
          this.btnBlessingSave.disabled = false;
          this.btnBlessingSave.textContent = 'Сачувај и затвори';
        }
      }
    };
    this.inputBlessingMusic?.addEventListener('change', () => uploadBlessingSong(this.inputBlessingMusic, 0));
    this.inputBlessingMusic2?.addEventListener('change', () => uploadBlessingSong(this.inputBlessingMusic2, 1));
    this.btnBlessingReset?.addEventListener('click', () => {
      this.blessingMusicUploadIds = this.blessingMusicUploadIds.map((id) => id + 1);
      this.blessingMusicUploadingSlots = [false, false];
      this.pendingBlessingMusicUrls = ['', ''];
      this._resetBlessingToDefault = true;
      this.inputBlessingMusic.value = '';
      if (this.inputBlessingMusic2) this.inputBlessingMusic2.value = '';
      this.btnBlessingSave.disabled = false;
      this.btnBlessingSave.textContent = 'Сачувај и затвори';
      this.blessingMusicStatus.textContent = 'Вратиће се подразумевана музика.';
      this.inputBlessingTo.value = DEFAULT_BLESSING.to;
      this.inputBlessingBody.value = DEFAULT_BLESSING.lines.join('\n');
      this.inputBlessingSender.value = '';
      this.inputBlessingFirework.value = '';
    });
    this.btnBlessingSave?.addEventListener('click', async () => {
      if (this.blessingMusicUploadingSlots.some(Boolean)) {
        this.blessingMusicStatus.textContent = 'Сачекајте да се отпремање песме заврши.';
        return;
      }
      const files = [this.inputBlessingMusic.files?.[0], this.inputBlessingMusic2?.files?.[0]];
      if (files.some((file, index) => file && !this.pendingBlessingMusicUrls[index]) && !this._resetBlessingToDefault) {
        this.blessingMusicStatus.textContent = 'Песма још није отпремљена. Изаберите је поново.';
        return;
      }

      this.btnBlessingSave.disabled = true;
      this.btnBlessingSave.textContent = 'Чување…';
      try {
        const oldUrls = this.blessing.musicUrls?.length ? this.blessing.musicUrls : (this.blessing.musicUrl ? [this.blessing.musicUrl] : []);
        const musicUrls = this._resetBlessingToDefault ? [] : [0, 1].map((index) => this.pendingBlessingMusicUrls[index] || oldUrls[index] || '').filter(Boolean);
        const musicUrl = musicUrls[0] || '';
        const to = this.inputBlessingTo.value.trim();
        const lines = this.inputBlessingBody.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        this.blessing = {
          ...(to || lines.length ? { to, lines } : DEFAULT_BLESSING),
          sender: this.inputBlessingSender.value.trim(),
          fireworkText: this.inputBlessingFirework.value.trim(),
          musicUrl,
          musicUrls,
        };
        localStorage.setItem(BLESSING_STORAGE_KEY, JSON.stringify(this.blessing));
        this.sound?.setCustomTracks?.(musicUrls, 0);
        this.pendingBlessingMusicUrls = ['', ''];
        this.inputBlessingMusic.value = '';
        if (this.inputBlessingMusic2) this.inputBlessingMusic2.value = '';
        this.closeBlessingModal();
        if (this.experience.mode !== 'TREE') this.experience.setMode('TREE');
        if (this.experience.introCompleted) this.playIntroPoetry();
      } catch (error) {
        this.blessingMusicStatus.textContent = error?.message || 'Чување честитке није успело. Покушајте поново.';
      } finally {
        this.btnBlessingSave.disabled = false;
        this.btnBlessingSave.textContent = 'Сачувај и затвори';
      }
    });
    this.btnPhotoClose?.addEventListener('click', () => this.closePhotoModal());
    this.photoModal?.addEventListener('click', (e) => {
      if (e.target === this.photoModal) this.closePhotoModal();
    });

    this.btnPhotoUpload?.addEventListener('click', () => this.photoInput.click());
    this.photoInput?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (!files.length) return;
      const remaining = Math.max(0, MAX_SHARE_PHOTOS - this.experience.photoWall.items.length);
      if (remaining <= 0) {
        this._setPhotoModalStatus(
          `Svaki korisnik može da otpremi najviše ${MAX_SHARE_PHOTOS} fotografija. Prvo obrišite neke fotografije pa pokušajte ponovo.`
        );
        this.refreshPhotoUI();
        return;
      }
      const accepted = files.slice(0, remaining);
      const skipped = files.length - accepted.length;
      let added = 0;
      for (const file of accepted) {
        if (this.experience.photoWall.items.length >= MAX_SHARE_PHOTOS) break;
        try {
          const normalized = await normalizeImageFile(file);
          const item = {
            id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ...normalized,
          };
          await this.photoStore?.add(item);
          this.experience.photoWall.addPhoto(item);
          added++;
        } catch (err) {
          console.warn('Upload photo skipped:', err);
        }
      }
      if (skipped > 0) {
        this._setPhotoModalStatus(
          `Svaki korisnik može da otpremi najviše ${MAX_SHARE_PHOTOS} fotografija. Dodato je ${added}, a ${skipped} nije uvezeno jer premašuje ograničenje.`
        );
      } else {
        this._setPhotoModalStatus('');
      }
      if (!this.experience.photoWall.visible) {
        this.experience.photoWall.setVisible(true);
      }
      this.refreshPhotoUI();
    });

    this.btnPhotoClear?.addEventListener('click', async () => {
      await this.photoStore?.clear();
      this.experience.photoWall.clear();
      if (this.experience.mode === 'FOCUS') {
        this.experience.exitFocus();
      }
      this._setPhotoModalStatus('');
      this.refreshPhotoUI();
    });

    this.btnReset.addEventListener('click', () => {
      const prevMode = this.experience.mode;
      this.experience.resetView();
      this.syncModeUI();
      if (prevMode !== 'TREE') this.sound?.playSfx('gather');
    });

    this.btnFull.addEventListener('click', () => this._toggleFullscreen());
    document.addEventListener('fullscreenchange', () => this.syncFullscreenUI());
    document.addEventListener('webkitfullscreenchange', () => this.syncFullscreenUI());
    this.btnToolbarHide?.addEventListener('click', () => this.setToolbarHidden(true));
    this.btnToolbarShow?.addEventListener('click', () => this.setToolbarHidden(false));
    this.btnSound?.addEventListener('click', () => this.sound?.toggle());
    this.btnMusicNext?.addEventListener('click', () => this._switchTrack());

    this.greetingEl.addEventListener('click', () => this._beginEditGreeting());
    this.greetingEl.addEventListener('blur', () => this._finishEditGreeting(true));
    this.greetingEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._finishEditGreeting(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this._finishEditGreeting(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (this.editingGreeting || document.getElementById('tree-share-dialog').open) return;
      if (e.key === 'Escape') {
        if (this.blessingModal && !this.blessingModal.classList.contains('hidden')) {
          this.closeBlessingModal();
          return;
        }
        if (!this.photoModal.classList.contains('hidden')) {
          this.closePhotoModal();
          return;
        }
        if (this.experience.photoFireworks.playing) {
          this.experience.photoFireworks.stop();
          return;
        }
        if (this.experience.mode === 'FOCUS') {
          this.experience.exitFocus();
          this.syncModeUI();
        }
        return;
      }
      const tag = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      const k = e.key.toLowerCase();
      if (e.code === 'Space') {
        if (tag === 'BUTTON' && document.activeElement.matches(':focus-visible')) return;
        e.preventDefault();
        this.experience.setAutoRotate(!this.experience.autoRotate);
        this.syncRotateUI();
      } else if (k === 'x' || k === '2') {
        const nextMode = this.experience.mode === 'TREE' ? 'SCATTER' : 'TREE';
        this.experience.setMode(nextMode);
        this.syncModeUI();
        this.sound?.playSfx(nextMode === 'SCATTER' ? 'explode' : 'gather');
      } else if (k === 't' || k === '1') {
        const prevMode = this.experience.mode;
        this.experience.setMode('TREE');
        this.syncModeUI();
        if (prevMode !== 'TREE') this.sound?.playSfx('gather');
      } else if (k === 'r') {
        const prevMode = this.experience.mode;
        this.experience.resetView();
        this.syncModeUI();
        if (prevMode !== 'TREE') this.sound?.playSfx('gather');
      } else if (k === 'i') {
        this.experience.replayIntro();
        this.syncModeUI();
      } else if (k === 'g') {
        if (this.experience.photoWall.hasVisiblePhotos()) {
          this.experience.grabNearestPhoto(0, 0);
          this.syncModeUI();
        } else {
          this.openPhotoModal();
        }
      } else if (k === 'f') {
        this._toggleFullscreen();
      } else if (k === 'h') {
        this.setToolbarHidden(!this.toolbarHidden);
      } else if (k === 'm') {
        this.sound?.toggle();
      } else if (k === 'n') {
        this._switchTrack();
      }
    });
  }
}
