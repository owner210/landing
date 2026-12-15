(() => {
  'use strict';

  // ------------------------------------------------------------------
  // Config
  // ------------------------------------------------------------------
  const ADMIN_PASSWORD = '0738';
  const DATA_FILE = 'websites.json';
  const IMAGE_DIR = 'images';
  const LEGACY_DB = 'https://landing-87909-default-rtdb.firebaseio.com/websites.json';

  // ------------------------------------------------------------------
  // Small helpers
  // ------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => c && n.append(c));
    return n;
  }

  function safeLink(u) {
    try {
      const x = new URL(u);
      return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
    } catch { return ''; }
  }

  function safeImage(p) {
    if (!p) return '';
    if (/^https?:\/\//i.test(p)) return safeLink(p);
    return /^[\w\-./]+$/.test(p) && !p.includes('..') && !p.startsWith('/') ? p : '';
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function bytesToB64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  }
  const toB64 = (str) => bytesToB64(new TextEncoder().encode(str));
  const fromB64 = (b64) =>
    new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

  let toastTimer;
  function toast(msg, kind = '') {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast show ' + kind;
    clearTimeout(toastTimer);
    if (kind !== 'busy') toastTimer = setTimeout(() => { t.className = 'toast'; }, 4000);
  }

  // ------------------------------------------------------------------
  // Elements and state
  // ------------------------------------------------------------------
  const grid = $('websitesGrid');
  const emptyState = $('emptyState');
  const adminToggle = $('adminToggle');
  const adminTools = $('adminTools');
  const loginDialog = $('loginDialog');
  const siteDialog = $('siteDialog');
  const settingsDialog = $('settingsDialog');

  let sites = [];
  let loadError = '';
  let editingId = null;

  const isAdmin = () => sessionStorage.getItem('isLandingAdmin') === 'true';

  // ------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------
  function buildCard(site) {
    const media = el('div', { class: 'media' },
      el('span', { class: 'initial', 'aria-hidden': 'true', text: (site.name || '?').trim().charAt(0).toUpperCase() }));
    const imgSrc = safeImage(site.image);
    if (imgSrc) {
      const img = el('img', { src: imgSrc, alt: '', loading: 'lazy' });
      img.addEventListener('error', () => img.remove());
      media.append(img);
    }

    const href = safeLink(site.link);
    const actions = el('div', { class: 'card-actions' },
      href
        ? el('a', { class: 'btn btn-primary', href, target: '_blank', rel: 'noopener noreferrer', text: 'Open site' })
        : el('span', { class: 'no-link', text: 'No link yet' }));

    if (isAdmin()) {
      actions.append(
        el('button', { class: 'btn btn-ghost btn-small', type: 'button', 'data-action': 'edit', 'data-id': site.id, text: 'Edit' }),
        el('button', { class: 'btn btn-ghost btn-small', type: 'button', 'data-action': 'delete', 'data-id': site.id, text: 'Delete' })
      );
    }

    return el('article', { class: 'card' },
      media,
      el('div', { class: 'card-body' },
        el('div', { class: 'card-title' },
          el('h3', { text: site.name || '' }),
          site.wip ? el('span', { class: 'badge-wip', text: 'WIP' }) : null),
        site.description ? el('p', { text: site.description }) : null,
        actions));
  }

  function render() {
    grid.textContent = '';
    sites.forEach((s) => grid.appendChild(buildCard(s)));
    $('siteCount').textContent = sites.length ? `(${sites.length})` : '';

    if (loadError) {
      emptyState.hidden = false;
      emptyState.textContent = loadError;
    } else if (!sites.length) {
      emptyState.hidden = false;
      emptyState.textContent = isAdmin()
        ? 'No websites yet. Use "Add website", or "Import old sites" to bring in the ones from the previous version.'
        : 'No websites yet. Check back soon.';
    } else {
      emptyState.hidden = true;
    }
  }

  function setAdminUI() {
    const on = isAdmin();
    adminToggle.classList.toggle('active', on);
    adminToggle.textContent = on ? 'Admin (on)' : 'Admin';
    adminTools.hidden = !on;
    render();
  }

  async function load() {
    try {
      const res = await fetch(`${DATA_FILE}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      sites = Array.isArray(data.websites) ? data.websites : [];
      loadError = '';
    } catch {
      loadError = "Couldn't load websites.json. If you opened index.html straight from your computer, " +
        'view it through GitHub Pages or a local web server instead.';
    }
    render();
  }

  // ------------------------------------------------------------------
  // GitHub: commit changes to the repo
  // ------------------------------------------------------------------
  function guessRepo() {
    const host = location.hostname;
    if (!host.endsWith('.github.io')) return '';
    const owner = host.split('.')[0];
    const seg = location.pathname.split('/').filter(Boolean)[0];
    const repo = seg && !seg.includes('.') ? seg : `${owner}.github.io`;
    return `${owner}/${repo}`;
  }
  const getRepo = () => localStorage.getItem('landing-repo') || guessRepo();
  const getToken = () => sessionStorage.getItem('landing-token') || localStorage.getItem('landing-token') || '';

  class Cancelled extends Error {}
  let settingsPending = null;

  function openSettings() {
    return new Promise((resolve, reject) => {
      settingsPending = { resolve, reject };
      $('repoName').value = getRepo();
      $('repoToken').value = getToken();
      $('rememberToken').checked = !!localStorage.getItem('landing-token');
      $('settingsError').textContent = '';
      settingsDialog.showModal();
    });
  }

  $('settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const repo = $('repoName').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/$/, '');
    const token = $('repoToken').value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { $('settingsError').textContent = 'Enter the repository as owner/name, like yourname/landing.'; return; }
    if (!token) { $('settingsError').textContent = 'Paste a GitHub token.'; return; }
    localStorage.setItem('landing-repo', repo);
    sessionStorage.setItem('landing-token', token);
    if ($('rememberToken').checked) localStorage.setItem('landing-token', token);
    else localStorage.removeItem('landing-token');
    ctxCache = null;
    const p = settingsPending; settingsPending = null;
    settingsDialog.close('saved');
    if (p) p.resolve();
  });

  settingsDialog.addEventListener('close', () => {
    if (settingsPending) { settingsPending.reject(new Cancelled('Repo settings are needed to save to GitHub.')); settingsPending = null; }
  });

  let ctxCache = null;

  async function apiError(res) {
    let detail = '';
    try { detail = (await res.json()).message || ''; } catch { /* ignore */ }
    if (res.status === 401) {
      sessionStorage.removeItem('landing-token'); localStorage.removeItem('landing-token'); ctxCache = null;
      return new Error('GitHub rejected the token. Open Repo settings and paste a new one.');
    }
    if (res.status === 403) return new Error('The token is not allowed to write to this repo. It needs Contents: Read and write. ' + detail);
    if (res.status === 404) return new Error('Repo not found, or the token cannot see it. Check Repo settings.');
    return new Error(detail || `GitHub error ${res.status}`);
  }

  function ghFetch(path, ctx, init = {}) {
    return fetch(`https://api.github.com/repos/${ctx.repo}${path ? '/' + path : ''}`, {
      cache: 'no-store',
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        Authorization: `Bearer ${ctx.token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {})
      }
    });
  }

  async function getCtx() {
    if (!getRepo() || !getToken()) await openSettings();
    const repo = getRepo(), token = getToken();
    if (ctxCache && ctxCache.repo === repo && ctxCache.token === token) return ctxCache;
    const ctx = { repo, token };
    const res = await ghFetch('', ctx);
    if (!res.ok) throw await apiError(res);
    ctx.branch = (await res.json()).default_branch || 'main';
    ctxCache = ctx;
    return ctx;
  }

  async function readData(ctx) {
    const res = await ghFetch(`contents/${DATA_FILE}?ref=${encodeURIComponent(ctx.branch)}`, ctx);
    if (res.status === 404) return { data: { websites: [] }, sha: undefined };
    if (!res.ok) throw await apiError(res);
    const file = await res.json();
    let data;
    try { data = JSON.parse(fromB64(file.content)); }
    catch { throw new Error('websites.json in the repo is not valid JSON. Fix it on GitHub first so nothing gets overwritten.'); }
    if (!data || !Array.isArray(data.websites)) data = { ...(data || {}), websites: [] };
    return { data, sha: file.sha };
  }

  // mutate(data) returns the new data, or null to skip writing.
  async function commitSites(ctx, mutate, message) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, sha } = await readData(ctx);
      const next = mutate(data);
      if (next === null) return data;
      const body = { message, branch: ctx.branch, content: toB64(JSON.stringify(next, null, 2) + '\n') };
      if (sha) body.sha = sha;
      const res = await ghFetch(`contents/${DATA_FILE}`, ctx, { method: 'PUT', body: JSON.stringify(body) });
      if (res.ok) return next;
      if (res.status !== 409 && res.status !== 422) throw await apiError(res);
    }
    throw new Error('The file kept changing while saving. Try again in a moment.');
  }

  async function uploadImage(file, ctx) {
    if (file.size > 2 * 1024 * 1024) throw new Error('That image is over 2 MB. Pick a smaller one.');
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png';
    const base = file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image';
    const path = `${IMAGE_DIR}/${base}-${Date.now().toString(36)}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const res = await ghFetch(`contents/${path}`, ctx, {
      method: 'PUT',
      body: JSON.stringify({ message: `Add image ${path}`, branch: ctx.branch, content: bytesToB64(bytes) })
    });
    if (!res.ok) throw await apiError(res);
    return path;
  }

  // ------------------------------------------------------------------
  // Dialog plumbing
  // ------------------------------------------------------------------
  document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  });

  // ------------------------------------------------------------------
  // Admin login
  // ------------------------------------------------------------------
  adminToggle.addEventListener('click', () => {
    if (isAdmin()) {
      sessionStorage.removeItem('isLandingAdmin');
      setAdminUI();
    } else {
      $('adminPassword').value = '';
      $('loginError').textContent = '';
      loginDialog.showModal();
      $('adminPassword').focus();
    }
  });

  $('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('adminPassword').value === ADMIN_PASSWORD) {
      sessionStorage.setItem('isLandingAdmin', 'true');
      loginDialog.close();
      setAdminUI();
    } else {
      $('loginError').textContent = 'Incorrect password.';
      $('adminPassword').select();
    }
  });

  $('settingsButton').addEventListener('click', () => { openSettings().catch(() => {}); });

  // ------------------------------------------------------------------
  // Add / edit
  // ------------------------------------------------------------------
  function openSiteDialog(site) {
    editingId = site ? site.id : null;
    $('siteDialogTitle').textContent = site ? 'Edit website' : 'Add website';
    $('siteSave').textContent = site ? 'Update in repo' : 'Save to repo';
    $('siteName').value = site?.name || '';
    $('siteDescription').value = site?.description || '';
    $('siteLink').value = site?.link || '';
    $('siteImage').value = '';
    $('siteImageHint').textContent = site?.image ? '(leave empty to keep the current one)' : '(optional, uploaded to the repo)';
    $('siteWip').checked = !!site?.wip;
    $('siteError').textContent = '';
    siteDialog.showModal();
    $('siteName').focus();
  }

  $('addWebsiteButton').addEventListener('click', () => { if (isAdmin()) openSiteDialog(null); });

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !isAdmin()) return;
    const site = sites.find((s) => s.id === btn.dataset.id);
    if (!site) return;
    if (btn.dataset.action === 'edit') openSiteDialog(site);
    if (btn.dataset.action === 'delete') deleteSite(site);
  });

  $('siteForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isAdmin()) return;
    const errorBox = $('siteError');
    const saveBtn = $('siteSave');
    errorBox.textContent = '';

    const name = $('siteName').value.trim();
    const description = $('siteDescription').value.trim();
    const rawLink = $('siteLink').value.trim();
    const link = rawLink ? safeLink(rawLink) : '';
    if (!name || !description) { errorBox.textContent = 'Name and description are required.'; return; }
    if (rawLink && !link) { errorBox.textContent = 'The link must start with https:// or http://.'; return; }

    const file = $('siteImage').files[0];
    const existing = editingId ? sites.find((s) => s.id === editingId) : null;
    const label = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';

    try {
      const ctx = await getCtx();
      const image = file ? await uploadImage(file, ctx) : (existing?.image || '');
      const record = { name, description, link, image, wip: $('siteWip').checked };
      const id = editingId;
      const next = await commitSites(ctx, (data) => {
        if (id) data.websites = data.websites.map((s) => (s.id === id ? { ...s, ...record } : s));
        else data.websites.unshift({ id: uid(), ...record });
        return data;
      }, id ? `Update website: ${name}` : `Add website: ${name}`);
      sites = next.websites;
      render();
      siteDialog.close();
      toast('Saved to your repo.');
    } catch (err) {
      errorBox.textContent = err.message;
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = label;
    }
  });

  async function deleteSite(site) {
    if (!confirm(`Delete "${site.name}"? This commits the removal to your repo.`)) return;
    toast('Saving to repo…', 'busy');
    try {
      const ctx = await getCtx();
      const next = await commitSites(ctx, (data) => {
        data.websites = data.websites.filter((s) => s.id !== site.id);
        return data;
      }, `Remove website: ${site.name}`);
      sites = next.websites;
      render();
      toast('Removed and saved to your repo.');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ------------------------------------------------------------------
  // One-time import of websites from the old Firebase database
  // ------------------------------------------------------------------
  $('importButton').addEventListener('click', async () => {
    if (!isAdmin()) return;
    toast('Reading the old database…', 'busy');
    try {
      const res = await fetch(LEGACY_DB, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not read the old database (HTTP ' + res.status + ').');
      const old = await res.json();
      const list = old ? Object.values(old) : [];
      if (!list.length) { toast('No websites found in the old database.'); return; }

      const ctx = await getCtx();
      toast('Saving to repo…', 'busy');
      let added = 0;
      const next = await commitSites(ctx, (data) => {
        added = 0;
        const have = new Set(data.websites.map((s) => `${s.name}|${s.link}`.toLowerCase()));
        list.forEach((o) => {
          const rec = {
            id: uid(),
            name: String(o.name || '').trim(),
            description: String(o.description || '').trim(),
            link: safeLink(String(o.link || '').trim()),
            image: String(o.image || '').trim(),
            wip: !!o.wip
          };
          const key = `${rec.name}|${rec.link}`.toLowerCase();
          if (!rec.name || have.has(key)) return;
          have.add(key);
          data.websites.push(rec);
          added++;
        });
        return added ? data : null;
      }, 'Import websites from the old database');
      sites = next.websites;
      render();
      toast(added ? `Imported ${added} website${added === 1 ? '' : 's'} into your repo.` : 'Everything was already imported.');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // ------------------------------------------------------------------
  setAdminUI();
  load();
})();
