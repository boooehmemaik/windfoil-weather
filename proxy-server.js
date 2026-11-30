// proxy-server.js v2.8.0
// WindFoil Weather System — Secure backend proxy for real station data
//
// WHY THIS EXISTS
//   A weather API key must never live in browser code. This tiny Node/Express
//   server holds the key server-side, calls Weatherbit, normalizes the response
//   into the shape the frontend expects, and exposes only two safe endpoints:
//       GET /api/station/current?lat=..&lon=..
//       GET /api/station/history?lat=..&lon=..&days=..
//
// SETUP
//   1. npm install express node-fetch@2 cors
//   2. Set your key:  export WEATHERBIT_KEY=your_key_here
//   3. node proxy-server.js   (defaults to port 8787)
//   4. Serve the frontend from the same host so /api/* is same-origin,
//      or put this behind your existing reverse proxy (nginx, Caddy…).
//
// PROVIDER SWAP
//   To use Windy/WU instead, replace the two fetch URLs + the normalize*()
//   functions. The endpoints and JSON contract stay the same, so the frontend
//   needs no changes.

const express = require("express");
const fetch = require("node-fetch"); // v2
const cors = require("cors");
const { execFile } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { mountWindfoil } = require("./src/server.integration.cjs");

// ── Minimal .env loader (no dependency) ───────────────────────────────────────
// Reads KEY=VALUE lines from ./windfoil.env (or path in WF_ENV) into process.env,
// without overwriting variables already set in the real environment.
(function loadEnv() {
  const envPath = process.env.WF_ENV || path.join(__dirname, "windfoil.env");
  try {
    const txt = fs.readFileSync(envPath, "utf8");
    for (const line of txt.split("\n")) {
      const s = line.trim();
      if (!s || s.startsWith("#")) continue;
      const eq = s.indexOf("=");
      if (eq === -1) continue;
      const k = s.slice(0, eq).trim();
      let v = s.slice(eq + 1).trim();
      // strip optional surrounding quotes
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!(k in process.env)) process.env[k] = v;
    }
    console.log("Loaded config from", envPath);
  } catch (e) {
    console.warn("No env file at", envPath, "— using process environment only.");
  }
})();

const app = express();
app.set("trust proxy", 1); // X-Forwarded-For via nginx reverse proxy; req.ip ist korrekte Client-IP
const PORT = process.env.PORT || 8787;
const KEY = process.env.WEATHERBIT_KEY;

// ── Admin / Deploy config ─────────────────────────────────────────────────────
// ADMIN_TOKEN is the REAL secret — set it to a long random string on the host:
//   export ADMIN_TOKEN=$(openssl rand -hex 24)
// The frontend password ("nuc") is only a convenience gate; the server checks
// the token. Without ADMIN_TOKEN set, all admin endpoints are disabled (403).
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ""; // frontend gate, checked server-side
const APP_DIR = process.env.APP_DIR || "/var/www/windfoil";
const DEPLOY_SCRIPT = APP_DIR + "/deploy.sh";

// ── Direct SQLite handle for admin user-management ────────────────────────────
// Better Auth owns the user/account/session tables; this read/write handle to
// the same DB file (WAL allows concurrent connections) powers the admin
// enable/disable + password-reset endpoints. Opened lazily on first use.
const Database = require("better-sqlite3");
const DB_PATH = process.env.WINDFOIL_DB_PATH || path.join(__dirname, "data", "windfoil.db");
let adminDb = null;
function getAdminDb() {
  if (!adminDb) {
    adminDb = new Database(DB_PATH);
    adminDb.pragma("journal_mode = WAL");
    adminDb.pragma("busy_timeout = 5000");
    adminDb.pragma("foreign_keys = ON");
    // Mirror the column auth.mjs adds, so this handle works even if it connects first.
    try { adminDb.exec("ALTER TABLE user ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0"); }
    catch (e) { /* column already exists */ }
    try { adminDb.exec("ALTER TABLE user ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0"); }
    catch (e) { /* column already exists */ }
    applyAdminEmails(adminDb);
  }
  return adminDb;
}

// Auto-promote ADMIN_EMAILS owners to is_admin=1 on DB open.
function applyAdminEmails(db) {
  const emails = (process.env.ADMIN_EMAILS || "").split(",").map(e => e.trim()).filter(Boolean);
  for (const email of emails) {
    try { db.prepare("UPDATE user SET is_admin = 1 WHERE email = ? AND is_admin = 0").run(email); }
    catch (e) { /* table might not exist yet during first boot */ }
  }
}

// Brute-force protection: lock after too many bad attempts
const adminFails = new Map(); // ip -> { count, until }
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000; // 15 min

function adminGuard(req, res) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const rec = adminFails.get(ip);
  if (rec && rec.until > now) {
    res.status(429).json({ ok: false, error: "Zu viele Fehlversuche. Bitte später erneut." });
    return null;
  }
  const token = req.headers["x-admin-token"] || "";
  if (!ADMIN_TOKEN) {
    res.status(403).json({ ok: false, error: "Admin-Funktionen serverseitig nicht aktiviert (ADMIN_TOKEN fehlt)." });
    return null;
  }
  // Constant-time comparison: pad to equal length so timingSafeEqual always runs
  // (a.length !== b.length short-circuit would otherwise leak token length via timing)
  const a = Buffer.from(String(token));
  const b = Buffer.from(ADMIN_TOKEN);
  const len = Math.max(a.length, b.length, 32);
  const pa = Buffer.alloc(len); a.copy(pa);
  const pb = Buffer.alloc(len); b.copy(pb);
  const valid = crypto.timingSafeEqual(pa, pb) && a.length === b.length;
  if (!valid) {
    const f = adminFails.get(ip) || { count: 0, until: 0 };
    f.count += 1;
    if (f.count >= MAX_FAILS) { f.until = now + LOCK_MS; f.count = 0; }
    adminFails.set(ip, f);
    res.status(401).json({ ok: false, error: "Nicht autorisiert." });
    return null;
  }
  adminFails.delete(ip); // reset on success
  return ip;
}

// Same as adminGuard but rejections are NOT counted toward the lockout.
// Use for endpoints that the app polls automatically (active-users).
function adminGuardSilent(req, res) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const rec = adminFails.get(ip);
  if (rec && rec.until > now) {
    res.status(429).json({ ok: false, error: "Zu viele Fehlversuche. Bitte später erneut." });
    return null;
  }
  const token = req.headers["x-admin-token"] || "";
  if (!ADMIN_TOKEN) {
    res.status(403).json({ ok: false, error: "Admin-Funktionen serverseitig nicht aktiviert (ADMIN_TOKEN fehlt)." });
    return null;
  }
  const a = Buffer.from(String(token));
  const b = Buffer.from(ADMIN_TOKEN);
  const len = Math.max(a.length, b.length, 32);
  const pa = Buffer.alloc(len); a.copy(pa);
  const pb = Buffer.alloc(len); b.copy(pb);
  const valid = crypto.timingSafeEqual(pa, pb) && a.length === b.length;
  if (!valid) {
    res.status(401).json({ ok: false, error: "Nicht autorisiert." });
    return null; // no fail counter increment
  }
  adminFails.delete(ip);
  return ip;
}

// ── Meteostat station discovery (keyless bulk metadata) ───────────────────────
// Real weather-station list powering the "nearby stations" feature. Meteostat
// has no rate-limited key for the bulk metadata, so we download the global list
// once, cache it on disk + in memory, and refresh weekly. We keep only the few
// fields we need (id/name/country/coords/elevation).
const STATION_LIST_URL = "https://bulk.meteostat.net/v2/stations/lite.json.gz";
// v2 cache filename: schema now also carries `he` (hourly-inventory end date),
// so an older v3.6.0 cache without that field is ignored rather than reused.
const STATION_LIST_FILE = path.join(__dirname, "data", "meteostat-stations-v2.json");
const STATION_LIST_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// How many of the nearest stations get upgraded to REAL Weatherbit obs (the rest
// keep the free Open-Meteo model baseline). Kept low: the Weatherbit free tier is
// ~50 calls/day, and exceeding it is what previously blanked the panel.
const NEARBY_MAX_LIVE = parseInt(process.env.NEARBY_MAX_LIVE || "2", 10);

let stationList = null;        // [{id,name,country,lat,lon,elev,he}]
let stationListLoading = null; // in-flight promise, dedupes concurrent loads

function parseStationDump(json) {
  const arr = JSON.parse(json);
  const out = [];
  for (const s of arr) {
    const loc = s && s.location;
    if (!loc || typeof loc.latitude !== "number" || typeof loc.longitude !== "number") continue;
    out.push({
      id: s.id,
      name: (s.name && (s.name.en || Object.values(s.name)[0])) || s.id,
      country: s.country || "",
      lat: loc.latitude, lon: loc.longitude, elev: loc.elevation ?? null,
      // hourly-inventory end date (or null) — flags stations with usable history.
      he: (s.inventory && s.inventory.hourly && s.inventory.hourly.end) || null,
    });
  }
  return out;
}

async function downloadStationList() {
  const r = await fetch(STATION_LIST_URL);
  if (!r.ok) throw new Error(`Meteostat ${r.status}`);
  const gz = await r.buffer();
  const list = parseStationDump(zlib.gunzipSync(gz).toString("utf8"));
  try { fs.writeFileSync(STATION_LIST_FILE, JSON.stringify(list)); }
  catch (e) { /* read-only fs: keep the list in memory only */ }
  return list;
}

// Lazy, cached accessor. Fresh disk cache wins; otherwise download, falling back
// to a stale disk copy (then an empty list) if the network is down.
function getStationList() {
  if (stationList) return Promise.resolve(stationList);
  if (stationListLoading) return stationListLoading;
  stationListLoading = (async () => {
    try {
      const st = fs.statSync(STATION_LIST_FILE);
      if (Date.now() - st.mtimeMs < STATION_LIST_TTL_MS) {
        // The disk copy is already the minimal {id,name,country,lat,lon,elev} list.
        return (stationList = JSON.parse(fs.readFileSync(STATION_LIST_FILE, "utf8")));
      }
    } catch (e) { /* no usable cache yet */ }
    try {
      stationList = await downloadStationList();
    } catch (e) {
      console.warn("[nearby] station list download failed:", e.message);
      try { stationList = JSON.parse(fs.readFileSync(STATION_LIST_FILE, "utf8")); }
      catch (e2) { stationList = []; }
    }
    return stationList;
  })();
  return stationListLoading.finally(() => { stationListLoading = null; });
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371, toRad = d => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ── Station history bias (real station obs vs model over an overlapping window) ─
// Meteostat hourly bulk is keyless but lags by months and is sparse — useless
// for a "same recent week" mean, but ideal for estimating the model's SYSTEMATIC
// bias at a station, which is time-stable. We compare the station's most recent
// ~45 days of available data against the Open-Meteo archive for the SAME
// dates/hours (both m/s, UTC). Wind in the bulk CSV is km/h → convert to m/s.
const BIAS_WINDOW_DAYS = 45;
const BIAS_MIN_SAMPLES = 50;
const BIAS_MAX_STATION_KM = 60;

async function downloadStationHourly(stationId) {
  const r = await fetch(`https://bulk.meteostat.net/v2/hourly/${stationId}.csv.gz`);
  if (!r.ok) throw new Error(`Meteostat hourly ${r.status}`);
  const csv = zlib.gunzipSync(await r.buffer()).toString("utf8");
  const recs = [];
  for (const line of csv.split("\n")) {
    if (!line) continue;
    const c = line.split(",");
    // cols: 0 date, 1 hour, …, 7 wdir, 8 wspd (km/h), 9 wpgt (km/h)
    if (c[8] === "" || c[8] == null) continue;
    const wind = parseFloat(c[8]) / 3.6;
    if (!Number.isFinite(wind)) continue;
    recs.push({ date: c[0], hour: parseInt(c[1], 10), wind });
  }
  return recs;
}

async function computeStationBias(station) {
  const recs = await downloadStationHourly(station.id);
  if (!recs.length) return { ok: false, error: "no_station_wind" };
  const endD = recs[recs.length - 1].date;
  const ed = new Date(endD + "T00:00:00Z");
  const sd = new Date(ed); sd.setUTCDate(ed.getUTCDate() - BIAS_WINDOW_DAYS);
  const startD = sd.toISOString().slice(0, 10);
  const win = recs.filter(r => r.date >= startD && r.date <= endD);
  if (!win.length) return { ok: false, error: "no_window_data" };

  const p = new URLSearchParams({
    latitude: station.lat, longitude: station.lon,
    start_date: startD, end_date: endD,
    hourly: "windspeed_10m", wind_speed_unit: "ms", timezone: "UTC",
  });
  const ar = await fetch(`https://archive-api.open-meteo.com/v1/archive?${p}`);
  if (!ar.ok) throw new Error(`archive ${ar.status}`);
  const arch = await ar.json();
  const mt = (arch.hourly && arch.hourly.time) || [];
  const mw = (arch.hourly && arch.hourly.windspeed_10m) || [];
  const model = new Map();
  for (let i = 0; i < mt.length; i++) {
    if (mw[i] == null) continue;
    model.set(mt[i].slice(0, 10) + " " + parseInt(mt[i].slice(11, 13), 10), mw[i]);
  }
  let sSum = 0, mSum = 0, n = 0;
  for (const r of win) {
    const m = model.get(r.date + " " + r.hour);
    if (m == null) continue;
    sSum += r.wind; mSum += m; n++;
  }
  if (n < BIAS_MIN_SAMPLES) return { ok: false, error: "insufficient_overlap", samples: n };
  const stationMeanMs = sSum / n, modelMeanMs = mSum / n;
  return {
    ok: true, samples: n, periodStart: startD, periodEnd: endD,
    stationMeanMs: Math.round(stationMeanMs * 100) / 100,
    modelMeanMs: Math.round(modelMeanMs * 100) / 100,
    biasMs: Math.round((stationMeanMs - modelMeanMs) * 100) / 100,
  };
}

if (!KEY) {
  console.warn("⚠️  WEATHERBIT_KEY not set — station endpoints will return 503.");
}

(async () => {
const ALLOWED_ORIGINS = new Set([
  'https://maik.surf',
  'https://ik3acymjxllpensn.myfritz.net:8505',
  'https://192.168.99.113:8505',
  'http://localhost:5173',
]);
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || ALLOWED_ORIGINS.has(origin)),
  credentials: true,
}));
// mountWindfoil installs selective json() (skips /api/auth so Better Auth can
// read the raw body), the auth handler, and all /api/* domain routes.
await mountWindfoil(app);

