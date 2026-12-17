/* Détecteur de textes qui se chevauchent : compare les rectangles de chaque morceau de texte visible,
   couche par couche (page, en-tête collant, barre du bas, fenêtre, menu…). Renvoie les collisions. */
(() => {
  const out = [], rects = [];
  const layerOf = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.position === 'fixed' || s.position === 'sticky') return e; } return document.body; };
  const visible = el => { if (el.checkVisibility && !el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) return false; for (let e = el; e; e = e.parentElement) { const dt = e.parentElement; if (dt && dt.tagName === 'DETAILS' && !dt.open && e.tagName !== 'SUMMARY') return false; } for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; if (s.clip === 'rect(0px, 0px, 0px, 0px)' || (s.position === 'absolute' && e.offsetWidth <= 1 && e.offsetHeight <= 1)) return false; } return true; };
  const label = el => { const parts = []; for (let e = el, i = 0; e && e !== document.body && i < 4; e = e.parentElement, i++) parts.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '')); return parts.join('>'); };
  /* zones qui coupent leur contenu (défilement, overflow hidden) : un texte hors de sa zone n'est pas visible */
  const clipOf = el => { let r = null; for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) { const b = e.getBoundingClientRect(); r = r ? { l: Math.max(r.l, b.left), t: Math.max(r.t, b.top), r: Math.min(r.r, b.right), b: Math.min(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom }; } if (getComputedStyle(e).position === 'fixed') break; } return r; };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.trim().length > 1 ? 1 : 3 });
  let n, nodes = 0;
  while ((n = tw.nextNode())) {
    const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|OPTION|TITLE|TEXTAREA)$/.test(el.tagName) || el.closest('svg')) continue;
    if (!visible(el)) continue;
    const layer = layerOf(el), clip = clipOf(el), rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) {
      if (r.width < 2 || r.height < 4) continue;
      let L = r.left, T = r.top, R = r.right, B = r.bottom;
      if (clip) { L = Math.max(L, clip.l); T = Math.max(T, clip.t); R = Math.min(R, clip.r); B = Math.min(B, clip.b); if (R - L < 2 || B - T < 4) continue; }
      rects.push({ L, T, R, B, el, layer, txt: n.nodeValue.trim().slice(0, 40) });
    }
    nodes++;
  }
  /* boîtes de texte qui se recouvrent d'au moins 3 px dans les deux sens, dans la même couche, pour deux éléments différents */
  const seen = new Set();
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j]; if (a.layer !== b.layer || a.el === b.el || a.el.contains(b.el) && false) continue;
    const ox = Math.min(a.R, b.R) - Math.max(a.L, b.L), oy = Math.min(a.B, b.B) - Math.max(a.T, b.T);
    if (ox > 3 && oy > 3) { const k = label(a.el) + ' ⟂ ' + label(b.el); if (seen.has(k)) continue; seen.add(k); out.push({ a: a.txt, b: b.txt, ea: label(a.el), eb: label(b.el), y: Math.round(Math.max(a.T, b.T) + scrollY) }); }
  }
  /* texte qui dépasse de sa boîte sans défilement possible (cause du menu ⋯) */
  const spill = [];
  for (const el of document.querySelectorAll('#app *, #sheet *, .menu *, header *, nav *')) {
    if (!el.offsetParent || !el.firstChild) continue; const s = getComputedStyle(el);
    if (s.overflowY === 'visible' && el.scrollHeight > el.clientHeight + 4 && el.clientHeight > 0 && /flex|grid|block/.test(s.display) && [...el.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim()) && s.height !== 'auto') {
      const p = el.parentElement, ps = getComputedStyle(p);
      if (ps.display.includes('flex') && +s.flexShrink > 0 && /(auto|scroll|hidden)/.test(ps.overflowY + ps.overflowX)) spill.push(label(el) + ' : ' + (el.textContent || '').trim().slice(0, 40));
    }
  }
  return { n: nodes, collisions: out.slice(0, 40), spill: spill.slice(0, 20) };
})()
