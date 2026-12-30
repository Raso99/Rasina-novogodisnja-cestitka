import {
  MAX_SHARE_PHOTOS, createTreeShare, requestTreeShare, treeShareIdentity, treeShareUrl,
} from '../storage/TreeShare.js';
import { renderTreeSharePoster } from './TreeSharePoster.js';

const SHARER_NAME_KEY = 'galaxy_tree_sharer_name';
const SUPPORT_QR_URL = './images/support-alipay.jpg';
const UPLOAD_QR_DURATION_MS = 6000;
const UPLOAD_NOTICE_DURATION_MS = 6000;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function createSupportNoticeSection() {
  const supportSection = element('section', '', 'tree-share-notice');
  const usage = element('p');
  usage.append(
    'Broj korisnika ovog sajta premašio je ',
    element('strong', '3.000', 'tree-share-notice-accent'),
    ' korisnika. Ako vam je ovaj projekat doneo radost, vaša podrška mi mnogo znači!',
  );

  const support = element('p', 'Ako je ovaj projekat vama ili nekome dragom doneo zimsku čaroliju i radost, možete podržati moj rad. Hvala vam!');

  const tip = element('p');
  tip.append(
    'Snimite ekran i skenirajte donji kod aplikacijom za plaćanje da biste uplatili ',
    element('strong', 'iznos po želji', 'tree-share-notice-accent'),
    'Hvala vam na podršci.',
  );

  const retention = element('p', 'Kju-ar kod za deljenje može biti uklonjen nakon tri dana. Ako se to desi, ponovo otpremite fotografije.');

  const qr = element('img', '', 'tree-share-support-qr');
  qr.src = SUPPORT_QR_URL;
  qr.alt = 'Kju-ar kod za podršku autoru';
  qr.loading = 'eager';
  qr.decoding = 'sync';

  supportSection.append(
    element('strong', 'Autor: Resursi na izmaku', 'tree-share-notice-title'),
    usage,
    support,
    tip,
    retention,
    qr,
  );
  return supportSection;
}

function createUploadNoticeCard() {
  const card = element('div', '', 'tree-share-uploading-card');
  const head = element('div', '', 'tree-share-uploading-head');
  const spinner = element('span', '', 'tree-share-spinner');
  spinner.setAttribute('aria-hidden', 'true');
  const progress = element('span', 'Priprema otpremanja…', 'tree-share-uploading-progress');
  head.append(spinner, progress);

  const supportSection = createSupportNoticeSection();

  const openSourceSection = element('section', '', 'tree-share-notice hidden');
  openSourceSection.append(
    element('strong', 'Informacije o otvorenom kodu i autorskim pravima', 'tree-share-notice-title'),
    element('p', 'Dobro došli! Slobodno isprobajte ovaj projekat otvorenog koda. Ako vam se dopada, podržite ga zvezdicom ⭐!'),
  );

  const tutorial = element('p');
  tutorial.append(
    'Za prikaz demonstracije i detaljno uputstvo, posetite moj profil na Douyin-u: ',
    element('strong', 'Vvxxx1223', 'tree-share-notice-accent'),
    ' Na profilu se nalazi detaljno uputstvo.',
  );

  const copyright = element('p');
  copyright.append(
    element('strong', 'Izjava o autorstvu:', 'tree-share-notice-accent'),
    'Kod, vizuelni izgled i interakcije ovog projekta originalno su autorsko delo. Pri preradi, deljenju ili prikazivanju obavezno navedite izvor i autora (ovaj GitHub repozitorijum i Douyin profil Vvxxx1223). Nije dozvoljeno uklanjanje potpisa, preprodaja ili neovlašćena komercijalna upotreba.',
  );
  openSourceSection.append(tutorial, copyright);

  card.append(head, supportSection, openSourceSection);

  let timerId = 0;
  let disposed = false;
  let showcaseResolved = false;
  let resolveShowcase;
  const minShowcaseDone = new Promise((resolve) => { resolveShowcase = resolve; });
  const finishShowcase = () => {
    if (showcaseResolved) return;
    showcaseResolved = true;
    resolveShowcase();
  };

  timerId = setTimeout(() => {
    if (disposed) return;
    supportSection.classList.add('hidden');
    openSourceSection.classList.remove('hidden');
    timerId = setTimeout(() => {
      if (disposed) return;
      finishShowcase();
    }, UPLOAD_NOTICE_DURATION_MS);
  }, UPLOAD_QR_DURATION_MS);

  const dispose = () => {
    disposed = true;
    clearTimeout(timerId);
    finishShowcase();
  };

  return { card, progress, minShowcaseDone, dispose };
}