// ── Simple in-memory cache to protect your quota ──────────────────────────────
const cache = new Map();
const CACHE_TTL = { current: 5 * 60_000, history: 60 * 60_000 }; // 5 min / 1 h

function cacheGet(key) {
  const e = cache.get(key);
  if (e && Date.now() < e.exp) return e.val;
  cache.delete(key);
  return null;
}
function cacheSet(key, val, ttl) {
  cache.set(key, { val, exp: Date.now() + ttl });
}

// ── Normalizers: Weatherbit → frontend contract ───────────────────────────────
function normalizeCurrent(json) {
  const d = json && json.data && json.data[0];
  if (!d) return { ok: false, error: "no data" };
  return {
    ok: true,
    station_id: d.station || (json.sources ? json.sources[0] : "n/a"),
    source: (d.sources && d.sources.join(",")) || "weatherbit",
    wind: d.wind_spd,            // m/s
    gust: d.gust ?? d.wind_gust_spd ?? null,
    dir:  d.wind_dir,            // degrees
    temp: d.temp,                // °C
    obs_time: d.ob_time || d.timestamp_local || null,
    lat: json.lat, lon: json.lon,
    city: d.city_name || json.city_name || null,
  };
}

function normalizeHistory(json) {
  if (!json || !Array.isArray(json.data)) return { ok: false, error: "no data" };
  return {
    ok: true,
    station_id: json.station_id || (json.sources ? json.sources[0] : "n/a"),
    source: (json.sources && json.sources.join(",")) || "weatherbit",
    hourly: json.data.map(p => ({
      ts:   p.timestamp_local || p.timestamp_utc,
      wind: p.wind_spd,
      gust: p.wind_gust_spd ?? null,
      dir:  p.wind_dir,
      temp: p.temp,
    })),
  };
}

// Reusable current-observation fetch (cached). Shared by /current and /nearby.
async function weatherbitCurrent(lat, lon) {
  const ck = `cur:${lat}:${lon}`;
  const hit = cacheGet(ck);
  if (hit) return { ...hit, cached: true };
  const url = `https://api.weatherbit.io/v2.0/current?lat=${lat}&lon=${lon}&units=M&key=${KEY}`;
  const r = await fetch(url);
  // 429 (daily quota) returns an empty body — handle it without a JSON throw.
  if (!r.ok) return { ok: false, error: `weatherbit ${r.status}` };
  const j = await r.json();
  const norm = normalizeCurrent(j);
  if (norm.ok) cacheSet(ck, norm, CACHE_TTL.current);
  return norm;
}

// Current wind at many coords in ONE Open-Meteo call (keyless, unlimited).
// Returns a Map "lat,lon" -> {wind,gust,dir,temp} (m/s). Model data, the
// always-available baseline for the nearby panel.
async function openMeteoCurrentBatch(points) {
  if (!points.length) return new Map();
  const p = new URLSearchParams({
    latitude: points.map(s => s.lat).join(","),
    longitude: points.map(s => s.lon).join(","),
    current: "wind_speed_10m,wind_gusts_10m,wind_direction_10m,temperature_2m",
    wind_speed_unit: "ms",
  });
  const out = new Map();
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${p}`);
  if (!r.ok) return out;
  const d = await r.json();
  const arr = Array.isArray(d) ? d : [d];
  points.forEach((s, i) => {
    const c = arr[i] && arr[i].current;
    if (c) out.set(`${s.lat},${s.lon}`, {
      wind: c.wind_speed_10m, gust: c.wind_gusts_10m,
      dir: c.wind_direction_10m, temp: c.temperature_2m,
    });
  });
  return out;
}

// ── Real measured-station feed (addicted-sports / profiwetter webcams) ────────
// A handful of spots expose a LIVE anemometer feed (knots, ~10-min sampling)
// behind their webcam "Wetterdaten" graph. We proxy it server-side because the
// endpoint needs a CSRF token + session cookie that the browser can't obtain
// cross-origin. This is real measurement — the ground truth against which our
// Open-Meteo/AROME forecast (the normal chart) can be validated.
const ADDICTED_BASE = "https://en.addicted-sports.com";
// Default match radius (km) for special-calculation spots without an explicit
// radiusKm. A saved/entered coordinate within this distance of the spot centre
// still triggers the spot-specific live/measured calculation.
const SPECIAL_RADIUS_KM = 5;
const MEASURED_STATIONS = [
  // ── Garda / Italien ────────────────────────────────────────────────────────
  // type "addicted": addicted-sports getWeatherData.php (knots, CSRF — see below)
  { type: "addicted", wc: "torbole", path: "gardasee/torbole", tz: "Europe/Rome", lat: 45.869, lon: 10.873, label: "Torbole (Gardasee)" },
  // ── Griechenland ──────────────────────────────────────────────────────────
  // Aktion/Preveza (LGPZ) is the nearest real feed for Vasiliki/Lefkada (~34 km N).
  { type: "metar", icao: "LGPZ", tz: "Europe/Athens",    lat: 38.9254, lon: 20.7653, radiusKm:  40, label: "Aktion/Preveza (LGPZ, ~34 km)" },
  // Kalamata Airport (LGKL) covers Gialova / Navarino Bay (~32 km NE).
  { type: "metar", icao: "LGKL", tz: "Europe/Athens",    lat: 37.0683, lon: 22.0253, radiusKm:  40, label: "Kalamata (LGKL, ~32 km)" },
  // ── Montenegro / Balkan ────────────────────────────────────────────────────
  // Ersatz für Neverin-Ulcinj-Feed (ausgefallen seit 09/2026). Podgorica liegt
  // ~54 km nördlich — regional-gradient proxy wie LGPZ/LGKL für Griechenland.
  { type: "metar", icao: "LYPG", tz: "Europe/Podgorica", lat: 42.3594, lon: 19.2519, radiusKm:  65, label: "Podgorica (LYPG) · Montenegro / Ulcinj" },
  // ── Sardinien ──────────────────────────────────────────────────────────────
  { type: "metar", icao: "LIEO", tz: "Europe/Rome",      lat: 40.8987, lon:  9.5178, radiusKm:  75, label: "Olbia (LIEO) · Porto Pollo / Cala Gonone" },
  { type: "metar", icao: "LIEA", tz: "Europe/Rome",      lat: 40.6327, lon:  8.2919, radiusKm:  80, label: "Alghero (LIEA) · Stintino / Putzu Idu" },
  { type: "metar", icao: "LIEE", tz: "Europe/Rome",      lat: 39.2538, lon:  9.0570, radiusKm:  50, label: "Cagliari (LIEE) · Porto Botte / Villasimius" },
  // ── Sizilien ──────────────────────────────────────────────────────────────
  { type: "metar", icao: "LICB", tz: "Europe/Rome",      lat: 36.9955, lon: 14.6075, radiusKm:  65, label: "Comiso (LICB) · SE-Sizilien" },
  { type: "metar", icao: "LICJ", tz: "Europe/Rome",      lat: 38.1796, lon: 13.0919, radiusKm:  85, label: "Palermo (LICJ) · W-Sizilien / Granitola" },
  // Reggio Calabria (LICR) deckt Messina (~22 km) und Capo d'Orlando (~79 km) ab.
  { type: "metar", icao: "LICR", tz: "Europe/Rome",      lat: 38.0714, lon: 15.6511, radiusKm: 100, label: "Reggio Calabria (LICR) · Messina / Capo d'Orlando" },
  // ── Spanien ────────────────────────────────────────────────────────────────
  { type: "metar", icao: "LEGE", tz: "Europe/Madrid",    lat: 41.9011, lon:  2.7600, radiusKm:  65, label: "Girona (LEGE) · Roses / Costa Brava" },
  { type: "metar", icao: "LERS", tz: "Europe/Madrid",    lat: 41.1472, lon:  1.1672, radiusKm:  65, label: "Reus (LERS) · Delta de l'Ebre" },
  { type: "metar", icao: "LECH", tz: "Europe/Madrid",    lat: 40.2136, lon:  0.0731, radiusKm:  50, label: "Castellón (LECH) · Peñíscola" },
  { type: "metar", icao: "LEAL", tz: "Europe/Madrid",    lat: 38.2822, lon: -0.5581, radiusKm:  90, label: "Alicante (LEAL) · Denia / Costa Blanca" },
  { type: "metar", icao: "LXGB", tz: "Europe/Gibraltar", lat: 36.1500, lon: -5.3466, radiusKm:  35, label: "Gibraltar (LXGB) · Tarifa" },
  // ── Schweden ───────────────────────────────────────────────────────────────
  { type: "metar", icao: "ESMQ", tz: "Europe/Stockholm", lat: 56.6855, lon: 16.2878, radiusKm:  50, label: "Kalmar (ESMQ) · Öland" },
  // Malmö/Sturup r=40: Lomma (31 km) + Falsterbo/Näset (37 km)
  { type: "metar", icao: "ESMS", tz: "Europe/Stockholm", lat: 55.5307, lon: 13.3764, radiusKm:  40, label: "Malmö/Sturup (ESMS) · Falsterbo / Lomma" },
  // Halmstad r=65: Ringenäs (10 km) + Varberg/Apelviken (59 km) + Skälderviken (51 km)
  { type: "metar", icao: "ESMT", tz: "Europe/Stockholm", lat: 56.6911, lon: 12.8208, radiusKm:  65, label: "Halmstad (ESMT) · Ringenäs / Varberg / Skälderviken" },
  // ── Finnland ───────────────────────────────────────────────────────────────
  { type: "metar", icao: "EFHK", tz: "Europe/Helsinki",  lat: 60.3172, lon: 24.9633, radiusKm:  25, label: "Helsinki (EFHK) · Lauttasaari" },
  // Pori r=28: Yyteri Beach (25 km)
  { type: "metar", icao: "EFPO", tz: "Europe/Helsinki",  lat: 61.4617, lon: 21.7999, radiusKm:  28, label: "Pori (EFPO) · Yyteri" },
  // Turku r=100: Hanko/Tulliniemi (86 km) — weiteste Abdeckung, wie LGPZ/Vasiliki
  { type: "metar", icao: "EFTU", tz: "Europe/Helsinki",  lat: 60.5219, lon: 22.2628, radiusKm: 100, label: "Turku (EFTU) · Hanko / Küste" },
  // EFLA (Lahti Vesivehmaa) liefert kein METAR (HTTP 204); Vesijärvi bleibt ohne ML-Station
];
const KN_PER_MS = 1.94384; // feed is in knots; we return m/s to match the forecast contract

function findMeasuredStation(lat, lon) {
  for (const s of MEASURED_STATIONS) {
    if (haversineKm(lat, lon, s.lat, s.lon) <= (s.radiusKm || SPECIAL_RADIUS_KM)) return s;
  }
  return null;
}

// Epoch (seconds, UTC) → the station's LOCAL calendar date + hour, DST-safe via
// Intl. The measured overlay aligns to the chart by the row's local clock hour.
function localPartsTZ(epochSec, tz) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false,
  }).formatToParts(new Date(epochSec * 1000)).reduce((o, p) => (o[p.type] = p.value, o), {});
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: parseInt(parts.hour, 10) % 24 };
}

// Fetch the webcam page (scrape CSRF token + keep the session cookie), then call
// getWeatherData.php for the given local day. Returns 24 hourly slots in m/s:
// wind = mean of the 10-min wsavg, gust = max wsmax, dir = last sample of the
// hour. Nulls where the day hasn't reached that hour yet (or no sample exists).
async function fetchMeasuredDay(st, dateStr) {
  const [y, m, d] = dateStr.split("-");
  const pageRes = await fetch(`${ADDICTED_BASE}/webcam/${st.path}/`);
  const html = await pageRes.text();
  const tok = (html.match(/name="csrf-token"\s+content="([a-f0-9]+)"/) || [])[1];
  if (!tok) return { ok: false, error: "csrf_unavailable" };
  const cookie = (pageRes.headers.raw()["set-cookie"] || []).map(c => c.split(";")[0]).join("; ");

  const api = `${ADDICTED_BASE}/fileadmin/webcam/src/getWeatherData.php`
    + `?startimg=${y}/${m}/${d}/0000&stopimg=${y}/${m}/${d}/2359&graph=true&wc=${encodeURIComponent(st.wc)}`;
  const apiRes = await fetch(api, {
    headers: { CsrfToken: tok, Cookie: cookie, "X-Requested-With": "XMLHttpRequest" },
  });
  const j = await apiRes.json();
  const meas = j && j.measurment; // note: upstream spells it "measurment"
  if (!meas || typeof meas !== "object") return { ok: false, error: "no_measurement" };

  const acc = Array.from({ length: 24 }, () => ({ w: [], g: [], dir: null }));
  let n = 0, latest = null;
  for (const k in meas) {
    const v = meas[k]; const ts = v && v.tsdatetime;
    if (!ts) continue;
    const h = parseInt(ts.slice(11, 13), 10);
    if (!(h >= 0 && h < 24)) continue;
    const wa = parseFloat(v.wsavg), wm = parseFloat(v.wsmax), dd = parseFloat(v.dir);
    if (Number.isFinite(wa)) acc[h].w.push(wa / KN_PER_MS);
    if (Number.isFinite(wm)) acc[h].g.push(wm / KN_PER_MS);
    if (Number.isFinite(dd)) acc[h].dir = Math.round(dd);
    n++; if (!latest || ts > latest) latest = ts;
  }
  const wind = Array(24).fill(null), gust = Array(24).fill(null), dir = Array(24).fill(null);
  for (let h = 0; h < 24; h++) {
    if (acc[h].w.length) wind[h] = Math.round(acc[h].w.reduce((a, b) => a + b, 0) / acc[h].w.length * 100) / 100;
    if (acc[h].g.length) gust[h] = Math.round(Math.max(...acc[h].g) * 100) / 100;
    dir[h] = acc[h].dir;
  }
  return {
    ok: true, wc: st.wc, label: st.label, unit: "ms",
    source: `addicted-sports / profiwetter (${st.label})`,
    date: dateStr, hourly: { wind, gust, dir },
    samples: n, latest: latest ? latest.slice(11, 16) : null,
  };
}

// neverin.hr JSON API → official ZHMS station. archive.hourly holds parallel
// arrays (datetime = unix UTC epoch, wspeed in m/s, wdir in deg; wgust empty —
// these stations don't report gusts). We bin the requested LOCAL day into 24
// hourly slots, matching the addicted contract (gust stays null, so the
// frontend simply omits the gust line).
async function fetchMeasuredDayNeverin(st, dateStr) {
  const r = await fetch(`https://api.neverin.hr/v2/stations/?station=${encodeURIComponent(st.station)}`);
  if (!r.ok) return { ok: false, error: `upstream_${r.status}` };
  const j = await r.json();
  const h = j && j.data && j.data.archive && j.data.archive.hourly;
  if (!h || !Array.isArray(h.datetime)) return { ok: false, error: "no_hourly" };

  const wind = Array(24).fill(null), gust = Array(24).fill(null), dir = Array(24).fill(null);
  let n = 0, latestHour = -1;
  for (let i = 0; i < h.datetime.length; i++) {
    const ep = parseFloat(h.datetime[i]);
    if (!Number.isFinite(ep)) continue;
    const { date, hour } = localPartsTZ(ep, st.tz);
    if (date !== dateStr) continue;
    const w = parseFloat(h.wspeed && h.wspeed[i]), dd = parseFloat(h.wdir && h.wdir[i]);
    if (Number.isFinite(w)) wind[hour] = Math.round(w * 100) / 100;
    if (Number.isFinite(dd)) dir[hour] = Math.round(dd);
    n++; if (hour > latestHour) latestHour = hour;
  }
  return {
    ok: true, wc: st.station, label: st.label, unit: "ms",
    source: `ZHMS / meteo.co.me (${st.label})`,
    date: dateStr, hourly: { wind, gust, dir },
    samples: n, latest: latestHour >= 0 ? `${String(latestHour).padStart(2, "0")}:00` : null,
  };
}

