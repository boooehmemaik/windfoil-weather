## v3.52.2 (2026-12-30)
**FIX(auth): Passwort-Reset meldet alle bestehenden Sitzungen ab**
- `revokeSessionsOnPasswordReset` aktiv — nach einem Reset per E-Mail ist auf jedem Gerät eine neue Anmeldung nötig

## v3.52.1 (2026-12-29)
**FIX(auth): Passwort zurücksetzen funktioniert — Link-Ziel und Formular ergänzt**
- Reset-Anfrage schickt jetzt `redirectTo`; vorher endete jeder Link aus der E-Mail mit `INVALID_TOKEN`
- Neues Formular „Neues Passwort festlegen“ (DE/EN), Token wird sofort aus der Adresszeile entfernt
- Abgelaufene oder benutzte Links zeigen eine verständliche Meldung samt „Reset-Link senden“

## v3.52.0 (2026-12-07)
**FEAT(sardinia): Spot Costa Rei — Sardinien-Seiten, Vergleich, Watcher, Reiseplanung**
- Neuer Spot `s_costa_rei` (Südostküste bei Muravera, Ostexposition, Scirocco/Levante auflandig bis sideshore) in `spots.json` unter Sardinien
- Sardinien-Seite: Überschrift „Gesamt-Ranking … 11 Spots“ plus Spotbeschreibung; Vergleich und Watcher (`ALL_SPOTS`) um den Spot erweitert
- Reiseplanung liest `spots.json` und zeigt den Spot ohne eigene Änderung

## v3.51.1 (2026-12-05)
**FIX(forecast): Gruppen-TTL 3 h mit Streuung — Open-Meteo-Kontingent eingehalten**
- Nach dem v3.51.0-Deploy bekamen Gruppen beim Kaltstart HTTP 429 (Minutenlimit): der Ensemble-Call wird mit Spots × Modellen gewichtet (~480 je Neuaufbau), 22/60 Spots waren kurz null
- Gruppen-TTL 1 h → 3 h, dazu 0–20 min Zufallsstreuung je Gruppe — ~3.800 statt ~11.500 gewichtete Calls/Tag (Free-Tier 10.000), keine gleichzeitigen Abläufe mehr
- Degradierte Fallbacks bleiben bei 5 min

## v3.51.0 (2026-12-05)
**FEAT(forecast): Messquelle je Region für Vergleich + Regionsseiten**
- Backtest gegen 25 Stationen (10–18 h): AROME-HD als Primärquelle auf Sardinien (−0,43 kn MAE), MET Nordic auf Skandinavien (−0,66 kn), sonst Ensemble-Median statt best_match (best_match war in Spanien am schlechtesten)
- Regionsseite und Vergleich teilen sich einen Cache-Eintrag je Region → gleicher Spot, gleiche Zahl
- Cache-TTL 15 → 60 min (degradierte Fallbacks 5 min); Stale-Fallback je Gruppe, ein fehlgeschlagener Block liefert nicht mehr 502 bei region=all
- Quellen-Fußzeile kommt vom Server (`sourceLabel`, `#wf-source`)
- Wind-Alarme und Sessions nutzen jetzt ebenfalls diese Quelle statt best_match

# WindFoil — Version History

## v3.46.1 (2026-11-19)
**CHORE(logs): obs-poller-Erfolgszeilen entfernt, Backfill meldet Rate-Limit-Abbruch**
- obs-poller: keine Pro-Lauf-Zeilen mehr für „polling N live…“, `wind=… gust=…` (Live und Measured) und „pruned N obs older than 14d“; Skip-/Fehlerzeilen und die 90d-Prune-Zeilen bleiben
- ml-backfill: Abbruch durch Rate-Limit/Budget wird als `console.warn` gemeldet („Abbruch bei <Station>: <Grund> (Budget <n>), Rest beim nächsten Lauf“)

## v3.46.0 (2026-11-19)
**FEAT(ml): Validierungs-Gate mit Tier, Badge, Nightly-Discovery, Backfill-Priorität, Drift-Monitor**
- ML-Validierungs-Gate: jede Stations-Korrektur bekommt einen Tier (`validated` / `provisional`) samt `tierReasons` — das Gate schaltet nichts ab, es kennzeichnet nur; `/api/station/mos` liefert `neuralEval.tier` (Altbestand: `provisional` / `not_assessed` bis zum nächsten Training), Spots ohne Station `no_mos_station`
- Badge in der Quellen-Zeile: „Stationsmodell validiert“, „Stationsmodell vorläufig (wenig Daten)“ (Gründe im Tooltip) oder „Rohprognose – kein Stationsmodell“
- Nightly-Discovery und Backfill-Priorität: LIEO, LIEA, LIEE, LIEC zuerst (überschreibbar über `ML_PRIORITY_STATIONS`)
- Report-only Live-Drift-Monitor (greift nicht in die Prognose ein)
- Hilfe: neuer Abschnitt „Wie verlässlich ist die Korrektur?“
## v3.45.2 (2026-11-18)
**FIX(ui): Wing-Windranges — Harlem-Wing-Zeilen ohne weißen Button-Hintergrund**
- Größenzeilen der Harlem-Wings hatten als Buttons den weißen Browser-Standardhintergrund — jetzt transparent und passend zum Rest der Karte (Rahmen/Schrift zurückgesetzt, aktive Größe mit `goText` im hellen Theme)

## v3.45.1 (2026-11-18)
**FIX(gear): Böenhinweis nur mit kleinerer Größe, Kite-Hysterese, Aufräumen**
- Böenhinweis „Größe nicht größer wählen" erscheint nur noch, wenn der Quiver tatsächlich eine kleinere Größe hat
- Kite-Größe je Stunde mit Hysterese — kein Springen mehr (z. B. 9-12-9)
- Aufräumen: ungenutzten `ReferenceArea`-Import und Alias `ridingWind` entfernt

## v3.45.0 (2026-11-18)
**FEAT(gear): Wing-Größe je Stunde — Karten zusammengeführt, Böen-Tiebreak**
- Wing-Größe gilt je Stunde: Chart zeigt in jeder tragenden Stunde die Größe als Zahl (statt Punkten), Stunden ohne Wind/zu niedrigem Score zeigen nichts; Tagesband und Mindestwind-Linie entfallen
- Karte „Equipment-Empfehlung" in die Score-Karte integriert (Größenzeile + Böenhinweis, kein Details-Bereich)
- Größe aus Stundenfolge abgeleitet (`hourlyWings`, Hysterese 3 Punkte, Böen-Tiebreak über Optimalband-Überschreitung) — Ammersee 17,4 kn / Böen 28 kn / 78 kg → 5 statt 6 m²
- Vergleichsseite nutzt Böen; Hilfe aktualisiert
- A11y: aria-Label mit Größenläufen, Light-Theme-Textfarben

## v3.44.3 (2026-11-16)
**FIX(spots): Porto Pino — Nord/West abgedeckt, Ost/Süd bevorzugt**
- `offshoreDir` 45 → 315 (`spots.json`, `vergleich.html`): Wind aus ca. W bis N (±45° um NW) setzt den Score auf 0, Ost und Süd bleiben frei. Die 45 waren aus Porto Botte geschätzt und falsch (hätten NE gesperrt)
- Texte in `spots.json` und `sardinia.html` angepasst (kein Maestrale-Spot)

## v3.44.2 (2026-11-16)
**FEAT(spots): Porto Pino + Sardinien-Strände auf der Sardinien-Regionsseite**
- `spots.json`: neuer Spot `s_porto_pino` (38.9622/8.5969, Golf von Palmas, `offshoreDir: 45` — aus Porto Botte abgeleitet, geschätzt); Porto Pino und die drei Strände aus v3.44.0 (Sa Capannizza, Ginestre, Lido di Orrì) liegen jetzt in `regions.sardinia.spots` statt `unpagedSpots`
- `sardinia.html`: 10 Spots (Ranking-Überschrift + vier neue Beschreibungen); `vergleich.html` / `watcher.html`: Porto Pino ergänzt, 48 Spots
- `forecast-routes.test.mjs`: Testtitel 48 Spots

## v3.44.1 (2026-11-16)
**FEAT(reise): Reiseplanung zeigt Spots unter dem Mindest-Score samt Grund**
- `reise.html`: neue Liste „Im Radius, aber unter dem Mindest-Score" (`belowThreshold`) mit Ø-Score, Entfernung und der Zahl der Tage, die allein die 70-%-Offshore-Sperre auf 0 gesetzt hat. Anlass: die drei Sardinien-Spots (v3.44.0) standen im Startspot-Menü, tauchten in den Treffern aber nicht auf — diese Woche weht W/NW, an der Ostküste ablandig, und der Standard-Mindest-Score ist 70

## v3.44.0 (2026-11-16)
**FEAT(spots): Sardinien-Reisespots — Spiaggia Sa Capannizza, Spiaggia delle Ginestre, Lido di Orrì**
- `spots.json` (`unpagedSpots`, Region Sardinien), `vergleich.html` (`ALL_SPOTS`, 47 Spots), `watcher.html`; `reise.html` liest `spots.json` und bekommt die Spots damit automatisch
- Alle drei mit `offshoreDir: 270` (Ostküste, Land im Westen): Wind innerhalb 45° davon (cos > 0,7 = mehr als 70 % ablandig) setzt den Score auf 0 — in Vergleich, Reiseplanung und Alarm
- Positionen: Sa Capannizza 40.7001/9.7213 (Tanaunella, Budoni), Lido di Orrì 39.9003/9.6819 (Tortolì); „Spiaggia delle Ginestre" ist nicht eindeutig — Näherung 39.8266/9.6792 (Via delle Ginestre, Torre di Bari)
- `forecast-routes.test.mjs`: Testtitel 47 Spots

## v3.43.7 (2026-11-16)
**FIX(vergleich): Karte zoomt beim Regionsfilter auf die Region**
- `vergleich.html`: `fitMapToFilter()` — Filter „Bayern" (und jede andere Region) zoomt die Karte auf die gefilterten Spots (maxZoom 9), „Alle" setzt die Europa-Ansicht zurück. Vorher lagen die vier Bayern-Seen bei Zoom 4 als Stapel übereinander (~1° Abstand ≈ 11 px) und waren nicht erkennbar
- `CLAUDE.md`: Abschnitt „Agency-Agents"

