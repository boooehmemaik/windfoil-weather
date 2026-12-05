// ============================================================================
// WindFoil — Gebündelter Forecast-Proxy mit Cache
// Mount:  app.use('/api/forecast', forecastRouter)   // absichtlich ohne Auth
// ----------------------------------------------------------------------------
// vergleich.html holte 79 Einzel-Forecasts pro Seitenaufruf (40 Spots + 39
// Wassertemperaturen), die Regionsseiten 7–23. Open-Meteos Free-Tier erlaubt
// 10.000 Calls/Tag — das reichte für rund 126 Seitenaufrufe.
//
// Open-Meteo nimmt Koordinatenlisten an und antwortet mit einem Array in
// derselben Reihenfolge. Diese Routen bündeln eine ganze Region in EINEN
// Upstream-Call und halten das Ergebnis 15 Minuten vor. Der Upstream-Verbrauch
// hängt damit an der Zahl der Regionen, nicht am Traffic.
//
// Regionen kommen aus spots.json, Koordinaten NICHT aus der Anfrage: sonst
// wäre das hier ein offener Wetter-Proxy für Dritte.
//
// Windquelle je Region (Backtest 2026-12 gegen 25 Stationen, Fahrzeit 10–18 h):
// Basis ist der Ensemble-Median der Hauptapp (derselbe Sentinel-Block wie
// mos.mjs). Wo ein hochauflösendes Regionalmodell nachweislich besser war,
// trägt es die Stunden, die es abdeckt (`forecast.primary` in spots.json:
// AROME-HD auf Sardinien −0.43 kn MAE, MET Nordic in Skandinavien −0.66 kn);
// danach übernimmt wieder der Median. best_match liefert nur noch Richtung,
// Temperatur und weathercode — als Windquelle war es in Spanien die schlechteste.
// Jede Region wird einmal gebaut und von Regionsseite UND Vergleich geteilt:
// sonst zeigt derselbe Spot auf zwei Seiten zwei Werte.
// ============================================================================
import { Router } from 'express';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ensembleApi } from './mos.mjs';

export const forecastRouter = Router();

const SPOTS_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'spots.json');
const OM_FORECAST = 'https://api.open-meteo.com/v1/forecast';
const OM_MARINE = 'https://marine-api.open-meteo.com/v1/marine';
const OM_ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';

// Open-Meteo gewichtet den Ensemble-Call mit Spots × Modellen: ~60 Spots ×
// (1 Träger + 6–7 Modelle) ≈ 480 Calls je Neuaufbau. Bei 1 h TTL wären das
// ~11.500/Tag — über dem Free-Tier (10.000, geteilt mit dem ML-Backfill).
// IFS/GFS/ICON rechnen ohnehin nur alle 3–6 h neu, also 3 h (~3.800/Tag).
const CACHE_TTL_MS = 3 * 60 * 60_000;
// Ohne Streuung laufen nach einem Restart alle Gruppen in derselben Minute ab
// und reißen gemeinsam das Minutenlimit (600) — so geschehen beim v3.51.0-Deploy.
const GROUP_TTL_JITTER_MS = 20 * 60_000;
// Eine Notlösung (Ensemble-Call gescheitert, Gruppe aus dem Altbestand) soll
// sich schnell selbst heilen, nicht eine Stunde lang stehen bleiben.
const DEGRADED_TTL_MS = 5 * 60_000;
const FETCH_DAYS = 7;             // einmal voll holen, jede days-Anfrage schneidet zu
// ERA5 wird einmal täglich ergänzt — ein 15-Minuten-Cache würde 96 Calls pro
// Region und Tag für Daten verbrauchen, die sich einmal ändern.
const HISTORY_TTL_MS = 6 * 60 * 60_000;
const HISTORY_DAYS = 14;
const UPSTREAM_TIMEOUT_MS = 20_000;
const MAX_COORDS_PER_CALL = 50;   // 40 sind erprobt; darüber wird gestückelt
const WIND_VARS = 'windspeed_10m,windgusts_10m,winddirection_10m,temperature_2m';

const AROME = 'meteofrance_arome_france_hd';
const PRIMARY_LABELS = { [AROME]: 'AROME-HD 1.5 km', metno_nordic: 'MET Nordic 1 km' };