// aviationweather.gov METAR → nearest airport observations. Aviation METARs are
// hard ground-truth but coarse for a thermal bay: airports sit in open/exposed
// terrain and (here) ~30 km from Vasiliki, so this is a regional gradient proxy,
// NOT an in-bay reading — the per-request `km` in the caption makes that honest.
// The API's `hours` window returns recent obs only (fine for the current day);
// wind is knots, gusts (`wgst`) often absent, dir "VRB" for variable → skipped.
async function fetchMeasuredDayMetar(st, dateStr) {
  const url = `https://aviationweather.gov/api/data/metar?ids=${encodeURIComponent(st.icao)}&format=json&hours=27`;
  const r = await fetch(url);
  if (!r.ok) return { ok: false, error: `upstream_${r.status}` };
  const arr = await r.json();
  if (!Array.isArray(arr) || !arr.length) return { ok: false, error: "no_metar" };

  const wind = Array(24).fill(null), gust = Array(24).fill(null), dir = Array(24).fill(null);
  const seen = Array(24).fill(-Infinity); // latest obsTime kept per local hour
  let n = 0, latestHour = -1;
  for (const ob of arr) {
    const ep = parseFloat(ob && ob.obsTime);
    if (!Number.isFinite(ep)) continue;
    const { date, hour } = localPartsTZ(ep, st.tz);
    if (date !== dateStr || ep <= seen[hour]) continue;
    seen[hour] = ep;
    const w = parseFloat(ob.wspd), g = parseFloat(ob.wgst), dd = parseFloat(ob.wdir);
    wind[hour] = Number.isFinite(w) ? Math.round(w / KN_PER_MS * 100) / 100 : null;
    gust[hour] = Number.isFinite(g) ? Math.round(g / KN_PER_MS * 100) / 100 : null;
    dir[hour]  = Number.isFinite(dd) ? Math.round(dd) : null; // "VRB" → NaN → null
    n++; if (hour > latestHour) latestHour = hour;
  }
  if (!n) return { ok: false, error: "no_metar_today" };
  return {
    ok: true, wc: st.icao, label: st.label, unit: "ms",
    source: `METAR ${st.icao} / aviationweather.gov (${st.label})`,
    date: dateStr, hourly: { wind, gust, dir },
    samples: n, latest: latestHour >= 0 ? `${String(latestHour).padStart(2, "0")}:00` : null,
  };
}

// ── Endpoint: real measured day (ground-truth overlay) ────────────────────────
// GET /api/station/measured?lat=..&lon=..&date=YYYY-MM-DD
// No-ops (ok:false) for spots without a known measured station, so the frontend
// can call it for any location and simply skip the overlay when absent.
app.get("/api/station/measured", async (req, res) => {
  const la = parseFloat(req.query.lat), lo = parseFloat(req.query.lon);
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || "") ? req.query.date : null;
  if (!Number.isFinite(la) || !Number.isFinite(lo) || !dateStr)
    return res.status(400).json({ ok: false, error: "lat/lon/date required" });
  const st = findMeasuredStation(la, lo);
  if (!st) return res.json({ ok: false, error: "no_measured_station" });

  const ck = `measured:${st.wc || st.station || st.icao}:${dateStr}`;
  // Distance from the queried point to the station is computed PER REQUEST (not
  // cached): one cache entry serves many nearby spots (e.g. the whole Ulcinj
  // riviera), each at a different distance from the town station.
  const withKm = (o) => (o && o.ok)
    ? { ...o, stationLat: st.lat, stationLon: st.lon, km: Math.round(haversineKm(la, lo, st.lat, st.lon)) }
    : o;
  const hit = cacheGet(ck);
  if (hit) return res.json(withKm({ ...hit, cached: true }));
  try {
    const out = st.type === "neverin" ? await fetchMeasuredDayNeverin(st, dateStr)
      : st.type === "metar" ? await fetchMeasuredDayMetar(st, dateStr)
      : await fetchMeasuredDay(st, dateStr);
    if (out.ok) cacheSet(ck, out, CACHE_TTL.current);
    res.json(withKm(out));
  } catch (e) {
    res.status(502).json({ ok: false, error: e.message });
  }
});

// ── Live snapshot stations (current reading only, no day series) ──────────────
// Some spots expose a real anemometer as a CURRENT-conditions feed only (latest
// value + day high), not a full day series like MEASURED_STATIONS. We surface
// these as a live "now" marker rather than a full Ist-vs-Forecast overlay.
const LIVE_STATIONS = [
  {
    key: "talamone", lat: 42.554, lon: 11.128, radiusKm: SPECIAL_RADIUS_KM,
    tz: "Europe/Rome", // für den MOS-Rollup: ohne tz ist "lokale Stunde" nicht definiert
    label: "Talamone (Baia di Talamone)",
    source: "VTC Velapassion · Davis Vantage Vue",
    // WView/SteelSeries feed; hotlink-protected → needs the Referer of its page,
    // otherwise the server answers 404. Values are in km/h (see `windunit`).
    url: "https://www.velapassion.it/stazione/last_loop_pkt.txt",
    referer: "https://www.velapassion.it/stazione/livedata.htm",
    unit: "kmh",
  },
];
const UNIT_TO_MS = { kmh: 1 / 3.6, mph: 0.44704, kn: 1 / KN_PER_MS, ms: 1 };

function findLiveStation(lat, lon) {
  for (const s of LIVE_STATIONS) {
    if (haversineKm(lat, lon, s.lat, s.lon) <= (s.radiusKm || SPECIAL_RADIUS_KM)) return s;
  }
  return null;
}

async function fetchLiveSnapshot(st) {
  const r = await fetch(st.url, {
    headers: { Referer: st.referer, "User-Agent": "Mozilla/5.0", "X-Requested-With": "XMLHttpRequest" },
  });
  if (!r.ok) return { ok: false, error: `upstream_${r.status}` };
  const j = await r.json();
  const f = UNIT_TO_MS[st.unit] || 1;
  const toMs = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.round(n * f * 100) / 100 : null; };
  const dirOf = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.round(n) : null; };
  // WView/SteelSeries (Mark Crossley gauges) keys; tolerate missing fields.
  return {
    ok: true, key: st.key, label: st.label, source: st.source, unit: "ms",
    wind: toMs(j.wspeed != null ? j.wspeed : j.wlatest),
    gust: toMs(j.wgust),
    gustMax: toMs(j.wgustTM),
    dir: dirOf(j.bearing != null ? j.bearing : j.avgbearing),
    time: typeof j.date === "string" ? j.date : null, // local HH:MM
    timestamp: parseFloat(j.timestamp) || null,        // unix UTC
    sensorOk: !(j.SensorContactLost && String(j.SensorContactLost) !== "0"),
  };
}

