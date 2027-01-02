/* Der Himmel über der Seite: Sonne und Mond stehen dort, wo sie wirklich stehen, davor der Ort als 3D-Modell (Blick nach Süden). Die Bilder dafür liegen verschlüsselt in blick.bin, der Schlüssel entsteht aus dem persönlichen Link. */
(function (global) {
    "use strict";
    var c, g, B, Hh = 640, S = null, lauf = 0, letzt = 0, teil = [], wolken = [], sterne = [], ruhig = global.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, sd = 7, L = null, M = 174, G = 58, bild = null, schl = "", holt = false, F = null;
    function rnd() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
    function gr(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function misch(a, b, k) { k = gr(k, 0, 1); return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
    function rgb(a, o) { return "rgba(" + a.map(Math.round).join() + "," + (o === undefined ? 1 : o) + ")"; }
    /* Richtung und Höhe → Bildpunkt; M ist die Bildmitte, G die Breite in Grad */
    function X(az) { return (az - M) / G * B + B / 2; } function Y(h) { return Hh - 66 - (h + 19) * B / G; }
    function kammHaus(az) { var j = Math.floor(az / 5), p = az / 5 - j; return S.berg[(j + 72) % 72] * (1 - p) + S.berg[(j + 73) % 72] * p; }
    function kamm(az) { if (!L) return kammHaus(az) * .9; var q = (az - L.a0) / L.ks, n = gr(Math.floor(q), 0, L.kamm.length - 2), k = gr(q - n, 0, 1); return L.kamm[n] * (1 - k) + L.kamm[n + 1] * k; }
    /* Das Bild ist von einem Punkt über dem Ort gesehen. Die Gestirne stehen darin zum Kamm so, wie man sie vom Haus aus sieht; hoch oben wird gestaucht, damit auch die Sommersonne unter der Überschrift Platz hat */
    function H(h, az) { h += kamm(az) - kammHaus(az); var k = 24; return Y(h > k ? k + (h - k) * .3 : h); }
    /* blick.bin: 12 Byte Anfang, dann AES-GCM; darin 4 Byte Länge, Angaben, WebP-Bilder */
    function land(wort) {
        if (L || holt || !global.crypto || !crypto.subtle) return; holt = true; var b;
        fetch("blick.bin").then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (x) { b = x; return crypto.subtle.digest("SHA-256", new TextEncoder().encode("blick " + wort)); })
            .then(function (k) { return crypto.subtle.importKey("raw", k, "AES-GCM", false, ["decrypt"]); }).then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12)); })
            .then(function (d) { var n = new DataView(d).getUint32(0), l = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 4, n))), o = 4 + n; l.d = {}; return Promise.all(l.b.map(function (e) { var t = new Uint8Array(d, o, e[1]); o += e[1]; return new Promise(function (ja, nein) { var i = new Image(); i.onload = function () { var q = document.createElement("canvas"), z; q.width = i.width; q.height = i.height; z = q.getContext("2d", { willReadFrequently: true }); z.drawImage(i, 0, 0); l.d[e[0]] = z.getImageData(0, 0, i.width, i.height).data; URL.revokeObjectURL(i.src); q.width = 0; ja(); }; i.onerror = nein; i.src = URL.createObjectURL(new Blob([t], { type: "image/webp" })); }); })).then(function () { L = l; schl = ""; groesse(); los(); }); })
            .catch(function () { holt = false; });
    }
    /* Die fertig gerechneten Lichter (Himmel, Sonne von Osten, Süden, Westen, Fenster) nach Uhrzeit und Wetter mischen, Schnee ab der Schneegrenze */
    var QU = new Float32Array(256), TO = new Uint8ClampedArray(4097);
    (function () { for (var i = 0; i < 4097; i++) { var v = i / 4096 * 4; v = v / (1 + v * .25); v = Math.min(1, v); TO[i] = 255 * (v < .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055); } })();
    function lin(v) { v /= 255; return v < .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }
    function faerben() {
        var key = [Math.round(S.h * 2), Math.round(S.az / 3), Math.round(S.w * 8), S.n, S.grenze, M, G].join(); if (key === schl) return; schl = key;
        var b = L.br, h = L.ho, D = L.d, N = b * h, x0 = Math.max(0, Math.floor((M - G / 2 - L.a0) * L.p) - 1), x1 = Math.min(b, Math.ceil((M + G / 2 - L.a0) * L.p) + 1), q = document.createElement("canvas"), z, im, p, i, j, x, y; q.width = x1 - x0; q.height = h; z = q.getContext("2d"); im = z.createImageData(x1 - x0, h); p = im.data;
        for (i = 0; i < 256; i++) QU[i] = i * i / 65025 * L.m;
        var t = F.tag, frei = S.h + .267 > kammHaus(S.az), so = gr((S.h + 1) / 9, 0, 1) * (1 - F.grau) * (frei ? 1 : .10), warm = gr(1 - (S.h - 2) / 16, 0, 1), a = S.az, tief = gr((32 - S.h) / 24, 0, 1), ko = a < 192 ? gr((192 - a) / 92, 0, 1) : 0, kw = a > 192 ? gr((a - 192) / 70, 0, 1) : 0, ks = Math.max(.25, 1 - ko - kw) * (1 - .35 * tief);
        var hk = (.72 + .30 * F.grau) * t + .05 + (S.mh > 0 ? .05 * Math.sin(Math.PI * S.phase) * (1 - F.grau) : 0) * (1 - t), nb = 1 - t, hr = hk * (1 - .42 * nb + .12 * F.grau), hg = hk * (1 - .22 * nb + .05 * F.grau), hb = hk * (1 + .22 * nb), e = 1.75;
        var sr = so * 1.12, sg = so * (1.08 - .24 * warm), sb = so * (.98 - .50 * warm), fe = gr((.42 - t) / .42, 0, 1) * .75, dr = lin(F.u[0]), dg = lin(F.u[1]), db = lin(F.u[2]), dichte = S.n ? .85 : .20 + .25 * F.grau, gz = S.grenze, kahl = S.kahl || 0;
        var A0 = D.h0, A1 = D.o0, A2 = D.s0, A3 = D.w0, W0 = D.h1, W1 = D.o1, W2 = D.s1, W3 = D.w1, nn = D.n, hh = D.h, wo = ko * sr, wg = ko * sg, wb = ko * sb, zo = ks * sr, zg = ks * sg, zb = ks * sb, vo = kw * sr, vg = kw * sg, vb = kw * sb, o = 0;
        for (y = 0; y < h; y++) for (x = x0; x < x1; x++, o += 4) {
            i = (y * b + x) * 4; j = hh[i + 2 * N * 4]; if (j < 3) continue; var m = 600 + hh[i] * 9.412, sn = gr((m - gz + ((x * 7 + y * 13) % 17) * 5) / 380, 0, 1), r = 0, gg = 0, bb = 0, u = 1 - sn;
            if (u > 0) {
                var r0 = QU[A0[i]] * hr + QU[A1[i]] * wo + QU[A2[i]] * zo + QU[A3[i]] * vo, g0 = QU[A0[i + 1]] * hg + QU[A1[i + 1]] * wg + QU[A2[i + 1]] * zg + QU[A3[i + 1]] * vg, b0 = QU[A0[i + 2]] * hb + QU[A1[i + 2]] * wb + QU[A2[i + 2]] * zb + QU[A3[i + 2]] * vb;
                if (kahl && m < 1000 && g0 > r0 * 1.04 && g0 > .10 * (hk + so)) { var ly = g0 * .9; r0 += (ly * 1.02 - r0) * kahl; g0 += (ly * .90 - g0) * kahl; b0 += (ly * .58 - b0) * kahl; }
                r = r0 * u; gg = g0 * u; bb = b0 * u;
            }
            if (sn > 0) { r += sn * (QU[W0[i]] * hr + QU[W1[i]] * wo + QU[W2[i]] * zo + QU[W3[i]] * vo); gg += sn * (QU[W0[i + 1]] * hg + QU[W1[i + 1]] * wg + QU[W2[i + 1]] * zg + QU[W3[i + 1]] * vg); bb += sn * (QU[W0[i + 2]] * hb + QU[W1[i + 2]] * wb + QU[W2[i + 2]] * zb + QU[W3[i + 2]] * vb); }
            r *= e; gg *= e; bb *= e; if (fe) { var l = nn[i] / 255; l = l * l * 6 * fe; r += l; gg += l * .62; bb += l * .24; }
            var d = hh[i + N * 4] / 255, f = Math.min(.8, d * d * dichte); r += (dr - r) * f; gg += (dg - gg) * f; bb += (db - bb) * f;
            p[o] = TO[Math.min(4096, r * 1024 | 0)]; p[o + 1] = TO[Math.min(4096, gg * 1024 | 0)]; p[o + 2] = TO[Math.min(4096, bb * 1024 | 0)]; p[o + 3] = j;
        }
        z.putImageData(im, 0, 0); bild = { c: q, a: L.a0 + x0 / L.p };
    }
    function start(el) { c = el; g = c.getContext("2d"); sd = 7; for (var i = 0; i < 90; i++) sterne.push([rnd(), rnd() * .55, .5 + rnd() * 1.1, rnd() * 6]); for (i = 0; i < 9; i++) wolken.push([rnd(), .06 + rnd() * .36, .7 + rnd() * .9, .25 + rnd() * .5]); addEventListener("resize", groesse); document.addEventListener("visibilitychange", los); addEventListener("scroll", los, { passive: true }); }
    function groesse() { if (!c || !S) return; var d = Math.min(3, global.devicePixelRatio || 1); B = c.clientWidth; Hh = c.clientHeight || 640; if (B > 700) d = Math.min(2, d); G = gr(B / 8.5, 58, 108); M = gr(S.h > -4 ? S.az : S.mh > 0 && S.maz > 130 && S.maz < 230 ? S.maz : 174, Math.min(180, 125 + G / 2 + 3), Math.max(180, 235 - G / 2 - 10)); c.width = B * d; c.height = Hh * d; g.setTransform(d, 0, 0, d, 0, 0); mal(0); }
    /* s: { h Sonnenhöhe, az, mh, maz, phase, w Bewölkung 0..1, n "schnee"|"regen"|"blitz"|"", T, berg, bahn, grenze, kahl } */
    function setze(s) { S = s; if (!S.berg || S.berg.length !== 72) { S.berg = []; for (var i = 0; i < 72; i++) S.berg.push(9); } var n = s.n ? s.n === "schnee" ? 110 : 120 : 0; teil = []; for (i = 0; i < n; i++) teil.push([rnd() * 1.1, rnd(), .5 + rnd() * .8, rnd() * 6]); groesse(); los(); }
    function los() { var an = S && !document.hidden && scrollY < Hh && !ruhig; if (an && !lauf) { letzt = 0; lauf = requestAnimationFrame(takt); } else if (!an && lauf) { cancelAnimationFrame(lauf); lauf = 0; } }
    function takt(t) { lauf = requestAnimationFrame(takt); if (t - letzt < 32) return; letzt = t; if (scrollY >= Hh) { los(); return; } mal(t / 1000); }
    function farben() {
        var h = S.h, grau = S.n ? .85 : Math.max(0, (S.w - .45) / .55) * .8, tag = (h + 6) / 16, o = misch([11, 18, 38], [44, 110, 190], tag), u = misch([34, 46, 78], [150, 196, 232], tag), rot = Math.max(0, 1 - Math.abs(h - 1) / 8) * (1 - grau * .8);
        o = misch(o, misch([20, 26, 40], [92, 112, 136], tag), grau); u = misch(misch(u, misch([38, 46, 64], [158, 172, 188], tag), grau), [250, 160, 96], rot * .75); return { o: o, u: u, tag: gr(tag, 0, 1), grau: grau };
    }
    function mal(t) {
        F = farben(); var i, x, y, a, v, yk = Y(20), gs = g.createLinearGradient(0, 0, 0, yk + 40); gs.addColorStop(0, rgb(F.o)); gs.addColorStop(1, rgb(F.u)); g.fillStyle = gs; g.fillRect(0, 0, B, Hh);
        var nacht = Math.max(0, 1 - F.tag * 3.2) * (1 - F.grau); if (nacht > .03) sterne.forEach(function (s) { g.fillStyle = "rgba(255,255,255," + (nacht * (.45 + .4 * Math.sin(t * 1.3 + s[3]))).toFixed(2) + ")"; g.beginPath(); g.arc(s[0] * B, s[1] * Hh, s[2], 0, 7); g.fill(); });
        if (S.mh > 0 && S.maz > 80 && S.maz < 280) { x = X(S.maz); y = H(S.mh, S.maz); a = (1 - F.tag * .75) * (1 - F.grau * .85); g.globalAlpha = a; gs = g.createRadialGradient(x, y, 8, x, y, 70); gs.addColorStop(0, "rgba(220,232,255,.35)"); gs.addColorStop(1, "rgba(220,232,255,0)"); g.fillStyle = gs; g.fillRect(x - 70, y - 70, 140, 140); g.fillStyle = "#eef3ff"; g.beginPath(); var p = S.phase, sg = p < .5 ? 1 : -1, k = Math.cos(p * 2 * Math.PI); for (i = 0; i <= 60; i++) { var w = (i <= 30 ? i / 30 - .5 : 1.5 - i / 30) * Math.PI; g.lineTo(x + sg * 15 * (i <= 30 ? 1 : k) * Math.cos(w), y + 15 * Math.sin(w)); } g.fill(); g.globalAlpha = 1; }
        var frei = S.h + .267 > kammHaus(S.az);
        if (S.h > -4) { x = X(S.az); y = H(S.h, S.az); a = 1 - F.grau * .82; gs = g.createRadialGradient(x, y, 4, x, y, 190); gs.addColorStop(0, "rgba(255,236,170," + .85 * a + ")"); gs.addColorStop(.25, "rgba(255,214,130," + .34 * a + ")"); gs.addColorStop(1, "rgba(255,205,120,0)"); g.fillStyle = gs; g.fillRect(0, 0, B, Hh); if (F.grau < .75 && frei) { g.fillStyle = "rgba(255,246,214," + a + ")"; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); } }
        var anz = Math.round(wolken.length * Math.min(1, S.w * 1.1)), hell = misch([62, 74, 100], [255, 255, 255], F.tag * (1 - F.grau * .35)); wolken.slice(0, anz).forEach(function (w, j) { var b = 190 * w[2], px = ((w[0] + t * .0035 * (j % 3 + 1)) % 1.35 - .25) * B, py = w[1] * Hh; for (var q = 0; q < 5; q++) { var r = b * (.24 + .1 * Math.sin(q * 2.1 + j)), cx = px + q * b * .2, cy = py + Math.sin(q * 1.7 + j) * b * .05; gs = g.createRadialGradient(cx, cy, 0, cx, cy, r); gs.addColorStop(0, rgb(hell, .34 * w[3] + .1)); gs.addColorStop(1, rgb(hell, 0)); g.fillStyle = gs; g.fillRect(cx - r, cy - r, r * 2, r * 2); } });
        if (S.bahn && S.h > -.5) bahn(.55); ort(frei);
        if (S.n === "schnee") { g.fillStyle = "rgba(255,255,255,.85)"; teil.forEach(function (s) { y = (s[1] + t * .055 * s[2]) % 1; x = ((s[0] + Math.sin(t * .7 + s[3]) * .012 + y * .05) % 1.1) * B; g.beginPath(); g.arc(x, y * Hh, 1.1 + s[2] * 1.3, 0, 7); g.fill(); }); }
        else if (S.n) { g.strokeStyle = "rgba(205,226,255,.4)"; g.lineWidth = 1.2; g.beginPath(); teil.forEach(function (s) { y = (s[1] + t * 1.15 * s[2]) % 1; x = ((s[0] - y * .18 + 1) % 1.1) * B; g.moveTo(x, y * Hh); g.lineTo(x - 3, y * Hh + 15 * s[2]); }); g.stroke(); if (S.n === "blitz" && t % 7 < .12) { g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, 0, B, Hh); } }
        /* unten weich in die Seite übergehen */ g.globalCompositeOperation = "destination-out"; gs = g.createLinearGradient(0, Hh - 124, 0, Hh - 67); gs.addColorStop(0, "rgba(0,0,0,0)"); gs.addColorStop(1, "rgba(0,0,0,1)"); g.fillStyle = gs; g.fillRect(0, Hh - 124, B, 124); g.globalCompositeOperation = "source-over";
    }
    function ort(frei) {
        var x, y, k = B / G, weg = new Path2D(); weg.moveTo(-4, Hh); for (x = -2; x <= B + 2; x += 1.5) weg.lineTo(x, Y(kamm(M + (x - B / 2) / k))); weg.lineTo(B + 4, Hh); weg.closePath();
        if (L) { faerben(); g.imageSmoothingQuality = "high"; g.drawImage(bild.c, X(bild.a), Y(L.e1), bild.c.width / L.p * k, L.ho / L.p * k); }
        else { var v = misch([17, 25, 44], [66, 94, 104], F.tag); y = g.createLinearGradient(0, Y(22), 0, Y(-4)); y.addColorStop(0, rgb(misch(v, F.u, .45))); y.addColorStop(1, rgb(v)); g.fillStyle = y; g.fill(weg); }
        /* Sonnenbahn und Sonne hinter dem Berg, wie auf der Sonnenkarte am Fernseher */
        if (S.bahn && S.h > -.5 && !frei) { g.save(); g.clip(weg); bahn(.5); x = X(S.az); y = H(S.h, S.az); g.fillStyle = "rgba(255,194,77,.6)"; g.strokeStyle = "rgba(255,226,160,.95)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.stroke(); g.restore(); }
        if (L) { g.font = "600 11px Inter,-apple-system,sans-serif"; g.textAlign = "center"; L.gipfel.forEach(function (q) { x = X(q[1]); y = Y(kamm(q[1])); if (x < 46 || x > B - 46) return; g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y - 10); g.stroke(); g.fillStyle = "rgba(255,255,255,.88)"; g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 4; g.fillText(q[0], x, y - 15); g.shadowBlur = 0; }); }
    }
    function bahn(o) { g.strokeStyle = "rgba(255,255,255," + o + ")"; g.lineWidth = 2; g.lineCap = "round"; g.setLineDash([.1, 7]); g.beginPath(); S.bahn.forEach(function (q, i) { g[i ? "lineTo" : "moveTo"](X(q[0]), H(q[1], q[0])); }); g.stroke(); g.setLineDash([]); }
    global.Himmel = { start: start, setze: setze, land: land };
})(window);
