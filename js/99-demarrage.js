/* Production IBC · 99-demarrage.js — lancement de l’application (toujours chargé en dernier) */
'use strict';
let lastW = window.innerWidth;
window.addEventListener('resize', () => { clearTimeout(S.rt); S.rt = setTimeout(() => { const w = window.innerWidth; if ((S.view === 'lots' || S.view === 'recettes') && (w < 980) !== (lastW < 980)) maybeRender(); lastW = w; }, 200); });
boot();