// ── Endpoint: live "now" reading (current-only ground truth) ──────────────────
// GET /api/station/live?lat=..&lon=..  → ok:false (no error noise) where no live
// station exists, so the frontend can call it for any spot and skip the marker.
app.get("/api/station/live", async (req, res) => {
  const la = parseFloat(req.query.lat), lo = parseFloat(req.query.lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo))
    return res.status(400).json({ ok: false, error: "lat/lon required" });
  const st = findLiveStation(la, lo);
  if (!st) return res.json({ ok: false, error: "no_live_station" });

  const ck = `live:${st.key}`;
  const hit = cacheGet(ck);
  if (hit) return res.json({ ...hit, cached: true });
  try {
    const out = await fetchLiveSnapshot(st);
    if (out.ok) cacheSet(ck, out, 60 * 1000); // feed updates ~every 60 s
    res.json(out);
  } catch (e) {
    res.status(502).json({ ok: false, error: e.message });
  }
});

// ── Endpoint: gelernte Stunden-Bias-Korrektur (MOS) ───────────────────────────
// GET /api/station/mos?lat=..&lon=..  → 24 Stundenwerte des systematischen
// Fehlers zwischen Ensemble-Median und Beobachtung, oder ok:false (rauschfrei,
// wie /api/station/live), damit das Frontend die Route für jeden Spot aufrufen
// kann und die Korrektur einfach ausbleibt, wo es keine Station gibt.
//
// `km` gehört zwingend in die Antwort: der Client dämpft die Korrektur mit der
// Distanz (measuredWeight). Ein Flughafen 34 km entfernt hat den Eric von
// Vasiliki nicht gemessen — das darf nicht so aussehen, als hätte er.
app.get("/api/station/mos", async (req, res) => {
  const la = parseFloat(req.query.lat), lo = parseFloat(req.query.lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo))
    return res.status(400).json({ ok: false, error: "lat/lon required" });

  // Dieselben Radien wie die Ist-Overlays. Live-Stationen zuerst: wo beide
  // greifen, ist die Snapshot-Station die mit den saubereren Zeitstempeln.
  const live = findLiveStation(la, lo);
  const meas = live ? null : findMeasuredStation(la, lo);
  let st = live || meas;
  let key = st ? (live ? st.key : (st.wc || st.icao || st.station)) : null;
  // Automatisch zugeordnete ML-Station (Migration 013): springt ein, wo keine
  // feste Station passt — und schlägt eine MEASURED-Station, wenn sie deutlich
  // näher liegt und schon einen MOS hat (z. B. Methoni 13 km vs. Kalamata 32 km
  // für Gialova). LIVE-Stationen (In-Spot-Feeds) gewinnen immer.
  if (!live) {
    const ml = await findMlStation(la, lo);
    const measKm = meas ? haversineKm(la, lo, meas.lat, meas.lon) : Infinity;
    if (ml && (!meas || (ml.km < measKm * 0.7 && mlHasMos(ml.key)))) { st = ml; key = ml.key; }
  }
  if (!st) return res.json({ ok: false, error: "no_mos_station" });

  try {
    const ck = `mos:${key}`;
    let m = cacheGet(ck), cached = true;
    if (!m) {
      cached = false;
      const { getMosBias } = await import("./src/mos.mjs");
      m = getMosBias(getObsDb(), key);
      if (!m) return res.json({ ok: false, error: "no_mos_data", station: key });

      // Neural-Bias-Vorhersagen einmischen (falls trainiert) — je Vorlaufzeit
      const { getNeuralHourlyBias, getMeltemProb,
              MELTEMI_STATION_KEY } = await import("./src/neural_mos.mjs");
      const db = getObsDb();
      const nb0  = getNeuralHourlyBias(db, key, 0);
      const nb24 = getNeuralHourlyBias(db, key, 24);
      const nb48 = getNeuralHourlyBias(db, key, 48);
      if (nb0 || nb24 || nb48) {
        for (let h = 0; h < 24; h++) {
          if (!m.hours[h]) continue;
          if (nb0?.[h]  != null) m.hours[h].neuralBiasMs   = nb0[h];
          if (nb24?.[h] != null) m.hours[h].neuralBiasMs24 = nb24[h];
          if (nb48?.[h] != null) m.hours[h].neuralBiasMs48 = nb48[h];
        }
        m.neuralActive = true;
      }

      // Situativ: Netz × echte Prognose-Features der nächsten 72 h an der Station.
      // Nur wenn das Eval-Gate es freigegeben hat (activeFc); sonst bleibt es weg.
      const { predictSituational, loadFc72, getNeuralEval, validationTier } = await import("./src/neural_mos.mjs");
      const sit = predictSituational(db, key, loadFc72(db, key), { tz: st.tz || "UTC" });
      if (sit) { m.neuralFc = sit; m.neuralActive = true; }
      const ev = getNeuralEval(db, key);
      if (ev) m.neuralEval = { skill: ev.skill ?? null, maeRaw: ev.maeRaw ?? null, maeModel: ev.maeModel ?? null,
                               maeLinear: ev.maeLinear ?? null, active: !!ev.active, activeFc: !!ev.activeFc,
                               n: ev.n, trainedAt: ev.trainedAt, ...validationTier(ev) };

      // Meltemi-Wahrscheinlichkeit: live aus latestFcFeatures wenn vorhanden,
      // sonst aus app_meta (letzter Nightly-Job-Wert)
      if (key === MELTEMI_STATION_KEY) {
        const fcFeat = latestFcFeatures.get(key);
        const prob = fcFeat ? getMeltemProb(db, fcFeat, key) : null;
        if (prob != null) {
          m.meltemProb = prob;
        } else {
          const row = db.prepare("SELECT value FROM app_meta WHERE key='meltemi_prob'").get();
          if (row) { try { m.meltemProb = JSON.parse(row.value).prob; } catch {} }
        }
      }

      cacheSet(ck, m, 30 * 60_000); // situativ: Features ändern sich stündlich
    }
    res.json({
      ok: true, ...m, cached,
      station: { key, label: st.label, km: Math.round(haversineKm(la, lo, st.lat, st.lon) * 10) / 10 },
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── Endpoint: current observation ─────────────────────────────────────────────
app.get("/api/station/current", async (req, res) => {
  if (!KEY) return res.status(503).json({ ok: false, error: "API key not configured" });
  const { lat, lon } = req.query;
  if (!lat || !lon) return res.status(400).json({ ok: false, error: "lat/lon required" });
  try {
    res.json(await weatherbitCurrent(lat, lon));
  } catch (e) {
    res.status(502).json({ ok: false, error: e.message });
  }
});

// ── Endpoint: real weather stations near a point (Meteostat + Weatherbit) ─────
// Discovery is keyless (Meteostat bulk metadata); current wind for the nearest
// few stations comes from the existing Weatherbit-backed cache (quota-bounded).
// Radius adapts: widen 25→50→75 km until at least 5 stations are found.
app.get("/api/station/nearby", async (req, res) => {
  const { lat, lon } = req.query;
  const la = parseFloat(lat), lo = parseFloat(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo))
    return res.status(400).json({ ok: false, error: "lat/lon required", stations: [] });

  const list = await getStationList();
  if (!list.length)
    return res.json({ ok: false, error: "station list unavailable", stations: [] });

  // Cheap bounding-box prefilter before the haversine pass (lon widens by 1/cos).
  const box = 1.1, lonBox = box / Math.max(0.2, Math.cos(la * Math.PI / 180));
  const withDist = [];
  for (const s of list) {
    if (Math.abs(s.lat - la) > box || Math.abs(s.lon - lo) > lonBox) continue;
    withDist.push({ ...s, distanceKm: haversineKm(la, lo, s.lat, s.lon) });
  }
  withDist.sort((a, b) => a.distanceKm - b.distanceKm);

  let radiusKm = 75, chosen = [];
  for (const rad of [25, 50, 75]) {
    chosen = withDist.filter(s => s.distanceKm <= rad);
    radiusKm = rad;
    if (chosen.length >= 5) break;
  }
  chosen = chosen.slice(0, 8);

  // Baseline: current MODEL wind at every station in one keyless Open-Meteo call,
  // so the panel always has data (src:"model").
  try {
    const model = await openMeteoCurrentBatch(chosen);
    for (const s of chosen) {
      const m = model.get(`${s.lat},${s.lon}`);
      if (m) { s.wind = m.wind; s.gust = m.gust; s.dir = m.dir; s.temp = m.temp; s.src = "model"; }
    }
  } catch (e) { /* stations stay metadata-only */ }

  // Upgrade the nearest few to REAL Weatherbit observations while quota lasts;
  // on any failure (e.g. 429) silently keep the model baseline.
  const liveCount = KEY ? Math.min(NEARBY_MAX_LIVE, chosen.length) : 0;
  await Promise.all(chosen.slice(0, liveCount).map(async (s) => {
    try {
      const cur = await weatherbitCurrent(s.lat, s.lon);
      if (cur && cur.ok) {
        s.wind = cur.wind; s.gust = cur.gust; s.dir = cur.dir;
        s.temp = cur.temp; s.obs_time = cur.obs_time; s.src = "obs";
      }
    } catch (e) { /* keep model baseline */ }
  }));

  res.json({
    ok: true, radiusKm,
    stations: chosen.map(s => ({
      id: s.id, name: s.name, country: s.country,
      lat: s.lat, lon: s.lon, elev: s.elev,
      km: Math.round(s.distanceKm),
      wind: s.wind ?? null, gust: s.gust ?? null, dir: s.dir ?? null,
      temp: s.temp ?? null, obs_time: s.obs_time ?? null,
      src: s.src || null, live: !!s.src,
    })),
  });
});

// ── Endpoint: station-vs-model wind bias (Meteostat history + Open-Meteo archive)
// Picks the nearest real station that has hourly history and returns the
// systematic wind bias over an overlapping window. Cached 24h (bias is stable
// and the source is a multi-MB bulk download).
app.get("/api/station/bias", async (req, res) => {
  const la = parseFloat(req.query.lat), lo = parseFloat(req.query.lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo))
    return res.status(400).json({ ok: false, error: "lat/lon required" });

  const ck = `bias:${la.toFixed(3)}:${lo.toFixed(3)}`;
  const hit = cacheGet(ck);
  if (hit) return res.json({ ...hit, cached: true });

  const list = await getStationList();
  if (!list.length) return res.json({ ok: false, error: "station list unavailable" });

  const box = 1.1, lonBox = box / Math.max(0.2, Math.cos(la * Math.PI / 180));
  const cand = [];
  for (const s of list) {
    if (!s.he) continue; // only stations with hourly history
    if (Math.abs(s.lat - la) > box || Math.abs(s.lon - lo) > lonBox) continue;
    const km = haversineKm(la, lo, s.lat, s.lon);
    if (km <= BIAS_MAX_STATION_KM) cand.push({ ...s, km });
  }
  cand.sort((a, b) => a.km - b.km);

  for (const st of cand.slice(0, 3)) {
    try {
      const b = await computeStationBias(st);
      if (b.ok) {
        const out = {
          station: { id: st.id, name: st.name, country: st.country, km: Math.round(st.km) },
          ...b,
        };
        cacheSet(ck, out, 24 * 60 * 60 * 1000);
        return res.json(out);
      }
    } catch (e) { /* try the next-nearest station */ }
  }
  res.json({ ok: false, error: "no_usable_station_history" });
});

// ── Endpoint: historical hourly observations ──────────────────────────────────
app.get("/api/station/history", async (req, res) => {
  if (!KEY) return res.status(503).json({ ok: false, error: "API key not configured" });
  const latF = parseFloat(req.query.lat), lonF = parseFloat(req.query.lon);
  if (isNaN(latF) || isNaN(lonF) || latF < -90 || latF > 90 || lonF < -180 || lonF > 180)
    return res.status(400).json({ ok: false, error: "lat/lon required and must be valid coordinates" });
  const daysRaw = parseInt(req.query.days || "7", 10);
  const days = Math.min(isNaN(daysRaw) ? 7 : daysRaw, 10);

  const ck = `hist:${latF}:${lonF}:${days}`;
  const hit = cacheGet(ck);
  if (hit) return res.json({ ...hit, cached: true });

  try {
    const end = new Date();
    const start = new Date(); start.setDate(end.getDate() - days);
    const fmt = d => d.toISOString().split("T")[0];
    const url = `https://api.weatherbit.io/v2.0/history/hourly`
      + `?lat=${latF}&lon=${lonF}&start_date=${fmt(start)}&end_date=${fmt(end)}`
      + `&units=M&key=${KEY}`;
    const r = await fetch(url);
    const j = await r.json();
    const norm = normalizeHistory(j);
    if (norm.ok) cacheSet(ck, norm, CACHE_TTL.history);
    res.json(norm);
  } catch (e) {
    res.status(502).json({ ok: false, error: e.message });
  }
});

app.get("/api/station/health", (_req, res) => res.json({ ok: true, keyConfigured: !!KEY }));

// obs-history: letzte N Tage Beobachtungen + MOS-Bias-Profil + ML-Paare (Maik/Tom).
// Benötigt eingeloggte Session (requireAuth). Separater Pfad um Konflikt mit dem
// Weatherbit-basierten /api/station/history?lat=..&lon=.. zu vermeiden.
app.get("/api/station/obs-history", async (req, res, next) => {
  const { requireAuth } = await import("./src/auth.middleware.mjs");
  requireAuth(req, res, async () => {
    try {
      const days  = Math.min(parseInt(req.query.days) || 5, 14);
      const db    = getObsDb();
      const cutoff = new Date(Date.now() - days * 86400000).toISOString();

      const obs = db.prepare(
        `SELECT station_key, ts, wind_ms, gust_ms FROM station_obs
         WHERE ts >= ? ORDER BY station_key, ts`
      ).all(cutoff);

      const mos = db.prepare(
        `SELECT station_key, hour_local, bias_ms, bias_shrunk_ms,
                obs_median_ms, pred_median_ms, n_samples
         FROM station_mos_bias ORDER BY station_key, hour_local`
      ).all();

      const ml = db.prepare(
        `SELECT station_key, ts, obs_wind_ms, fc_wind_ms, bias_ms, hour_local
         FROM ml_samples WHERE fc_lead_hours=0 AND ts >= ?
         AND obs_wind_ms IS NOT NULL ORDER BY station_key, ts`
      ).all(cutoff);

      res.json({ ok: true, days, obs, mos, ml });
    } catch (e) {
      next(e);
    }
  });
});

// Count of users with at least one unexpired Better-Auth session.
app.get("/api/stats/active-users", (req, res) => {
  if (!adminGuardSilent(req, res)) return;
  try {
    const row = getAdminDb().prepare(
      "SELECT COUNT(DISTINCT userId) AS n FROM session WHERE expiresAt > ?"
    ).get(new Date().toISOString());
    res.json({ activeUsers: row?.n ?? 0 });
  } catch (e) {
    res.json({ activeUsers: 0 });
  }
});

// ══ ADMIN ENDPOINTS ══════════════════════════════════════════════════════════
// All require a valid X-Admin-Token. Only whitelisted actions — never arbitrary
// shell. execFile (not exec) prevents shell injection.

// Login: frontend sends the password; server checks it against ADMIN_PASSWORD
// (from the env file) and, only on success, returns the admin token. This keeps
// both the password and the token out of the frontend source code.
app.post("/api/admin/login", (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const rec = adminFails.get(ip);
  if (rec && rec.until > now) {
    return res.status(429).json({ ok: false, error: "Zu viele Fehlversuche. Bitte später erneut." });
  }
  if (!ADMIN_PASSWORD || !ADMIN_TOKEN) {
    return res.status(403).json({ ok: false, error: "Admin nicht konfiguriert (ADMIN_PASSWORD/ADMIN_TOKEN fehlen)." });
  }
  const pw = (req.body && req.body.password) || "";
  const a = Buffer.from(String(pw));
  const b = Buffer.from(ADMIN_PASSWORD);
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!valid) {
    const f = adminFails.get(ip) || { count: 0, until: 0 };
    f.count += 1;
    if (f.count >= MAX_FAILS) { f.until = now + LOCK_MS; f.count = 0; }
    adminFails.set(ip, f);
    return res.status(401).json({ ok: false, error: "Falsches Passwort." });
  }
  adminFails.delete(ip);
  res.json({ ok: true, token: ADMIN_TOKEN });
});

// Returns the logged-in user's admin status. Session-based, no fail counting.
app.get("/api/admin/me", async (req, res) => {
  try {
    const { auth } = await import("./src/auth.mjs");
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) return res.json({ ok: true, isAdmin: false });
    const db = getAdminDb();
    const row = db.prepare("SELECT is_admin FROM user WHERE id = ?").get(session.user.id);
    res.json({ ok: true, isAdmin: !!(row?.is_admin) });
  } catch (e) {
    res.json({ ok: true, isAdmin: false });
  }
});

