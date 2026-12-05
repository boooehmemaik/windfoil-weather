// ============================================================================
// WindFoil — Forecast-Batch-Proxy
// ----------------------------------------------------------------------------
// Der Cache ist der ganze Zweck dieser Routen: ohne ihn verbraucht ein
// Seitenaufruf von vergleich.html 79 Open-Meteo-Calls. Die Tests zählen darum
// die Upstream-Aufrufe, nicht nur die Antwortform.
// ============================================================================
import { test, before, after } from 'node:test';
import assert from 'node:assert';
import express from 'express';
import { readFileSync } from 'node:fs';

const SPOTS = JSON.parse(readFileSync(new URL('./spots.json', import.meta.url), 'utf8'));

// ── Upstream-Stub ───────────────────────────────────────────────────────────

let upstream = [];
let upstreamFails = false;

function hourly(n, extra) {
  const h = { time: [], windspeed_10m: [], windgusts_10m: [], winddirection_10m: [], temperature_2m: [] };
  for (let i = 0; i < n; i++) {
    h.time.push(new Date(Date.UTC(2026, 10, 9, i)).toISOString().slice(0, 16));
    h.windspeed_10m.push(6); h.windgusts_10m.push(9);
    h.winddirection_10m.push(180); h.temperature_2m.push(15);
  }
  return { ...h, ...extra };
}

function archiveHourly(days) {
  const h = { time: [], windspeed_10m: [], windgusts_10m: [], winddirection_10m: [], temperature_2m: [] };
  for (let d = 1; d <= days; d++) for (let hr = 0; hr < 24; hr++) {
    h.time.push(`2026-10-${String(d).padStart(2, '0')}T${String(hr).padStart(2, '0')}:00`);
    h.windspeed_10m.push(hr); h.windgusts_10m.push(hr + 2);
    h.winddirection_10m.push(180); h.temperature_2m.push(10 + d);
  }
  return h;
}

// Ensemble-Stub: jedes Modell ein eigener konstanter Wert, damit Median und
// Primärmodell im Ergebnis unterscheidbar sind. Median der fünf Kernmodelle = 7.
const MEMBER_WIND = {
  ecmwf_ifs025: 4, ecmwf_aifs025_single: 5, icon_eu: 7, icon_global: 8, gfs_seamless: 9,
  meteofrance_arome_france_hd: 10, metno_nordic: 12,
};
// Hochauflösende Modelle enden früher — wie in echt (AROME ~68 h, MET Nordic 72 h).
const MEMBER_HOURS = { meteofrance_arome_france_hd: 68, metno_nordic: 72 };
let ensembleFails = false;

function ensembleHourly(n, models) {
  const h = { time: hourly(n).time };
  for (const m of models) {
    const until = MEMBER_HOURS[m] ?? n;
    h[`windspeed_10m_${m}`] = Array.from({ length: n }, (_, i) => i < until ? MEMBER_WIND[m] : null);
  }
  return h;
}

// Stundenweise ansteigende Wassertemperatur: ein konstanter Wert könnte nicht
// zeigen, über welches Tagesfenster die Route mittelt.
const SST_SERIES = Array.from({ length: 24 }, (_, i) => i + 0.44);
const SST_MEAN_9_18 = 13.4;

const realFetch = globalThis.fetch;

globalThis.fetch = async url => {
  const u = new URL(String(url));
  // Nur Open-Meteo abfangen — die Tests sprechen über fetch() mit dem eigenen Server.
  if (!u.host.endsWith('open-meteo.com')) return realFetch(url);
  const n = u.searchParams.get('latitude').split(',').length;
  upstream.push({ host: u.host, hourly: u.searchParams.get('hourly'), models: u.searchParams.get('models'), n });

  // Antwortet der Stub ohne Verzögerung, ist eine Anfrage fertig bevor die
  // nächste geparst ist — die In-flight-Deduplizierung käme nie zum Tragen.
  await new Promise(r => setTimeout(r, 15));
  if (upstreamFails) return { ok: false, status: 503, json: async () => ({}) };
  const models = u.searchParams.get('models');
  if (models && ensembleFails) return { ok: false, status: 429, json: async () => ({}) };

  const days = Number(u.searchParams.get('forecast_days') || 3);
  const vars = u.searchParams.get('hourly');
  const body = Array.from({ length: n }, (_, i) => {
    if (u.host.startsWith('archive')) return { hourly: archiveHourly(14) };
    if (u.host.startsWith('marine')) return { hourly: { sea_surface_temperature: [...SST_SERIES] } };
    if (models) return { utc_offset_seconds: 3600 + i * 60, hourly: ensembleHourly(days * 24, models.split(',')) };
    const extra = vars.includes('weathercode') ? { weathercode: Array(days * 24).fill(61) } : {};
    // Je Spot ein anderer Offset — ein konstanter Wert würde eine vertauschte
    // Zuordnung von Koordinate zu Antwort nicht zeigen.
    return { utc_offset_seconds: 3600 + i * 60, hourly: hourly(days * 24, extra) };
  });
  return { ok: true, status: 200, json: async () => body };
};