function button(text, onClick, className = 'tool-btn') {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function loadSharerName() {
  try {
    return localStorage.getItem(SHARER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

function saveSharerName(name) {
  try {
    if (name) localStorage.setItem(SHARER_NAME_KEY, name);
    else localStorage.removeItem(SHARER_NAME_KEY);
  } catch {
    // 忽略本地存储异常
  }
}

export function isMobileDevice(win = globalThis.window, nav = globalThis.navigator) {
  const ua = nav?.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(ua)) return true;
  return Boolean(win?.matchMedia?.('(pointer: coarse)')?.matches);
}

function canvasToBlob(canvas, type, quality) {
  if (!canvas?.toBlob) return Promise.resolve(null);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob || null), type, quality);
  });
}

export function canShareImageFile(file, nav = globalThis.navigator) {
  if (!file || typeof nav?.share !== 'function') return false;
  if (typeof nav.canShare !== 'function') return true;
  try {
    return Boolean(nav.canShare({ files: [file] }));
  } catch {
    return false;
  }
}

export function savePosterImage({
  blob,
  file,
  filename,
  mobile = isMobileDevice(),
  nav = globalThis.navigator,
  doc = globalThis.document,
  urlApi = globalThis.URL,
}) {
  if (mobile) {
    if (canShareImageFile(file, nav)) {
      const sharePromise = nav.share({ files: [file] });
      return Promise.resolve(sharePromise).then(
        () => ({ outcome: 'shared', message: 'Otvoren je sistem za čuvanje. Potražite poster u galeriji.' }),
        (err) =>
          err?.name === 'AbortError'
            ? { outcome: 'cancelled', message: 'Čuvanje je otkazano. Dugo pritisnite poster i izaberite „Sačuvaj sliku“.' }
            : { outcome: 'long-press', message: 'Ovaj pregledač ne podržava direktno čuvanje u galeriju. Dugo pritisnite poster i izaberite „Sačuvaj sliku“.' }
      );
    }
    return Promise.resolve({
      outcome: 'long-press',
      message: 'Dugo pritisnite poster i izaberite „Sačuvaj u galeriju“.',
    });
  }

  if (!blob) {
    return Promise.resolve({ outcome: 'error', message: 'Izvoz postera nije uspeo. Kliknite desnim tasterom miša na poster i sačuvajte ga.' });
  }
  const href = urlApi.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = href;
  a.download = filename;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => urlApi.revokeObjectURL(href), 15000);
  return Promise.resolve({ outcome: 'downloaded', message: 'Preuzimanje postera je započeto.' });
}

export class TreeShareDialog {
  constructor(getTree) {
    this.getTree = getTree;
    this.dialog = document.getElementById('tree-share-dialog');
    this.title = document.getElementById('tree-share-title');
    this.content = document.getElementById('tree-share-content');
    this.status = document.getElementById('tree-share-status');
    this.closeButton = document.getElementById('tree-share-close');
    this.dialog.addEventListener('cancel', (event) => {
      if (this.closeButton.disabled) event.preventDefault();
    });
    document.getElementById('btn-tree-share').addEventListener('click', () => this.selectPhotos());
    document.getElementById('btn-tree-share-manage').addEventListener('click', () => {
      this.open('Upravljaj deljenjima');
      this.manage();
    });
    document.getElementById('btn-support-qr')?.addEventListener('click', () => {
      this.showSupportQr();
    });
  }

  open(title) {
    this.title.textContent = title;
    this.content.replaceChildren();
    this.status.textContent = '';
    if (!this.dialog.open) this.dialog.showModal();
  }

  showSupportQr() {
    this.open('Kju-ar kod za podršku');
    this.content.append(createSupportNoticeSection());
  }

