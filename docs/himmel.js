/* Der Himmel über der Seite: Sonne und Mond stehen dort, wo sie wirklich stehen, davor das Gelände (Blick nach Süden). Das Geländebild liegt verschlüsselt in blick.bin, der Schlüssel entsteht aus dem persönlichen Link. */
(function (global) {
    "use strict";
    var c, g, B, Hh = 560, S = null, lauf = 0, letzt = 0, teil = [], wolken = [], sterne = [], ruhig = global.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, R = Math.PI / 180, sd = 7, L = null, M = 172, G = 68, bild = null, schl = "";
    function rnd() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
    function misch(a, b, k) { k = Math.max(0, Math.min(1, k)); return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
    function rgb(a, o) { return "rgba(" + a.map(Math.round).join() + "," + (o === undefined ? 1 : o) + ")"; }
    /* Richtung und Höhe → Bildpunkt, beides im selben Maßstab; M ist die Bildmitte, G die Breite in Grad */
    function X(az) { return (az - M) / G * B + B / 2; } function Y(h) { return Hh - 106 - h * B / G; }
    /* über dem Kamm wird die Höhe gestaucht, damit auch die Sommersonne unter der Überschrift Platz hat */
    function H(h) { return Y(h > 27 ? 27 + (h - 27) * .33 : h); }
    function kamm(az) { if (L) { var q = (az - L.a0) * 5, n = Math.max(0, Math.min(L.kamm.length - 2, Math.floor(q))), k = Math.max(0, Math.min(1, q - n)); return L.kamm[n] * (1 - k) + L.kamm[n + 1] * k; } var j = Math.floor(az / 5), p = az / 5 - j; return S.berg[(j + 72) % 72] * (1 - p) + S.berg[(j + 73) % 72] * p; }
    /* Geländebild holen und entschlüsseln: 12 Byte Anfang, dann AES-GCM; darin 4 Byte Länge, Angaben, WebP mit sechs Ebenen (Licht von Osten, Licht von Westen, Meereshöhe, Wald, Entfernung, Schneehalt) */
    function land(wort) {
        if (L || !global.crypto || !crypto.subtle) return; var b;
        fetch("blick.bin").then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (x) { b = x; return crypto.subtle.digest("SHA-256", new TextEncoder().encode("blick " + wort)); })
            .then(function (k) { return crypto.subtle.importKey("raw", k, "AES-GCM", false, ["decrypt"]); }).then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12)); })
            .then(function (d) { var n = new DataView(d).getUint32(0), l = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 4, n))), i = new Image(); i.onload = function () { var q = document.createElement("canvas"), z; q.width = i.width; q.height = i.height; z = q.getContext("2d"); z.drawImage(i, 0, 0); l.b = i.width; l.h = i.height / 6; l.d = z.getImageData(0, 0, i.width, i.height).data; URL.revokeObjectURL(i.src); L = l; schl = ""; groesse(); los(); }; i.src = URL.createObjectURL(new Blob([new Uint8Array(d, 4 + n)], { type: "image/webp" })); }).catch(function () { });
    }
    /* Gelände einfärben: Wald, Almen, Fels, Schnee ab der Schneegrenze, Dunst nach Entfernung */
    function faerben(F) {
        var key = [Math.round(S.h), Math.round(S.az / 4), Math.round(S.w * 8), S.n, S.grenze, M].join(); if (key === schl) return; schl = key;
        var b = L.b, h = L.h, N = b * h, d = L.d, c2 = document.createElement("canvas"), z, im, p, i, t = F.tag, ow = Math.max(0, Math.min(1, (S.az - 110) / 140)); c2.width = b; c2.height = h; z = c2.getContext("2d"); im = z.createImageData(b, h); p = im.data;
        var dunst = F.u, warm = Math.max(0, 1 - Math.abs(S.h - 2) / 7) * (1 - F.grau), lf = misch([255, 255, 255], [255, 206, 160], warm * .7), nf = [.16, .22, .40], gr = S.grenze, winter = gr < 1300, x0 = Math.max(0, Math.floor((M - G / 2 - L.a0) * L.p) - 2), x1 = Math.min(b, x0 + G * L.p + 6), x, y;
        for (y = 0; y < h; y++) for (x = x0; x < x1; x++) {
            i = y * b + x; var so = d[i * 4] / 255, sw = d[(i + N) * 4] / 255, m = 500 + d[(i + 2 * N) * 4] / 255 * 2500, wa = d[(i + 3 * N) * 4] / 255, e = d[(i + 4 * N) * 4] / 255, ha = d[(i + 5 * N) * 4] / 255, s = so * (1 - ow) + sw * ow;
            /* Talwiese → Alm → brauner Fels */
            var al = Math.max(0, Math.min(1, (m - 900) / 500)), fe = Math.max(0, Math.min(1, (m - 1950 + (.5 - ha) * 700) / 420)) * al, R0 = 122 - 4 * al, G0 = 158 - 26 * al, B0 = 72 - 2 * al;
            if (winter) { R0 += (140 - R0) * .8; G0 += (134 - G0) * .8; B0 += (104 - B0) * .8; } R0 += (134 - R0) * fe; G0 += (118 - G0) * fe; B0 += (104 - B0) * fe; R0 += (44 - R0) * wa; G0 += (70 - G0) * wa; B0 += (48 - B0) * wa;
            var sn = Math.max(0, Math.min(1, (m - gr + (ha - .5) * 1100 * al) / 320)); sn = Math.max(sn * (1 - .95 * wa), S.n === "schnee" ? Math.max(0, Math.min(1, (m - gr) / 320)) * (.40 + .25 * s) : 0) * (m > 1500 ? .55 + .45 * Math.min(1, ha * 2) : 1); R0 += (238 - R0) * sn; G0 += (243 - G0) * sn; B0 += (250 - B0) * sn;
            var l = (.30 + .10 * F.grau + .12 * sn) + (1.25 - .45 * F.grau) * s, q = Math.min(.55, Math.max(0, e - .2) * .5 + (S.n ? .2 : 0)); l = l * (.24 + .76 * t);
            R0 *= l * (lf[0] / 255) * (t + (1 - t) * (.75 + nf[0])); G0 *= l * (lf[1] / 255) * (t + (1 - t) * (.9 + nf[1])); B0 *= l * (lf[2] / 255) * (t + (1 - t) * (1.05 + nf[2]));
            var o = i * 4; p[o] = R0 + (dunst[0] - R0) * q; p[o + 1] = G0 + (dunst[1] - G0) * q; p[o + 2] = B0 + (dunst[2] - B0) * q; p[o + 3] = 255;
        }
        z.putImageData(im, 0, 0); bild = c2; i = ((h - 2) * b + Math.round((x0 + x1) / 2)) * 4; L.grund = [p[i], p[i + 1], p[i + 2]];
    }
    function start(el) { c = el; g = c.getContext("2d"); sd = 7; for (var i = 0; i < 90; i++) sterne.push([rnd(), rnd() * .62, .5 + rnd() * 1.1, rnd() * 6]); for (i = 0; i < 9; i++) wolken.push([rnd(), .1 + rnd() * .38, .7 + rnd() * .9, .25 + rnd() * .5]); addEventListener("resize", groesse); document.addEventListener("visibilitychange", los); addEventListener("scroll", los, { passive: true }); }
    function groesse() { if (!c || !S) return; var d = Math.min(2, global.devicePixelRatio || 1); B = c.clientWidth; c.width = B * d; c.height = Hh * d; g.setTransform(d, 0, 0, d, 0, 0); mal(0); }
    /* s: { h Sonnenhöhe, az, mh, maz, phase, w Bewölkung 0..1, n "schnee"|"regen"|"blitz"|"", T, berg } */
    function setze(s) { S = s; M = Math.max(132, Math.min(212, S.h > -4 ? S.az : S.mh > 0 && S.maz > 90 && S.maz < 250 ? S.maz : 172)); if (!S.berg || S.berg.length !== 72) { S.berg = []; for (var i = 0; i < 72; i++) S.berg.push(9); } var n = s.n ? s.n === "schnee" ? 90 : 110 : 0; teil = []; for (i = 0; i < n; i++) teil.push([rnd() * 1.1, rnd(), .5 + rnd() * .8, rnd() * 6]); groesse(); los(); }
    function los() { var an = S && !document.hidden && scrollY < Hh && !ruhig; if (an && !lauf) { letzt = 0; lauf = requestAnimationFrame(takt); } else if (!an && lauf) { cancelAnimationFrame(lauf); lauf = 0; } }
    function takt(t) { lauf = requestAnimationFrame(takt); if (t - letzt < 32) return; letzt = t; if (scrollY >= Hh) { los(); return; } mal(t / 1000); }
    function farben() {
        var h = S.h, grau = S.n ? .85 : Math.max(0, (S.w - .45) / .55) * .8, tag = (h + 6) / 16, o = misch([11, 18, 38], [44, 110, 190], tag), u = misch([34, 46, 78], [150, 196, 232], tag), rot = Math.max(0, 1 - Math.abs(h - 1) / 8) * (1 - grau * .8);
        o = misch(o, misch([20, 26, 40], [92, 112, 136], tag), grau); u = misch(misch(u, misch([38, 46, 64], [158, 172, 188], tag), grau), [250, 160, 96], rot * .75); return { o: o, u: u, tag: Math.max(0, Math.min(1, tag)), grau: grau };
    }
    function mal(t) {
        var F = farben(), i, x, y, a, gr = g.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, rgb(F.o)); gr.addColorStop(.78, rgb(F.u)); gr.addColorStop(1, rgb(F.u)); g.fillStyle = gr; g.fillRect(0, 0, B, Hh);
        var nacht = Math.max(0, 1 - F.tag * 3.2) * (1 - F.grau); if (nacht > .03) sterne.forEach(function (s) { g.fillStyle = "rgba(255,255,255," + (nacht * (.45 + .4 * Math.sin(t * 1.3 + s[3]))).toFixed(2) + ")"; g.beginPath(); g.arc(s[0] * B, s[1] * Hh, s[2], 0, 7); g.fill(); });
        if (S.mh > 0 && S.maz > 80 && S.maz < 280) { x = X(S.maz); y = H(S.mh); a = (1 - F.tag * .75) * (1 - F.grau * .85); g.globalAlpha = a; gr = g.createRadialGradient(x, y, 8, x, y, 70); gr.addColorStop(0, "rgba(220,232,255,.35)"); gr.addColorStop(1, "rgba(220,232,255,0)"); g.fillStyle = gr; g.fillRect(x - 70, y - 70, 140, 140); g.fillStyle = "#eef3ff"; g.beginPath(); var p = S.phase, sg = p < .5 ? 1 : -1, k = Math.cos(p * 2 * Math.PI); for (i = 0; i <= 60; i++) { var w = (i <= 30 ? i / 30 - .5 : 1.5 - i / 30) * Math.PI; g.lineTo(x + sg * 15 * (i <= 30 ? 1 : k) * Math.cos(w), y + 15 * Math.sin(w)); } g.fill(); g.globalAlpha = 1; }
        if (S.h > -4 && S.h + .267 > kamm(S.az)) { x = X(S.az); y = H(S.h); a = 1 - F.grau * .82; gr = g.createRadialGradient(x, y, 4, x, y, 190); gr.addColorStop(0, "rgba(255,236,170," + .85 * a + ")"); gr.addColorStop(.25, "rgba(255,214,130," + .34 * a + ")"); gr.addColorStop(1, "rgba(255,205,120,0)"); g.fillStyle = gr; g.fillRect(0, 0, B, Hh); if (F.grau < .75) { g.fillStyle = "rgba(255,246,214," + a + ")"; g.beginPath(); g.arc(x, y, 21, 0, 7); g.fill(); } }
        var anz = Math.round(wolken.length * Math.min(1, S.w * 1.1)), hell = misch([62, 74, 100], [255, 255, 255], F.tag * (1 - F.grau * .35)); wolken.slice(0, anz).forEach(function (w, j) { var b = 190 * w[2], px = ((w[0] + t * .0035 * (j % 3 + 1)) % 1.35 - .25) * B, py = w[1] * Hh; for (var q = 0; q < 5; q++) { var r = b * (.24 + .1 * Math.sin(q * 2.1 + j)), cx = px + q * b * .2, cy = py + Math.sin(q * 1.7 + j) * b * .05; gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, rgb(hell, .34 * w[3] + .1)); gr.addColorStop(1, rgb(hell, 0)); g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2); } });
        if (S.bahn && S.h > -.5) bahn(.55); berge(F); var wind = .18;
        if (S.n === "schnee") { g.fillStyle = "rgba(255,255,255,.85)"; teil.forEach(function (s) { y = (s[1] + t * .055 * s[2]) % 1; x = ((s[0] + Math.sin(t * .7 + s[3]) * .012 + y * .05) % 1.1) * B; g.beginPath(); g.arc(x, y * Hh, 1.1 + s[2] * 1.3, 0, 7); g.fill(); }); }
        else if (S.n) { g.strokeStyle = "rgba(205,226,255,.4)"; g.lineWidth = 1.2; g.beginPath(); teil.forEach(function (s) { y = (s[1] + t * 1.15 * s[2]) % 1; x = ((s[0] - y * wind + 1) % 1.1) * B; g.moveTo(x, y * Hh); g.lineTo(x - 3, y * Hh + 15 * s[2]); }); g.stroke(); if (S.n === "blitz" && t % 7 < .12) { g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, 0, B, Hh); } }
        /* unten weich in die Seite übergehen */ g.globalCompositeOperation = "destination-out"; gr = g.createLinearGradient(0, Hh - 110, 0, Hh); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,1)"); g.fillStyle = gr; g.fillRect(0, Hh - 110, B, 110); g.globalCompositeOperation = "source-over";
    }
    function berge(F) {
        var x, y, k = B / G, weg = new Path2D(), sf = S.h + .267 > kamm(S.az), i; weg.moveTo(-4, Hh); for (x = -2; x <= B + 2; x++) weg.lineTo(x, Y(kamm(M + (x - B / 2) / k))); weg.lineTo(B + 4, Hh); weg.closePath();
        g.save();
        if (L) { faerben(F); g.fillStyle = rgb(L.grund); g.fill(weg); g.clip(weg); g.imageSmoothingQuality = "high"; g.drawImage(bild, X(L.a0), Y(L.e1), L.b / L.p * k, L.h / L.p * k); dorf(F, k); }
        else { var v = misch([17, 25, 44], [66, 94, 104], F.tag); y = g.createLinearGradient(0, Y(26), 0, Y(0)); y.addColorStop(0, rgb(misch(v, F.u, .45))); y.addColorStop(1, rgb(v)); g.fillStyle = y; g.fill(weg); g.clip(weg); }
        /* Sonnenbahn und Sonne hinter dem Berg, wie auf der Sonnenkarte am Fernseher */
        if (S.bahn && S.h > -.5) { bahn(.5); if (!sf) { x = X(S.az); y = Y(S.h); g.fillStyle = "rgba(255,194,77,.6)"; g.strokeStyle = "rgba(255,226,160,.95)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.stroke(); } }
        g.restore();
        if (L) { g.font = "600 11px Inter,-apple-system,sans-serif"; g.textAlign = "center"; L.gipfel.forEach(function (q) { x = X(q[1]); y = Y(kamm(q[1])); if (x < 46 || x > B - 46) return; g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y - 10); g.stroke(); g.fillStyle = "rgba(255,255,255,.88)"; g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 4; g.fillText(q[0], x, y - 15); g.shadowBlur = 0; }); }
    }
    /* Häuser und Obstbäume, von hinten nach vorn; im Winter mit weißen Dächern, in der Nacht mit Licht in den Fenstern */
    function dorf(F, k) {
        var weiss = S.grenze < 700, t = .2 + .8 * F.tag, dach = [[150, 84, 62], [120, 76, 62], [172, 96, 66], [92, 92, 98]], f = function (c, o) { return rgb([c[0] * t * (1 - .1 * (1 - F.tag)), c[1] * t, c[2] * Math.min(1, t * 1.15)], o); }, A = L.haus.concat(L.obst.map(function (q) { return q.concat(1); })).sort(function (a, b) { return b[4] - a[4]; });
        A.forEach(function (q, i) {
            var x = X(q[0]), y = Y(q[1]), w = q[2] * k; w = w > 7 ? 7 + (w - 7) * .3 : w; if (x < -20 || x > B + 20) return;
            if (q.length > 5) { w = Math.max(1.4, w * .36); g.fillStyle = f(q[3] ? [50, 78, 48] : [68, 98, 54]); g.beginPath(); g.ellipse(x, y - w * .9, w, w * 1.15, 0, 0, 7); g.fill(); return; }
            var h = w * .42, r = w * .30, d = weiss ? [226, 232, 240] : dach[q[3]], ha = w / 2; g.fillStyle = f([236, 232, 224]); g.fillRect(x - ha, y - h, w, h + 1); g.fillStyle = f([176, 176, 178]); g.fillRect(x + ha * .36, y - h, ha * .64, h + 1);
            g.fillStyle = f(d); g.beginPath(); g.moveTo(x - ha * 1.14, y - h + .5); g.lineTo(x - ha * .7, y - h - r); g.lineTo(x + ha * .7, y - h - r); g.lineTo(x + ha * 1.14, y - h + .5); g.fill();
            if (F.tag >= .5 && w > 11) { g.fillStyle = f([92, 78, 68]); var fb = w * .11, fi; for (fi = 0; fi < 3; fi++) g.fillRect(x - ha * .82 + fi * w * .2, y - h * .72, fb, fb * 1.1); }
            if (F.tag < .5 && i % 5 < 3) { g.fillStyle = "rgba(255,206,122," + (.95 * (1 - F.tag * 2)).toFixed(2) + ")"; var fw = Math.max(1, w * .13); g.fillRect(x - ha * .6, y - h * .72, fw, fw); if (i % 2) g.fillRect(x - ha * .05, y - h * .72, fw, fw); }
        });
    }
    function bahn(o) { g.strokeStyle = "rgba(255,255,255," + o + ")"; g.lineWidth = 2; g.lineCap = "round"; g.setLineDash([.1, 7]); g.beginPath(); S.bahn.forEach(function (q, i) { g[i ? "lineTo" : "moveTo"](X(q[0]), H(q[1])); }); g.stroke(); g.setLineDash([]); }
    global.Himmel = { start: start, setze: setze, land: land };
})(window);