// Token without password for logged-in admins.
// X-WF-Admin: 1 header required (CSRF protection: a cross-origin link can't set custom headers).
app.post("/api/admin/session-login", async (req, res) => {
  if (req.headers["x-wf-admin"] !== "1") {
    return res.status(403).json({ ok: false, error: "X-WF-Admin-Header fehlt." });
  }
  if (!ADMIN_TOKEN) {
    return res.status(403).json({ ok: false, error: "Admin nicht konfiguriert (ADMIN_TOKEN fehlt)." });
  }
  try {
    const { auth } = await import("./src/auth.mjs");
    const session = await auth.api.getSession({ headers: req.headers });
    if (!session?.user) return res.status(401).json({ ok: false, error: "Nicht eingeloggt." });
    const db = getAdminDb();
    const row = db.prepare("SELECT is_admin FROM user WHERE id = ?").get(session.user.id);
    if (!row?.is_admin) return res.status(403).json({ ok: false, error: "Kein Admin-Zugang." });
    res.json({ ok: true, token: ADMIN_TOKEN });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Run deploy.sh and stream back the combined output
app.get("/api/admin/deploy", (req, res) => {
  if (!adminGuard(req, res)) return;
  execFile("/usr/bin/sudo", ["/bin/bash", DEPLOY_SCRIPT], { cwd: APP_DIR, timeout: 120000, maxBuffer: 1024 * 1024 },
    (err, stdout, stderr) => {
      res.json({
        ok: !err,
        action: "deploy",
        exitCode: err ? (err.code || 1) : 0,
        output: (stdout || "") + (stderr ? "\n[stderr]\n" + stderr : ""),
      });
    });
});

// Restart the proxy service (systemctl)
app.get("/api/admin/restart-proxy", (req, res) => {
  if (!adminGuard(req, res)) return;
  execFile("/usr/bin/sudo", ["/usr/bin/systemctl", "restart", "windfoil-proxy"], { timeout: 20000 },
    (err, stdout, stderr) => {
      res.json({ ok: !err, action: "restart-proxy", output: err ? (stderr || err.message) : "Proxy neu gestartet." });
    });
});

// Status of services + git revision
app.get("/api/admin/status", (req, res) => {
  if (!adminGuard(req, res)) return;
  execFile("/bin/bash", ["-c",
    "echo '== nginx =='; sudo /usr/bin/systemctl is-active nginx; " +
    "echo '== proxy =='; sudo /usr/bin/systemctl is-active windfoil-proxy; " +
    "echo '== git =='; git -C " + APP_DIR + " log --oneline -3 2>/dev/null; " +
    "echo '== uptime =='; uptime"
  ], { timeout: 15000 }, (err, stdout, stderr) => {
    res.json({ ok: !err, action: "status", output: (stdout || "") + (stderr || "") });
  });
});

// Lightweight check the frontend uses to confirm admin is enabled + token valid
app.get("/api/admin/check", (req, res) => {
  if (!adminGuard(req, res)) return;
  res.json({ ok: true });
});

// ── User management (Better Auth user/account/session tables) ─────────────────
// List all registered users with their enable/disable state.
app.get("/api/admin/users", (req, res) => {
  if (!adminGuard(req, res)) return;
  try {
    const db = getAdminDb();
    const ownerEmails = (process.env.ADMIN_EMAILS || "").split(",").map(e => e.trim()).filter(Boolean);
    const users = db.prepare(
      "SELECT id, email, name, emailVerified, createdAt, COALESCE(disabled,0) AS disabled, COALESCE(is_admin,0) AS is_admin " +
      "FROM user ORDER BY createdAt"
    ).all().map(u => ({ ...u, isOwner: ownerEmails.includes(u.email) }));
    res.json({ ok: true, users });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Enable/disable a user. Disabling also clears their sessions so the change
// takes effect immediately (and the sign-in hook blocks any new session).
app.post("/api/admin/users/set-disabled", (req, res) => {
  if (!adminGuard(req, res)) return;
  const id = req.body && req.body.id;
  const disabled = req.body && req.body.disabled ? 1 : 0;
  if (!id) return res.status(400).json({ ok: false, error: "User-ID fehlt." });
  try {
    const db = getAdminDb();
    const u = db.prepare("SELECT email FROM user WHERE id = ?").get(id);
    if (!u) return res.status(404).json({ ok: false, error: "User nicht gefunden." });
    const ownerEmails = (process.env.ADMIN_EMAILS || "").split(",").map(e => e.trim()).filter(Boolean);
    if (disabled && ownerEmails.includes(u.email)) {
      return res.status(403).json({ ok: false, error: "Owner-Konten können nicht gesperrt werden." });
    }
    db.prepare("UPDATE user SET disabled = ?, updatedAt = ? WHERE id = ?")
      .run(disabled, new Date().toISOString(), id);
    if (disabled) db.prepare("DELETE FROM session WHERE userId = ?").run(id);
    res.json({ ok: true, id, disabled });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Grant or revoke admin role.
app.post("/api/admin/users/set-admin", (req, res) => {
  if (!adminGuard(req, res)) return;
  const id = req.body && req.body.id;
  const isAdmin = req.body && req.body.isAdmin ? 1 : 0;
  if (!id) return res.status(400).json({ ok: false, error: "User-ID fehlt." });
  try {
    const db = getAdminDb();
    const u = db.prepare("SELECT email FROM user WHERE id = ?").get(id);
    if (!u) return res.status(404).json({ ok: false, error: "User nicht gefunden." });
    const ownerEmails = (process.env.ADMIN_EMAILS || "").split(",").map(e => e.trim()).filter(Boolean);
    if (!isAdmin && ownerEmails.includes(u.email)) {
      return res.status(403).json({ ok: false, error: "Owner-Konten können nicht herabgestuft werden." });
    }
    db.prepare("UPDATE user SET is_admin = ?, updatedAt = ? WHERE id = ?")
      .run(isAdmin, new Date().toISOString(), id);
    if (!isAdmin) db.prepare("DELETE FROM session WHERE userId = ?").run(id);
    res.json({ ok: true, id, isAdmin });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Reset a user's password. Hashes with Better Auth's own hasher so the new
// password verifies on the next login, then clears sessions to force re-login.
app.post("/api/admin/users/reset-password", async (req, res) => {
  if (!adminGuard(req, res)) return;
  const id = req.body && req.body.id;
  if (!id) return res.status(400).json({ ok: false, error: "User-ID fehlt." });
  // If no password provided, generate a secure random one (16 hex chars = 128 bit).
  const supplied = (req.body && req.body.password) ? String(req.body.password) : null;
  const password = supplied || crypto.randomBytes(8).toString("hex");
  if (password.length < 10) {
    return res.status(400).json({ ok: false, error: "Passwort muss mindestens 10 Zeichen haben." });
  }
  try {
    const db = getAdminDb();
    const acct = db.prepare(
      "SELECT id FROM account WHERE userId = ? AND providerId = 'credential'"
    ).get(id);
    if (!acct) return res.status(404).json({ ok: false, error: "Kein Passwort-Konto für diesen User." });
    const { auth } = await import("./src/auth.mjs");
    const ctx = await auth.$context;
    const hash = await ctx.password.hash(password);
    const now = new Date().toISOString();
    db.prepare("UPDATE account SET password = ?, updatedAt = ? WHERE id = ?").run(hash, now, acct.id);
    db.prepare("DELETE FROM session WHERE userId = ?").run(id);
    // Return the new password only when it was auto-generated (not when caller supplied it).
    res.json({ ok: true, id, ...(supplied ? {} : { newPassword: password }) });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Permanently delete a user and everything they own. All user-owned tables
// (account, session, spots, rider_profiles, equipment, sessions, entitlements,
// spot_calibration, user_locations, user_prefs) cascade from `user` — but the
// app `sessions` table holds a RESTRICT FK to `spots` (also a child of `user`),
// so a single cascade could trip on delete order. We therefore clear the user's
// `sessions` rows first, then delete the user, inside one transaction.
app.post("/api/admin/users/delete", (req, res) => {
  if (!adminGuard(req, res)) return;
  const id = req.body && req.body.id;
  if (!id) return res.status(400).json({ ok: false, error: "User-ID fehlt." });
  try {
    const db = getAdminDb();
    const u = db.prepare("SELECT email FROM user WHERE id = ?").get(id);
    if (!u) return res.status(404).json({ ok: false, error: "User nicht gefunden." });
    const ownerEmails = (process.env.ADMIN_EMAILS || "").split(",").map(e => e.trim()).filter(Boolean);
    if (ownerEmails.includes(u.email)) {
      return res.status(403).json({ ok: false, error: "Owner-Konten können nicht gelöscht werden." });
    }
    const tx = db.transaction((uid) => {
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(uid); // clears RESTRICT on spots
      db.prepare("DELETE FROM user WHERE id = ?").run(uid);          // cascades the rest
    });
    tx(id);
    res.json({ ok: true, id, email: u.email });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});



// ── Station-Obs-Poller ────────────────────────────────────────────────────────
// Logt alle 10 min die aktuellen Stationswerte (LIVE_STATIONS ∪ MEASURED_STATIONS)
// in station_obs (Migration 006). Nutzt eine eigene better-sqlite3-Verbindung
// auf dieselbe DB-Datei (WAL erlaubt parallele Writer). Blockiert den Serverstart
// NICHT (setInterval), crasht NICHT bei Stationsfehlern (try/catch pro Station).
const OBS_POLL_MS = 600_000; // 10 Minuten

// Ab der Marke app_meta['mos_obs_epoch'] sind station_obs.ts echte UTC-Instants.
// Alle Zeilen DAVOR stammen aus MEASURED_STATIONS mit UTC-indizierten Lokalstunden
// (Phasenfehler, siehe Kommentar in pollStationObs) und dürfen NICHT in die
// MOS-Statistik. Nicht rückwirkend korrigierbar, weil der Offset je Station und
// Datum (DST) variiert.
//
// Die Marke ist bewusst KEINE Konstante: der Fix wird erst mit dem Service-Neustart
// aktiv, und wann der passiert, weiss der Code beim Ausrollen nicht. Ein
// hartkodierter Wert wäre entweder zu früh (nimmt kaputte Zeilen mit) oder zu spät
// (wirft gute weg). Stattdessen setzt der GEFIXTE Poller sie beim ersten Lauf selbst
// per INSERT OR IGNORE — damit ist sie per Konstruktion exakt der Zeitpunkt, ab dem
// die Daten stimmen. Siehe markObsEpoch() in src/mos.mjs und Migration 007.

let obsDb = null;
function getObsDb() {
  if (!obsDb) {
    obsDb = new Database(DB_PATH);
    obsDb.pragma("journal_mode = WAL");
    obsDb.pragma("busy_timeout = 5000");
    obsDb.pragma("foreign_keys = ON");
    // Prepared Statements werden einmalig erstellt und wiederverwendet.
    obsDb._insertObs = obsDb.prepare(
      `INSERT OR IGNORE INTO station_obs (station_key, ts, wind_ms, gust_ms, lat, lon)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    obsDb._pruneObs = obsDb.prepare(
      `DELETE FROM station_obs WHERE ts < ?`
    );
    obsDb._insertMlSample = obsDb.prepare(
      `INSERT OR IGNORE INTO ml_samples
         (station_key, ts, fc_lead_hours, hour_local, month, obs_wind_ms, obs_gust_ms,
          fc_wind_ms, fc_dir_deg, fc_pressure_hpa, fc_temp_c, fc_cape, bias_ms)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    );
    obsDb._pruneMlSamples = obsDb.prepare(
      `DELETE FROM ml_samples WHERE ts < ?`
    );
    obsDb._insertFcArchive = obsDb.prepare(
      `INSERT OR IGNORE INTO forecast_archive
         (station_key, issued_at, target_ts, lead_hours,
          fc_wind_ms, fc_dir_deg, fc_pressure_hpa, fc_temp_c, fc_cape)
       VALUES (?,?,?,?,?,?,?,?,?)`
    );
    obsDb._pruneFcArchive = obsDb.prepare(
      `DELETE FROM forecast_archive WHERE issued_at < ?`
    );
  }
  return obsDb;
}

// Speichert t+24h/t+48h Forecast-Snapshots in forecast_archive.
function storeFcArchive(stKey, issuedAt, ahead) {
  if (!ahead || !ahead.length) return;
  try {
    const db = getObsDb();
    for (const a of ahead) {
      if (!a.targetTs || a.fc_wind_ms == null) continue;
      db._insertFcArchive.run(
        stKey, issuedAt, a.targetTs, a.leadHours,
        a.fc_wind_ms, a.fc_dir_deg, a.fc_pressure_hpa, a.fc_temp_c, a.fc_cape
      );
    }
  } catch (e) {
    console.warn(`[fc-archive] ${stKey} insert error:`, e.message);
  }
}

// Letztes Forecast-Feature-Set je Station (für Meltemi-Klassifikator-Inferenz).
const latestFcFeatures = new Map();

// Holt den aktuellen Stundenwert + t+24h/t+48h-Prognosen aus Open-Meteo.
// Gibt { now, ahead } zurück, wobei ahead[0]=t+24h, ahead[1]=t+48h.
// now: {wind, dir, pressure, temp, cape, targetTs}
// ahead: Array von {leadHours, fc_wind_ms, fc_dir_deg, ... targetTs}
async function fetchCurrentFcFeatures(lat, lon) {
  try {
    const p = new URLSearchParams({
      latitude: lat, longitude: lon,
      hourly: 'windspeed_10m,winddirection_10m,surface_pressure,temperature_2m,cape',
      wind_speed_unit: 'ms', forecast_days: 3, timezone: 'UTC',
    });
    const ctrl = new AbortController();
    const tid  = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${p}`, { signal: ctrl.signal })
                .finally(() => clearTimeout(tid));
    const j = await r.json();
    if (!j?.hourly?.time) return null;
    const h    = j.hourly;
    const nowMs = Date.now();
    const nowH  = new Date().getUTCHours();
    const idx0  = h.time.findIndex(t => parseInt(t.slice(11,13),10) === nowH
                                     && Math.abs(new Date(t+'Z').getTime() - nowMs) < 3600000);
    if (idx0 < 0) return null;

    const pick = idx => idx >= 0 && idx < h.time.length ? {
      fc_wind_ms:      h.windspeed_10m[idx]      ?? null,
      fc_dir_deg:      h.winddirection_10m?.[idx] ?? null,
      fc_pressure_hpa: h.surface_pressure?.[idx]  ?? null,
      fc_temp_c:       h.temperature_2m?.[idx]    ?? null,
      fc_cape:         h.cape?.[idx]              ?? null,
      targetTs:        h.time[idx] ? h.time[idx] + 'Z' : null,
    } : null;

    const now   = pick(idx0);
    const ahead = [24, 48].map(lh => {
      const f = pick(idx0 + lh);
      return f ? { leadHours: lh, ...f } : null;
    }).filter(Boolean);

    return { now, ahead, hourly: h };
  } catch { return null; }
}

// 72-h-Features je Station für die situative Neural-Vorhersage (/api/station/mos).
function storeFc72(stKey, hourly) {
  if (!hourly) return;
  import("./src/neural_mos.mjs")
    .then(m => m.saveFc72(getObsDb(), stKey, hourly))
    .catch(e => console.warn(`[fc72] ${stKey}:`, e.message));
}

async function pollStationObs() {
  const ts = new Date().toISOString();
  const prune14d = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();

  // Erster Lauf DIESES (gefixten) Pollers setzt die MOS-Epoche auf `ts` — genau
  // den Zeitstempel, den die gleich folgenden Inserts tragen. INSERT OR IGNORE:
  // jeder spätere Lauf lässt die Marke unangetastet. Ein Fehler hier darf den
  // Poll nicht verhindern; ohne Marke lehnt der MOS-Job einfach ab.
  try {
    const { markObsEpoch } = await import("./src/mos.mjs");
    markObsEpoch(getObsDb(), ts);
  } catch (e) {
    console.warn("[obs-poller] mos epoch mark failed:", e.message);
  }

  // ── LIVE_STATIONS (snapshot feed, z.B. Talamone) ──────────────────────────
  for (const st of LIVE_STATIONS) {
    try {
      const snap = await fetchLiveSnapshot(st);
      if (!snap.ok || snap.sensorOk === false) {
        console.log(`[obs-poller] ${st.key}: skip (ok=${snap.ok}, sensor=${snap.sensorOk})`);
        continue;
      }
      if (snap.wind == null) {
        console.log(`[obs-poller] ${st.key}: skip (no wind value)`);
        continue;
      }
      getObsDb()._insertObs.run(st.key, ts, snap.wind, snap.gust ?? null, st.lat, st.lon);
      // ML-Sample + Forecast-Archive: Forecast-Features parallel holen
      fetchCurrentFcFeatures(st.lat, st.lon).then(fcResult => {
        if (!fcResult?.now) return;
        storeFc72(stKey, fcResult.hourly);
        const { now: fc, ahead } = fcResult;
        const { hour: h, date: day } = localPartsTZ(Date.now() / 1000, st.tz);
        const mo = parseInt(day.slice(5,7), 10);
        const bias = fc.fc_wind_ms != null ? Math.round((snap.wind - fc.fc_wind_ms) * 100) / 100 : null;
        const db = getObsDb();
        // lead=0: Beobachtung + aktueller Forecast
        db._insertMlSample.run(
          st.key, ts, 0, h, mo, snap.wind, snap.gust ?? null,
          fc.fc_wind_ms, fc.fc_dir_deg, fc.fc_pressure_hpa, fc.fc_temp_c, fc.fc_cape, bias
        );
        // lead=24/48: Forecast für t+24h und t+48h (obs kommt später via lead=0-Record)
        for (const a of ahead) {
          if (!a?.targetTs || a.fc_wind_ms == null) continue;
          const { hour: ah, date: ad } = localPartsTZ(new Date(a.targetTs).getTime() / 1000, st.tz);
          const am = parseInt(ad.slice(5,7), 10);
          db._insertMlSample.run(
            st.key, a.targetTs, a.leadHours, ah, am, null, null,
            a.fc_wind_ms, a.fc_dir_deg, a.fc_pressure_hpa, a.fc_temp_c, a.fc_cape, null
          );
        }
        latestFcFeatures.set(st.key, { ...fc, hour_local: h, month: mo, ts });
        storeFcArchive(st.key, ts, ahead);
      }).catch(() => {});
    } catch (e) {
      console.warn(`[obs-poller] ${st.key} error:`, e.message);
    }
  }

  // ── MEASURED_STATIONS (tägliche Serien: Torbole/Ulcinj/LGPZ) ─────────────
  // Wir holen die aktuelle Stunde aus der heutigen Tagesserie.
  //
  // WICHTIG (Fix v3.21.0): fetchMeasuredDay* füllen ihre 24-Slot-Arrays
  // STATIONSLOKAL (localPartsTZ(ep, st.tz) → wind[hour]). Früher wurde hier mit
  // new Date().getUTCHours() indiziert — das verschob jede Beobachtung um den
  // UTC-Offset (Torbole +2 h). Bei einem stark tagesgangabhängigen Signal
  // (12h→14h: 4.2→5.6 m/s) erzeugt das ±1.4 m/s Scheinbias und macht jede
  // stundenweise MOS-Statistik unbrauchbar. Datum ebenso: ein UTC-Datum für eine
  // lokale Tagesserie ist nahe lokaler Mitternacht um einen Tag daneben.
  for (const st of MEASURED_STATIONS) {
    const stKey = st.wc || st.icao || st.station;
    try {
      const { date: localDate, hour: localHour } = localPartsTZ(Date.now() / 1000, st.tz);
      let dayResult;
      if (st.type === "neverin") {
        dayResult = await fetchMeasuredDayNeverin(st, localDate);
      } else if (st.type === "metar") {
        dayResult = await fetchMeasuredDayMetar(st, localDate);
      } else {
        dayResult = await fetchMeasuredDay(st, localDate);
      }
      if (!dayResult.ok) {
        console.log(`[obs-poller] ${stKey}: skip (${dayResult.error})`);
        continue;
      }
      // Aktuelle Stunde in STATIONS-Zeitzone aus der Tagesserie nehmen
      const wind = dayResult.hourly.wind[localHour];
      const gust = dayResult.hourly.gust ? dayResult.hourly.gust[localHour] : null;
      if (wind == null) {
        console.log(`[obs-poller] ${stKey}: skip (no wind for local hour ${localHour})`);
        continue;
      }
      getObsDb()._insertObs.run(stKey, ts, wind, gust ?? null, st.lat, st.lon);
      // ML-Sample + Forecast-Archive: Forecast-Features parallel holen
      fetchCurrentFcFeatures(st.lat, st.lon).then(fcResult => {
        if (!fcResult?.now) return;
        storeFc72(stKey, fcResult.hourly);
        const { now: fc, ahead } = fcResult;
        const mo = parseInt(localDate.slice(5,7), 10);
        const bias = fc.fc_wind_ms != null ? Math.round((wind - fc.fc_wind_ms) * 100) / 100 : null;
        const db = getObsDb();
        // lead=0: Beobachtung + aktueller Forecast
        db._insertMlSample.run(
          stKey, ts, 0, localHour, mo, wind, gust ?? null,
          fc.fc_wind_ms, fc.fc_dir_deg, fc.fc_pressure_hpa, fc.fc_temp_c, fc.fc_cape, bias
        );
        // lead=24/48: Forecast für t+24h und t+48h
        for (const a of ahead) {
          if (!a?.targetTs || a.fc_wind_ms == null) continue;
          const { hour: ah, date: ad } = localPartsTZ(new Date(a.targetTs).getTime() / 1000, st.tz);
          const am = parseInt(ad.slice(5,7), 10);
          db._insertMlSample.run(
            stKey, a.targetTs, a.leadHours, ah, am, null, null,
            a.fc_wind_ms, a.fc_dir_deg, a.fc_pressure_hpa, a.fc_temp_c, a.fc_cape, null
          );
        }
        latestFcFeatures.set(stKey, { ...fc, hour_local: localHour, month: mo, ts });
        storeFcArchive(stKey, ts, ahead);
      }).catch(() => {});
    } catch (e) {
      console.warn(`[obs-poller] ${stKey} error:`, e.message);
    }
  }

  // ── Prune: station_obs älter 14 Tage, ml_samples älter 90 Tage ───────────
  try {
    getObsDb()._pruneObs.run(prune14d);
  } catch (e) {
    console.warn("[obs-poller] prune error:", e.message);
  }
  try {
    const prune90d = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const r = getObsDb()._pruneMlSamples.run(prune90d);
    if (r.changes > 0) console.log(`[obs-poller] pruned ${r.changes} ml_samples older than 90d`);
  } catch (e) {
    console.warn("[obs-poller] ml_samples prune error:", e.message);
  }
  try {
    const prune90d = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const r = getObsDb()._pruneFcArchive.run(prune90d);
    if (r.changes > 0) console.log(`[obs-poller] pruned ${r.changes} fc_archive rows older than 90d`);
  } catch (e) {
    console.warn("[obs-poller] fc_archive prune error:", e.message);
  }
}

// Sofortlauf + Intervall. Fehler des ersten Laufs crashen NICHT den Server.
pollStationObs().catch(e => console.warn("[obs-poller] initial poll error:", e.message));
setInterval(() => {
  pollStationObs().catch(e => console.warn("[obs-poller] poll error:", e.message));
}, OBS_POLL_MS);

// ── MOS-Job (gelernte Stunden-Bias-Korrektur) ────────────────────────────────
// Verdichtet station_obs zu einem Sample je (Station, lokaler Tag, lokale Stunde),
// holt dazu über historical-forecast-api den Ensemble-Median, den die Modelle
// damals vorhergesagt haben, und schreibt den stundenweisen Median der Differenz
// nach station_mos_bias. Details und Begründungen: src/mos.mjs.
const MOS_JOB_MS       = 24 * 60 * 60 * 1000;
const MOS_JOB_DELAY_MS = 90_000; // hält den Boot-Pfad frei und meidet den WAL-Race
                                 // mit dem ersten Poll (der die Epoche setzt)

// Beide Stationsquellen auf eine Form bringen. MEASURED_STATIONS haben keinen
// einheitlichen Schlüssel — station_obs nutzt dieselbe wc||icao||station-Ableitung
// wie der Poller; sie muss hier identisch sein, sonst findet der Job keine Zeilen.
// obsPreFixValid: LIVE_STATIONS waren vom Phasenfehler nie betroffen. Sie holen
// einen Momentanwert und schreiben ihn unter dem echten Poll-Zeitstempel weg —
// es gibt dort keine Stundenindizierung, die daneben liegen könnte. Ihre Historie
// vor der MOS-Epoche ist deshalb gültig und wird mitgelernt.
function mosStations() {
  return [
    ...LIVE_STATIONS.map(s => ({
      key: s.key, lat: s.lat, lon: s.lon, tz: s.tz, obsPreFixValid: true,
      label: s.label,
    })),
    ...MEASURED_STATIONS.map(s => ({
      key: s.wc || s.icao || s.station, lat: s.lat, lon: s.lon, tz: s.tz, label: s.label,
    })),
  ];
}

// Fest konfigurierte Stationen ∪ automatisch zugeordnete ML-Stationen. Die
// ML-Stationen haben echte UTC-Zeitstempel (kein Phasenfehler) → obsPreFixValid.
async function allMosStations() {
  const base = mosStations();
  const seen = new Set(base.map(s => s.key));
  const ml = (await getMlStations())
    .filter(s => s.enabled && !seen.has(s.key))
    .map(s => ({ key: s.key, lat: s.lat, lon: s.lon, tz: s.tz, label: s.label, obsPreFixValid: true }));
  return [...base, ...ml];
}

const yieldLoop = () => new Promise(r => setImmediate(r));

// Ein Lauf zur Zeit — Nightly, /admin/mos/recompute, Train und Post-Backfill
// teilen sich CPU (synchrones Training) und das Open-Meteo-Budget.
let mosInFlight = null;
function runMos(reason) {
  if (mosInFlight) {
    console.log(`[mos] ${reason}: läuft bereits — hänge mich an`);
    return mosInFlight;
  }
  mosInFlight = runMosOnce(reason).finally(() => { mosInFlight = null; });
  return mosInFlight;
}

async function runMosOnce(reason) {
  const { runMosJob } = await import("./src/mos.mjs");
  const stations = await allMosStations();
  const out = await runMosJob(getObsDb(), stations);
  if (!out.ok) {
    console.warn(`[mos] ${reason}: skipped — ${out.error}`);
  } else {
    const summary = out.results
      .map(r => r.ok ? `${r.station}=${r.usableHours}/${r.hours}h (n≤${r.maxN})`
                     : `${r.station}!${r.error}`)
      .join(" ");
    console.log(`[mos] ${reason}: rollup ${out.rollup.rows} rows · ${summary}`);
  }

  // ── Neural MOS + Meltemi-Klassifikator ─────────────────────────────────────
  try {
    const { trainNeuralMos, trainMeltemClassifier, getMeltemProb,
            MELTEMI_STATION_KEY } = await import("./src/neural_mos.mjs");
    const db = getObsDb();

    out.neural = [];
    for (const st of stations) {
      const nr = trainNeuralMos(db, st.key);
      out.neural.push({ station: st.key, ok: nr.ok, n: nr.n ?? 0, reason: nr.reason ?? null,
                        skill: nr.skill ?? null, active: nr.active ?? false, activeFc: nr.activeFc ?? false });
      console.log(`[neural-mos] ${st.key}: ${nr.ok ? `trained n=${nr.n} skill=${nr.skill} table=${nr.active} fc=${nr.activeFc}` : nr.reason}`);
      await yieldLoop(); // Training ist synchron — Event-Loop zwischen Stationen freigeben
    }

    // Meltemi-Klassifikator nur für LGPZ
    const cr = trainMeltemClassifier(db, MELTEMI_STATION_KEY);
    console.log(`[meltemi-clf] ${cr.ok ? `trained n=${cr.n} pos=${cr.pos}` : cr.reason}`);

    // Sofortige Inferenz mit aktuellen Features → in app_meta cachen
    const lgpzFc = latestFcFeatures.get(MELTEMI_STATION_KEY);
    if (lgpzFc) {
      const prob = getMeltemProb(db, lgpzFc, MELTEMI_STATION_KEY);
      if (prob != null) {
        const now = new Date().toISOString();
        db.prepare(`INSERT INTO app_meta(key,value,updated_at) VALUES(?,?,?)
          ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`)
          .run('meltemi_prob', JSON.stringify({ prob, ts: now }), now);
        console.log(`[meltemi-clf] prob=${prob} (cached)`);
      }
    }
  } catch (e) {
    console.warn("[neural-mos] training error:", e.message);
  }

  // MOS-Cache invalidieren, damit die nächste API-Anfrage neue Werte sieht
  for (const st of stations) cache.delete(`mos:${st.key}`);

  // Nightly backfill continuation — läuft im Hintergrund, nur wenn kein anderer
  // ML-Job aktiv ist. runMlBackfill ruft seinerseits runMos("post-backfill") auf,
  // aber nur wenn rows > 0, sodass kein Endlos-Ping-Pong entsteht.
  startMlJob('nightly-backfill', () => runMlBackfill({ discover: true }));

  return out;
}

setTimeout(() => {
  runMos("scheduled").catch(e => console.warn("[mos] initial run error:", e.message));
  setInterval(() => {
    runMos("scheduled").catch(e => console.warn("[mos] run error:", e.message));
  }, MOS_JOB_MS);
}, MOS_JOB_DELAY_MS);

// Manuelles Neuberechnen — der Nightly-Job braucht sonst bis zu 24 h, um eine
// Änderung sichtbar zu machen. Antwortet mit dem vollen Job-Ergebnis, damit die
// Abnahmekriterien (n_samples, Vorzeichen des Bias) direkt ablesbar sind.
app.get("/api/admin/mos/recompute", async (req, res) => {
  if (!adminGuard(req, res)) return;
  try {
    res.json(await runMos("manual"));
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── ML für alle Spots (v3.43.0, DESIGN-ml-all-spots.md) ──────────────────────
// Automatische Stationszuordnung je Spot, historischer Backfill, stündliches
// Live-Polling der neuen ICAO-Stationen. Alles optional: fehlt Migration 013,
// liefern die Helfer leere Listen und der Rest des Servers läuft unverändert.
const ML_CATALOG_FILE = path.join(__dirname, "data", "meteostat-stations-ml.json");
const ML_STATIONS_TTL_MS = 10 * 60_000;
const MEASURED_ICAOS = new Set(MEASURED_STATIONS.filter(s => s.icao).map(s => s.icao));
let mlStationsCache = { at: 0, list: [] };
const mlJob = { running: false, kind: null, startedAt: null, finishedAt: null,
                progress: null, lastError: null, rateLimited: false, result: null };

async function getMlStations({ fresh = false } = {}) {
  if (!fresh && Date.now() - mlStationsCache.at < ML_STATIONS_TTL_MS) return mlStationsCache.list;
  try {
    const { listMlStations } = await import("./src/ml_stations.mjs");
    mlStationsCache = { at: Date.now(), list: listMlStations(getObsDb()) };
  } catch (e) {
    mlStationsCache = { at: Date.now(), list: [] };
  }
  return mlStationsCache.list;
}

function mlHasMos(key) {
  try { return !!getObsDb().prepare("SELECT 1 FROM station_mos_bias WHERE station_key=? LIMIT 1").get(key); }
  catch { return false; }
}

async function findMlStation(lat, lon) {
  try {
    const { findMlStationForSpot } = await import("./src/ml_stations.mjs");
    return findMlStationForSpot(getObsDb(), lat, lon);
  } catch { return null; }
}

function readSpotsJson() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, "spots.json"), "utf8")); }
  catch { return null; }
}

function readUserLocations() {
  try { return getObsDb().prepare("SELECT name, latitude, longitude FROM user_locations").all(); }
  catch { return []; }
}

async function discoverMlStations() {
  const { loadMeteostatCatalog, collectSpots, assignStations, EXTRA_SPOTS } =
    await import("./src/ml_stations.mjs");
  const catalog = await loadMeteostatCatalog({ fetchImpl: fetch, cacheFile: ML_CATALOG_FILE });
  const spots = collectSpots({ spotsJson: readSpotsJson(), extraSpots: EXTRA_SPOTS,
                               userLocations: readUserLocations() });
  const out = assignStations(getObsDb(), spots, catalog);
  await getMlStations({ fresh: true });
  return { ok: true, stations: out.stations.length, spots: out.spots.length, unassigned: out.unassigned };
}

// Single-flight: Discover, Backfill und Training teilen sich DB und Budget.
// startMlJob → läuft im Hintergrund; runMlExclusive → wartet auf das Ergebnis.
function claimMlJob(kind) {
  if (mlJob.running) return false;
  Object.assign(mlJob, { running: true, kind, startedAt: new Date().toISOString(),
                         finishedAt: null, progress: null, lastError: null, rateLimited: false,
                         result: null });
  return true;
}

function releaseMlJob() { mlJob.running = false; mlJob.finishedAt = new Date().toISOString(); }

function startMlJob(kind, fn) {
  if (!claimMlJob(kind)) return false;
  Promise.resolve().then(fn)
    .catch(e => { mlJob.lastError = e.message; console.warn(`[ml-job] ${kind}:`, e.message); })
    .finally(releaseMlJob);
  return true;
}

async function runMlExclusive(kind, fn) {
  if (!claimMlJob(kind)) return { busy: true };
  try { return { value: await fn() }; }
  catch (e) { mlJob.lastError = e.message; throw e; }
  finally { releaseMlJob(); }
}

function logLiveDrift(stations) {
  import("./src/neural_mos.mjs").then(({ liveDrift }) => {
    for (const s of stations) {
      try {
        const d = liveDrift(getObsDb(), s.key);
        if (d.status === "drifting") console.warn(`[ml-drift] ${s.key}: Korrektur schlechter als Rohprognose`, JSON.stringify(d));
      } catch (e) { console.warn(`[ml-drift] ${s.key}:`, e.message); }
    }
  }).catch(e => console.warn("[ml-drift]", e.message));
}

async function runMlBackfill({ months = 24, station = null, discover = false } = {}) {
  const { runBackfill, prioritizeStations } = await import("./src/ml_backfill.mjs");
  if (discover) {
    try { await discoverMlStations(); }
    catch (e) { console.warn("[ml-discover] nightly:", e.message); }
  }
  let stations = (await getMlStations({ fresh: true })).filter(s => s.enabled);
  if (station) stations = stations.filter(s => s.key === station);
  const priority = process.env.ML_PRIORITY_STATIONS?.split(",").map(s => s.trim()).filter(Boolean);
  stations = prioritizeStations(stations, priority?.length ? priority : undefined);
  logLiveDrift(stations);
  const out = await runBackfill(getObsDb(), stations, {
    months, fetchImpl: fetch,
    log: msg => console.log(msg),
    onProgress: p => { mlJob.progress = p; },
  });
  if (out.rateLimited) console.warn(`[ml-backfill] Abbruch bei ${out.stoppedAt}: ${out.reason} (Budget ${out.budgetUsed}), Rest beim nächsten Lauf`);
  mlJob.rateLimited = !!out.rateLimited;
  mlJob.result = { rows: out.rows ?? null, reason: out.reason ?? null, budgetUsed: out.budgetUsed ?? null };
  // Frisch gelernt → Bias + Netze sofort neu, nicht erst in der Nacht. Nach einem
  // echten 429 nicht: runMos holt selbst Ensembles und würde das Limit weiter reizen.
  // Nichts gelernt (alles done) → kein Re-Training nötig.
  if (!out.rows) return out;
  if (out.rateLimited && out.reason !== "budget") return out;
  await runMos("post-backfill");
  return out;
}

function mlStationStats(db) {
  const q = (sql, ...a) => { try { return db.prepare(sql).all(...a); } catch { return []; } };
  const hist = new Map(q(`SELECT station_key, COUNT(*) AS n, MIN(ts) AS t0, MAX(ts) AS t1
                          FROM ml_history WHERE fc_lead_hours=0 GROUP BY station_key`)
    .map(r => [r.station_key, r]));
  const live = new Map(q(`SELECT station_key, COUNT(*) AS n FROM ml_samples
                          WHERE fc_lead_hours=0 AND obs_wind_ms IS NOT NULL GROUP BY station_key`)
    .map(r => [r.station_key, r.n]));
  return { hist, live };
}

async function mlStatus() {
  const db = getObsDb();
  const { getNeuralEval, liveDrift, validationTier } = await import("./src/neural_mos.mjs");
  const ml = await getMlStations({ fresh: true });
  const { hist, live } = mlStationStats(db);
  const mlKeys = new Set(ml.map(s => s.key));
  const legacy = mosStations().filter(s => !mlKeys.has(s.key))
    .map(s => ({ key: s.key, label: s.label, icao: null, tz: s.tz, liveSource: "fest", km: null, spots: [] }));
  const stations = [...legacy, ...ml].map(s => {
    const h = hist.get(s.key);
    const ev = getNeuralEval(db, s.key);
    return {
      station_key: s.key, label: s.label, icao: s.icao || null, tz: s.tz,
      live_source: s.liveSource || null, km: s.km, spots: s.spots || [],
      hist_rows: h ? h.n : 0, hist_from: h ? h.t0 : null, hist_to: h ? h.t1 : null,
      live_rows: live.get(s.key) || 0, eval: ev,
      tier: validationTier(ev).tier, drift: liveDrift(db, s.key),
    };
  });
  return { ok: true, job: { ...mlJob }, stations };
}

async function pollMlLive() {
  const { pollMlStationsOnce } = await import("./src/ml_live.mjs");
  const { saveFc72 } = await import("./src/neural_mos.mjs");
  // MEASURED-ICAOs (seit v3.42.0 inkl. 19 Flughäfen) pollt der 10-min-Poller
  // bereits inkl. 72-h-Features → hier komplett auslassen, kein Doppel-Abruf.
  const stations = (await getMlStations())
    .filter(s => s.enabled && !MEASURED_ICAOS.has(s.icao))
    .map(s => ({ station_key: s.key, icao: s.icao,
                 live_source: s.liveSource, lat: s.lat, lon: s.lon, tz: s.tz, enabled: 1 }));
  if (!stations.length) return;
  const db = getObsDb();
  const r = await pollMlStationsOnce(db, stations, {
    fetchImpl: fetch, log: m => console.warn(`[ml-live] ${m}`),
    onForecast: (key, hourly, issuedAt) => saveFc72(db, key, hourly, issuedAt),
  });
  console.log(`[ml-live] ${r.polled} METAR-Stationen · ${r.obs} Obs · ${r.samples} Samples · ${r.forecasts} Forecasts`);
}

setTimeout(() => {
  pollMlLive().catch(e => console.warn("[ml-live] poll error:", e.message));
  setInterval(() => pollMlLive().catch(e => console.warn("[ml-live] poll error:", e.message)),
              60 * 60_000);
}, 120_000);

app.get("/api/admin/ml/status", async (req, res) => {
  if (!adminGuard(req, res)) return;
  try { res.json(await mlStatus()); }
  catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post("/api/admin/ml/discover", async (req, res) => {
  if (!adminGuard(req, res)) return;
  try {
    const r = await runMlExclusive("discover", discoverMlStations);
    if (r.busy) return res.status(409).json({ ok: false, error: "busy" });
    mlJob.result = r.value;
    res.json(r.value);
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post("/api/admin/ml/backfill", (req, res) => {
  if (!adminGuard(req, res)) return;
  const months = Math.max(1, Math.min(36, parseInt(req.body && req.body.months, 10) || 24));
  const station = (req.body && typeof req.body.station === "string") ? req.body.station : null;
  if (station && !/^[a-z0-9_:.-]{1,40}$/i.test(station)) return res.status(400).json({ ok: false, error: "Ungültiger Station-Key." });
  const started = startMlJob("backfill", () => runMlBackfill({ months, station }));
  if (!started) return res.status(409).json({ ok: false, error: "busy" });
  res.json({ ok: true, started: true, months, station });
});

app.post("/api/admin/ml/train", (req, res) => {
  if (!adminGuard(req, res)) return;
  const station = (req.body && typeof req.body.station === "string") ? req.body.station : null;
  if (station && !/^[a-z0-9_:.-]{1,40}$/i.test(station)) return res.status(400).json({ ok: false, error: "Ungültiger Station-Key." });
  // Hintergrund-Job: 40 Stationen × Training + Ensemble-Abruf sprengen sonst das
  // nginx-Proxy-Timeout (60 s). Ergebnis landet in /status → job.result.
  const started = startMlJob("train", async () => {
    const out = await runMos("manual-ml");
    mlJob.result = (out.neural || []).filter(r => !station || r.station === station);
  });
  if (!started) return res.status(409).json({ ok: false, error: "busy" });
  res.json({ ok: true, started: true });
});

// ── Claude Code service control ────────────────────────────────────────────────
app.get("/api/admin/claude/status", (req, res) => {
  if (!adminGuard(req, res)) return;
  execFile("/bin/bash", ["-c",
    "sudo /usr/bin/systemctl is-active claude-code 2>/dev/null; " +
    "sudo /usr/bin/journalctl -u claude-code -n 50 --no-pager 2>/dev/null || true"
  ], { timeout: 10000 }, (err, stdout, stderr) => {
    const lines = (stdout || "").split("\n");
    const active = lines[0]?.trim();
    const log = lines.slice(1).join("\n").trim();
    res.json({ ok: true, active: active === "active", status: active || "unknown", log });
  });
});

app.post("/api/admin/claude/start", (req, res) => {
  if (!adminGuard(req, res)) return;
  execFile("/usr/bin/sudo", ["/usr/bin/systemctl", "start", "claude-code"], { timeout: 15000 },
    (err, stdout, stderr) => {
      res.json({ ok: !err, action: "start", output: err ? (stderr || err.message) : "Claude Code gestartet." });
    });
});

app.post("/api/admin/claude/stop", (req, res) => {
  if (!adminGuard(req, res)) return;
  execFile("/usr/bin/sudo", ["/usr/bin/systemctl", "stop", "claude-code"], { timeout: 15000 },
    (err, stdout, stderr) => {
      res.json({ ok: !err, action: "stop", output: err ? (stderr || err.message) : "Claude Code gestoppt." });
    });
});

app.post("/api/admin/claude/restart", (req, res) => {
  if (!adminGuard(req, res)) return;
  execFile("/usr/bin/sudo", ["/usr/bin/systemctl", "restart", "claude-code"], { timeout: 15000 },
    (err, stdout, stderr) => {
      res.json({ ok: !err, action: "restart", output: err ? (stderr || err.message) : "Claude Code neu gestartet." });
    });
});

app.listen(PORT, () => console.log(`WindFoil station proxy on :${PORT} (key ${KEY ? "set" : "MISSING"}, admin ${ADMIN_TOKEN && ADMIN_PASSWORD ? "ENABLED" : "disabled"})`));

const { closeDb } = await import('./src/db.mjs');
process.on('SIGTERM', () => {
  try { closeDb(); } catch {}
  if (adminDb) { try { adminDb.pragma('wal_checkpoint(TRUNCATE)'); adminDb.close(); } catch {} }
  if (obsDb) { try { obsDb.pragma('wal_checkpoint(TRUNCATE)'); obsDb.close(); } catch {} }
  process.exit(0);
});
})().catch(err => { console.error("[windfoil] startup error:", err); process.exit(1); });