## v3.43.6 (2026-11-16)
**FIX(vergleich): Ammersee Eching — Nord-Sperre wiederhergestellt**
- `offshoreDir: 0` zurück in `spots.json` und `vergleich.html`: Wind aus Nord (±45°) ist dort wegen totaler Abdeckung nicht fahrbar; Ost/West/Süd bleiben unberührt. v3.43.5 hatte die Sperre fälschlich ganz entfernt

## v3.43.5 (2026-11-16)
**FIX(vergleich): Lichtenauer See exakte Position, Ammersee Eching ohne Offshore-Sperre**
- Lichtenauer See: 48.6906, 11.3335 (vom Nutzer genannt) in `spots.json`, `vergleich.html`, `watcher.html`
- Ammersee Eching: `offshoreDir` entfernt — Ost/West immer fahrbar, Süd gut; die 0°-Sperre (±45° um Nord) hätte auch NW/NO fälschlich auf 0 gesetzt. „Zu starker Nord" lässt sich mit der reinen Richtungssperre nicht abbilden

## v3.43.4 (2026-11-16)
**FEAT(vergleich): Vier bayerische Seen — Ammersee Eching, Hollerner See, Starnberger See Ambach, Lichtenauer See**
- `spots.json` (`unpagedSpots`), `vergleich.html` (`ALL_SPOTS`, Filter „Bayern", 44 statt 40 Spots), `watcher.html`: Region „Bayern", alle mit `noMarine: true` (Binnenseen, keine SST-Abfrage)
- Schätzwerte: `offshoreDir` Eching 0°/Ambach 90° aus der Uferlage abgeleitet (Hollerner See/Lichtenauer See ohne Offshore-Abzug); Lichtenauer See bei Weichering nicht eindeutig auffindbar — Position (48.709, 11.356) ist eine Näherung
- `src/ml_stations.mjs`: Koordinaten Hollerner See in `EXTRA_SPOTS` korrigiert (48.2842, 11.6019)
- `forecast-routes.test.mjs`: Testtitel auf 44 Spots

## v3.43.3 (2026-11-16)
**FIX(gear): Wing-Größe aus 65. Perzentil der Fahrstunden statt Mittagsmittel**
- `js/wf-scoring.js`: neue `ridingWind()` (65. Perzentil der lokalen Stunden 09-18 Uhr), exportiert über `WF`
- `src/app.jsx` (+ neu gebautes `js/app.js`): Wing-Größen-Wahl (`bestWingForWind`) und Foil-Empfehlungstext nutzen `rideW`/`rideG` aus `ridingWind` statt des 12-16-Uhr-Mittels; Kite und `predictedWindKt` unverändert. Anlass: Ammersee bekam 6 m empfohlen, obwohl der Wind über dem 6-m-Bereich lag und 5 m passte — das Mittagsmittel zog die Größe nach unten
- `quiver.test.mjs`: 2 neue Tests
- `index.html`: Cache-Busting `?v=3.43.3` an `/js/wf-scoring.js` und `/js/app.js` (nginx liefert `/js/` mit `immutable`, 1 Jahr; `sw.js` cached keine Assets und hat keine Cache-Version)

## v3.43.2 (2026-11-15)
**SECURITY: X-Forwarded-For spoofing, timing-safe comparison, station-key validation**
- `proxy-server.js`: `app.set("trust proxy", 1)` → korrekte `req.ip` aus nginx; beide `x-forwarded-for`-Header-Zugriffe durch `req.ip` ersetzt (adminGuard + login); timing-sicherer Token-Vergleich: beide Buffer auf gleiche Länge padded vor `timingSafeEqual`; Station-Key-Regex-Validierung in `/api/admin/ml/backfill` + `/api/admin/ml/train`
- `src/ml_backfill.mjs`: `setImmediate`-Yield nach jedem Jahres-CSV-Parse → Event-Loop atmet während Backfill
- `ml-backfill.test.mjs`: 2 neue Tests — `hourlyFromReports` Tie-Breaking + `fetchIemAsos` HTTP-429 → `RateLimitError`; 459/459 Tests grün

## v3.43.1 (2026-11-15)
**ML-HOTFIXES + UX: ICAO-Korrekturen, Nightly-Backfill-Continuation, MOS-Caption mit Subtyp**
- `proxy-server.js`: LERR → **LERS** (Reus/Tarragona, korrekte ICAO; LERR liefert HTTP 204); EFLA entfernt (Lahti Vesivehmaa hat kein METAR, HTTP 204); Nightly-Backfill-Continuation nach `runMosOnce` via `startMlJob('nightly-backfill', runMlBackfill)`; `runMlBackfill` ruft `runMos("post-backfill")` nur noch auf wenn `out.rows > 0` (verhindert Endlos-Ping-Pong)
- `src/app.jsx` v3.43.1: `thermalCorrection` gibt `subtype` (`situativ`|`table`|`linear`) + `stationKey`/`stationKm` zurück; Quellen-Caption zeigt z.B. `Neural-MOS (situativ) · EDMO 8 km`
- `ml-backfill.test.mjs`: Regression-Test `rows=0 wenn alles done`
- `help.html`: neue Sektion §11 „Wie lernt WindFoil?" (MOS, Neural Tabelle, situativ, Backfill)
- Discovery-Ergebnisse: 24 ML-Stationen, 33 Spot-Zuordnungen; EDMO 51 372 History-Zeilen nach erstem Backfill-Lauf; Wörthsee/Pilsensee/Ammersee sofort situatives Neural-MOS (skill=0.195); verbleibende 23 Stationen werden nachtweise nachgefüllt

## v3.43.0 (2026-11-15)
**ML FÜR ALLE SPOTS — automatische Stationswahl, 24-Monats-Backfill, situatives Neural-MOS mit Eval-Gate**
- `db/migrations/013_ml_history.sql` v1.0.0: `ml_stations`, `ml_station_spots`, `ml_history` (stundengenau, kein Pruning), `ml_backfill_progress` (Resume)
- `src/ml_stations.mjs` v1.0.0: Meteostat-Katalog (icao/wmo/tz), Spots aus spots.json + `EXTRA_SPOTS` + allen `user_locations`, beste Station ≤ 20 km bevorzugt / ≤ 40 km max, ICAO bevorzugt (Live)
- `src/ml_backfill.mjs` v1.1.0: Obs aus Meteostat-Jahres-Dumps (data.meteostat.net, Modell-Lückenfüller per `_source` verworfen) + IEM-ASOS; Modell lead 0 (historical-forecast), lead 24/48 (previous-runs), Ensemble-Median; eigenes Open-Meteo-Tagesbudget (Default 3000, `ML_OM_DAILY_BUDGET`), ehrliche Chunk-Status (done/partial/error mit Retry-Drossel), Timeouts
- `src/ml_live.mjs` v1.0.0: stündlich METAR-Batch + Multi-Location-Forecast; stundengenaue `ml_samples`; 72-h-Features je Station
- `src/neural_mos.mjs` v2.1.0: Training aus `ml_samples ∪ ml_history`; **Bugfix** lead-24/48-Join (exakter ts traf nie); Live-Entdopplung; Saison-Subsampling ≤ 12 000; Seeds + Best-of-3; Split 60/20/20; Gate gegen Rohmodell **und** linearen MOS; neue **situative** Vorhersage `predictSituational()`; CAPE nur lead 0
- `src/mos.mjs` v1.1.0: History-MOS (Tag-im-Jahr ±30 über alle Jahre) als Fallback; TZ-Formatter-Cache; Yield je Station; DST-Doppelstunde
- `proxy-server.js` v2.8.0: `/api/station/mos` nutzt die ML-Station, wo keine feste passt oder wenn sie < 70 % der Distanz der MEASURED-Station liegt und schon einen MOS hat (Gialova: Methoni 13 km statt LGKL 32 km); `neuralFc`/`neuralEval`; MEASURED-ICAOs aus v3.42.0 werden nicht doppelt gepollt; `runMos`-Mutex; ML-Jobs single-flight; `GET /api/admin/ml/status`, `POST /api/admin/ml/discover|backfill|train`
- `src/app.jsx`: `thermalCorrection(…, dateStr)` nutzt situative Neural-Korrektur; keine doppelte Lead-Dämpfung für Neural (App-Versionsbump beim Deploy)
- `admin.html` v1.1.0: Panel „🧠 ML-Lernen (alle Spots)"
- `tools/ml-backfill.mjs` v1.0.0: CLI `--discover --months 24 --train`
- Tests: `ml-stations`, `ml-backfill`, `ml-live`, `neural-mos-history`, `ml-e2e-gialova` (E2E Navarino/Gialova), `thermal-correction` erweitert

## v3.42.0 (2026-11-14)
**19 NEUE METAR-STATIONEN** (parallele Session): MEASURED_STATIONS für Sardinien, Sizilien, Spanien, Schweden, Finnland, Montenegro (LYPG ersetzt den ausgefallenen Neverin-Ulcinj-Feed) — `proxy-server.js`, `package.json`

## v3.28.14 (2026-09-29)
**BILINGUAL DE/EN — Sprachtoggle neben Dark-Mode**
- `index.html` v3.28.14: Vollständige DE/EN-Zweisprachigkeit — `TRANSLATIONS`-Objekt mit ~150 Schlüsseln, `t(key, vars)`-Hilfsfunktion, `langState`-State mit `wf_lang`-Persistenz, Toggle-Button `DE | EN` im Header neben Dark-Mode-Toggle; alle UI-Texte (Header, Profil, Score/Tages-Ansicht, Thermik-/Konfidenz-Labels, Modale, History-View, Footer, Charts) übersetzt; Admin-Panel bleibt Deutsch; Boot-Message und `<html lang>`-Attribut werden schon vor React-Mount gesetzt

## v3.28.13 (2026-09-29)
**SAVED_SPOTS: GFS · ICON-D2 für Mitteleuropa-Spots**
- `index.html` v3.28.13: Beschreibung für Ammersee Eching und Hollerner See auf "GFS · ICON-D2" korrigiert — beide Spots liegen in Mitteleuropa wo beide Modelle verfügbar sind

## v3.28.12 (2026-09-29)
**SAVED_SPOTS: Ammersee Eching + Hollerner See im Location-Picker**
- `index.html` v3.28.12: Zwei neue gespeicherte Spots im Location-Picker hinzugefügt — Ammersee Eching (48.0619°N, 11.1207°E, ICON-D2 · Thermik/Föhn) und Hollerner See bei Eching/München (48.2989°N, 11.6178°E, ICON-D2 · Thermik); Subtitle-Text jetzt per-Spot via `desc`-Feld statt hardcoded

## v3.28.11 (2026-09-22)
**Fix: lead=24/48-Inserts und talamone-ml_samples — localPartsTZ {date} vs {day} Bug**
- `proxy-server.js`: `localPartsTZ()` gibt `{date, hour}` zurück, die `for (const a of ahead)`-Schleifen in LIVE- und MEASURED-Block destructurierten aber `{hour: ah, day: ad}` — `ad` war `undefined`, `ad.slice()` warf `TypeError`, `.catch(()=>{})` schluckte ihn. Effekt: **alle lead=24/48-Rows wurden nie gespeichert** (0 Rows seit 11 Tagen), talamone bekam auch keine lead=0-Rows weil der Fehler vor dem INSERT auftrat, `forecast_archive` blieb leer, `latestFcFeatures` wurde nie gesetzt. Fix: `{ hour: h, date: day }` und `{ hour: ah, date: ad }` in beiden Pollerblöcken
- Betroffene Zeitraum: v3.28.3 bis v3.28.10 (2026-09-11 bis 2026-09-22) — lead=0-Rows für MEASURED_STATIONS sind vollständig, nur lead=24/48 fehlen rückwirkend

## v3.28.10 (2026-09-11)
**History Chart 1: Forecast-Linie neben Beobachtung**
- `index.html` v3.28.10: Chart 1 (Windverlauf) zeigt jetzt zwei Linien — grün: Beobachtet, orange gestrichelt: Open-Meteo Forecast (fc_wind_ms aus ml_samples lead=0, gematcht per Timestamp); Legend ergänzt

## v3.28.9 (2026-09-11)
**History: bessere Leer-Meldung für neue Stationen ohne MOS-Daten**
- `index.html` v3.28.9: Charts 2+3 zeigen bei fehlenden MOS-Daten jetzt den aktuellen Obs-Zähler + Zeitschätzung statt generischem "Kein MOS-Profil" (relevant für LGKL/SurfParkBouka, die erst kürzlich hinzugefügt wurden)

## v3.28.8 (2026-09-11)
**History-Charts in Knoten**
- `index.html` v3.28.8: Alle Windwerte in `HistoryView` von m/s auf Knoten umgerechnet (`ms2kn = ms × 1.94384`); YAxis-Unit und Tooltip-Formatter auf "kn" geändert — gilt für Chart 1 (Windverlauf), Chart 2 (Obs vs. Modell) und Chart 3 (MOS-Bias)

## v3.28.7 (2026-09-11)
**Fix: History-Seite leer — Endpunkt-Konflikt mit altem Weatherbit-Handler**
- `proxy-server.js`: ML/MOS-History-Endpunkt von `/api/station/history` auf `/api/station/obs-history` umbenannt — der alte Weatherbit-Endpunkt (`/api/station/history?lat=..&lon=..`) hat in Express alle Requests abgefangen, bevor der neue Handler dran kam
- `index.html`: Frontend ruft jetzt `/api/station/obs-history?days=5` auf

## v3.28.6 (2026-09-11)
**History-Button + Spot-Tabs: LefkadaNW, Vasiliki, SurfParkBouka, Talamone**
- `index.html` v3.28.6: "Verlauf"-Button → "History"; Titel "Verlauf & MOS-Performance" → "History & MOS-Performance"
- `HISTORY_SPOTS`-Konstante: feste Tab-Liste mit Spot-Name → Station-Key-Mapping (LefkadaNW/Vasiliki→LGPZ, SurfParkBouka→LGKL, Talamone→talamone); LefkadaNW und Vasiliki zeigen dieselben LGPZ-Messdaten mit unterschiedlicher Labelung
- Tabs werden jetzt statisch aus `HISTORY_SPOTS` gerendert statt dynamisch aus API-Antwort

## v3.28.5 (2026-09-11)
**Verlauf-Seite für Maik + Tom — 3 Charts: Windverlauf, Obs vs. Modell, MOS-Bias**
- `index.html` v3.28.5: Neue `HistoryView`-Komponente (full-screen Overlay) — Stationsauswahl (LGPZ, Torbole, Talamone, Ulcinj, LGKL), 3 Recharts-Charts; nur sichtbar für `HISTORY_EMAILS`-Whitelist; "Verlauf"-Button im Header neben "Abmelden"
- Chart 1: Beobachteter Wind letzte 5 Tage (aus `station_obs`, Zeitreihe)
- Chart 2: Stundenprofil Beobachtung vs. Open-Meteo Ensemble-Median (aus `station_mos_bias.obs_median_ms / pred_median_ms`)
- Chart 3: MOS-Korrektur pro Stunde (Balkendiagramm `bias_shrunk_ms`, blau=positiv/Modell unterschätzt, rot=negativ/Modell überschätzt)
- Footer: zeigt wie viele ml_samples-Paare bereits vorhanden sind und ob Neural MOS trainiert werden kann (≥60)
- `proxy-server.js`: Neuer Endpunkt `GET /api/station/history?days=5` — requireAuth, gibt `station_obs` (5 Tage), `station_mos_bias` und `ml_samples` lead=0 zurück

## v3.28.4 (2026-09-11)
**Neural-MOS: lead=24/48 auch für Training nutzen — 3× mehr Daten, vorlaufzeitspezifische Predictions**
- `src/neural_mos.mjs` v2.0.0: `featureVector()` hat jetzt 10 Features (neu: `fc_lead_hours/48 → [0, 0.5, 1.0]`); `N_FEATURES=10`; `MLP.fromJSON()` verwirft Modelle mit falscher Eingabedimension (kein Crash bei alten 9-Feature-Gewichten)
- `loadMlSamplesAllLeads()`: neue Query — jointed lead=24/48-Rows retrospektiv mit ihrer später eingetroffenen Beobachtung (lead=0 gleicher ts) um Bias nachträglich zu berechnen; Neural-MOS-Training nutzt alle drei Lead-Buckets (~3× mehr Trainingspaare)
- `trainNeuralMos()`: generiert drei Prediction-Arrays pro Station: `neural_mos_pred:{s}` (lead=0), `neural_mos_pred24:{s}` (lead=24), `neural_mos_pred48:{s}` (lead=48); Meltemi-Klassifikator bleibt auf lead=0 (Ist-Zustand)
- `getNeuralHourlyBias(db, key, leadHours=0)`: neuer `leadHours`-Parameter wählt die passende App-Meta-Zeile
- `proxy-server.js`: `/api/station/mos` gibt jetzt `m.hours[h].neuralBiasMs`, `.neuralBiasMs24`, `.neuralBiasMs48` zurück
- `index.html` v3.28.4: `thermalCorrection()` wählt neuronalen Bias je nach `leadDay` — leadDay=0 → `neuralBiasMs`, leadDay=1 → `neuralBiasMs24`, leadDay=2 → `neuralBiasMs48`; Fallback auf linear wenn lead-spezifisches Array noch nicht trainiert

## v3.28.3 (2026-09-11)
**fc_lead_hours in ml_samples — t+24h/t+48h Forecast-Paare bei jedem Poll speichern**
- `proxy-server.js`: Beide Poller-Blöcke (LIVE + MEASURED) fügen jetzt bei jedem Poll drei ml_samples-Rows ein: lead=0 (Beobachtung + aktueller Forecast), lead=24 und lead=48 (nur Forecast-Features, obs_wind_ms=null); Parameter-Reihenfolge des _insertMlSample-Prepared-Statements jetzt korrekt 13-stellig mit fc_lead_hours als 3. Param
- Motivation: Bisher wurden lead=24/48-Rows nicht gespeichert und fc_lead_hours fehlte im Insert — Neural-MOS konnte keine vorlaufzeitabhängige Korrektur lernen. Jetzt sammeln alle Stationen lead-aware Paare für bessere t+1/t+2-Genauigkeit

## v3.28.2 (2026-09-11)
**Lead-Time-Dämpfung für t+1/t+2-Genauigkeit + forecast_archive**
- `index.html` v3.28.2: Neue Konstanten `MOS_LEAD_DAMP=[1.00,0.75,0.55,0.40]` und `MELTEMI_LEAD_DAMP=[1.00,0.80,0.62,0.48]`; `thermalCorrection()` erhält `leadDay`-Parameter und skaliert das MOS-Gewicht entsprechend; `applyMeltemBoost()` leitet `leadDay` pro Stunde aus den Zeitstempel-Daten ab
- `db/migrations/009_forecast_archive.sql`: Neue Tabelle `forecast_archive` — speichert t+24h/t+48h Forecast-Snapshots bei jedem Poll; Index auf `(station_key, target_ts, lead_hours)` für späteren Bias-Vergleich
- `proxy-server.js`: `fetchCurrentFcFeatures()` gibt jetzt `{now, ahead}` zurück (ahead: t+24h + t+48h); beide Poller-Abschnitte (LIVE + MEASURED) nutzen die neue Signatur; neue Hilfsfunktion `storeFcArchive()`; 90-Tage-Prune auch für `forecast_archive`; `_insertFcArchive` + `_pruneFcArchive` prepared statements in `getObsDb()`
- Motivation: MOS-Bias wurde bisher ohne Berücksichtigung der Vorlaufzeit auf alle 7 Tage gleich angewandt — bei Tag 3–7 oft kontraproduktiv. Die Dämpfung reduziert den MOS-Einfluss linear: t+1 noch 75%, t+2 noch 55% des t+0-Gewichts

## v3.28.1 (2026-09-11)
**Bugfix ml_samples + LGKL-Station für Gialova**
- `proxy-server.js`: `fetchCurrentFcFeatures` nutzte `fetchWithTimeout` (nur in index.html definiert) → ReferenceError schluckte alle ml_samples-Einträge still. Fix: AbortController mit 8 s Timeout direkt via `fetch()`
- `proxy-server.js`: METAR-Station Kalamata (LGKL, 32 km von Gialova) in `MEASURED_STATIONS` aufgenommen — Gialova / Navarino Bay hat jetzt MOS-Daten und wird vom Poller mitgeloggt
- LGPZ MOS nach 21 Tagen: h12–h20 +0.9–1.4 m/s (Modell unterschätzt Nachmittags-Meltemi konsistent); Talamone h12–h15 +1.3–1.4 m/s (Thermik), h0–h5 −0.3–0.6 m/s (ruhige Nacht); Torbole h14–h15 +2.3 m/s (Ora)

## v3.28.0 (2026-08-26)
**Neural MOS + Meltemi-Klassifikator (Deep Learning Stufe 1 & 2)**
- `db/migrations/008_ml_samples.sql`: Neue Tabelle `ml_samples` — bei jedem Stationspoll werden Beobachtung + Open-Meteo-Forecast-Features als Paar gespeichert (90 Tage Retention)
- `src/neural_mos.mjs`: MLP-Klasse (reines JS, keine npm-Deps) mit Adam-Optimizer; `featureVector()` (9 Features: Wind, sin/cos Richtung, Druck, Temperatur, CAPE, sin/cos Stunde/Monat)
- **Neural MOS** (`trainNeuralMos`): Regression MLP 9→16→1, lernt Modell-Bias aus ml_samples, speichert per-Stunde-Vorhersagen in `app_meta`; `thermalCorrection()` nutzt `neuralBiasMs` wenn vorhanden (Source: "neural_mos"/"neural_blend")
- **Meltemi-Klassifikator** (`trainMeltemClassifier`): Binary-Classification MLP 9→12→1 für LGPZ, Schwellwert 7 m/s; `getMeltemProb()` läuft live bei jedem MOS-API-Aufruf auf aktuellen Forecast-Features
- Poller: speichert nach jedem Obs-Insert asynchron Forecast-Features via Open-Meteo; 90-Tage-Prune für ml_samples
- Nightly MOS-Job: trainiert Neural-MOS + Meltemi-Clf nach dem linearen MOS; MOS-Cache wird danach geleert
- `/api/station/mos`: gibt zusätzlich `neuralBiasMs` je Stunde + `meltemProb` (0–1) zurück
- `index.html` v3.28.0: Meltemi-Wahrscheinlichkeit als farbkodiertes Badge (grün ≥60%, gelb ≥35%); Quell-Label "Neural-MOS" in der Forecast-Zeile; Aktivierung erst ab `NEURAL_MIN_SAMPLES=60` Paaren

## v3.27.0 (2026-08-21)
**Meltemi-Boost für Lefkada NW und Vasiliki**
- `index.html` v3.26.3 → v3.27.0: reine Frontend-Änderung, kein Backend-/DB-Change
- Neue Funktion `applyMeltemBoost()` (analog zu `applyPelerBoost` für Garda): kompensiert die systematische Unterschätzung des Ionischen Meltemi durch Open-Meteo
- Lefkada NW / Kathisma: `×2.0` Windverstärkung (offene NW-Küste, direkter Meltemi-Fetch)
- Vasiliki / Eric-Korridor: `×1.7` Verstärkung (Trichtergeometrie der Bucht)
- Nur aktiv: tagsüber (09–21 Uhr), wenn Windrichtung innerhalb ±80° des Spot-Regimes (315° bzw. 290°) liegt; blendet gegen MOS-Gewicht aus (B3-Guard gegen Doppelzählung)
- API-Status-Badge zeigt „+Meltemi" bzw. „+Eric" wenn der Boost aktiv war
- Hintergrund: Open-Meteo gibt an Kathisma ~3 m/s, während LGPZ-Airport (28 km, windgeschützt) bereits 10–12 kt misst; Strandwerte bei Meltemi real 1,5–2× über dem Airport

## v3.26.0 (2026-08-21)
**Aktive User-Anzeige in der Kopfzeile**
- `proxy-server.js`: neuer Endpunkt `GET /api/stats/active-users` — zählt `DISTINCT userId` aus der Better-Auth-`session`-Tabelle mit `expiresAt > now`; öffentlich, gibt nur eine Zahl zurück
- `index.html` v3.25.0 → v3.26.0: `activeUsers`-State, Fetch on mount + Poll alle 60 s; grüner Dot + Zahl in der Kopfzeile links neben der Uhr

## v3.25.0 (2026-08-21)
**Wing-Windrange-Tabelle im Foil-Modus — konsistent mit Kite-Referenzpanel**
- `index.html` v3.24.0 → v3.25.0: reine Frontend-Änderung
- Neues „🏄 Wing-Windranges"-Panel (`sport==="foil"`): iteriert über `WING_BRANDS` (Harlem Pace), zeigt für jede Größe (3–6 m²) Herstellerrange + gewichtsangepasste Range via `wingTableWindow()` (√-Skalierung auf `rider.weight`/`rider.skill`); aktive Wing-Größe grün hervorgehoben — identische Struktur wie das Crazyfly-Panel im Kite-Modus

## v3.24.0 (2026-08-21)
**Wing-/Kite-Größen direkt in der Chart-Zeitachse — pro foilbarer Stunde**
- `index.html` v3.23.0 → v3.24.0: reine Frontend-Änderung, kein Backend-/DB-Change
- Neuer `gearByHour`-Computed-Value: für jede Stunde wird die passende Wing-/Kite-Größe ermittelt — Foil mit Gear-Liste via `pickBestSetup`, Foil ohne Gear-Liste via Harlem-Pace-Tabelle (`WING_BRANDS`), Kite via Crazyfly-Sculp + `calcKiteWindow`; Basis jeweils `winsEffBoosted[i]` (MOS-korrigierter Wind); nur wenn Wind tatsächlich im `[minWind, maxWind]`-Fenster liegt (kein „bester Schuss" bei zu wenig/viel Wind)
- Größenangabe direkt in der XAxis via `FensterTick` (custom Recharts-Tick): Stundenbezeichnung alle 3 h (dy=12), Ausrüstungsgröße für **jede** foilbare Stunde in der Zeile darunter (dy=26, `interval={0}`); Leerstunden bleiben leer
- Legende des Fenster-Charts nach oben verschoben (`verticalAlign="top"`) damit der untere Rand ausschließlich den Größenangaben gehört
- Farbkodierung: grün = Optimalzone (Score ≥ 75), gelb = Randzone; `margin.bottom` des Charts dynamisch auf 26 px erweitert wenn Größen vorhanden

## v3.23.0 (2026-08-20)
**Stufe 6: Transparente Darstellung — Streuungsband, Korrektur-Badge, Konfidenz**
- `index.html` v3.22.0 → v3.23.0: reine Frontend-Änderung (kein Backend-/DB-Change)
- **Ensemble-Streuungsband**: Wind-Chart wird zu `ComposedChart`; p10/p90 aus dem Ensemble liegen als halbtransparente Area unter der Windlinie — bewusst das rohe (nicht MOS-korrigierte) Band, damit es "wie uneinig sind die Modelle?" beantwortet, nicht "wie systematisch liegen sie falsch?"
- **Korrektur-Badge** (gesteuert von `dayData.thermal.source`): zeigt `mos`, `blend` oder `seabreeze` an; bei MOS wird das Vorzeichen explizit dargestellt (`+`/`−`), damit eine negative Korrektur nicht wie eine Anhebung aussieht
- **Modell-Streuung in `computeConfidence`**: vierter Part auf Basis des Ensemble-Bands; Gewichtssumme verdoppelt (absichtlich), um die drei Stations-Parts zu halbieren; vierte Zelle im Stationsvergleich-Grid ergänzt
- Verifiziert an drei Spots: p10 ≤ p90 überall, keine `band=null`-Stunden; Band und Windlinie laufen durch dieselbe `cvt()`

## v3.22.0 (2026-08-20)
**MOS-Pipeline Stufen 3–5: gelernte Stunden-Bias-Korrektur + thermalCorrection()**
- `db/migrations/007_mos.sql` (neu): Tabelle `mos_bias(station_key, hour, bias_ms, samples, updated_at)` + Index. Speichert den gelernten Stunden-Bias als `median(obs − ensembleMedian_raw)`.
- `proxy-server.js`: Nightly-Job berechnet den Bias neu (nur Stunden mit ≥5 Obs); `GET /api/station/mos` liefert die Tabelle als JSON; `fetchStationMos()` im Frontend lädt sie beim Start parallel zum Forecast.
- **Stufe 3** — MOS-Kern: `computeMosBias` und `applyMosBias` (reine Funktionen); Migration 007.
- **Stufe 4** — API-Endpunkt + Frontend-Abruf: `GET /api/station/mos`, `fetchStationMos()`, `loadData` holt MOS synchron mit dem Forecast.
- **Fix (mos)**: Epoch-Zuordnung auf Pfad-Ebene korrigiert (Station-Zeit, nicht UTC), Voraussetzung für korrekte Stunden-Zuordnung.
- **Stufe 5** — `thermalCorrection()`: ersetzt `seaBreeze()` im Hauptpfad; Konvexkombination `w·mosBias + (1−w)·sbBoost` verhindert Doppelzählung per Konstruktion (kein Tuning nötig). `mosWeight(n, km)` gewichtet nach Stichprobengröße und Distanz; `applyPelerBoost` fährt seinen Faktor gegen 1 wenn MOS die Stunde abdeckt; Kettenreihenfolge: Thermik vor Live-Station-Boost. `thermal-correction.test.mjs` (279 Zeilen, 20 000 zufällige Eingaben) beweist die Doppelzählungs-Schranke.

## v3.21.0 (2026-08-20)
**MOS-Pipeline Stufen 0–2: Ensemble-Median als neue Windquelle**
- **Stufe 0** — `proxy-server.js`: Obs-Poller indiziert Stationszeit statt UTC — notwendige Voraussetzung für korrektes MOS-Stunden-Matching.
- **Stufe 1** — Ensemble-Kombinierer: reine Hilfsfunktionen (`tryFetchEnsemble`, `attachEnsemble`, `applyEnsemble`) + 35 Unit-Tests; nur Windgeschwindigkeit der 11 Modell-Member (11,6 KB statt 42,3 KB für ein volles Ensemble).
- **Stufe 2** (`index.html` v3.20.0 → v3.21.0): `attachEnsemble` + `applyEnsemble` integriert; `dayData`-Wind kommt aus dem Ensemble-Median (Fallback auf Trägermodell je Stunde ohne Ensemble-Wert); `dayScores[]`-Loop verwendet dieselbe Windquelle (schließt die Inkonsistenz aus v3.19.0 analog für den Ensemble-Pfad); `applyPelerBoost` hebt p10/p90 mit an; bewusst akzeptierte Regression: Torbole −25 % (Median liegt unter der alten `arome_best_max`-Hüllkurve; MOS-Korrektur in Stufe 3 behebt das).

## v3.20.0 (2026-08-20)
**Thermik-Boost (Eric/Meltemi) in allen Scoring-Pfaden + seaBreeze-Tuning**
- `index.html` v3.18.1 → v3.20.0: enthält Bugfix v3.19.0 + Tuning
- **v3.19.0 (Bugfix)**: `seaBreeze()`-Boost floss bisher nur in `effW` (Empfehlungstext) ein, fehlte in `scores[]`, `dayScore`, `session` und `dayScores[]`. Neuer `winsEffBoosted`-Array: pro Stunde `seaBreeze(dirs[i], i, month, regime)` statt eines einzigen Mittagswerts; alle Scoring-Pfade speisen sich daraus; `dayScores[]`-Loop bekommt dieselbe Behandlung; `seaBreeze` für `effW` nutzt `regime.peakHour` statt hartkodiert 14 Uhr.
- **v3.20.0 (Tuning)**: Alignment-Cutoff 60° → 80° (Eric an Vasiliki dreht über SW-W ein, fiel mit 60° regelmäßig raus); Aktiv-Schwelle 0,30 → 0,25; Chart-Windlinie zeigt `winsEffBoosted` statt `wins` (war bisher inkonsistent zur grünen Score-Linie).

## v3.18.1 (2026-08-20)
**Kitesurfing-Modus, Crazyfly Sculp, Spot Chioggia, Hilfeseite**
- `index.html` v3.18.0 → v3.18.1 (Note: Code-Header blieb v3.17.0 — wegen Versionskollision rückwirkend als v3.18.1 eingetragen)
- Sport-Toggle Wingfoiling/Kitesurfing im Header, `localStorage`-persistent; „Foil-Modus" → „Wingfoil-Modus" umbenannt
- `calcKiteWindow()`: passt Crazyfly-Sculp-Herstellerranges (7–14 m²) per √-Gewichtsskalierung auf Fahrergewicht und Skill an; Referenzpanel zeigt beide Werte
- Neuer Spot Chioggia (45.2271, 12.3046) mit Garbin-Regime (SW 225°, Peak 14 Uhr)
- `help.html` (neu): deutsche Hilfeseite, 7 Abschnitte

## v3.18.0 (2026-08-11)
**Passwort-Reset per E-Mail (AuthGate + nodemailer)**
- `src/AuthGate.jsx` 1.0.0 → 1.1.0: Reset-Flow via `?token=`-URL-Parameter; Formular für neues Passwort, Info/Error-States
- `src/auth.mjs`: Reset-Token-Endpunkte (`POST /api/auth/reset-request`, `POST /api/auth/reset-confirm`)
- `package.json`: `nodemailer ^9.0.5` hinzugefügt
- `windfoil.env.example`: SMTP-Konfiguration dokumentiert

## v3.17.2 (2026-08-11)
**Spot Lefkada NW / Kathisma hinzugefügt**
- `index.html`: neuer Spot Lefkada NW / Kathisma in der Spot-Liste

## v3.17.1 (2026-08-11)
**Bug-fixes: calcWindow maxWind, Timezone-Stunden, Proxy-Validierung**
- `index.html`: `calcWindow` — `maxWind`-Formel korrigiert (sm²-Effekt entfernt); war für `skill=advanced/pro` kleiner als `optMax`, Score-Band kollabierte oder invertierte sich
- `index.html`: `runStationComparison` — `nowH` aus UTC-Offset des Spots statt Browser-Lokalzeit, Konfidenz-Vergleich bei Zeitzonendifferenzen korrekt
- `index.html`: `fmtW` — `cvt(ms,"ms")` → `cvt(ms, unit)` explizit; `nearbyStations` — Status „Teils live" wenn nur Teil der Stationen live
- `proxy-server.js`: `/history` — `lat`/`lon` zu Float geparst + Bereichsprüfung, `days`-NaN-Guard

## v3.17.0 (2026-08-06)
**Obs-basiertes Feedback — Wing + Zeitfenster statt geschätzter Knoten**
- `db/migrations/006_station_obs.sql` (neu): Tabelle `station_obs` (station_key, ts, wind_ms, gust_ms, lat, lon) + Index. Rolling-Log aller 10-Minuten-Polling-Werte.
- `proxy-server.js` v2.6.2 → v2.7.0: Poller (`setInterval` 10 min + Sofortlauf) schreibt LIVE_STATIONS (Talamone) und MEASURED_STATIONS (Torbole, Ulcinj, LGPZ) als `INSERT OR IGNORE INTO station_obs`. Prune bei jedem Lauf: Einträge älter als 14 Tage werden gelöscht. Fehlerrobust: Exception pro Station fängt sich ab, kein Crash.
- `src/db.mjs` 1.1.0 → 1.2.0: neue Funktion `getObservedWindRange(stationKey, startIso, endIso)` — low = min Grundwind, high = max Böe im Fenster (m/s → kn).
- `src/feedback.routes.mjs` 1.1.0 → 1.2.0: POST `/api/feedback` nimmt jetzt `{spotId, wingM2, startedAt, endedAt, ...}` statt `planingWindKt/rangeLowKt/rangeHighKt`. Wind-Range wird serverseitig aus `station_obs` abgeleitet. Response-Flag `observed` zeigt an ob Stationsdaten vorhanden waren. Bei `observed:false` wird Session gespeichert, aber keine Kalibrierung durchgeführt.
- `index.html` v3.16.0 → v3.17.0: `FeedbackModal` vereinfacht — kn-Stepper entfernt, stattdessen Wing-Auswahl + Zeitfenster (von/bis `<input type="time">`). Erfolgs-Ansicht zeigt entweder „Aus echten Stationswerten: X m² bei ~low–high kn kalibriert" oder Hinweis „keine Stationsdaten für dieses Fenster".

## v3.16.0 (2026-08-06)
**Quelle-Badge am Foil-Score — Forecast-Modell + Station sichtbar**
- `index.html`: kleine Zeile „📡 Quelle: {Modell-Label}{ + Live-Station/Messstation}" in der Foil-Score-Karte. Macht sichtbar, dass z. B. Talamone bereits `AROME-HD + Best (max/h)` **plus** die Live-Station nutzt (war bisher nur in der API-Statuszeile). Reine Anzeige, keine Logikänderung

## v3.15.0 (2026-08-06)
**Live-Nowcast-Anker + Böen-Fahrbarkeit: aktuelle Stunde direkt an der Live-Station verankert**
- `index.html` v3.14.4 → v3.15.0: Frontend-only, kein Backend-/DB-Change
- Neue Konstanten: `LIVE_GUST_BLEND=0.5` (Böen-Anteil im Jetzt-Anker) und `LIVE_ANCHOR_HOURS=2` (aktuelle + nächste Stunde direkt verankern)
- `applyLiveStationBoost` erweitert: (1) Nowcast-Anker für `nowH` bis `nowH+LIVE_ANCHOR_HOURS`: effektiver Jetzt-Wind = Grundwind + 50 % Richtung Böenspitze (`effLive`), raise-only; Böen-Array an `gustMs` angehoben; (2) Fenster-Boost für Rest des Thermikfensters weiterhin multiplikativ am Grundwind-Verhältnis (keine Böen-Extrapolation in die Zukunft); verankerte Stunden im Boost-Loop übersprungen; Rückgabe jetzt inkl. `nowKn` (böen-bewusster Jetzt-Wert in Knoten)
- UI-Badge: zeigt jetzt `↑ Live-Station {station}: jetzt ~{nowKn} kn` statt `×{k}`; Fallback auf altes Format wenn `nowKn` null
- Verhalten bei 10,4 kn Grundwind / 17,4 kn Böe (Talamone 2026-08-06): `effLive ≈ 13,9 kn`, Stunden 13+14 direkt verankert, Rest des Fensters mit k=live.wind/modelNow skaliert

## v3.14.4 (2026-08-05)
**Auto-Setup-Wahl sichtbar gemacht — prominente Empfehlungs-Box + markiertes Gear-Chip**
- `index.html`: Die automatische Equipment-Auswahl (`pickBestSetup`) funktionierte korrekt, war aber nur ein grauer Untertitel — leicht zu übersehen. Jetzt: (1) prominente grün umrandete **„Auto-Empfehlung"-Box** in der Foil-Score-Karte mit großem Wing-Namen; (2) das empfohlene **Gear-Chip** in der Equipment-Liste wird grün + ✓ markiert (`isRec` via `dayData.pickedGear.id`). Reine Anzeige, keine Logikänderung

## v3.14.3 (2026-08-04)
**Fix (iOS): Safe-Area unten auch auf normalen Seiten — Buttons am Seitenende nicht mehr verdeckt**
- `index.html`: Login-/Startscreen (`if(!sess)`) von `100vh` auf `100dvh` + `env(safe-area-inset-*)`-Padding → Submit-Button („Anmelden/Account erstellen") liegt oberhalb der Safari-Leiste
- Hauptseite: `S.main`-Bottom-Padding und Footer-Padding um `env(safe-area-inset-bottom)` erweitert → unterster Button + Footer clearen die iOS-Bottom-Bar/Home-Indicator

## v3.14.2 (2026-08-04)
**Fix (iOS): Modals auf dynamischen Viewport + Safe-Area — Button nicht mehr von der Safari-Leiste verdeckt**
- `index.html`: `90vh`/`inset:0` bei LOC- und Feedback-Modal reichten auf dem iPhone nicht — die einblendende Safari-Bottom-Bar überdeckte den unteren Rand (Speicher-/Loggen-Button). Umgestellt auf Overlay `height:100dvh` (dynamischer Viewport, exkl. Browser-UI) + `paddingBottom:max(16px, env(safe-area-inset-bottom))` + Karte `maxHeight:100%`. Button liegt jetzt im sichtbaren Bereich oberhalb der Toolbar

## v3.14.1 (2026-08-04)
**Fix: „Standort konfigurieren"-Dialog auf dem iPhone scrollbar — Speicher-Button wieder erreichbar**
- `index.html`: die LOC-MODAL-Karte („Ort ändern") hatte kein `maxHeight`/`overflow` → auf hohen Handy-Viewports (iPhone 16 Pro) wurde die zentrierte Karte oben/unten abgeschnitten, der „Hinzufügen & wählen"-Button lag unerreichbar unter dem sichtbaren Bereich. Jetzt `maxHeight:"90vh", overflow:"auto"` (wie beim FeedbackModal) → Dialog scrollt, Button erreichbar

## v3.14.0 (2026-08-03)
**Foil aus Bewertung & Equipment entfernt — Fenster hängt nur noch an Wing-Größe, Fahrergewicht und Skill**
- `index.html` v3.13.0 → v3.14.0: Frontend-only, kein Backend-/DB-Change
- Scoring: `foilCm2`-Parameter aus `calcWindow` und `wingWindow` entfernt; neues `const REF_FOIL_TERM = 0.8` ersetzt den alten foilF-Beitrag bei Referenz-Foil 1800 cm² — Fenster numerisch identisch zu bisherigem 1800 cm²-Wert
- `pickBestSetup`: kein `g.foil` mehr in der wingWindow-Berechnung
- Fallback-Call-Sites (dayData-Memo + dayScores-Loop): `rider.foilFront` aus wingWindow-Aufrufen entfernt
- Datenmodell: `rider`-Default ohne `foilFront`; `newGear`-Default ohne `foil`; Gear-Objekte nur noch `{id,name,wing,planeKn}`
- UI: Rider-Profilfeld „Foil Front (cm²)" entfernt; Add-Gear-Foil-Input+Label entfernt; Validierung vereinfacht (`!newGear.wing`); Reset-Objekt ohne `foil`; Gear-Chip-Anzeige ohne `cm²`-Teil; Empfehlungs- und Summary-Texte foilfrei
- Behalten: Produkt-Labels „Foil-Score" / „Foil-Fenster" (Bewertungsname, kein Equipment)

## v3.13.0 (2026-08-02)
**Measured-Station-Korrektur: stündliche Beobachtungsreihe korrigiert den Tages-Score (Raise-only)**
- `index.html` v3.12.0 → v3.13.0: Frontend-only, kein Backend-/DB-Change
- Neue Funktion `applyMeasuredStationCorrection(wins, gust, measured, activeDateStr)` (eigener `// <<measured-correction>>`-Sentinel-Block, direkt nach `// <</live-boost>>`): distanzgewichtete, Raise-only Pro-Stunden-Korrektur gegen reale Messreihe; nahe Station (Torbole ~0 km) = starkes Gewicht (0.8), ferne (LGPZ ~35 km) = schwächerer Nudge; non-mutating (`.slice()`); nur beobachtete Stunden (`null`-Messstunden unberührt); keine Vorwärts-Extrapolation
- Neue Hilfsfunktion `measuredWeight(km)`: lineares Distanzgewicht 0→0.8, 50→0, darüber 0
- Konstanten: `STATION_TRUST_AT_SPOT=0.8`, `STATION_MAX_KM=50`
- `dayData`-Memo: `activeDateStr` aus `h.time[s]`; Korrektur verkettet nach Live-Boost (`mc = applyMeasuredStationCorrection(lb.wins, lb.gust, measured, activeDateStr)`); `winsEff`/`gustEff` kommen jetzt aus `mc`; `measuredCorr: mc` neu im Rückgabeobjekt
- `dayScores`-Loop: für `d===activeDay` denselben Measured-Korrekturdurchlauf anwenden (Pill und Detail konsistent); bestehender `d===0`-Live-Boost-Zweig unberührt; beide Korrekturen wirken sequenziell (Live-Boost zuerst, dann measured)
- UI-Badge: bei `dayData.measuredCorr?.applied` informativer Hinweis `↑ an Station … (~X km) angepasst` in `C.signal` (nur bei km≥2 Distanzangabe); `applyConfidence` unberührt
- Spots ohne measured-Station oder ohne Messreihe für den aktiven Tag: No-Op (`applied:false`), identisches Verhalten wie zuvor
- Neu: Tests für `applyMeasuredStationCorrection` und `measuredWeight` in `wing-scoring.test.mjs` (Fälle 1–8)

## v3.12.0 (2026-08-02)
**Live-Station-Nowcast-Boost: reale Stationsmessung fließt in den Tages-Score ein**
- `index.html` v3.11.0 → v3.12.0: Frontend-only, kein Backend-/DB-Change
- Neue Funktion `applyLiveStationBoost(wins, gust, live, isToday)` (eigener `// <<live-boost>>`-Sentinel-Block, direkt nach `applyPelerBoost`): datengetriebener Boost-Faktor aus Live/Modell-Verhältnis zur Messstunde, geclamped auf 2.0×, angewandt auf Nachmittagsfenster 11–19 Uhr; non-mutating (`.slice()`); nur heute, nur wenn Station real ≥20% über Modell liegt
- Konstanten: `LIVE_BOOST_MIN_RATIO=1.2`, `LIVE_BOOST_KMAX=2.0`, `LIVE_BOOST_MIN_MODEL=3kn`, Fenster 11–19h, Aktivzeit 11–20h
- `dayData`-Memo: Boost wird auf heute angewandt (`lb = applyLiveStationBoost(wins,gust,live,activeDay===0)`); alle Bewertungskennzahlen (`midW`, `midG`, `scores`, `avgW`, `maxG`, `dayScore`, `session`) nutzen `winsEff`/`gustEff`; Rohverlauf (`wins`/`gust`) bleibt im Rückgabeobjekt fürs Chart erhalten; `liveBoost: lb` neu im Rückgabeobjekt
- `dayScores`-Loop: für `d===0` denselben Boost anwenden (Pill und Detail zeigen konsistenten Score)
- UI-Badge: bei `dayData.liveBoost?.applied` kleiner Hinweis `↑ an Live-Station … angepasst (×…)` in `C.signal` nahe dem Foil-Score
- Spots ohne Live-Station oder mit schwächerem Modellwind als Station: No-Op (`applied:false`), keine Änderung am bisherigen Verhalten
- Neu: Tests für `applyLiveStationBoost` in `wing-scoring.test.mjs` (Fälle 1–9)

## v3.11.0 (2026-08-02)
**Wing-Range-Feedback: per-Spot/-User Range-Kalibrierung pro Wing-Größe**
- `db/migrations/005_spot_wing_calibration.sql` (neu): additive Migration — `ALTER TABLE sessions ADD COLUMN wing_m2/range_low_kt/range_high_kt`; neue Tabelle `spot_wing_calibration(user_id, spot_id, wing_m2)` mit Rolling-AVG der erlebten Wind-Range
- `src/db.mjs` 1.0.1 → 1.1.0: `recalibrateSpotWingRange()` + `getSpotWingCalibration()` (Muster von `recalibrateSpotPlaningThreshold`)
- `src/feedback.routes.mjs` 1.0.1 → 1.1.0: POST `/api/feedback` nimmt `wingM2`, `rangeLowKt`, `rangeHighKt` entgegen (mit Validierung); schreibt neue Spalten in `sessions`; ruft `recalibrateSpotWingRange` auf und gibt `wingCalibration` in der Response zurück. GET `/spot-calibration` + POST `/spot` liefern zusätzlich `wingRanges`
- `index.html` v3.10.0 → v3.11.0:
  - Neue Konstanten `FEEDBACK_BLEND=0.5`, `FEEDBACK_MIN_SAMPLES=1`
  - Neue Helfer `rangeToWindow()` + `blendWindows()` (innerhalb der `// <<wing-scoring>>`-Sentinels)
  - `wingWindow()` um 7. Parameter `spotWingRange` erweitert — legt Feedback-Layer über den phys/tab-Blend (50/50); Bypass bei `knownPlaneMs>0` oder fehlenden Samples/Range-Enden unverändert (rückwärtskompatibel)
  - `pickBestSetup()` nimmt `wingRanges`-Map entgegen und reicht je Gear den passenden `spotWingRange`-Eintrag durch
  - `spotCal`-State speichert jetzt auch `wingRanges`; `spotWingMap` wird daraus aufgebaut und an alle drei Call-Sites (`dayData`, `dayScores`, Fallback-`wingWindow`) übergeben
  - `FeedbackModal` erweitert: Wing-Größen-Auswahl (aus Gear-Liste) + Stepper für oberes Range-Ende; Success-View zeigt kalibrierte Range wenn vorhanden
- Vollständig rückwärtskompatibel: ohne Feedback-Einträge identisches Scoring wie v3.10.0
- Neu: `feedback-wing-range.test.mjs` — Backend-Tests (node:test, better-sqlite3 :memory:)
- `wing-scoring.test.mjs` um Fälle 6a-1..6 (Feedback-Blend, Samples-Gate, Bypass-Vorrang) erweitert

## v3.10.0 (2026-08-02)
**Harlem-Pace-Blend-Integration: Hersteller-Windrange trifft Physikmodell**
- `index.html` v3.9.0 → v3.10.0
- Neu: Datenstruktur `WING_BRANDS` (erweiterbar per Marke/Modell) mit Harlem-Pace-Tabelle
  (3–6 m², Referenzgewicht 78 kg); Fahrergewicht skaliert die Tabellenränder via √-Gesetz
- Neu: `wingTableWindow()` — interpoliert Herstellerangaben zwischen Stufen, reskaliert auf
  tatsächliches Fahrergewicht; meldet `outOfRange` für Wings außerhalb 3–6 m² ohne stille
  Extrapolation
- Neu: `wingWindow()` — kanonische Scoring-Quelle; blended Physikmodell (`calcWindow`) mit
  Herstellertabelle (`TABLE_BLEND = 0.5`); bei kalibrierter Planing-Schwelle oder Wing
  außerhalb Tabelle: automatischer Fallback auf reine Physik
- Call-Sites: `calcWindow()` → `wingWindow()` an drei Stellen (`pickBestSetup`, Tages-Score,
  7-Tage-Scores); `calcWindow` bleibt als internes Helferlein unverändert
- Sentinel-Kommentare `// <<wing-scoring>>` / `// <</wing-scoring>>` umrahmen den
  Scoring-Cluster für vm-basierte Testbarkeit
- Neu: `wing-scoring.test.mjs` — 13 Tests (Node `node:test`), alle grün; deckt Monotonie,
  √-Skalierung, Interpolation, Randverhalten, Blend-Bypass und E2E-Szenarien ab

## v3.8.15 (2026-07-20)
**Header-Wind-Logo vergrößert**
- `index.html`: Header-Logo-SVG von 28×28 auf 38×38 px vergrößert

## v3.8.14 (2026-07-20)
**Wind-Logo im Header (vor „WINDFOIL")**
- `index.html`: das alte `⟁`-Glyph im Header durch dasselbe Wind-Streamline-SVG wie das Favicon ersetzt. Als Inline-JSX-SVG mit `C.signal`/`C.muted` → theme-adaptiv (Dark/Light), ohne Tile-Hintergrund

## v3.8.13 (2026-07-20)
**Wind-Favicon (Browser-Tab-Logo)**
- Neu: `favicon.svg` — wind-themed SVG im App-Palette-Look (Tile `#0a0e14`, Wind-Streamlines Orange `#f07820` + Blau-Akzent `#5a7a96`), gut lesbar bei 16 px
- `index.html`: `<link rel="icon" type="image/svg+xml">` + `apple-touch-icon` + `theme-color`. Wird über nginx direkt aus dem App-Root (`/favicon.svg`) ausgeliefert

## v3.8.12 (2026-07-20)
**Vasiliki/Lefkada: „Eric"-Thermik-Regime + METAR-Ground-Truth (Aktion/Preveza)**
- `index.html`: neue `isVasilikiSpot()`-Box (Süd-Lefkada) → `thermalRegime()` liefert für Vasiliki jetzt **„Eric (WNW)" mit `dir:300`, Peak 15 h** statt der generischen 250°-Meeresbrise. Vasilikis Cross-Shore-Thermik fällt um Kap Doukato aus WNW ein, nicht W-SW — die Ausrichtungs-/Alignment-Ziele des Charts stimmen damit für den Spot
- `proxy-server.js`: neuer `MEASURED_STATIONS`-Typ **`metar`** + `fetchMeasuredDayMetar()` zieht Flughafen-Beobachtungen von aviationweather.gov (JSON, `obsTime`/`wspd`/`wgst`/`wdir`; kn→m/s auf die Forecast-Einheit; „VRB"→null). Registriert: **Aktion/Preveza (LGPZ)**, die nächste echte Station für Vasiliki (~34 km N, offene Lage → **Regional-Gradient-Proxy, kein Bucht-Wert**; Distanz steht ehrlich in der Caption via per-Request-`km`). Radius 40 km deckt die Süd-Lefkada-Ecke ab
- Hintergrund (Recherche 20.07.): am „Thermik viel / Wind wenig"-Tag zeigt unser Open-Meteo-best_match ~6.5 kt W-SW-Peak bei hoher CAPE (570–1360), Aktion-METAR maß W→WNW 250–280° / 11 kt nachmittags → schwacher-„Eric"-Tag (CAPE ≠ Wind; „Eric" braucht den synoptischen NW-Gradienten). Keine öffentliche Live-Station direkt in der Vasiliki-Bucht

## v3.8.11 (2026-06-29)
**Benutzerverwaltung: Benutzer endgültig löschen (Admin)**
- Neu in `proxy-server.js`: `POST /api/admin/users/delete` (admin-token-geschützt) entfernt einen Benutzer samt aller eigenen Daten. Alle user-eigenen Tabellen (`account`, `session`, `spots`, `rider_profiles`, `equipment`, `sessions`, `entitlements`, `spot_calibration`, `user_locations`, `user_prefs`) hängen per `ON DELETE CASCADE` am `user`-Datensatz
- Reihenfolge-Fix: die App-Tabelle `sessions` hält eine `RESTRICT`-FK auf `spots` (ebenfalls Kind von `user`) — ein einzelnes Cascade könnte je nach Löschreihenfolge auflaufen. Daher werden in einer Transaktion zuerst die `sessions`-Zeilen des Users gelöscht, dann der `user` (cascadet den Rest)
- Frontend (`index.html`): „Löschen"-Button im Tab „Benutzer" der Admin-Verwaltung mit `window.confirm`-Sicherheitsabfrage; nach Erfolg wird die Liste neu geladen

## v3.8.6 (2026-06-24)
**Pelèr-Boost: richtungs-/tageszeit-abhängige Korrektur des kanalisierten Nordwinds (Gardasee)**
- Neu in `index.html`: `applyPelerBoost(fc,lat,lon)` hebt am Gardasee die vom Modell systematisch unterschätzten Pelèr-Stunden an (Wind ×1.40, Böe ×1.35). Gegate auf Garda-Spots (`isGardaSpot`, aus `thermalRegime` extrahiert) × Vormittag (≤12:00) × **nicht** Süd-Ora-Sektor (`angDiff(dir,195°)>70°`)
- Warum tageszeit-/sektor- statt eng-nordgegatet: das Modell verfehlt den Pelèr **doppelt** — in Stärke (real ~1.4–2× Modell) UND Richtung (realer N-Wind ~360° erscheint im Gitter als ~30–100° E, dazu ein Phantom-Nachmittags-Ora). Ein schmales Nordfenster würde fast nie zünden; am Nordende ist der Vormittagswind ohnehin Pelèr-dominiert
- Verifiziert an Torbole 23.06.: geboostete Morgenwerte (7–8 kt / 17–18 kt Böe) treffen die Messung (7–10 kt / 16–22 kt) deutlich besser als das Rohmodell (5–6 kt / 12–14 kt); Nachmittags-Ora (S, ≥13 h) bleibt unangetastet
- FC-Statusbadge zeigt „+Pelèr", wenn der Boost griff. Heuristik erster Stufe — soll später aus `/api/station/measured` (v3.8.4-Feed) auto-kalibriert werden
- Anmerkung: ein Nachmittags-Pelèr, den das Modell als Süd-Ora fehlprognostiziert (wie real am 23.06. bis 13 h), kann der Boost bewusst nicht „erfinden" — das ist ein Richtungs-, kein Magnitudenfehler

## v3.8.5 (2026-06-23)
**Windrichtungs-Chart: Richtungspfeile statt Punkte**
- Der „Windrichtung (°)"-Scatter (`index.html`) zeichnet pro Stunde jetzt einen gedrehten Pfeil (neue `DirArrow`-Shape) statt eines Punkts — der Pfeil zeigt in die Wehrichtung (Meteo-`dir` ist Herkunft → +180°; SVG-Korrektur −90°, sodass 0° = Nord nach oben zeigt). Farbe konsistent zur bisherigen Caution-Markierung

## v3.8.4 (2026-06-23)
**Echte Stations-Messung als Overlay (Ist vs. Forecast) — Torbole/Gardasee**
- Neu: `proxy-server.js` v2.6.2 holt serverseitig den **realen Anemometer-Feed** hinter dem addicted-sports-Webcam-Graph („Wetterdaten", profiwetter/DWD-Station). Der Endpoint braucht CSRF-Token + Session-Cookie → daher Proxy, nicht aus dem Browser
- Endpoint `GET /api/station/measured?lat&lon&date=YYYY-MM-DD`: liefert 24 Stundenwerte (m/s, an die Forecast-Kontrakt-Einheit angeglichen) — Wind = Mittel der 10-Min-`wsavg`, Böe = Max `wsmax`; no-op (`ok:false`) für Spots ohne bekannte Station. Registry `MEASURED_STATIONS` (aktuell Torbole), per Haversine ≤6 km gematcht; 5-Min-Cache
- Frontend (`index.html`) zeichnet bei verfügbarer Station zwei Zusatzlinien in der „Foil-Fenster Analyse": **Ist Wind (weiß)** + **Ist Böe (rot, gepunktet)** neben dem Forecast (blau/orange); Caption nennt Quelle + letzten Messzeitpunkt. Reagiert auf Tageswechsel, datums-gematcht
- Schließt den in v3.8.3 vermerkten offenen Punkt („echte Stations-Kalibrierung steht noch aus") als sichtbaren Ist-vs-Forecast-Abgleich; bestätigt den systematischen Under-Forecast (23.06.: Modell morgens ~Ø −1.9 kn Wind / −4.8 kn Böe, Peler komplett verpasst)

## v3.8.3 (2026-06-23)
**Fix: Thermik-/Ora-Analyse für den Gardasee + realistischere kanalisierte Winde**
- Thermik/Seebrise war fest auf einen W-SW-Spot (250°, „Navarino Bay / Ionisches Meer") verdrahtet → die Garda-**Ora** (aus Süd ~195°) wurde nie als thermische Brise erkannt und der Text nannte den falschen Spot
- Neu: spot-abhängiges `thermalRegime(lat,lon)` — Gardasee (inkl. **Torbole**) nutzt jetzt die Ora-Richtung (Süd ~195°, Peak ~15 Uhr); `seaBreeze()` rechnet wrap-around-sicher, `computeThermik()` kreditiert eine sonnengetriebene Tal-/Seewind-Brise (taucht nicht in CAPE auf), damit ein Ora-Tag nicht mehr „Kaum Thermik" zeigt
- Thermik-Box-Text ist jetzt spotabhängig (Regime-Label/Herkunft/Peak-Stunde) statt hartkodiert „Navarino Bay"
- Forecast holt im AROME-Gitter zusätzlich `best_match` und nimmt **pro Stunde den stärkeren Wind** (Ensemble-Hüllkurve): ein einzelnes Gitter unterschätzt die kanalisierten Garda-Winde (Pelèr/Ora); Status zeigt „AROME-HD + Best (max/h)"
- Hinweis: Modelle unterschätzen die kanalisierten N-/S-Winde am Nordsee weiterhin systematisch (morgens real 12–16 kn vs. ~5 kn Prognose) — eine echte Stations-Kalibrierung steht noch aus

## v3.8.2 (2026-06-19)
**Wettermodell-Auswahl: AROME-HD für Italien + Preset-Liste reduziert**
- Forecast (`index.html`) nutzt jetzt pro Spot das beste hochauflösende Modell: für Orte im AROME-Gitter (Italien-Festland bis ~lon 16, inkl. Lago di Garda/**Torbole**, Venedig, Rom, Sardinien) `meteofrance_arome_france_hd` (1,5 km — Goldstandard für thermische Alpen-/Seewinde wie Ora/Peler); sonst weiterhin Open-Meteo `best_match`
- Robuster Fallback: liegt ein Punkt außerhalb der AROME-Domain (Sizilien/Süd-Apulien → null-Werte) oder schlägt der Call fehl, wird still auf `best_match` zurückgeschaltet
- FC-Statusanzeige zeigt das aktive Modell (z. B. „✅ AROME-HD 1.5km")
- „Orte ändern": Voreinstellungen auf **Wörthsee / Pilsensee** reduziert (Griechenland-Presets entfernt)

## v3.8.1 (2026-06-16)
**Fix: „echte Wetterstationen" zeigten keine Werte mehr**
- Ursache: Weatherbit-Free-Quota (50/Tag) durch das Nearby-Panel (bis zu 4 Calls/Aufruf) erschöpft → HTTP 429 mit leerem Body → alle Stationswerte null
- Lösung „beides kombinieren" (`proxy-server.js` v2.6.1): Open-Meteo liefert als keyless/unbegrenzte Basis aktuellen Modellwind für ALLE Stationen in EINER Batch-Anfrage; die nächsten Stationen werden zusätzlich auf echte Weatherbit-Messung „geupgradet", solange Quota reicht — sonst stiller Fallback auf Modell. Panel zeigt nie mehr „keine Daten"
- `weatherbitCurrent` härter (kein JSON-Throw bei 429, gibt `{ok:false}` zurück); neuer `openMeteoCurrentBatch`-Helfer; Response-Feld `src` ("obs"|"model")
- `NEARBY_MAX_LIVE` Default 4→2 (quota-schonend; per Env überschreibbar)
- Frontend: Quellen-Tag je Station (● Messung / ≈ Modell), Status „Messung+Modell" bzw. „Modellwind", ehrliche Fußnote

## v3.8.0 (2026-06-16)
**Dark/Light-Theme, pro User wählbar & gespeichert**
- Zwei vollständige Paletten (`THEMES.dark` / `THEMES.light`) mit identischen Tokens; Light Mode behält Struktur & Akzent-Sprache des Dark Mode, Akzente leicht abgedunkelt für Kontrast auf Weiß
- Lebende Palette `C` + `applyTheme(name)`: schaltet `C` und alle abgeleiteten Style-Objekte (Chart-Tooltip/Achsen/Grid, Auth-Palette) in-place um → ein Re-Render thematisiert die ~280 `C.*`-Stellen ohne Umbau
- Umschalter (☀/☾) im Header; vorher hartcodierte dunkle Stellen (Header-BG, Tooltip, Status-Farben, WINDFOIL-Titel) auf Tokens umgestellt
- Persistenz pro User über den Prefs-Store (`wf_theme` zur Allowlist) + localStorage-Cache; Hydration beim Start
- Inline-Pre-Paint-Skript setzt den gespeicherten Theme-Hintergrund vor dem React-Mount (kein Dark-Flash im Light Mode)

## v3.7.0 (2026-06-16)
**Historische Station-↔-Modell-Korrelation via Meteostat (Bias)**
- Ersetzt die Weatherbit-History (lieferte planbedingt nie Daten) durch einen echten Bias: neuer Endpoint `GET /api/station/bias` (`proxy-server.js` v2.6.0)
- Methode: nächste Meteostat-Station mit Stunden-Historie, deren letzte ~45 verfügbaren Tage gegen das Open-Meteo-Archiv **derselben Daten/Stunden** (beide m/s, UTC, Zeitstempel-Alignment). Ein Bias ist zeitstabil → Meteostats ~8-Monats-Verzug ist dafür irrelevant. Meteostat-Wind (km/h) → m/s
- Adaptive Stationswahl (≤60 km, mit Stunden-Inventar), 24 h-Cache (Bulk-Download)
- Stationsliste um `he` (hourly-Inventar-Ende) erweitert → Cache-Datei auf `meteostat-stations-v2.json` versioniert
- `index.html`: `runStationComparison` nutzt `/api/station/bias` (statt der leeren Weatherbit-History) und speist die 35%-Hist-Komponente von `computeConfidence`; Vergleichskarte zeigt Bias-Station + Zeitfenster
- Wirkung verifiziert: z. B. Gialova/GR — Modell unterschätzt Wind um 2,4 m/s → Konfidenz 92→74, Foil-Score wird korrekt gedämpft (vorher blind für systematischen Bias)

## v3.6.0 (2026-06-16)
**Echte Wetterstationen im Umkreis (Meteostat)**
- Ersetzt die fingierten Open-Meteo-Gitterpunkte durch echte Messstationen: neuer Proxy-Endpoint `GET /api/station/nearby` (in `proxy-server.js`, v2.5.0)
- Stationssuche keyless via Meteostat-Bulk-Metadaten (auf Disk + im Speicher gecacht, wöchentlich aktualisiert); adaptiver Radius 25→50→75 km bis ≥5 Stationen; Haversine-Distanz
- Aktuelle Windwerte für die nächstgelegenen Stationen (`NEARBY_MAX_LIVE`, Default 4) über den bestehenden Weatherbit-Proxy (gecacht, quota-schonend); weiter entfernte zeigen nur Position/Distanz
- `weatherbitCurrent()` aus der `/current`-Route extrahiert und geteilt
- `index.html` / `app-react-local.html`: `fetchNearbyStations` ruft jetzt `/api/station/nearby`; Label „Echte Wetterstationen (Umkreis X km)", ehrliche Fußnoten, neuer `nearbyRadius`-State

## v3.5.0 (2026-06-16)
**Hilfeseite + Footer-Link**
- Neue statische Hilfeseite `help.html` (themen-konform, von nginx unter `/help.html` ausgeliefert): Standort, Foil-Score, Profil, Equipment, Feedback, Einheiten, iOS-Standalone
- `index.html` / `app-react-local.html`: „❓ Hilfe"-Link im Footer auf `/help.html`
- Neuer Projekt-Subagent `.claude/agents/windfoil-help.md` baut/aktualisiert die Hilfe und hält den Footer-Link konsistent

## v3.4.0 (2026-06-16)
**Server-seitige Persistenz für iOS Safari**
- Orte (aktiver Spot + „zuletzt verwendet") wandern von localStorage in die DB: neue Tabelle `user_locations` (Migration 003), Route `src/locations.routes.mjs` unter `/api/locations`
- Rider-Profil, Gear-Setups und Auto-Setup-Toggle persistiert via generischem Key-Value-Store: neue Tabelle `user_prefs` (Migration 004), Route `src/prefs.routes.mjs` unter `/api/prefs`
- Grund: iOS Safari verwirft localStorage (Private Mode / „Alle Cookies blockieren" / ITP-Purge) → manuell hinzugefügte Orte & Einstellungen waren nach Reload weg
- `index.html` / `app-react-local.html`: Hydrations-Effekte laden Server-Daten beim Start; `savePref()`-Helfer; localStorage nur noch Offline-Cache
- `src/server.integration.cjs`: beide Router unter `requireAuth` eingehängt (File-Version 2.1.0)

## v3.3.6 (2026-06-15)
**Auth-Gate im Frontend verdrahtet**
- `index.html` / `app-react-local.html`: Root-Render auf `<AuthGate><App/></AuthGate>` umgestellt via dynamischem `import()` des ESM-Bundles
- `deploy.sh`: Esbuild-Entry auf `src/AuthGate.jsx` geändert (enthält Better-Auth-Client transitiv); Ausgabe korrigiert auf `vendor/auth-client.bundle.js`
- `vendor/react-esm-shim.js` in korrektes Verzeichnis verschoben (`public/vendor/` → `vendor/`), damit importmap und Bundle-Pfade übereinstimmen
- Eine React-Instanz: ESM-Bundle nutzt `react`-External → importmap → UMD-`window.React`; kein "invalid hook call"

## v3.3.5 (2026-06-15)
**Unified release: Frontend v3.3.0 + Backend v2.5.0**
- Frontend v3.3.0 wiederhergestellt (war durch v2.5.0-Backend-Commit auf v2.7.0 zurückgefallen)
- Tab-Konfidenz, Unsicher-Label, farbiger Foil-Score, 7-Tage-Analyse, Skill-Level-Korrekturen
- Backend: Better Auth, SQLite, Feedback-Loop, Drift-Analytics, alle `/api/*`-Routen in `proxy-server.js` eingehängt
- ESM-importmap + `react-esm-shim.js` für CDN-freies Auth-Bundle

## v3.3.0 (2026-06-12)
- Tab-Konfidenz: stationsbereinigter Score auf Tages-Tab (d=0)
- „≈ unsicher"-Label + Opacity 0.72 für Prognosetage 4–7
- Foil-Score-Karte mit farbigem linken Rand und Score-Farbverlauf

## v3.2.1 (2026-06-12)
- Score-Konsistenz-Fix: Tab und Karte zeigen immer gleichen Score

## v3.2.0 (2026-06-11)
- 7-Tage-Analyse (statt 4)

## v3.1.0 (2026-06-10)
- Skill-Level-Interpolation korrigiert (Pro/Advanced-Bug behoben)

## v3.0.0 (2026-06-09)
- Analyse-Layout neu geordnet

## v2.9.0 (2026-06-08)
- Rider+Equipment Grid-Layout, einheitliche Felder, iPhone-Fixes

## v2.8.0 (2026-06-07)
- Wind-Böen-Graph entfernt; Standort & Eingabe hervorgehoben

## v2.5.0 (2026-06-15) — Backend-Architektur
- User-Management (Better Auth), Post-Session-Feedback-Loop, SQLite-Datenbank
- Profil, Equipment, Analytics, Feedback-API-Routen
- DriftChart.jsx, SessionFeedback.jsx, AuthGate.jsx
- Admin-Deploy-Endpoint, systemd-Service (windfoil-proxy)