// Muss pickForecastModel() in src/app.jsx entsprechen — dort steuert dieselbe
// Box, ob AROME Member des Medians ist (forecast-routes.test.mjs prüft das).
function inAromeDomain(lat, lon) {
  return lat >= 36 && lat <= 47.2 && lon >= 6.5 && lon <= 16;
}
function ensembleMembersFor(spot) {
  const { ENS_CORE } = ensembleApi();
  return inAromeDomain(spot.lat, spot.lon) ? [AROME, ...ENS_CORE] : [...ENS_CORE];
}

// ── spots.json ───────────────────────────────────────────────────────────────

let spotsCache = { mtimeMs: 0, data: null };

/** Liest spots.json neu, wenn die Datei sich geändert hat — ein Deploy der
 *  Spot-Liste braucht damit keinen Service-Restart. */
function loadSpots() {
  const mtimeMs = statSync(SPOTS_FILE).mtimeMs;
  if (!spotsCache.data || mtimeMs !== spotsCache.mtimeMs) {
    spotsCache = { mtimeMs, data: JSON.parse(readFileSync(SPOTS_FILE, 'utf8')) };
  }
  return spotsCache.data;
}

const group = (key, spots, fc) => ({ key, spots, primary: fc?.primary || null });

/** Spots einer Region, aufgeteilt in Gruppen mit eigener Windquelle. "all" ist
 *  die Vereinigung aller Regionen plus der Spots ohne eigene Seite — das ist
 *  die Menge, die vergleich.html braucht; jede Region behält dabei ihre Quelle. */
function resolveRegion(key) {
  const j = loadSpots();
  if (key === 'all') {
    const groups = Object.entries(j.regions).map(([k, r]) => group(k, r.spots, r.forecast));
    if (j.unpagedSpots?.length) groups.push(group('_unpaged', j.unpagedSpots, null));
    return { key, groups, spots: groups.flatMap(g => g.spots) };
  }
  if (key === '_unpaged' || !Object.hasOwn(j.regions, key)) return null;
  const r = j.regions[key];
  return { key, groups: [group(key, r.spots, r.forecast)], spots: r.spots };
}

// ── Cache ────────────────────────────────────────────────────────────────────

// Der Body wird als fertiger JSON-String abgelegt: ein Treffer ist dann ein
// res.send(), nicht ein erneutes Serialisieren von ~200 KB.
const cache = new Map();
const inflight = new Map();
// Letzter vollständiger Stand je Gruppe — Rückfall, wenn ein Neubau scheitert.
const lastGood = new Map();

function cacheGet(key) {
  const e = cache.get(key);
  if (e && Date.now() < e.exp) return e;
  if (e) cache.delete(key);
  return null;
}

/** Gleichzeitige Anfragen auf denselben Schlüssel teilen einen Upstream-Call —
 *  ohne das löst ein Cache-Ablauf bei Parallelzugriff N Calls aus.
 *  ttlMs darf eine Funktion sein: eine aus Gruppen zusammengesetzte Antwort
 *  lebt nur so lange wie ihr ältester Baustein. */
function withCache(key, producer, ttl = CACHE_TTL_MS) {
  const hit = cacheGet(key);
  if (hit) return Promise.resolve({ body: hit.body, ttlMs: hit.ttlMs, ageSec: Math.round((Date.now() - hit.at) / 1000), cached: true });

  const running = inflight.get(key);
  if (running) return running;

  const p = (async () => {
    const payload = await producer();
    const body = JSON.stringify(payload);
    const ttlMs = typeof ttl === 'function' ? ttl(payload) : ttl;
    cache.set(key, { body, ttlMs, at: Date.now(), exp: Date.now() + ttlMs });
    return { body, ttlMs, ageSec: 0, cached: false };
  })().finally(() => inflight.delete(key));

  inflight.set(key, p);
  return p;
}

// ── Upstream ─────────────────────────────────────────────────────────────────

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

/** Ein Open-Meteo-Call je Koordinaten-Stück. Die Antwort ist bei einer
 *  Koordinatenliste ein Array, bei einer einzelnen Koordinate ein Objekt. */
