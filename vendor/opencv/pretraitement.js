/* Production IBC · vendor/opencv/pretraitement.js — retraitement d'une photo de bon de livraison avant la lecture Tesseract.
   Tourne dans un « worker » (en arrière-plan, l'écran ne se fige pas) avec OpenCV.js 4.12 hébergé avec l'app.
   Étapes : 1. niveaux de gris et taille de travail ; 2. recherche de la feuille et redressement de la perspective ;
   3. suppression des ombres et de l'éclairage inégal (division par le fond) ; 4. correction de l'inclinaison des lignes ;
   5. agrandissement des petits caractères ; 6. contraste local (CLAHE) ; 7. seuillage adaptatif + nettoyage des points.
   Renvoie deux images : « gris » (fond aplani, nuances gardées) et « nb » (noir et blanc), plus le journal des étapes. */
'use strict';
self.Module = { onRuntimeInitialized() { self.__cvPret = true; self.postMessage({ type: 'pret' }); } };
importScripts('opencv.js?v=4.12.0');
/* certaines versions d'opencv.js se présentent comme une promesse */
if (self.cv && typeof self.cv.then === 'function') self.cv.then(m => { self.cv = m; if (!self.__cvPret) { self.__cvPret = true; self.postMessage({ type: 'pret' }); } });
else if (self.cv && self.cv.Mat && !self.__cvPret) { self.__cvPret = true; self.postMessage({ type: 'pret' }); }

function ordonne(pts) {          /* coins dans l'ordre haut-gauche, haut-droit, bas-droit, bas-gauche */
  const s = pts.map(p => p.x + p.y), d = pts.map(p => p.y - p.x);
  return [pts[s.indexOf(Math.min(...s))], pts[d.indexOf(Math.min(...d))], pts[s.indexOf(Math.max(...s))], pts[d.indexOf(Math.max(...d))]];
}