// ── Server ──────────────────────────────────────────────────────────────────

let base, server, internals, mod;

before(async () => {
  mod = await import('./src/forecast.routes.mjs');
  internals = mod._internals;
  const app = express();
  app.use('/api/forecast', mod.forecastRouter);
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api/forecast`;
});
after(() => server?.close());

const get = async path => {
  const r = await realFetch(base + path);
  return { status: r.status, cache: r.headers.get('x-cache'), body: await r.json().catch(() => null) };
};

function reset() { upstream = []; upstreamFails = false; ensembleFails = false; internals.cache.clear(); internals.lastGood.clear(); }

// ── Eingaben ────────────────────────────────────────────────────────────────

test('unbekannte Region → 404, kein Upstream-Call', async () => {
  reset();
  assert.strictEqual((await get('/batch?region=atlantis')).status, 404);
  assert.strictEqual((await get('/batch?region=')).status, 404);
  // Koordinaten aus der Anfrage würden das hier zu einem offenen Wetter-Proxy machen.
  assert.strictEqual((await get('/batch?latitude=1&longitude=2')).status, 404);
  assert.strictEqual(upstream.length, 0);
});

test('days außerhalb 1–7 → 400', async () => {
  reset();
  for (const d of ['0', '8', '99', '2.5', 'abc']) {
    const r = await get(`/batch?region=sardinia&days=${d}`);
    assert.strictEqual(r.status, 400, `days=${d} wurde akzeptiert`);
  }
  assert.strictEqual(upstream.length, 0);
});

// ── Form ────────────────────────────────────────────────────────────────────

for (const [key, cfg] of Object.entries(SPOTS.regions)) {
  test(`/batch?region=${key}: liefert jeden Spot der Region`, async () => {
    reset();
    const r = await get(`/batch?region=${key}&days=3`);
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(Object.keys(r.body.spots).sort(), cfg.spots.map(s => s.id).sort());
    for (const id of Object.keys(r.body.spots)) {
      assert.strictEqual(r.body.spots[id].hourly.windspeed_10m.length, 72, `${id}: Stundenzahl`);
      assert.ok(r.body.spots[id].hourly.weathercode, `${id}: weathercode fehlt`);
    }
    // timezone=auto liefert Ortszeit ohne Zone. Ohne diesen Offset kann der
    // Windalarm nicht entscheiden, ob eine Session schon gelaufen ist.
    cfg.spots.forEach((s, i) => assert.strictEqual(
      r.body.spots[s.id].utcOffsetSeconds, 3600 + i * 60, `${s.id}: Zeitzonen-Offset`));
  });
}

test('/batch?region=all: deckt alle 48 Spots aus vergleich.html ab', async () => {
  reset();
  const r = await get('/batch?region=all&days=5');
  const expected = [...Object.values(SPOTS.regions).flatMap(x => x.spots), ...SPOTS.unpagedSpots].length;
  assert.strictEqual(Object.keys(r.body.spots).length, expected);
  assert.strictEqual(Object.values(r.body.spots)[0].hourly.windspeed_10m.length, 120, '5 Tage');
});

test('je Gruppe zwei Calls: Träger mit weathercode, Ensemble nur Wind je Modell', async () => {
  reset();
  await get('/batch?region=sardinia&days=3');
  assert.strictEqual(upstream.length, 2);
  const carrier = upstream.find(c => !c.models);
  const ens = upstream.find(c => c.models);
  assert.match(carrier.hourly, /weathercode/);
  assert.strictEqual(ens.hourly, 'windspeed_10m');
  for (const m of ['meteofrance_arome_france_hd', 'ecmwf_ifs025', 'ecmwf_aifs025_single', 'icon_eu', 'icon_global', 'gfs_seamless']) {
    assert.ok(ens.models.split(',').includes(m), `${m} fehlt im Ensemble-Call`);
  }
  assert.ok(!ens.models.includes('best_match'), 'best_match würde ein Modell doppelt zählen');
});

test('Sardinien: AROME trägt seine Stunden, danach der Median ohne AROME', async () => {
  reset();
  const r = await get('/batch?region=sardinia&days=5');
  const s = Object.values(r.body.spots)[0];
  assert.strictEqual(s.hourly.windspeed_10m[0], 10, 'Stunde 0 = AROME');
  assert.strictEqual(s.hourly.windspeed_10m[67], 10);
  assert.strictEqual(s.hourly.windspeed_10m[68], 7, 'nach AROME-Ende Median der Kernmodelle');
  assert.strictEqual(s.source.primary, 'meteofrance_arome_france_hd');
  assert.strictEqual(s.source.primaryHours, 68);
  assert.match(r.body.sourceLabel, /AROME-HD.*Ensemble-Median/);
});

test('Skandinavien: MET Nordic als Primärmodell, nicht im Median', async () => {
  reset();
  const r = await get('/batch?region=skandinavien&days=5');
  const s = Object.values(r.body.spots)[0];
  assert.strictEqual(s.hourly.windspeed_10m[0], 12);
  assert.strictEqual(s.hourly.windspeed_10m[72], 7, 'Median ohne MET Nordic');
  assert.ok(!s.source.members.includes('metno_nordic'));
  assert.match(r.body.sourceLabel, /MET Nordic/);
});

test('Regionen ohne Primärmodell: Median, Böen im selben Verhältnis', async () => {
  reset();
  const r = await get('/batch?region=spanien&days=3');
  const s = Object.values(r.body.spots)[0];
  assert.ok(s.hourly.windspeed_10m.every(v => v === 7), 'Median der fünf Kernmodelle');
  // Träger 6 m/s / Böe 9 → Wind 7 zieht die Böe auf 9·7/6 = 10.5 mit.
  assert.strictEqual(s.hourly.windgusts_10m[0], 10.5);
  assert.strictEqual(s.hourly.winddirection_10m[0], 180, 'Richtung bleibt vom Träger');
  assert.strictEqual(s.source.primary, null);
  assert.strictEqual(r.body.sourceLabel, 'Ensemble-Median aus 5 Modellen');
});

test('Vergleich und Regionsseite zeigen für denselben Spot dieselbe Zahl', async () => {
  reset();
  for (const key of Object.keys(SPOTS.regions)) {
    const region = (await get(`/batch?region=${key}&days=3`)).body.spots;
    const all = (await get('/batch?region=all&days=3')).body.spots;
    for (const id of Object.keys(region)) {
      assert.deepStrictEqual(all[id].hourly.windspeed_10m, region[id].hourly.windspeed_10m, `${key}/${id}`);
    }
  }
});

test('region=all baut keine Gruppe doppelt, wenn Regionsseiten sie schon geholt haben', async () => {
  reset();
  await get('/batch?region=sardinia&days=3');
  const n = upstream.length;
  await get('/batch?region=all&days=5');
  const groups = Object.keys(SPOTS.regions).length + (SPOTS.unpagedSpots.length ? 1 : 0);
  assert.strictEqual(upstream.length - n, (groups - 1) * 2, 'Sardinien kam aus dem Gruppen-Cache');
});

test('Ensemble-Ausfall → Träger (best_match), sichtbar gekennzeichnet', async () => {
  reset();
  ensembleFails = true;
  const r = await get('/batch?region=spanien&days=3');
  assert.strictEqual(r.status, 200);
  const s = Object.values(r.body.spots)[0];
  assert.ok(s.hourly.windspeed_10m.every(v => v === 6));
  assert.match(r.body.sourceLabel, /best_match/);
});

test('Notlösung wird nur kurz gecacht, damit sie sich selbst heilt', async () => {
  reset();
  ensembleFails = true;
  await get('/batch?region=spanien&days=3');
  const byKey = Object.fromEntries((await get('/cache')).body.entries.map(e => [e.key, e.ttlSec]));
  assert.strictEqual(byKey['grp|spanien'], 300);
  assert.strictEqual(byKey['fc|spanien|3'], 300);
});

test('eine ausgefallene Gruppe reißt region=all nicht mit', async () => {
  reset();
  await get('/batch?region=all&days=5');           // füllt lastGood
  internals.cache.clear();
  const real = globalThis.fetch;
  const skLat = String(SPOTS.regions.skandinavien.spots[0].lat);
  globalThis.fetch = async url => String(url).includes(skLat) && !String(url).includes('models=')
    ? { ok: false, status: 500, json: async () => ({}) } : real(url);
  const r = await get('/batch?region=all&days=5');
  globalThis.fetch = real;
  assert.strictEqual(r.status, 200);
  const sk = SPOTS.regions.skandinavien.spots[0].id;
  assert.ok(r.body.spots[sk], 'Skandinavien aus dem letzten guten Stand');
  assert.strictEqual(r.body.degraded, true);

  // Ohne Altbestand: Gruppe als null, der Rest bleibt da.
  reset();
  globalThis.fetch = async url => String(url).includes(skLat) && !String(url).includes('models=')
    ? { ok: false, status: 500, json: async () => ({}) } : real(url);
  const r2 = await get('/batch?region=all&days=5');
  globalThis.fetch = real;
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(r2.body.spots[sk], null);
  assert.ok(r2.body.spots[SPOTS.regions.sardinia.spots[0].id]);
});

test('AROME-Box entspricht pickForecastModel() in src/app.jsx', () => {
  const app = readFileSync(new URL('./src/app.jsx', import.meta.url), 'utf8');
  assert.ok(app.includes('lat >= 36 && lat <= 47.2 && lon >= 6.5 && lon <= 16'),
    'Box in app.jsx geändert — inAromeDomain() in forecast.routes.mjs nachziehen');
  assert.strictEqual(internals.inAromeDomain(41.1, 9.3), true);
  assert.strictEqual(internals.inAromeDomain(37.9, 20.7), false);
});

test('/marine verdichtet auf das Tagesmittel und respektiert noMarine', async () => {
  reset();
  const r = await get('/marine?region=skandinavien');
  assert.strictEqual(r.status, 200);
  const cfg = SPOTS.regions.skandinavien;
  assert.deepStrictEqual(Object.keys(r.body.sst).sort(), cfg.spots.map(s => s.id).sort());
  for (const s of cfg.spots) {
    if (s.noMarine) assert.strictEqual(r.body.sst[s.id], null, `${s.id} ist Binnenland`);
    else assert.strictEqual(r.body.sst[s.id], SST_MEAN_9_18, `${s.id}: Tagesmittel 9–18 Uhr, auf 1 Stelle gerundet`);
  }
  // Binnenspots gehen nicht mit upstream.
  assert.strictEqual(upstream[0].n, cfg.spots.filter(s => !s.noMarine).length);
});

test('/history beschneidet auf 9–18 Uhr und bündelt die Region', async () => {
  reset();
  const cfg = SPOTS.regions.sardinia;
  const r = await get('/history?region=sardinia');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(upstream.length, 1, 'ein Archive-Call für die ganze Region');
  assert.strictEqual(upstream[0].n, cfg.spots.length);
  assert.deepStrictEqual(Object.keys(r.body.spots).sort(), cfg.spots.map(s => s.id).sort());

  const h = Object.values(r.body.spots)[0].hourly;
  assert.strictEqual(h.time.length, 14 * 10, '14 Tage × 10 Stunden (9–18)');
  // Der Stub setzt windspeed = Stundenindex, die Beschneidung ist damit prüfbar.
  assert.deepStrictEqual([...new Set(h.windspeed_10m)].sort((a, b) => a - b),
    [9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  assert.strictEqual(h.temperature_2m.length, h.time.length, 'Reihen gleich lang beschnitten');
});

test('/history cacht länger als der Forecast — ERA5 ändert sich täglich', async () => {
  reset();
  await get('/history?region=spanien');
  await get('/batch?region=spanien&days=3');
  const entries = (await get('/cache')).body.entries;
  const byKey = Object.fromEntries(entries.map(e => [e.key, e.ttlSec]));
  assert.strictEqual(byKey['hist|spanien'], 6 * 3600);
  // 3 h plus bis zu 20 min Streuung; die Sicht lebt so lange wie ihre Gruppe.
  assert.ok(byKey['grp|spanien'] >= 3 * 3600 && byKey['grp|spanien'] <= 3 * 3600 + 1200, `grp ttl ${byKey['grp|spanien']}`);
  assert.ok(Math.abs(byKey['fc|spanien|3'] - byKey['grp|spanien']) <= 1);

  const n = upstream.length;
  await get('/history?region=spanien');
  assert.strictEqual(upstream.length, n, 'Verlauf erneut upstream geholt');
});

// ── Cache ───────────────────────────────────────────────────────────────────

test('zweiter Aufruf kommt aus dem Cache, ohne Upstream', async () => {
  reset();
  const a = await get('/batch?region=spanien&days=3');
  const n = upstream.length;
  const b = await get('/batch?region=spanien&days=3');
  assert.strictEqual(upstream.length, n, 'Upstream erneut befragt');
  assert.match(a.cache, /^MISS/);
  assert.match(b.cache, /^HIT/);
  assert.deepStrictEqual(a.body, b.body);
});

test('days und Region sind Teil des Cache-Schlüssels', async () => {
  reset();
  await get('/batch?region=spanien&days=3');
  await get('/batch?region=spanien&days=5');
  await get('/batch?region=sizilien&days=3');
  // days=5 schneidet nur denselben Gruppeneintrag anders zu — kein Upstream.
  assert.strictEqual(upstream.length, 4, 'je Region genau zwei Calls, days teilt sich die Gruppe');
});

test('parallele Anfragen teilen einen Upstream-Call', async () => {
  reset();
  // Ohne Deduplizierung löst ein Cache-Miss bei N Besuchern N Upstream-Calls aus.
  const rs = await Promise.all(Array.from({ length: 8 }, () => get('/batch?region=sizilien&days=3')));
  assert.strictEqual(upstream.length, 2, `${upstream.length} Calls statt 2 (Träger + Ensemble)`);
  for (const r of rs) assert.strictEqual(r.status, 200);
});

test('Cache-Control zählt die Restlaufzeit herunter', async () => {
  reset();
  await get('/batch?region=spanien&days=3');
  const r = await realFetch(base + '/batch?region=spanien&days=3');
  assert.match(r.headers.get('cache-control'), /^public, max-age=\d+$/);
  assert.ok(Number(r.headers.get('cache-control').match(/\d+/)[0]) <= 3 * 3600 + 1200);
});

test('/cache zeigt die Einträge für den Health-Check', async () => {
  reset();
  await get('/batch?region=spanien&days=3');
  const r = await get('/cache');
  assert.strictEqual(r.body.ttlSec, 3 * 3600);
  assert.deepStrictEqual(r.body.entries.map(e => e.key).sort(), ['fc|spanien|3', 'grp|spanien']);
  assert.ok(r.body.entries.every(e => e.bytes > 0));
});

// ── Fehlerfälle ─────────────────────────────────────────────────────────────

test('Upstream-Ausfall → 502, damit der Client direkt weitermacht', async () => {
  reset();
  upstreamFails = true;
  const r = await get('/batch?region=spanien&days=3');
  assert.strictEqual(r.status, 502);
  assert.strictEqual(r.body.error, 'upstream_unavailable');
  // Der Upstream-Status muss durchschlagen, sonst ist der Fehler nicht diagnostizierbar.
  assert.match(r.body.detail, /503/);
  // Ein Fehler darf nicht als gültige Antwort zwischengespeichert werden.
  upstreamFails = false;
  const ok = await get('/batch?region=spanien&days=3');
  assert.strictEqual(ok.status, 200);
  assert.match(ok.cache, /^MISS/);
});

test('getRegionHistory teilt den Cache-Eintrag mit /history', async () => {
  // Das Logbuch holt den Ist-Wert über diese Funktion. Teilte sie den Eintrag
  // nicht, käme je Logbuchaufruf ein zweiter Archive-Call für 40 Spots dazu.
  reset();
  await get('/history?region=all');
  const n = upstream.length;
  assert.ok(n > 0, 'der erste Aufruf muss upstream gehen');

  const h = await mod.getRegionHistory('all');
  assert.strictEqual(upstream.length, n, 'kein zusätzlicher Archive-Call');
  assert.strictEqual(h.days, 14);
  assert.ok(Object.keys(h.spots).length >= 40);
  // Dieselbe Beschneidung wie über HTTP — sonst wäre rateDay() auf einer
  // anderen Reihenform unterwegs als dayStart erwartet.
  const first = Object.values(h.spots).find(Boolean).hourly;
  assert.deepStrictEqual([...new Set(first.windspeed_10m)].sort((a, b) => a - b),
    [9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
});

test('getRegionHistory weist unbekannte Regionen ab statt leer zu liefern', async () => {
  await assert.rejects(() => mod.getRegionHistory('atlantis'), /atlantis/);
});

test('Stückelung: mehr Koordinaten als ein Call trägt', () => {
  assert.deepStrictEqual(internals.chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepStrictEqual(internals.chunk([], 50), []);
});
