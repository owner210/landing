(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    merge: 'M6 3v12M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 3a3 3 0 1 0 0 0zM18 9a3 3 0 1 0 0 0zM18 9a9 9 0 0 1-9 9',
    github: 'M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7 3.6 3.6 0 0 1 .1-2.7s.8-.3 2.8 1a9.6 9.6 0 0 1 5.1 0c1.9-1.3 2.8-1 2.8-1 .6 1.400.2 2.400.1 2.700a3.900 3.900 0 0 1 1 2.700c0 3.900-2.400 4.700-4.600 5 .4.300.7.900.7 1.800v2.700c0 .3.200.6.700.5A10 10 0 0 0 12 2z'
  };
  function icon(name) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', ICONS[name] || ICONS.merge);
    if (name === 'github') p.setAttribute('fill', 'currentColor');
    else { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); }
    s.append(p);
    return s;
  }
  async function init() {
    let p;
    try { p = await (await fetch('profile.json', { cache: 'no-cache' })).json(); } catch { return; }
    document.title = p.name;
    $('pName').textContent = p.name;
    const av = $('pAvatar');
    av.src = 'https://github.com/' + encodeURIComponent(p.github) + '.png?size=200';
    av.addEventListener('error', () => av.remove());
    const row = $('pBadges');
    (p.badges || []).forEach((b) => {
      const a = document.createElement('a');
      a.className = 'badge'; a.href = b.href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      if (b.title) a.title = b.title;
      a.append(icon(b.icon), document.createTextNode(b.label));
      row.append(a);
    });
    const gh = $('pGithub');
    gh.href = 'https://github.com/' + encodeURIComponent(p.github);
    gh.prepend(icon('github'));
  }
  init();
})();
