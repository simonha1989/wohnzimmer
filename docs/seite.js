/* Wetter und Solarertrag fürs Handy. Der persönliche Link trägt Ort und Anlage hinter dem #; dieser Teil bleibt im Browser und geht an keinen Server dieser Seite. */
(function () {
    "use strict";
    var H = 36e5, R = Math.PI / 180, $ = function (i) { return document.getElementById(i); }, K = null, D = null, am = 0, laeuft = false;
    function z(v) { return typeof v === "number" && isFinite(v); }
    function lager(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function esc(s) { return ("" + s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
    function lesen(t) { try { var b = atob(t.replace(/-/g, "+").replace(/_/g, "/")), k = JSON.parse(decodeURIComponent(Array.prototype.map.call(b, function (c) { return "%" + ("0" + c.charCodeAt(0).toString(16)).slice(-2); }).join(""))); return z(k.lat) && z(k.lon) && Math.abs(k.lat) < 90 && Math.abs(k.lon) <= 180 ? k : null; } catch (e) { return null; } }
    function zahl(v) { return (v < 10 ? v.toFixed(1) : Math.round(v).toString()).replace(".", ","); }
    function uhr(t) { var d = new Date(t); return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2); }
    function tag0(t, k) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (k || 0)).getTime(); }
    function quellen() {
        var la = K.lat.toFixed(2), lo = K.lon.toFixed(2), o = "latitude=" + la + "&longitude=" + lo, e = "&timeformat=unixtime&timezone=GMT", g = "https://dataset.api.hub.geosphere.at/v1/timeseries/forecast/", y = "?lat_lon=" + la + "," + lo + "&output_format=geojson&parameters=", f = "https://api.open-meteo.com/v1/forecast?" + o + "&hourly=";
        return {
            om: f + "direct_radiation,diffuse_radiation,temperature_2m,cloud_cover,precipitation,weather_code,relative_humidity_2m,wind_gusts_10m,wind_direction_10m,wind_speed_10m,cape&past_days=5&forecast_days=8" + e,
            modelle: f + "temperature_2m,precipitation,cloud_cover,wind_gusts_10m,direct_radiation,diffuse_radiation&models=" + WZWetter.MOD.join(",") + "&forecast_days=8" + e,
            geo: g + "ensemble-v2-1h-1km" + y + "ssrd_p10,ssrd_p50,ssrd_p90,sf_p10,sf_p50,sf_p90", bald: g + "nowcast-v1-15min-1km" + y + "rr,t2m",
            met: "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" + la + "&lon=" + lo,
            luft: "https://air-quality-api.open-meteo.com/v1/air-quality?" + o + "&hourly=aerosol_optical_depth&forecast_days=5" + e,
            sat: "https://satellite-api.open-meteo.com/v1/archive?" + o + "&hourly=shortwave_radiation,direct_radiation&past_days=0&forecast_days=1&models=satellite_radiation_seamless&temporal_resolution=native" + e,
            warn: "https://warnungen.zamg.at/wsapp/api/getWarningsForCoords?lon=" + lo + "&lat=" + la + "&lang=de"
        };
    }
    function hole(u) { var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 15000); return fetch(u, { signal: c.signal, referrerPolicy: "no-referrer" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return null; }).then(function (j) { clearTimeout(t); return j; }); }
    /* So lange darf ein alter Stand weiterverwendet werden, wenn eine Quelle nicht antwortet (Stunden) */
    var HALT = { om: 24, modelle: 12, geo: 24, bald: 1, met: 24, luft: 24, sat: 1, warn: 1 };
    function laden(zwang) {
        if (laeuft || !K || !zwang && Date.now() - am < 6e5) return; laeuft = true; var Q = quellen(), n = Object.keys(Q), b = $("neu"); if (b) b.textContent = "Lädt …";
        Promise.all(n.map(function (k) { return hole(Q[k]); })).then(function (r) { var jetzt = Date.now(), A = D || {}, N = { zeit: {} }, neu = 0; n.forEach(function (k, i) { if (r[i]) { N[k] = r[i]; N.zeit[k] = jetzt; neu++; } else if (A[k] && jetzt - (A.zeit || {})[k] < HALT[k] * H) { N[k] = A[k]; N.zeit[k] = A.zeit[k]; } }); laeuft = false; if (neu) { D = N; am = jetzt; lager("wz-daten", JSON.stringify(N)); } zeigen(!neu); });
    }
    function lage(t) { return { jetzt: t, heute: tag0(t), ort: [K.lat, K.lon], kammda: true, stand: function (x) { return Dach.sonne(x).up / R; }, azimut: function (x) { return Dach.sonne(x).to; }, frei: function (x) { return Dach.frei(Dach.sonne(x)); } }; }
    /* Solarertrag je Viertelstunde, zusammengefasst je Tag */
    function solar(t) { if (!K.pv || !(K.pv.kwp > 0) || !D.om) return null; try { var P = Dach.rechne(D.om, D.modelle, D.geo, D.luft, D.sat, t).map(function (x) { return { t: x[0] * 6e4, kw: x[1] }; }), T = []; for (var k = 0; k < 7; k++) { var a = tag0(t, k), b = tag0(t, k + 1), l = P.filter(function (x) { return x.t > a && x.t <= b; }); T.push({ t: a, l: l, kwh: l.reduce(function (s, x) { return s + x.kw; }, 0) / 4 }); } return T; } catch (e) { if (window.console) console.error(e); return null; } }
    function kurve(T, t) {
        var l = T.l; if (l.length < 4) return ""; var a = l[0].t - 9e5, e = l[l.length - 1].t, mx = Math.max(.3, Math.max.apply(0, l.map(function (x) { return x.kw; }))), X = function (v) { return ((v - a) / (e - a) * 300).toFixed(1); }, Y = function (v) { return (90 - v / mx * 84).toFixed(1); }, P = [[0, 90]].concat(l.map(function (x, i) { var s = 0, n = 0, j; for (j = -2; j <= 2; j++) if (l[i + j]) { s += l[i + j].kw * (3 - Math.abs(j)); n += 3 - Math.abs(j); } return [+X(x.t - 45e4), +Y(s / n)]; }), [[300, 90]]), p = "M0 90" + P.slice(1).map(function (b, i) { var a = P[i], v = P[i - 1] || a, n = P[i + 2] || b, f = function (w) { return Math.min(90, w).toFixed(1); }; return "C" + (a[0] + (b[0] - v[0]) / 6).toFixed(1) + " " + f(a[1] + (b[1] - v[1]) / 6) + " " + (b[0] - (n[0] - a[0]) / 6).toFixed(1) + " " + f(b[1] - (n[1] - a[1]) / 6) + " " + b[0] + " " + b[1]; }).join(""), q = Math.max(0, Math.min(300, +X(t)));
        return '<svg class="kurve" viewBox="0 0 300 92" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffd166" stop-opacity=".5"/><stop offset="1" stop-color="#ffb347" stop-opacity=".04"/></linearGradient><clipPath id="c"><rect width="' + q + '" height="92"/></clipPath></defs><path d="' + p + 'Z" fill="url(#v)"/><path d="' + p + 'Z" fill="#ffd166" opacity=".45" clip-path="url(#c)"/><path d="' + p + '" fill="none" stroke="#ffd166" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><div class="achse"><span>' + uhr(a) + "</span><span>" + uhr((a + e) / 2) + "</span><span>" + uhr(e) + "</span></div>";
    }
    /* Die zwei ertragreichsten Stunden eines Tages, ab jetzt */
    function beste(T, t) { var l = T.l.filter(function (x) { return x.t - 9e5 >= t - 6e5; }), b = null, i, k, s; for (i = 0; i + 8 <= l.length; i++) { for (k = 0, s = 0; k < 8; k++) s += l[i + k].kw; if (!b || s > b.s) b = { s: s, a: l[i].t - 9e5, e: l[i + 7].t }; } return b && b.s / 8 >= .15 ? b : null; }
    function rund(t) { var d = new Date(Math.round(t / 18e5) * 18e5); return d.getHours() + (d.getMinutes() ? ":30" : ""); }
    function sonnenteil(S, t) {
        var h = S[0], weg = h.l.filter(function (x) { return x.t > t; }), rest = weg.reduce(function (s, x) { return s + x.kw; }, 0) / 4, aus = rest < .05, T = aus ? S[1] : h, kw = !aus && weg[0] && weg[0].t - t <= 9e5 ? weg[0].kw : 0, b = beste(T, aus ? T.t : t);
        return "<section><h2>" + (aus ? "Solar morgen" : "Solar heute") + '</h2><div class="pv"><div><b>' + zahl(T.kwh) + "<i> kWh</i></b><small>" + (aus ? "erwartet" : "den ganzen Tag") + "</small></div><div><b>" + (aus ? zahl(h.kwh) + "<i> kWh</i>" : zahl(kw) + "<i> kW</i>") + "</b><small>" + (aus ? "waren es heute etwa" : "jetzt etwa") + "</small></div></div>" + kurve(T, aus ? 0 : t) + (b ? '<div class="rat">Am meisten Sonnenstrom gibt es ' + (!aus && b.a <= t + 6e5 ? "jetzt bis " + rund(b.e) : (aus ? "morgen " : "") + "von " + rund(b.a) + " bis " + rund(b.e)) + " Uhr.</div>" : "") + "</section>";
    }
    function zeigen(ohne) {
        var t = Date.now(), o = lage(t), W = null, s, i; try { W = D && WZWetter.rechne(Object.assign({ heute: o.heute }, D), o); } catch (e) { if (window.console) console.error(e); }
        if (!W) { $("m").innerHTML = '<div class="leer"><h1>' + (ohne ? "Gerade keine Verbindung" : "Lädt …") + "</h1>" + (ohne ? '<button id="neu">Noch einmal</button>' : "") + "</div>"; knopf(); return; }
        var d = Object.assign({ heute: o.heute }, D), satz = WZWetter.satz(W, o), S = solar(t), y = scrollY, g = WZWetter.grad; document.body.className = WZWetter.stimmung(W);
        s = "<header><p>" + esc(K.n || "Wetter") + "</p><b>" + g(W.jetzt.T) + "</b><h1>" + satz[0] + "</h1><span>" + satz[1].replace(/^Jetzt [^,.]*[,.] ?/, "").replace(/^./, function (c) { return c.toUpperCase(); }) + "</span></header>";
        var w = ""; try { w = WZWetter.wissen(W, d, o); } catch (e) { /* Zugabe */ } var wichtig = /Warnung|Gewitter|Kaltluft|warnung/.test(w); if (w && wichtig) s += "<section>" + w + "</section>";
        s += '<section><h2>Die nächsten Stunden</h2><div class="std">'; for (i = 0; i < 25 && i < W.std.length; i++) { var x = W.std[i]; if (!i && W.bald && W.bald[0].n < .1 && /regen|schnee|blitz/.test(x.i)) x = Object.assign({}, x, { p: 0, i: x.w === null || x.w > .75 ? "wolke" : x.w > .3 ? x.tag ? "heiter" : "mondwolke" : x.tag ? "sonne" : "mond" }); s += "<div><b>" + (i ? new Date(x.t).getHours() : "Jetzt") + "</b>" + WZWetter.bild(x.i) + WZWetter.proz(x.p || 0) + "<u>" + g(x.T) + "</u></div>"; } s += "</div></section>";
        if (W.bald && W.bald.slice(0, 12).some(function (x) { return x.n >= .05; })) s += "<section>" + WZWetter.regen(W) + "</section>"; if (S) s += sonnenteil(S, t);
        var T = W.tage.slice(0, 7), lo = Math.min.apply(0, T.map(function (x) { return x.lo; })), hi = Math.max.apply(0, T.map(function (x) { return x.hi; })), sp = Math.max(4, hi - lo); s += '<section><h2 class="kopf"><span>Die nächsten Tage</span>' + (S ? "<a>Solar in kWh</a>" : "") + "</h2>";
        T.forEach(function (x) { var l = (x.lo - lo) / sp * 100, r = (x.hi - lo) / sp * 100, k = S && S.filter(function (q) { return q.t === x.t; })[0]; s += '<div class="tag"><b>' + (x.t === o.heute ? "Heute" : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(x.t).getDay()]) + "</b>" + WZWetter.bild(x.i) + WZWetter.proz(x.p) + "<i>" + g(x.lo) + '</i><span><s style="left:' + l.toFixed(1) + "%;width:" + Math.max(6, r - l).toFixed(1) + "%;background:linear-gradient(90deg," + WZWetter.farbe(x.lo) + "," + WZWetter.farbe(x.hi) + ')"></s></span><u>' + g(x.hi) + "</u><a>" + (k ? zahl(k.kwh) : "") + "</a></div>"; }); s += "</section>";
        if (w && !wichtig) s += "<section>" + w + "</section>";
        var alt = D.zeit ? Math.max.apply(0, Object.keys(D.zeit).map(function (k) { return D.zeit[k]; })) : 0; s += '<footer><button id="neu">Aktualisieren</button><br>Stand ' + uhr(alt) + " Uhr" + (ohne ? ", gerade keine Verbindung" : "") + "." + (S ? " Der Solarertrag ist berechnet, nicht gemessen." : "") + '<br>Daten: <a href="https://data.hub.geosphere.at">GeoSphere Austria</a>, <a href="https://open-meteo.com">Open-Meteo</a> (MeteoSchweiz, DWD, Météo-France, ECMWF), MET Norwegen</footer>';
        $("m").innerHTML = s; scrollTo(0, y); knopf();
    }
    function knopf() { var b = $("neu"); if (b) b.onclick = function () { laden(true); }; }
    function start() {
        var h = location.hash.slice(1); K = h ? lesen(h) : null; if (K) lager("wz-ort", h); else { h = lager("wz-ort"); K = h ? lesen(h) : null; if (K) try { history.replaceState(null, "", "#" + h); } catch (e) { /* geht auch so */ } }
        if (!K) { $("m").innerHTML = '<div class="leer"><h1>Wetter und Sonne</h1><p>Öffne diese Seite mit deinem persönlichen Link.</p></div>'; return; }
        Dach.lage(K); try { D = JSON.parse(lager("wz-daten")); if (!D || !D.zeit || lager("wz-fuer") !== h) D = null; } catch (e) { D = null; } lager("wz-fuer", h); if (D) { am = Math.max.apply(0, Object.keys(D.zeit).map(function (k) { return D.zeit[k]; }).concat(0)); if (Date.now() - am < 12 * H) zeigen(); } laden(!D);
    }
    addEventListener("hashchange", function () { D = null; start(); }); document.addEventListener("visibilitychange", function () { if (!document.hidden && K) { if (D) zeigen(); laden(); } }); setInterval(function () { if (!document.hidden) laden(); }, 6e4); start();
})();