  selectPhotos() {
    this.open('Podeli jelku');
    if (typeof Image === 'function') {
      const qr = new Image();
      qr.src = SUPPORT_QR_URL;
    }
    const tree = this.getTree();
    const note = element('p', 'Trenutna tema, čestitka i izabrane fotografije (opciono) biće prikazane na posteru. Svako ko dobije vezu ili kju-ar kod moći će da ih pogleda.', 'photo-modal-tip');
    const sharerField = element('label', '', 'blessing-field');
    sharerField.append(element('span', 'Potpis pošiljaoca (opciono, biće odštampan na posteru)'));
    const sharerInput = element('input', '', 'blessing-input');
    sharerInput.type = 'text';
    sharerInput.maxLength = 24;
    sharerInput.placeholder = 'Na primer: Vaše ime';
    sharerInput.value = loadSharerName();
    sharerField.append(sharerInput);

    const grid = element('div', '', 'photo-grid tree-share-selection');
    const choices = tree.photos.map((src, index) => {
      const card = element('label', '', 'photo-thumb-card');
      const checkbox = element('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('aria-label', 'Izaberi ' + (index + 1) + '  fotografija');
      checkbox.checked = index < MAX_SHARE_PHOTOS;
      const img = element('img');
      img.src = src;
      img.alt = '';
      img.loading = 'lazy';
      card.append(img, checkbox);
      grid.append(card);
      return checkbox;
    });
    const form = element('div', '', 'tree-share-form');
    const actions = element('div', '', 'photo-modal-actions');
    const submit = button('Otpremi i napravi poster za deljenje', async () => {
      const photos = tree.photos.filter((_, index) => choices[index].checked);
      const sharerName = sharerInput.value.trim();
      saveSharerName(sharerName);
      submit.disabled = this.closeButton.disabled = sharerInput.disabled = true;
      choices.forEach((choice) => { choice.disabled = true; });
      const { card, progress, minShowcaseDone, dispose } = createUploadNoticeCard();
      form.classList.add('hidden');
      this.content.append(card);
      this.status.textContent = '';
      try {
        const treeCanvas = tree.captureTree?.();
        const id = await createTreeShare({ ...tree, photos }, {
          onProgress: (message) => { progress.textContent = message; },
        });
        progress.textContent = 'Deljenje je spremno. Poster će uskoro biti prikazan…';
        await minShowcaseDone;
        await this.showLink(id, {
          greeting: tree.greeting,
          blessing: tree.blessing,
          sharerName,
          themeId: tree.themeId,
          photoCount: photos.length,
          treeCanvas,
        });
      } catch (error) {
        card.remove();
        form.classList.remove('hidden');
        this.status.textContent = error.message;
      } finally {
        dispose();
        this.closeButton.disabled = sharerInput.disabled = false;
        choices.forEach((choice) => { choice.disabled = false; });
        submit.disabled = false;
      }
    }, 'tool-btn active');
    const update = () => {
      const count = choices.filter((choice) => choice.checked).length;
      if (!tree.photos.length) {
        this.status.textContent = 'Nema otpremljenih fotografija · možete podeliti jelku i zimsku čestitku';
      } else if (!count) {
        this.status.textContent = 'Izabrano je 0 fotografija · deliće se samo jelka i zimska čestitka';
      } else {
        this.status.textContent = 'Izabrano je ' + count + ' fotografija · najviše ' + MAX_SHARE_PHOTOS;
      }
      submit.textContent = count > 0 ? 'Otpremi i napravi poster za deljenje' : 'Napravi poster za deljenje';
      submit.disabled = count > MAX_SHARE_PHOTOS;
    };
    grid.addEventListener('change', update);
    actions.append(submit);
    if (tree.photos.length) {
      form.append(note, sharerField, grid, actions);
    } else {
      form.append(note, sharerField, actions);
    }
    this.content.append(form);
    update();
  }

  async showLink(shareId, meta = {}) {
    this.open('Poster za deljenje jelke');
    const musicUrls = meta.blessing?.musicUrls?.length ? meta.blessing.musicUrls : (meta.blessing?.musicUrl ? [meta.blessing.musicUrl] : []);
    const url = treeShareUrl(shareId, location.href, musicUrls[0] || '', musicUrls[1] || '');
    const note = element('p', 'Sačuvajte poster i pošaljite ga prijateljima. Skeniranjem kju-ar koda mogu pogledati jelku i fotografije.', 'photo-modal-tip');
    const field = element('input', '', 'blessing-input tree-share-link');
    field.readOnly = true;
    field.value = url;
    field.setAttribute('aria-label', 'Veza za deljenje');
    field.addEventListener('focus', () => field.select());
    const actions = element('div', '', 'photo-modal-actions');
    const open = element('a', 'Otvori deljenje', 'tool-btn');
    open.href = url;
    open.target = '_blank';
    open.rel = 'noopener';
    actions.append(button('Kopiraj vezu', async () => {
      try {
        await navigator.clipboard.writeText(url);
        this.status.textContent = 'Veza je kopirana';
      } catch {
        field.focus();
        this.status.textContent = 'Ručno kopirajte izabranu vezu';
      }
    }), open);
    this.content.append(note, field, actions);
    this.status.textContent = 'Priprema postera za deljenje…';
    try {
      const tree = this.getTree();
      const canvas = await renderTreeSharePoster({
        treeCanvas: meta.treeCanvas ?? tree.captureTree?.(),
        greeting: meta.greeting ?? tree.greeting,
        blessing: meta.blessing ?? tree.blessing,
        sharerName: meta.sharerName ?? loadSharerName(),
        themeId: meta.themeId ?? tree.themeId,
        photoCount: meta.photoCount ?? tree.photos.length,
        shareUrl: url,
      });
      const mobile = isMobileDevice();
      const mimeType = mobile ? 'image/jpeg' : 'image/png';
      const quality = mobile ? 0.95 : undefined;
      const filename = mobile ? 'novogodisnja-jelka-poster.jpg' : 'novogodisnja-jelka-poster.png';

      const image = element('img', '', 'tree-share-poster');
      image.src = canvas.toDataURL(mimeType, quality);
      image.alt = 'Poster za deljenje novogodišnje jelke';

      const posterBlob = await canvasToBlob(canvas, mimeType, quality);
      const posterFile =
        posterBlob && typeof File !== 'undefined'
          ? new File([posterBlob], filename, { type: mimeType })
          : null;
      const mobileCanShare = mobile && canShareImageFile(posterFile);
      const saveLabel = !mobile ? 'Sačuvaj poster' : mobileCanShare ? 'Sačuvaj u galeriju' : 'Dugo pritisnite za čuvanje';

      const saveBtn = button(saveLabel, async () => {
        const result = await savePosterImage({
          blob: posterBlob,
          file: posterFile,
          filename,
          mobile,
        });
        this.status.textContent = result.message;
        if (result.outcome === 'long-press') {
          image.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        }
      }, 'tool-btn active');

      note.after(image);
      actions.prepend(saveBtn);
      if (mobile) {
        note.textContent = mobileCanShare
          ? 'Kliknite na „Sačuvaj u galeriju“ i u sistemskom prozoru izaberite „Sačuvaj sliku“, ili dugo pritisnite poster.'
          : 'Dugo pritisnite poster i izaberite „Sačuvaj u galeriju“.';
        this.status.textContent = mobileCanShare
          ? 'Poster je napravljen. Kliknite na „Sačuvaj u galeriju“ ili dugo pritisnite sliku.'
          : 'Poster je napravljen. Dugo pritisnite sliku iznad da je sačuvate.';
      } else {
        this.status.textContent = 'Poster za deljenje je napravljen. Sačuvajte ga i pošaljite prijateljima da skeniraju kod.';
      }
    } catch {
      this.status.textContent = 'Izrada postera nije uspela, ali možete kopirati vezu ispod i podeliti je.';
    }
  }

  async manage() {
    const identity = treeShareIdentity();
    if (!identity) {
      this.status.textContent = 'U ovom pregledaču nema deljenja kojima možete upravljati.';
      return;
    }
    this.status.textContent = 'Učitavanje istorije deljenja…';
    this.closeButton.disabled = true;
    try {
      const result = await requestTreeShare({ action: 'list', ...identity });
      const list = element('div', '', 'tree-share-history');
      const actions = element('div', '', 'photo-modal-actions');
      const update = async (action, shareId) => {
        if (action === 'revoke' && !window.confirm('Opozvati ovo deljenje ili nacrt? Postojeći kju-ar kod više neće raditi.')) return;
        [...list.querySelectorAll('button'), ...actions.querySelectorAll('button')]
          .forEach((node) => { node.disabled = true; });
        this.closeButton.disabled = true;
        try {
          await requestTreeShare({ action, ...identity, shareId });
          await this.manage();
        } catch (error) {
          this.status.textContent = error.message;
          [...list.querySelectorAll('button'), ...actions.querySelectorAll('button')]
            .forEach((node) => { node.disabled = false; });
        } finally {
          this.closeButton.disabled = false;
        }
      };
      for (const share of result.shares) {
        const row = element('section', '', 'tree-share-history-row');
        const rowActions = element('div', '', 'photo-modal-actions');
        const published = share.kind === 'published';
        row.append(element('strong', share.greeting), element('p',
          (published ? 'Objavljeno' : 'Nacrt za otpremanje') + ' · ' + share.photoCount + '  fotografija · ' +
          new Date(share.updatedAt).toLocaleString(), 'photo-modal-tip'));
        if (published) {
          rowActions.append(button('Pogledaj poster', () => this.showLink(share.shareId, {
            greeting: share.greeting,
            themeId: share.themeId,
            photoCount: share.photoCount,
          })));
        }
        rowActions.append(button(published ? 'Opozovi deljenje' : 'Obriši nacrt',
          () => update('revoke', share.shareId)));
        row.append(rowActions);
        list.append(row);
      }
      if (result.cleanupPending) {
        actions.append(button('Ponovi čišćenje', () => update('retry-cleanup')));
      }
      this.content.replaceChildren(list, actions);
      this.status.textContent = result.shares.length ? '' : 'U ovom pregledaču nema deljenja kojima možete upravljati.';
    } catch (error) {
      this.status.textContent = error.message;
    } finally {
      this.closeButton.disabled = false;
    }
  }
}
