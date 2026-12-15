(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const fmt = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const link = (href, text, cls) => { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };

  function section(title, body) {
    const s = el('section', 'p-section');
    s.append(el('h2', null, title), body);
    return s;
  }
  function entries(list, a, b, c) {
    const box = el('div', 'entries');
    list.forEach((x) => {
      const e = el('div', 'entry');
      e.append(el('h3', null, x[a]), el('p', 'sub', [x[b], x[c]].filter(Boolean).join(', ')));
      if (x.text) e.append(el('p', null, x.text));
      box.append(e);
    });
    return box;
  }

  function contribCard(c) {
    const card = el('article', 'contrib');
    const head = el('div', 'contrib-head');
    head.append(link('https://github.com/' + c.repo, c.repo, 'repo-name'), el('span', 'badge-merged', 'Merged'));
    card.append(head, el('h3', null, c.title), el('p', 'sub', c.role + ' · ' + fmt(c.date)), el('p', null, c.summary));
    const meta = el('p', 'contrib-meta');
    meta.dataset.repo = c.repo;
    const actions = el('div', 'card-actions');
    actions.append(link(c.pr, 'View pull request', 'btn btn-primary btn-small'), link('https://github.com/' + c.repo, 'View repo', 'btn btn-ghost btn-small'));
    card.append(meta, actions);
    return card;
  }

  // Live check against GitHub's public API; falls back to profile.json if it fails.
  async function enrich(p) {
    try {
      const r = await fetch('https://api.github.com/repos/' + p.contributions[0].repo);
      if (!r.ok) return;
      const d = await r.json();
      document.querySelectorAll('.contrib-meta').forEach((m) => {
        if (m.dataset.repo === d.full_name) m.textContent = [d.language, '★ ' + d.stargazers_count, d.forks_count + ' forks'].filter(Boolean).join(' · ');
      });
    } catch { /* offline or rate-limited: keep static details */ }
    try {
      const q = encodeURIComponent('repo:' + p.contributions[0].repo + ' author:' + p.github + ' type:pr is:merged');
      const r = await fetch('https://api.github.com/search/issues?q=' + q + '&per_page=1');
      if (!r.ok) return;
      const d = await r.json();
      if (typeof d.total_count === 'number' && d.total_count > 0) {
        const n = $('prCount'); n.textContent = d.total_count + ' merged pull request' + (d.total_count === 1 ? '' : 's') + ' verified on GitHub';
        n.hidden = false;
      }
    } catch { /* ignore */ }
  }

  async function init() {
    let p;
    try { p = await (await fetch('profile.json', { cache: 'no-cache' })).json(); } catch { return; }
    document.title = p.name + ' – Profile';
    $('pName').textContent = p.name;
    $('pHeadline').textContent = p.headline || '';
    $('pLocation').textContent = p.location || '';
    const av = $('pAvatar');
    av.alt = '';
    av.src = 'https://github.com/' + encodeURIComponent(p.github) + '.png?size=240';
    av.addEventListener('error', () => { av.replaceWith(Object.assign(el('span', 'avatar-initial', p.name.charAt(0).toUpperCase()))); });
    const links = $('pLinks');
    links.append(link('https://github.com/' + p.github, 'GitHub profile', 'btn btn-primary'));

    const root = $('pSections');
    if (p.about) root.append(section('About', el('p', 'about', p.about)));
    if (p.contributions && p.contributions.length) {
      const wrap = el('div', 'contribs');
      p.contributions.forEach((c) => wrap.append(contribCard(c)));
      const count = el('p', 'verified'); count.id = 'prCount'; count.hidden = true;
      wrap.append(count);
      root.append(section('Open source contributions', wrap));
    }
    if (p.experience && p.experience.length) root.append(section('Experience', entries(p.experience, 'title', 'company', 'dates')));
    if (p.education && p.education.length) root.append(section('Education', entries(p.education, 'school', 'degree', 'dates')));
    if (p.skills && p.skills.length) {
      const ul = el('ul', 'skills');
      p.skills.forEach((s) => ul.append(el('li', null, s)));
      root.append(section('Skills', ul));
    }
    if (p.contributions && p.contributions.length) enrich(p);
  }
  init();
})();
