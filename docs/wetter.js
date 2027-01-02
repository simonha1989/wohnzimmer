/* Wetterseite: Vorhersage aus mehreren Quellen. In den Alpen schlägt der mittlere Wert vieler Modelle jedes einzelne;
   für die nächsten drei Stunden gilt die Messung von GeoSphere (Radar, Stationen, Gelände). Fehlende Quellen werden übersprungen. */
(function (global) {
    "use strict";
    var H = 36e5, MOD = ["meteoswiss_icon_ch1", "meteoswiss_icon_ch2", "icon_d2", "meteofrance_arome_france", "ecmwf_ifs025"], TAG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
    function z(v) { return typeof v === "number" && isFinite(v); }
    function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length ? a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2 : null; }
    function versuch(f) { try { return f() || null; } catch (e) { return null; } }
    function tag0(t, k) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + k).getTime(); }
    function uhr(t) { var d = new Date(t); return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2); }
    function grad(v) { var r = Math.round(v); return (r < 0 ? "−" : "") + Math.abs(r) + "°"; }
    function de(v, n) { return v.toFixed(n).replace(".", ","); }
    function wann(t, heute) { var k = Math.round((tag0(t, 0) - tag0(heute, 0)) / 864e5); return k <= 0 ? "heute" : k === 1 ? "morgen" : TAG[new Date(t).getDay()]; }

    /* ---- Lernen am eigenen Außenfühler (Aqara) ----
       Alle paar Stunden merkt sich die App, was jede Quelle für die nächsten 30 Stunden sagt, und vergleicht es später mit der Messung.
       Je Quelle, getrennt nach Tag und Nacht: [Anzahl, mittlere Abweichung, mittlerer Fehler danach]; „x“ ist die eigene Vorhersage. */
    function zahlen(a) { return Array.isArray(a) && a.length === 3 && z(a[0]) && a[0] >= 0 && z(a[1]) && Math.abs(a[1]) < 20 && z(a[2]) && a[2] >= 0 && a[2] < 20; }
    /* Druck, Feuchte und Regen je Quelle: [Anzahl, mittlere Abweichung, mittlerer Fehler danach] */
    function zahl2(a) { return Array.isArray(a) && a.length === 3 && z(a[0]) && a[0] >= 0 && z(a[1]) && Math.abs(a[1]) < 100 && z(a[2]) && a[2] >= 0 && a[2] < 100; }
    function dazu(s, k, e, betrag) { var a = zahl2(s[k]) ? s[k] : s[k] = [0, 0, 0], g = Math.max(1 / (a[0] + 1), .025); a[1] += g * (e - a[1]); a[2] += g * ((betrag ? Math.abs(e) : Math.abs(e - a[1])) - a[2]); a[0] = Math.min(9999, a[0] + 1); }
    /* Wer bei Regen, Druck und Feuchte öfter recht hatte, zählt beim Regen mehr: zwischen halb und doppelt so viel */
    function regenGewicht(L) {
        var g = {}, k; [["r", 30, 1], ["p", 24, .5], ["f", 24, .35]].forEach(function (a) { var b = [], m; for (k in L) if (k !== "x" && zahl2(L[k][a[0]]) && L[k][a[0]][0] >= a[1]) b.push(L[k][a[0]][2]); if (b.length < 3) return; m = Math.max(.04, med(b)); for (k in L) if (k !== "x" && zahl2(L[k][a[0]]) && L[k][a[0]][0] >= a[1]) g[k] = (g[k] || 1) * Math.pow(Math.max(.4, Math.min(2.5, (m + .5 * m) / (L[k][a[0]][2] + .5 * m))), a[2]); });
        for (k in g) g[k] = Math.max(.5, Math.min(2, g[k])); return g;
    }
    /* Feuchtkugel nach Stull: So kalt wird die Luft, wenn es hineinregnet oder schneit */
    function feuchtkugel(T, F) { return T * Math.atan(.151977 * Math.sqrt(F + 8.313659)) + Math.atan(T + F) - Math.atan(F - 1.676331) + .00391838 * Math.pow(F, 1.5) * Math.atan(.023101 * F) - 4.686035; }
    function taupunkt(T, F) { var a = Math.log(F / 100) + 17.62 * T / (243.12 + T); return 243.12 * a / (17.62 - a); }
    /* Wie sich der eigene Luftdruck in den letzten drei Stunden geändert hat, in hPa; null ohne Messung */
    function druck(d, o) { var a = (Array.isArray(d.draussen) ? d.draussen : []).filter(function (x) { return Array.isArray(x) && z(x[0]) && z(x[3]) && x[3] > 700 && x[3] < 1100 && x[0] <= o.jetzt + 6e4; }), n = a[a.length - 1], v = null; if (!n || o.jetzt - n[0] > 27e5) return null; a.forEach(function (x) { var h = (n[0] - x[0]) / H; if (h >= 2 && h <= 4 && (!v || Math.abs(h - 3) < Math.abs((n[0] - v[0]) / H - 3))) v = x; }); return v ? (n[3] - v[3]) * 3 / ((n[0] - v[0]) / H) : null; }
    /* Kaltluft ist gerade durchgezogen: Temperatur fällt rasch, Druck springt hinauf */
    function front(d, o) { var a = (Array.isArray(d.draussen) ? d.draussen : []).filter(function (x) { return Array.isArray(x) && z(x[0]) && z(x[1]) && z(x[3]) && o.jetzt - x[0] < 72e5 && x[0] <= o.jetzt + 6e4; }), n = a[a.length - 1], r = null; if (!n || o.jetzt - n[0] > 27e5) return null; a.forEach(function (x) { if (x !== n && n[0] - x[0] <= 54e5 && x[1] - n[1] >= 5 && n[3] - x[3] >= 1 && gilt(x[0], o) && (!r || x[1] > r[0])) r = [x[1], n[1], x[0]]; }); return r; }
    function stand(d) { var l = d.wlern, r = { s: {}, v: [], bis: 0, ab: 0 }, k; if (!l || typeof l !== "object") return r; for (k in l.s || {}) { var q = l.s[k]; if (q && zahlen(q.t) && zahlen(q.n)) { r.s[k] = { t: q.t.slice(), n: q.n.slice() }; ["p", "f", "r"].forEach(function (y) { if (zahl2(q[y])) r.s[k][y] = q[y].slice(); }); } } if (z(l.rb)) r.rb = l.rb; if (Array.isArray(l.v)) r.v = l.v.filter(function (x) { return x && z(x.t) && x.q && typeof x.q === "object"; }); if (z(l.bis)) r.bis = l.bis; if (z(l.ab)) r.ab = l.ab; return r; }
    /* Von April bis September scheint in der Früh die Sonne auf den Fühler: bis 11 Uhr gilt er dann nicht */
    function gilt(t, o) { var x = new Date(t), m = x.getMonth(); return !(m > 2 && m < 9 && x.getHours() < 11 && o.stand(t) > -1); }
    function messung(d, o) { var a = Array.isArray(d.draussen) ? d.draussen : [], i, x; for (i = a.length - 1; i >= 0; i--) { x = a[i]; if (Array.isArray(x) && z(x[0]) && z(x[1]) && x[0] <= o.jetzt + 6e4) return o.jetzt - x[0] < 27e5 && gilt(x[0], o) ? x : null; } return null; }
    /* Ab 1° liefert Aqara nur ganze, abgeschnittene Grade: 1° heißt irgendwo zwischen 1,0 und 1,9. Darunter kommen Nachkommastellen. */
    function ganz(v) { return v >= 1 && v === Math.floor(v); }
    function echt(v) { return ganz(v) ? v + .5 : v; }
    function hell(t, o) { return o.stand(t) > 3 ? "t" : "n"; }
    function zwischen(a, q) { var i = Math.floor(q); return z(a[i]) && z(a[i + 1]) ? a[i] * (1 - q + i) + a[i + 1] * (q - i) : null; }
    function gewMed(a) { a.sort(function (x, y) { return x[0] - y[0]; }); var g = 0, u = 0, i; a.forEach(function (x) { g += x[1]; }); for (i = 0; i < a.length; i++) { u += a[i][1]; if (u > g / 2) return a[i][0]; if (u === g / 2 && i + 1 < a.length) return (a[i][0] + a[i + 1][0]) / 2; } return a.length ? a[a.length - 1][0] : null; }
    /* Neue Messungen auswerten und die heutige Vorhersage dazulegen; gibt den neuen Lernstand zurück */
    function lerne(d, W, o) {
        if (!W || !Array.isArray(d.draussen) || !d.draussen.length) return null; var L = stand(d), J = o.jetzt, letzt = L.bis;
        L.v = L.v.filter(function (x) { return x.t <= J && J - x.t < 36 * H; });
        d.draussen.forEach(function (m) {
            if (!Array.isArray(m) || !z(m[0]) || !z(m[1])) return; m = [m[0], echt(m[1]), m[2], m[3]]; if (m[0] > J || m[0] - letzt < 3e6) return; var F = null; L.v.forEach(function (x) { var l = (m[0] - x.t) / H; if (l >= 6 && l <= 29.9 && (!F || Math.abs(l - 18) < Math.abs((m[0] - F.t) / H - 18))) F = x; }); if (!F) return; letzt = m[0]; [["p", 3, 700, 1100], ["f", 2, 1, 101]].forEach(function (a) { var w = m[a[1]], V = F[a[0]], k, u; if (!z(w) || w < a[2] || w > a[3] || !V || typeof V !== "object" || a[0] === "f" && !gilt(m[0], o)) return; for (k in V) if (Array.isArray(V[k]) && (u = zwischen(V[k], (m[0] - F.t) / H)) !== null) { var s = L.s[k] = L.s[k] || { t: [0, 0, 0], n: [0, 0, 0] }; dazu(s, a[0], Math.max(-99, Math.min(99, u - w))); } }); if (!gilt(m[0], o)) return;
            var q = (m[0] - F.t) / H, f = {}, k, alle = []; for (k in F.q) if (Array.isArray(F.q[k])) { var v = zwischen(F.q[k], q); if (v !== null) { f[k] = v; if (k !== "x") alle.push(v); } } if (!alle.length) return; var mm = med(alle); if (Math.abs(m[1] - mm) > (o.stand(m[0]) > 0 && m[1] > mm ? 6 : 12)) return;
            var art = hell(m[0], o); for (k in f) { var s = L.s[k] = L.s[k] || { t: [0, 0, 0], n: [0, 0, 0] }, a = s[art], e = f[k] - m[1], g = Math.max(1 / (a[0] + 1), .025); a[1] += g * (e - a[1]); a[2] += g * ((k === "x" ? Math.abs(e) : Math.abs(e - a[1])) - a[2]); a[0] = Math.min(9999, a[0] + 1); if (!L.ab) L.ab = m[0]; }
        }); L.bis = letzt;
        /* Regen: Was GeoSphere für jetzt misst, gegen das, was die Quellen gesagt haben: nass oder trocken? */
        var B = W.bald, R = null; if (B && B[0] && B[0].t - J < 12e5 && !(J - L.rb < 3e6)) { L.v.forEach(function (x) { var l = (J - x.t) / H; if (x.r && typeof x.r === "object" && l >= 6 && l <= 28 && (!R || Math.abs(l - 15) < Math.abs((J - R.t) / H - 15))) R = x; }); if (R) { L.rb = J; var nass = B[0].n + (B[1] ? B[1].n : 0) >= .1, ri = Math.ceil((J - R.t) / H); for (k in R.r) if (Array.isArray(R.r[k]) && z(R.r[k][ri])) dazu(L.s[k] = L.s[k] || { t: [0, 0, 0], n: [0, 0, 0] }, "r", R.r[k][ri] >= .1 === nass ? 0 : 1, true); } }
        var k, n = L.v[L.v.length - 1]; if (!n || J - n.t >= 6 * H) { var v = { t: W.h0, q: {}, p: {}, f: {}, r: {} }, i, k; for (k in W.M) { [["p", "P", 700, 1100], ["f", "F", 1, 101], ["r", "n", 0, 200]].forEach(function (a) { var u = [], y; for (i = 0; i <= 30; i++) { y = W.M[k][W.h0 + i * H]; y = y ? y[a[1]] : null; u.push(z(y) && y >= a[2] && y < a[3] ? Math.round(y * 10) / 10 : null); } if (u.filter(z).length > 20) v[a[0]][k] = u; }); var r = []; for (i = 0; i <= 30; i++) { var y = W.M[k][W.h0 + i * H]; r.push(y && z(y.T) ? Math.round(y.T * 10) / 10 : null); } if (r.filter(z).length > 20) v.q[k] = r; } r = []; for (i = 0; i <= 30; i++) { y = W.std[i]; r.push(y && y.t === W.h0 + i * H ? Math.round(y.T * 10) / 10 : null); } v.q.x = r; L.v.push(v); }
        L.v = L.v.slice(-6); var z1 = function (a) { return [a[0], Math.round(a[1] * 1e3) / 1e3, Math.round(a[2] * 1e3) / 1e3]; }; for (k in L.s) { var q = L.s[k], e1 = { t: z1(q.t), n: z1(q.n) }; if (q.p) e1.p = z1(q.p); if (q.f) e1.f = z1(q.f); if (q.r) e1.r = z1(q.r); L.s[k] = e1; } return L;
    }
    /* Ein ruhiger Satz dazu, wie gut es zuletzt war */
    function guete(d, o) { var L = stand(d), x = L.s.x, n = x ? x.t[0] + x.n[0] : 0; if (!Array.isArray(d.draussen) || !d.draussen.length) return ""; if (n < 40 || o.jetzt - L.ab < 4 * 864e5) return "Lernt gerade an eurem Außenfühler."; var e = (x.t[0] * x.t[2] + x.n[0] * x.n[2]) / n; return "Temperatur für den nächsten Tag: zuletzt im Schnitt " + de(Math.max(.1, e), 1) + "° neben eurem Außenfühler."; }
    function rechne(d, o) {
        var Q = global.WZAusblick.lesen(d), M = {}, k, i, S = [], jetzt = o.jetzt, h0 = Math.floor(jetzt / H) * H;
        versuch(function () { var h = d.modelle.hourly; MOD.forEach(function (m) { var r = {}, n = 0; h.time.forEach(function (t, i) { var T = h["temperature_2m_" + m], p = h["precipitation_" + m], w = h["cloud_cover_" + m], b = h["wind_gusts_10m_" + m], ld = h["surface_pressure_" + m], rf = h["relative_humidity_2m_" + m], x = { P: ld && ld[i], F: rf && rf[i], T: T && T[i], n: p && p[i], w: w && z(w[i]) ? w[i] / 100 : null, b: b && b[i] }; if (z(t) && (z(x.T) || z(x.n))) { r[t * 1000] = x; n++; } }); if (n) M[m] = r; }); });
        ["om", "dwd", "met"].forEach(function (q) { if (Q[q]) M[q] = Q[q]; }); var namen = Object.keys(M); if (!namen.length) return null;
        /* Die nächsten drei Stunden in Viertelstunden */
        var B = versuch(function () { var r = d.bald.features[0].properties.parameters, a = []; d.bald.timestamps.forEach(function (t, i) { t = Date.parse(t); if (z(t) && z(r.rr.data[i]) && t > jetzt - 6e5) a.push({ t: t, n: Math.max(0, r.rr.data[i]), T: z(r.t2m.data[i]) ? r.t2m.data[i] : null }); }); return a.length >= 4 ? a : null; });
        var LS = stand(d).s, RG = regenGewicht(LS), mess = messung(d, o); if (mess && B && z(B[0].T) && Math.abs(mess[1] - B[0].T) > 6) mess = null;
        /* Gelernte Abweichung abziehen; wer öfter recht hatte, zählt mehr. Erst wenn mindestens zwei Quellen oft genug verglichen sind */
        function temp(P, t) { var art = hell(t, o), K = P.filter(function (p) { var s = LS[p[0]]; return s && s[art][0] >= 24; }); if (K.length < 2) return null; var g = 0, A = K.map(function (p) { var s = LS[p[0]][art], w = 1 / Math.pow(.4 + s[2], 2); g += w; return [p[1] - Math.max(-3, Math.min(3, s[1] * s[0] / (s[0] + 24))), w]; }); return gewMed(A); }
        function wert(t) { var P = [], T = [], n = [], w = [], b = [], grob = [], c = 0, x, sf = Q.geo && Q.geo[t] && Q.geo[t].s; namen.forEach(function (q) { x = M[q][t]; if (!x) return; if (z(x.T) && x.T > -60 && x.T < 55) { P.push([q, x.T]); (q === "ecmwf_ifs025" ? grob : T).push(x.T); } if (z(x.n) && x.n >= 0 && x.n < 150) n.push([x.n, RG[q] || 1]); if (z(x.w)) w.push(Math.max(0, Math.min(1, x.w))); if (z(x.b) && x.b < 300) b.push(x.b); if (z(x.c)) c = x.c; }); if (T.length < 2) T = T.concat(grob); var g = temp(P, t); return { T: g === null ? med(T) : g, p: n.length ? n.reduce(function (s, v) { return s + (v[0] >= .1 ? v[1] : 0); }, 0) / n.reduce(function (s, v) { return s + v[1]; }, 0) : null, n: gewMed(n), w: med(w), b: med(b), c: c, sf: z(sf) ? sf : 0, m: n.length }; }
        var T0 = mess ? ganz(mess[1]) && B && z(B[0].T) ? Math.max(mess[1], Math.min(mess[1] + .9, B[0].T)) : echt(mess[1]) : B && z(B[0].T) ? B[0].T : null, ab = 0; if (T0 !== null) { var w0 = wert(h0), w1 = wert(h0 + H), q0 = (jetzt - h0) / H; if (z(w0.T) && z(w1.T)) ab = T0 - (w0.T * (1 - q0) + w1.T * q0); if (Math.abs(ab) > 12) ab = 0; }
        /* Trockene Luft kühlt sich ab, sobald es hineinregnet: Dann schneit es auch bei zwei, drei Grad. Gilt mit der eigenen Messung für die nächsten Stunden */
        var mf = mess && z(mess[2]) && mess[2] > 5 && mess[2] <= 100 && T0 !== null ? Math.max(0, T0 - feuchtkugel(T0, mess[2])) : null;
        for (k = 0; k < 8 * 24; k++) {
            var t = h0 + k * H, a = wert(t), b = wert(t + H); if (a.T === null) { if (k && k < 30) continue; if (!k) continue; continue; }
            var x = { t: t, T: a.T + ab * Math.exp(-k / 4), n: b.n, p: b.p, w: a.w === null ? b.w : a.w, b: a.b, c: b.c, tag: o.stand(t + H / 2) > -1 }; if (k === 0 && T0 !== null) x.T = T0;
            if (B && k < 3) { var s = B.filter(function (y) { return y.t > t && y.t <= t + H; }); if (s.length >= 3 || !k && s.length) { x.n = s.reduce(function (u, y) { return u + y.n; }, 0); x.p = x.n >= .1 ? Math.max(.8, x.p || 0) : Math.min(.2, x.p || 0); } }
            if (x.n === null) { x.n = 0; x.p = 0; } x.s = x.n > 0 && (mf !== null && k < 7 ? x.T - mf * (1 - k / 9) < .6 : x.T < 1 || b.sf > .1 && x.T < 2);
            x.i = x.c >= 95 && x.p >= .3 ? "blitz" : x.p >= .5 && x.n >= .1 ? x.s ? "schnee" : "regen" : (x.c === 45 || x.c === 48) && x.w > .8 ? "nebel" : x.w === null || x.w > .75 ? "wolke" : x.w > .3 ? x.tag ? "heiter" : "mondwolke" : x.tag ? "sonne" : "mond"; S.push(x);
        }
        if (S.length < 6) return null; var T = [];
        for (k = 0; k < 8; k++) {
            var von = tag0(o.heute, k), bis = tag0(o.heute, k + 1), A = [], tx = [], re = 0, sn = 0, p = 0, wo = [], bl = 0, bo = 0, ne = 0; for (t = von; t < bis; t += H) { a = wert(t); if (z(a.T)) tx.push(a.T); } for (i = 0; i < S.length; i++) if (S[i].t >= von && S[i].t < bis) { A.push(S[i]); tx.push(S[i].T); }
            if (!A.length || A.length < 18 && k > 0 || tx.length < 4) continue; A.forEach(function (x) { if (x.s) sn += x.n; else re += x.n; p = Math.max(p, x.p || 0); bo = Math.max(bo, x.b || 0); var h = new Date(x.t).getHours(); if (h >= 8 && h < 18 || k === 0 && A.length < 8) { if (x.w !== null) wo.push(x.w); if (x.i === "blitz") bl = 1; if (x.i === "nebel") ne++; } });
            /* Wie viele Quellen sehen an diesem Tag überhaupt Niederschlag? */ var ja = 0, alle = 0; namen.forEach(function (q) { var u = 0, m = 0; for (var y = von + H; y <= bis; y += H) if (M[q][y] && z(M[q][y].n)) { u += Math.max(0, M[q][y].n); m++; } if (m >= 18 || k === 0 && m >= 4) { alle++; if (u >= .5) ja++; } }); if (alle >= 2 && (k || A.length > 8)) p = ja / alle; /* Sind sich alle einig, ist es trotzdem nicht sicher, schon gar nicht in ein paar Tagen */ p = Math.min(p, k > 3 ? .8 : k > 1 ? .9 : 1); if (re + sn < .3) p = Math.min(p, .3); var w = wo.length ? wo.reduce(function (a, b) { return a + b; }, 0) / wo.length : .6; T.push({ t: von, lo: Math.min.apply(0, tx), hi: Math.max.apply(0, tx), re: re, sn: sn, p: p, b: bo, i: bl ? "blitz" : p >= .5 && re + sn >= .6 ? sn > re ? "schnee" : "regen" : ne > 4 ? "nebel" : w < .3 ? "sonne" : w < .75 ? "heiter" : "wolke" });
        }
        return { h0: h0, M: M, std: S, tage: T, bald: B, quellen: namen, jetzt: S[0] };
    }
    /* Die Antwort in einem Satz: Was kommt vom Himmel, und wann? */
    function satz(W, o) {
        var B = W.bald, S = W.std, i, art = function (s) { return s ? "Schnee" : "Regen"; }, jetztNass = B ? B[0].n >= .1 : S[0].p >= .6 && S[0].n >= .2, a = null, e = null, s = S[0].s || S[0].T < 1, kopf;
        if (jetztNass) { if (B) for (i = 1; i < B.length; i++) if (B[i].n < .05 && (i === B.length - 1 || B[i + 1].n < .05)) { e = B[i - 1].t; break; } if (!e) for (i = B ? 3 : 1; i < S.length && i < 30; i++) if (!(S[i].p >= .5 && S[i].n >= .1)) { e = S[i].t; break; } kopf = (s ? "Es schneit" : "Es regnet") + (e ? " bis etwa " + (e - o.jetzt > 20 * H ? wann(e, o.heute) : uhr(e)) + (e - o.jetzt > 20 * H ? "" : " Uhr") : " noch länger"); }
        else { if (B) for (i = 0; i < B.length; i++) if (B[i].n >= .1) { a = B[i].t; s = S[Math.max(0, Math.min(3, S.length - 1, Math.floor((B[i].t - S[0].t - 1) / H)))]; s = s.n > 0 ? s.s : z(B[i].T) ? B[i].T < 1 : S[0].s; break; } if (!a) for (i = B ? 2 : 0; i < S.length && i < 20; i++) if (S[i].p >= .5 && S[i].n >= .1) { a = S[i].t; s = S[i].s; break; }
            if (a) { var m = tag0(a, 0) !== tag0(o.heute, 0); kopf = art(s) + " ab " + (m ? "morgen " : "etwa ") + uhr(a) + " Uhr"; } else { var n = W.tage.slice(1).filter(function (x) { return x.p >= .5 && x.re + x.sn >= .6; })[0]; kopf = n ? "Trocken bis " + wann(n.t, o.heute) : "Die Woche bleibt trocken"; } }
        var h = W.tage[0], m1 = W.tage[1], spaet = new Date(o.jetzt).getHours() >= 15; return [kopf, "Jetzt " + grad(S[0].T) + (h && tag0(h.t, 0) === tag0(o.heute, 0) ? spaet ? ", in der Nacht " + grad(Math.min.apply(0, S.slice(0, 14).map(function (x) { return x.T; }))) : ", heute bis " + grad(h.hi) : "") + (m1 ? ". Morgen bis " + grad(m1.hi) + "." : ".")];
    }
    /* Farbe einer Temperatur, wie man sie gewohnt ist: blau kalt, grün mild, orange heiß */
    var FT = [[-20, 90, 110, 235], [-8, 92, 160, 255], [2, 100, 210, 255], [10, 80, 210, 170], [17, 150, 215, 90], [24, 255, 204, 50], [30, 255, 150, 40], [37, 255, 80, 60]];
    function farbe(v) { var i = 0; v = Math.max(-20, Math.min(36.9, v)); while (v > FT[i + 1][0]) i++; var a = FT[i], b = FT[i + 1], q = (v - a[0]) / (b[0] - a[0]); return "rgb(" + [1, 2, 3].map(function (k) { return Math.round(a[k] + (b[k] - a[k]) * q); }).join() + ")"; }
    function bild(i) { return '<svg class="wzwt__i" viewBox="0 0 60 60">' + global.WZAusblick.I[i] + "</svg>"; }
    function proz(p) { return p >= .25 ? "<em>" + Math.round(Math.min(1, p) * 10) * 10 + " %</em>" : "<em></em>"; }
    function liste(W, o, n) {
        var T = W.tage.slice(0, n), lo = Math.min.apply(0, T.map(function (x) { return x.lo; })), hi = Math.max.apply(0, T.map(function (x) { return x.hi; })), sp = Math.max(4, hi - lo); return T.map(function (x, i) { var l = (x.lo - lo) / sp * 100, r = (x.hi - lo) / sp * 100, w = wann(x.t, o.heute), j = W.jetzt.T; return '<div class="wzwt__r"><b>' + w.charAt(0).toUpperCase() + w.slice(1) + "</b>" + bild(x.i) + proz(x.p) + "<i>" + grad(x.lo) + '</i><div class="wzwt__b"><u style="left:' + l.toFixed(1) + "%;width:" + Math.max(5, r - l).toFixed(1) + "%;background:linear-gradient(90deg," + farbe(x.lo) + "," + farbe(x.hi) + ')"></u>' + (i === 0 && w === "heute" ? '<s style="left:' + Math.max(0, Math.min(97, (j - lo) / sp * 100)).toFixed(1) + '%"></s>' : "") + "</div><i>" + grad(x.hi) + "</i></div>"; }).join("");
    }
    function kachel(t, g, s) { return '<div class="wzwt__k"><div class="wza__t">' + t + '</div><div class="wza__g">' + g + '</div><div class="wza__x">' + s + "</div></div>"; }
    /* Gewitter: Wettermodelle, dazu die eigene Messung: schwüle Luft und fallender Druck. Nur ein Hinweis, Warnungen kommen von GeoSphere. */
    function gewitter(W, d, o, dr) {
        var S = W.std.slice(0, 14), p = 0, wo = null, mx = 0, cw = null, h = versuch(function () { return d.om.hourly; }), m = messung(d, o), tp = m && z(m[2]) && m[2] > 5 && m[2] <= 100 ? taupunkt(echt(m[1]), m[2]) : null, gr = [];
        S.forEach(function (x) { if (x.i === "blitz" && !wo) { p += 2; wo = x.t; } }); if (h && Array.isArray(h.cape)) h.time.forEach(function (t, i) { t *= 1e3; if (t >= o.jetzt && t < o.jetzt + 13 * H && z(h.cape[i]) && h.cape[i] > mx && h.cape[i] < 9000) { mx = h.cape[i]; cw = t; } });
        var nass = S.some(function (x) { return (x.p || 0) >= .25; }); if (mx >= 1000 && nass) p += 2; else if (mx >= 400 && nass) p++; if (tp !== null && tp >= 15) { p++; gr.push("die Luft ist schwül"); } if (dr !== null && dr <= -1.5) { p++; gr.push("der Druck fällt"); }
        if (p < 3 || !wo && mx < 400) return ""; var t = wo || cw, sa = gr.length ? ": " + gr.join(", ") + "." : "."; return kachel("Gewitter", p >= 4 ? "Wahrscheinlich" : "Möglich", "Am ehesten " + (tag0(t, 0) !== tag0(o.jetzt, 0) ? "morgen " : "") + "gegen " + new Date(t).getHours() + " Uhr" + sa);
    }
    /* Das eine, was man sonst noch wissen sollte */
    function wissen(W, d, o) {
        var w = versuch(function () { return global.WZAusblick.kacheln(d, { tage: [], treffer: [], daneben: null, quellen: [] }, o).filter(function (x) { return x.e === "warn"; })[0]; }); if (w) return kachel(w.t, w.g, w.s);
        var fr = front(d, o), dr = druck(d, o); if (fr) return kachel("Kaltluft ist da", Math.round(fr[0] - fr[1]) + "° kälter", "Seit " + uhr(fr[2]) + " Uhr, und der Luftdruck steigt.");
        var gw = gewitter(W, d, o, dr); if (gw) return gw;
        var T = W.tage, sn = 0, bis = null, i, x; for (i = 0; i < Math.min(4, T.length); i++) if (T[i].sn >= .5) { sn += T[i].sn; bis = T[i].t; } if (sn >= 3) return kachel("Neuschnee", "Etwa " + Math.round(sn) + " cm", "Bis " + wann(bis, o.heute) + ", hier im Tal.");
        x = T.slice(0, 3).filter(function (x) { return x.b >= 50; })[0]; if (x) return kachel("Wind", "Böen bis " + Math.round(x.b / 5) * 5 + " km/h", "Am stärksten " + wann(x.t, o.heute) + "."); x = T.slice(1, 4).filter(function (x) { return x.hi >= 30; })[0]; if (x) return kachel("Hitze", "Bis " + grad(x.hi), "Am heißesten " + wann(x.t, o.heute) + ".");
        if (dr !== null && dr <= -3.5) return kachel("Luftdruck", "Fällt rasch", "Um " + Math.round(-dr) + " hPa in drei Stunden. Oft kommt dann Wind oder ein Wetterwechsel."); var mo = new Date(o.jetzt).getMonth(); x = T.slice(1, 4).filter(function (x) { return x.lo < 0; })[0]; if (x && mo > 2 && mo < 10) return kachel("Frost in der Nacht", grad(x.lo), "In der Nacht auf " + wann(x.t, o.heute) + ".");
        var t0 = tag0(o.jetzt, 0), a = 0, e = 0, m, k; for (k = 0; k < 2 && !a; k++) { t0 = tag0(o.jetzt, k); e = 0; for (m = 180; m < 1380; m += 2) { var s = o.stand(t0 + m * 6e4) > -.8; if (s && !a) a = t0 + m * 6e4; if (s) e = t0 + m * 6e4; } if (k === 0 && o.jetzt > e) a = 0; } if (!a) return ""; return o.jetzt < a ? kachel("Sonne", "Aufgang " + uhr(a), "Untergang um " + uhr(e) + " Uhr.") : kachel("Sonne", "Untergang " + uhr(e), "Hell ist es seit " + uhr(a) + " Uhr.");
    }
    function regen(W) {
        var B = W.bald; if (!B) return kachel("Nächste drei Stunden", "Keine Messung", "Der Kurzfrist-Dienst antwortet gerade nicht."); B = B.slice(0, 12); var mx = Math.max.apply(0, B.map(function (x) { return x.n; })), i, s;
        if (mx < .05) return kachel("Nächste drei Stunden", "Trocken", "Bis " + uhr(B[B.length - 1].t) + " Uhr fällt nichts.");
        var schnee = W.std.slice(0, 3).some(function (x) { return x.n > 0; }) ? W.std.slice(0, 3).filter(function (x) { return x.n > 0; })[0].s : W.jetzt.T < 1, sum = B.reduce(function (a, x) { return a + x.n; }, 0); s = '<div class="wzwt__k"><div class="wza__t">Nächste drei Stunden<span>' + (schnee ? "etwa " + Math.max(1, Math.round(sum)) + " cm Schnee" : de(sum, 1) + " mm Regen") + '</span></div><div class="wzwt__s">'; B.forEach(function (x) { s += '<i style="height:' + (x.n < .03 ? 6 : 10 + Math.min(1, Math.sqrt(x.n / Math.max(.6, mx))) * 90).toFixed(0) + 'px"' + (x.n < .03 ? ' class="is-0"' : "") + "></i>"; }); return s + '</div><div class="wzwt__z"><span>' + uhr(B[0].t) + "</span><span>" + uhr(B[B.length >> 1].t) + "</span><span>" + uhr(B[B.length - 1].t) + "</span></div></div>";
    }
    function html(W, d, o) {
        var S0 = satz(W, o), s = '<div class="wza__h">' + S0[0] + '</div><div class="wza__s">' + S0[1] + '</div><div class="wzwt__h">', i, x; for (i = 0; i < 24 && i < W.std.length; i += i ? 2 : 1) { x = W.std[i]; var y = i && W.std[i + 1] || x, p = Math.max(x.p || 0, y.p || 0), nass = /regen|schnee|blitz/; s += '<div class="wzwt__c"><b>' + (i ? new Date(x.t).getHours() + " Uhr" : "Jetzt") + "</b>" + bild(nass.test(y.i) ? y.i : x.i) + proz(p) + "<span>" + grad(x.T) + "</span></div>"; }
        return s + '</div><div class="wzwt__l">' + liste(W, o, 7) + '</div><div class="wzwt__n">' + regen(W) + wissen(W, d, o) + "</div>";
    }
    function stimmung(W) { var x = W.std[0]; return !x.tag ? "nacht" : /sonne|heiter/.test(x.i) ? "klar" : "grau"; }
    global.WZWetter = { wissen: wissen, regen: regen, bild: bild, farbe: farbe, proz: proz, lerne: lerne, guete: guete, stimmung: stimmung, rechne: rechne, html: html, satz: satz, liste: liste, grad: grad, MOD: MOD };
})(window);