function traite(img) {
  const cv = self.cv, log = [], del = [];
  const M = m => (del.push(m), m);
  try {
    let src = M(cv.matFromImageData(img)), gray = M(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);

    /* 1. taille de travail : côté long ~2400 px */
    let k = 2800 / Math.max(gray.cols, gray.rows);
    if (k < 1) { const g2 = M(new cv.Mat()); cv.resize(gray, g2, new cv.Size(Math.round(gray.cols * k), Math.round(gray.rows * k)), 0, 0, cv.INTER_AREA); gray = g2; }

    /* 2. la feuille : plus grande zone claire (papier) → contour convexe → 4 coins → vue de face.
       Repli : contours nets (Canny). La feuille peut toucher le bord de la photo. */
    {
      const sm = M(new cv.Mat()), th = M(new cv.Mat()), cnts = M(new cv.MatVector()), hier = M(new cv.Mat());
      const f = 800 / Math.max(gray.cols, gray.rows); cv.resize(gray, sm, new cv.Size(Math.round(gray.cols * f), Math.round(gray.rows * f)), 0, 0, cv.INTER_AREA);
      cv.GaussianBlur(sm, sm, new cv.Size(9, 9), 0);
      const aireImg = sm.cols * sm.rows, quad = (bin) => {
        cnts.delete(); const cs = new cv.MatVector(); cv.findContours(bin, cs, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
        let big = null, bigA = 0; for (let i = 0; i < cs.size(); i++) { const c = cs.get(i), a = cv.contourArea(c); if (a > bigA) { big && big.delete(); big = c; bigA = a; } else c.delete(); }
        cs.delete(); if (!big || bigA < aireImg * 0.2 || bigA > aireImg * 0.97) { big && big.delete(); return null; }
        const hull = new cv.Mat(); cv.convexHull(big, hull, false, true); big.delete();
        const peri = cv.arcLength(hull, true); let res = null;
        for (const e of [0.02, 0.03, 0.04, 0.06, 0.08, 0.1]) { const ap = new cv.Mat(); cv.approxPolyDP(hull, ap, e * peri, true); if (ap.rows === 4) { res = { ap, a: cv.contourArea(ap) }; break; } ap.delete(); }
        hull.delete(); return res;
      };
      /* papier : seuil d'Otsu sur la luminosité, nettoyé */
      cv.threshold(sm, th, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
      const k9 = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(9, 9))), k25 = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(25, 25)));
      cv.morphologyEx(th, th, cv.MORPH_OPEN, k9); cv.morphologyEx(th, th, cv.MORPH_CLOSE, k25);
      let q = quad(th), how = 'zone claire';
      if (!q) { cv.Canny(sm, th, 40, 120); cv.dilate(th, th, M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5)))); q = quad(th); how = 'bords'; }
      if (q) {
        const best = q.ap, pts = ordonne([0, 1, 2, 3].map(i => ({ x: best.data32S[i * 2] / f, y: best.data32S[i * 2 + 1] / f }))); best.delete();
        const L = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), W = Math.round(Math.max(L(pts[0], pts[1]), L(pts[3], pts[2]))), H = Math.round(Math.max(L(pts[0], pts[3]), L(pts[1], pts[2])));
        const sP = M(cv.matFromArray(4, 1, cv.CV_32FC2, pts.flatMap(p => [p.x, p.y]))), dP = M(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, W, 0, W, H, 0, H]));
        const T = M(cv.getPerspectiveTransform(sP, dP)), out = M(new cv.Mat());
        cv.warpPerspective(gray, out, T, new cv.Size(W, H), cv.INTER_CUBIC, cv.BORDER_REPLICATE); gray = out;
        log.push(`feuille repérée (${how}) et redressée (${Math.round(q.a / aireImg * 100)} % de la photo)`);
      }
    }

    /* 3. ombres et éclairage inégal : fond estimé (fermeture + flou large), puis image / fond */
    {
      const bg = M(new cv.Mat()), ker = M(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(31, 31)));
      cv.morphologyEx(gray, bg, cv.MORPH_CLOSE, ker); cv.medianBlur(bg, bg, 21);
      const g32 = M(new cv.Mat()), b32 = M(new cv.Mat()), q = M(new cv.Mat());
      gray.convertTo(g32, cv.CV_32F); bg.convertTo(b32, cv.CV_32F); cv.divide(g32, b32, q, 255);
      const flat = M(new cv.Mat()); q.convertTo(flat, cv.CV_8U); gray = flat; log.push('ombres et éclairage aplanis');
    }

    /* 4. inclinaison : angle médian des traits presque horizontaux (lignes de texte, filets du tableau) */
    {
      const bw = M(new cv.Mat()), lines = M(new cv.Mat());
      cv.adaptiveThreshold(gray, bw, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 25, 15);
      const kh = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(25, 1))); cv.morphologyEx(bw, bw, cv.MORPH_CLOSE, kh);
      cv.HoughLinesP(bw, lines, 1, Math.PI / 720, 200, Math.round(gray.cols / 4), 10);
      const ang = [];
      for (let i = 0; i < lines.rows; i++) { const [x1, y1, x2, y2] = lines.data32S.slice(i * 4, i * 4 + 4), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI; if (Math.abs(a) < 8) ang.push(a); }
      if (ang.length >= 3) {
        ang.sort((a, b) => a - b); const a = ang[ang.length >> 1];
        if (Math.abs(a) > 0.15) {
          const c = new cv.Point(gray.cols / 2, gray.rows / 2), R = M(cv.getRotationMatrix2D(c, a, 1)), out = M(new cv.Mat());
          cv.warpAffine(gray, out, R, new cv.Size(gray.cols, gray.rows), cv.INTER_CUBIC, cv.BORDER_REPLICATE); gray = out; log.push(`inclinaison corrigée (${a.toFixed(1)}°)`);
        }
      }
    }

    /* 5. petits caractères : hauteur médiane des composantes de texte ; agrandit si < 22 px */
    {
      const bw = M(new cv.Mat()), lab = M(new cv.Mat()), st = M(new cv.Mat()), ce = M(new cv.Mat());
      cv.adaptiveThreshold(gray, bw, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 25, 15);
      const n = cv.connectedComponentsWithStats(bw, lab, st, ce, 8, cv.CV_32S), hs = [];
      for (let i = 1; i < n; i++) { const h = st.intAt(i, cv.CC_STAT_HEIGHT), w = st.intAt(i, cv.CC_STAT_WIDTH); if (h > 5 && h < 120 && w < 200) hs.push(h); }
      hs.sort((a, b) => a - b); const hm = hs.length ? hs[hs.length >> 1] : 30;
      if (hm < 22 && gray.cols < 3600) { const s = Math.min(2, 26 / hm), out = M(new cv.Mat()); cv.resize(gray, out, new cv.Size(Math.round(gray.cols * s), Math.round(gray.rows * s)), 0, 0, cv.INTER_CUBIC); gray = out; log.push(`caractères agrandis ×${s.toFixed(1)} (hauteur ${hm} px)`); }
    }

    /* 6. contraste local, léger débruitage */
    {
      const cl = new cv.CLAHE(2.0, new cv.Size(8, 8)), out = M(new cv.Mat()); cl.apply(gray, out); cl.delete();
      cv.medianBlur(out, out, 3); gray = out; log.push('contraste local renforcé');
    }

    /* 7. noir et blanc : seuillage adaptatif gaussien, petits points isolés retirés */
    const nb = M(new cv.Mat());
    cv.adaptiveThreshold(gray, nb, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 31, 12);
    { const inv = M(new cv.Mat()), k2 = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(2, 2))); cv.bitwise_not(nb, inv); cv.morphologyEx(inv, inv, cv.MORPH_OPEN, k2); cv.bitwise_not(inv, nb); }
    log.push('noir et blanc adaptatif');

    const toImg = m => { const rgba = new cv.Mat(); cv.cvtColor(m, rgba, cv.COLOR_GRAY2RGBA); const d = new ImageData(new Uint8ClampedArray(rgba.data), rgba.cols, rgba.rows); rgba.delete(); return d; };
    return { gris: toImg(gray), nb: toImg(nb), log };
  } finally { for (const m of del) { try { m.delete(); } catch (e) { /* déjà libéré */ } } }
}

self.onmessage = e => {
  const go = () => { try { const r = traite(e.data.img); self.postMessage({ type: 'ok', id: e.data.id, ...r }, [r.gris.data.buffer, r.nb.data.buffer]); } catch (err) { self.postMessage({ type: 'err', id: e.data.id, msg: String(err && err.message || err) }); } };
  if (self.__cvPret) go(); else { const t = setInterval(() => { if (self.__cvPret) { clearInterval(t); go(); } }, 50); }
};