async function fetchChunked(base, spots, params) {
  const out = [];
  for (const part of chunk(spots, MAX_COORDS_PER_CALL)) {
    const p = new URLSearchParams({
      ...params,
      latitude: part.map(s => s.lat).join(','),
      longitude: part.map(s => s.lon).join(','),
    });
    const r = await fetch(`${base}?${p}`, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    const j = await r.json();
    out.push(...(Array.isArray(j) ? j : [j]));
  }
  if (out.length !== spots.length) throw new Error(`upstream lieferte ${out.length} von ${spots.length}`);
  return out;
}

const finite = v => typeof v === 'number' && Number.isFinite(v);

function sourceLabel(primary, ens) {
  const median = ens ? `Ensemble-Median aus ${ens.members.length} Modellen` : null;
  if (primary && median) return `${PRIMARY_LABELS[primary] || primary} (solange verfügbar) · danach ${median}`;
  return median || 'best_match (Ensemble nicht verfügbar)';
}

/** Windreihe eines Spots: Primärmodell, wo es rechnet; sonst Median; sonst Träger. */
function mergeSpot(carrier, ensH, members, primary) {
  const { combineEnsemble, rescaleGusts, ensembleGridMatches } = ensembleApi();
  const usable = ensH && ensembleGridMatches(carrier, ensH);
  const ens = usable ? combineEnsemble(ensH, members) : null;
  const prim = usable && primary ? ensH[`windspeed_10m_${primary}`] : null;
  const carrierWind = carrier.windspeed_10m;

  let primaryHours = 0;
  const wind = carrierWind.map((c, i) => {
    if (finite(prim?.[i])) { primaryHours++; return prim[i]; }
    return finite(ens?.wind[i]) ? ens.wind[i] : c;
  });
  const usedPrimary = primaryHours > 0 ? primary : null;
  return {
    hourly: { ...carrier, windspeed_10m: wind, windgusts_10m: rescaleGusts(carrier.windgusts_10m, carrierWind, wind) },
    source: { label: sourceLabel(usedPrimary, ens), primary: usedPrimary, primaryHours, members: ens?.members || [] },
  };
}

/** Eine Gruppe, volle FETCH_DAYS. Zwei Calls: der Träger (best_match) liefert
 *  Richtung, Temperatur, weathercode; der Ensemble-Call nur Windgeschwindigkeit
 *  je Modell. Fällt der Ensemble-Call aus, bleibt der Träger — lieber eine
 *  gekennzeichnete schwächere Quelle als eine leere Seite. */
async function buildGroup(g) {
  const base = { wind_speed_unit: 'ms', forecast_days: String(FETCH_DAYS), timezone: 'auto' };
  const membersBySpot = g.spots.map(ensembleMembersFor);
  const models = [...new Set([...(g.primary ? [g.primary] : []), ...membersBySpot.flat()])];

  const [carrier, ens] = await Promise.all([
    fetchChunked(OM_FORECAST, g.spots, { ...base, hourly: `${WIND_VARS},weathercode` }),
    fetchChunked(OM_FORECAST, g.spots, { ...base, hourly: 'windspeed_10m', models: models.join(',') })
      .catch(e => { console.warn(`[forecast] Ensemble ${g.key} nicht verfügbar:`, e.message); return null; }),
  ]);

  const spots = {};
  let degraded = !ens;
  g.spots.forEach((s, i) => {
    const hourly = carrier[i]?.hourly;
    if (!hourly?.windspeed_10m) { spots[s.id] = null; return; }
    const merged = mergeSpot(hourly, ens?.[i]?.hourly, membersBySpot[i], g.primary);
    if (!merged.source.members.length) degraded = true;
    // timezone=auto liefert Ortszeit ohne Zone — ohne den Offset kann der
    // Windalarm nicht entscheiden, ob eine Session schon vorbei ist.
    spots[s.id] = { ...merged, utcOffsetSeconds: carrier[i]?.utc_offset_seconds ?? null };
  });
  return { group: g.key, degraded, spots };
}

const groupTtl = payload => payload.degraded
  ? DEGRADED_TTL_MS
  : CACHE_TTL_MS + Math.round(Math.random() * GROUP_TTL_JITTER_MS);

/** Gruppe aus dem Cache, sonst neu; scheitert der Neubau, der letzte gute
 *  Stand. Ohne den reißt EIN gestörter Call ganz region=all mit — und damit
 *  Vergleich, Windalarm und Sessions gleichzeitig. */
async function loadGroup(g) {
  const key = `grp|${g.key}`;
  try {
    const p = JSON.parse((await withCache(key, () => buildGroup(g), groupTtl)).body);
    if (!p.degraded) lastGood.set(key, p);
    return p;
  } catch (e) {
    const stale = lastGood.get(key);
    if (!stale) throw e;
    console.warn(`[forecast] ${g.key}: Neubau gescheitert, letzter Stand:`, e.message);
    return { ...stale, degraded: true };
  }
}

function sliceDays(spot, days) {
  if (!spot) return null;
  const n = days * 24;
  const hourly = {};
  for (const [k, v] of Object.entries(spot.hourly)) hourly[k] = Array.isArray(v) ? v.slice(0, n) : v;
  return { ...spot, hourly };
}

function remainingTtl(keys) {
  const exps = keys.map(k => cache.get(k)?.exp).filter(Boolean);
  return exps.length ? Math.max(1000, Math.min(...exps) - Date.now()) : CACHE_TTL_MS;
}

/** Regionsseite und Vergleich lesen dieselben Gruppeneinträge (`grp|…`) —
 *  ein Spot hat damit überall dieselbe Zahl und kostet nur einmal Upstream. */
async function buildForecast(region, days) {
  const settled = await Promise.allSettled(region.groups.map(loadGroup));
  if (settled.every(r => r.status === 'rejected')) throw settled[0].reason;

  const spots = {}, sources = {};
  let degraded = false;
  settled.forEach((r, gi) => {
    const g = region.groups[gi];
    if (r.status === 'rejected') {
      // Spot bleibt mit null drin: der Client zeigt ihn als "keine Daten",
      // statt den ganzen Batch als unvollständig zu verwerfen.
      degraded = true;
      for (const s of g.spots) spots[s.id] = null;
      return;
    }
    const p = r.value;
    degraded ||= p.degraded;
    for (const [id, s] of Object.entries(p.spots)) spots[id] = sliceDays(s, days);
    sources[g.key] = [...new Set(Object.values(p.spots).filter(Boolean).map(s => s.source.label))].join(' / ');
  });
  const sourceLabel = region.groups.length === 1 ? sources[region.groups[0].key] ?? null : null;
  return { region: region.key, days, degraded, sourceLabel, sources, spots };
}

const forecastTtl = region => payload =>
  payload.degraded ? DEGRADED_TTL_MS : remainingTtl(region.groups.map(g => `grp|${g.key}`));

/** Wassertemperatur wird serverseitig auf das Tagesmittel 9–18 Uhr verdichtet:
 *  der Client nutzt nur diese Zahl, die Stundenreihe wären 35 KB statt 1 KB. */
async function buildMarine(region) {
  const usable = region.spots.filter(s => !s.noMarine);
  const rows = await fetchChunked(OM_MARINE, usable, {
    hourly: 'sea_surface_temperature', forecast_days: '1', timezone: 'auto',
  });

  const sst = {};
  for (const s of region.spots) sst[s.id] = null;
  usable.forEach((s, i) => {
    const vals = rows[i]?.hourly?.sea_surface_temperature;
    if (!vals) return;
    const valid = vals.slice(9, 18).filter(v => v != null);
    sst[s.id] = valid.length ? Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10 : null;
  });
  return { region: region.key, sst };
}

/** Nur die Stunden 9–18 ausliefern: der Client wertet beim Rückblick ohnehin
 *  nur dieses Fenster aus, die übrigen 14 Stunden pro Tag sind Ballast. */
function trimToDaylight(h) {
  const keep = [];
  h.time.forEach((t, i) => {
    const hr = Number(t.slice(11, 13));
    if (hr >= 9 && hr <= 18) keep.push(i);
  });
  const out = {};
  for (const [k, v] of Object.entries(h)) out[k] = Array.isArray(v) ? keep.map(i => v[i]) : v;
  return out;
}

async function buildHistory(region) {
  const end = new Date(Date.now() - 86_400_000);
  const start = new Date(end.getTime() - (HISTORY_DAYS - 1) * 86_400_000);
  const fmt = d => d.toISOString().slice(0, 10);

  const rows = await fetchChunked(OM_ARCHIVE, region.spots, {
    start_date: fmt(start), end_date: fmt(end),
    hourly: WIND_VARS, wind_speed_unit: 'ms', timezone: 'auto',
  });

  const spots = {};
  region.spots.forEach((s, i) => {
    const hourly = rows[i]?.hourly;
    spots[s.id] = hourly?.time ? { hourly: trimToDaylight(hourly) } : null;
  });
  return { region: region.key, days: HISTORY_DAYS, spots };
}

// ── Routen ───────────────────────────────────────────────────────────────────

function send(res, { body, ttlMs, ageSec, cached }) {
  res.set('Cache-Control', `public, max-age=${Math.max(0, Math.round(ttlMs / 1000) - ageSec)}`);
  res.set('X-Cache', cached ? `HIT age=${ageSec}` : 'MISS');
  res.type('application/json').send(body);
}

function fail(res, e) {
  // 502, nicht 500: die Ursache liegt upstream. Der Client fällt dann auf den
  // Direktaufruf bei Open-Meteo zurück, statt die Seite leer zu lassen.
  res.status(502).json({ error: 'upstream_unavailable', detail: String(e.message || e) });
}

forecastRouter.get('/batch', async (req, res) => {
  let region;
  try { region = resolveRegion(String(req.query.region || '')); } catch (e) { return fail(res, e); }
  if (!region) return res.status(404).json({ error: 'unknown_region' });

  // Fehlendes days ist der Default, ein vorhandenes aber ungültiges ein Fehler —
  // `Number(x) || 3` würde "0" und "abc" stillschweigend zu 3 umdeuten.
  const days = req.query.days === undefined ? 3 : Number(req.query.days);
  if (!Number.isInteger(days) || days < 1 || days > 7) {
    return res.status(400).json({ error: 'days_out_of_range' });
  }

  try {
    send(res, await withCache(`fc|${region.key}|${days}`, () => buildForecast(region, days), forecastTtl(region)));
  } catch (e) { fail(res, e); }
});

forecastRouter.get('/marine', async (req, res) => {
  let region;
  try { region = resolveRegion(String(req.query.region || '')); } catch (e) { return fail(res, e); }
  if (!region) return res.status(404).json({ error: 'unknown_region' });

  try {
    send(res, await withCache(`sst|${region.key}`, () => buildMarine(region)));
  } catch (e) { fail(res, e); }
});

forecastRouter.get('/history', async (req, res) => {
  let region;
  try { region = resolveRegion(String(req.query.region || '')); } catch (e) { return fail(res, e); }
  if (!region) return res.status(404).json({ error: 'unknown_region' });

  try {
    send(res, await withCache(`hist|${region.key}`, () => buildHistory(region), HISTORY_TTL_MS));
  } catch (e) { fail(res, e); }
});

// Sichtbarkeit für den Health-Check: wie viel Upstream der Cache gerade spart.
forecastRouter.get('/cache', (_req, res) => {
  const now = Date.now();
  res.json({
    ttlSec: CACHE_TTL_MS / 1000,
    entries: [...cache.entries()].map(([key, e]) => ({
      key, ageSec: Math.round((now - e.at) / 1000),
      ttlSec: Math.round(e.ttlMs / 1000), bytes: Buffer.byteLength(e.body),
    })),
  });
});

/** Derselbe Cache-Eintrag, den die Vergleichsseite füllt. Der Windalarm liest
 *  darüber mit und kostet so keinen zusätzlichen Open-Meteo-Call. */
export async function getRegionForecast(regionKey, days) {
  const region = resolveRegion(regionKey);
  if (!region) throw new Error(`unbekannte Region: ${regionKey}`);
  const { body } = await withCache(`fc|${region.key}|${days}`, () => buildForecast(region, days), forecastTtl(region));
  return JSON.parse(body);
}

/** Dasselbe fürs ERA5-Archiv. Das Logbuch holt den Ist-Wert hierüber und teilt
 *  den Eintrag mit /api/forecast/history — der Rückblick der Vergleichsseite
 *  hat ihn meist schon gefüllt.
 *  Achtung: buildHistory endet GESTERN. Für den heutigen Tag gibt es deshalb
 *  kein Ist — der Abgleich bleibt dann leer, statt den Forecast zu spiegeln. */
export async function getRegionHistory(regionKey) {
  const region = resolveRegion(regionKey);
  if (!region) throw new Error(`unbekannte Region: ${regionKey}`);
  const { body } = await withCache(`hist|${region.key}`, () => buildHistory(region), HISTORY_TTL_MS);
  return JSON.parse(body);
}

export { HISTORY_DAYS };

/** Spot-Metadaten (Name, Emoji, offshoreDir) nach ID — für Alarmtexte. */
export function spotsById() {
  const out = {};
  for (const s of resolveRegion('all').spots) out[s.id] = s;
  return out;
}

export const _internals = {
  resolveRegion, buildForecast, buildGroup, lastGood, mergeSpot, inAromeDomain, buildMarine, buildHistory, trimToDaylight, chunk, withCache, cache,
};
