const { useState, useEffect, useCallback, useRef } = React;
const { LineChart, Line, ComposedChart, Area, BarChart, Bar, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, ReferenceDot, Cell } = Recharts;
// ── Bilingual support (DE/EN) ─────────────────────────────────────────────────
// lang is a module-level variable updated each render so all t() calls in the
// same render see the current language without threading it through every fn.
let lang = "de";

const TRANSLATIONS = {
  de: {
    // Boot / loading
    boot_loading: "WindFoil wird geladen…",
    loading_forecast: "Verbinde mit Open-Meteo Forecast API…",
    loading_era5: "Forecast geladen. Lade ERA5-Archiv…",
    loading_demo_fc: "Forecast offline → Demo-Daten. Lade Archiv…",
    loading_connect: "Verbinde mit Open-Meteo…",
    loading_demo_hint: "Bei Verbindungsproblemen werden Demo-Daten geladen",
    // Header
    version_label: "Weather Intelligence · v3.52.2",
    sport_foil: "Wingfoiling",
    sport_kite: "Kitesurfing",
    // Loc bar
    loc_remember: "Merken",
    loc_remembered: "Gemerkt",
    loc_change: "Ort ändern",
    loc_feedback: "Feedback",
    loc_calibrated: "lokal kalibriert · ab {kn} kn",
    // Rider bar
    profile_foil: "Wingfoil-Profil",
    profile_kite: "Kite-Profil",
    profile_and_equip: "& Equipment",
    field_weight: "Gewicht (kg)",
    field_wing: "Wing (m²)",
    field_skill: "Skill-Level",
    field_plane_kn: "Abheben ab (kn) · opt.",
    field_plane_kn_title: "Optional: ab wie viel Wind du erfahrungsgemäß abhebst. Überschreibt die Formel.",
    field_plane_placeholder: "z.B. 11",
    skill_beginner: "Anfänger",
    skill_intermediate: "Fortgeschritten",
    skill_advanced: "Fortgeschritten+",
    skill_pro: "Experte",
    btn_analyse: "Analyse starten",
    btn_save_profile: "Profil speichern",
    btn_profile_saved: "Gespeichert",
    // Equipment
    equip_title: "Mein Equipment",
    equip_auto_select: "Automatische Setup-Wahl",
    equip_name: "Name",
    equip_wing: "Wing (m²)",
    equip_plane: "ab (kn)",
    equip_add: "+ Hinzufügen",
    equip_none_hint: "Füge mindestens ein Equipment hinzu, damit die automatische Wahl greift.",
    equip_name_placeholder: "z.B. Leichtwind",
    // Day tabs / scores
    day_heute: "Heute",
    day_morgen: "Morgen",
    day_uncertain: "≈ unsicher",
    score_foil: "Wingfoil-Score",
    score_kite: "Kite-Score",
    score_raw_adj: "roh {raw} · justiert",
    score_best_time: "Beste Zeit: {from}–{to} Uhr",
    score_auto_rec: "Auto-Empfehlung",
    // Badges
    badge_avg: "Ø {w}",
    badge_max_gust: "Max Böe {w}",
    badge_max_temp: "{t}°C max",
    badge_mos_corr: "MOS-Korrektur {sign}{w} · {n} Tage",
    badge_mos_blend: "MOS {pct}% / Brise {rest}%",
    badge_seabreeze: "Meeresbrise +{w}",
    // Thermik
    th_none: "Kaum Thermik",
    th_none_desc: "Stabile Luftmasse. Wind weitgehend laminar – gute Gleitbedingungen.",
    th_light: "Leichte Thermik",
    th_light_desc: "Gelegentliche Aufwinde, mäßige Turbulenzen möglich, vor allem mittags.",
    th_moderate: "Moderate Thermik",
    th_moderate_desc: "Aktive Konvektion. Thermische Windverstärkung am Nachmittag erwartet. Böen!",
    th_strong: "Starke Thermik",
    th_strong_desc: "Intensive Instabilität. Sturmböen und Gewitter möglich!",
    th_title: "Thermik-Analyse — {label}",
    th_breeze_active: "Thermische Brise aktiv:",
    // Confidence
    conf_none: "Kein Abgleich",
    conf_high: "Hohe Sicherheit",
    conf_mid: "Mittlere Sicherheit",
    conf_low: "Geringe Sicherheit",
    // Wind/gust
    wind_dir_chart: "Windrichtung (°)",
    wind_label: "Wind {u}",
    gust_label: "Böen {u}",
    mwind_label: "Ist Wind {u}",
    mgust_label: "Ist Böe {u}",
    dir_label: "Richtung",
    temp_chart: "Temperatur (°C)",
    pres_chart: "Luftdruck (hPa)",
    th_chart: "Thermik-Index (0–100)",
    hist_chart: "Historischer Vergleich — ERA5 Reanalyse vs. Prognose",
    era5_label: "ERA5 Ø {u}",
    prog_label: "Prognose Ø {u}",
    model_label: "Modell",
    station_label: "Station (real)",
    model_spread: "Modell-Streuung",
    bias_window: "Ø Wind (Bias-Fenster)",
    // Quick stats
    stat_avg_wind: "Ø Wind",
    stat_max_gust: "Max Böe",
    stat_temp: "Temperatur",
    stat_pres: "Luftdruck",
    stat_therm_idx: "Thermik-Index",
    stat_foil_window: "Wingfoil-Fenster",
    stat_kite_window: "Kite-Fenster",
    // Details divider
    more_details: "Weitere Details",
    // Wing-Größe in der Score-Karte und im Chart
    score_wing_size: "Wing {plan}",
    score_gust_cap: "Böen bis {g} — Größe nicht größer wählen",
    chart_sizes_aria: "Foil-Fenster, Größen:",
    chart_sizes_run: "{from}–{to} Uhr {s} m²",
    chart_sizes_one: "{h} Uhr {s} m²",
    chart_sizes_none: "Foil-Fenster, keine tragende Stunde.",
    chart_sizes_wind: "Maximal {w} Wind, {g} Böen.",
    foil_window_title: "Wingfoil-Fenster Analyse — Rider-spezifisch + Foil-Score",
    kite_window_title: "Kite-Fenster Analyse — Rider-spezifisch + Kite-Score",
    foil_window_ref: "Wing-Windranges",
    kite_window_ref: "Crazyfly Kite-Windranges",
    ref_weight_adj: "Herstellerangaben (Referenzgewicht {ref} kg). Die zweite Spalte zeigt dein angepasstes Fenster für {weight} kg · {skill}.",
    ref_weight_adj_kite: "Herstellerangaben (Referenzgewicht ~80 kg). Die zweite Spalte zeigt dein angepasstes Fenster für {weight} kg · {skill}.",
    // Recommendation lines
    // Kite rec
    kite_rec_too_little: "<b>Zu wenig Wind</b> — {w}, Kite braucht ≥{min}",
    kite_rec_too_little_tip: "Größeren Kite wählen oder auf Wind-Zunahme warten.",
    kite_rec_optimal: "<b>Optimale Bedingungen</b> — {w} im Fenster ({optMin}–{optMax})",
    kite_rec_optimal_rider: "{model} {size}m — ideal für {skill}",
    kite_rec_overpowered: "<b>Overpowered-Zone</b> — {w} an der Obergrenze",
    kite_rec_overpowered_tip: "Kite zu groß — kleinere Größe oder Bar depower erwägen",
    kite_rec_too_much: "<b>Kite zu klein / zu viel Wind</b> — {w} > Max {max}",
    kite_rec_too_much_tip: "Session abbrechen oder deutlich kleineren Kite",
    kite_rec_gust: "<b>Böen-Δ {dw}</b> — Erhöhte Leinenspannung",
    kite_rec_window: "<br><b>Kite-Fenster:</b> Start {min} · Optimal {optMin}–{optMax} · Max {max}",
    // Station / model comparison
    station_cmp_title: "Station ↔ Modell · Vertrauens-Score",
    station_cmp_loading: "Echte Stationsdaten werden mit dem Modell verglichen…",
    station_cmp_unavail: "Kein Stations-Backend erreichbar. Der Vertrauens-Score benötigt den Proxy ({proxy}) mit gültigem Weatherbit-API-Key auf deinem Host. Bis dahin basiert die Bewertung allein auf Modell + Rider-Angaben.",
    station_cmp_detail: "Großer Unterschied zwischen Station und Modell ⇒ niedriger Vertrauens-Score ⇒ der Foil-Score (heute) wird Richtung neutral gedämpft. Aktuell: {src}. Hist. Bias: Meteostat-Station vs. Open-Meteo-Archiv (gleiches Zeitfenster).",
    p10_p90_around: "p10–p90 um {h}:00",
    n_member: "{n} Member",
    // Nearby stations
    nearby_title: "Wetterstationen{radius}",
    nearby_radius: " (Umkreis {r} km)",
    nearby_loading: "lädt…",
    nearby_live: "Messung + Modell",
    nearby_model: "≈ Modellwind",
    nearby_meta: "○ nur Stationsinfo",
    nearby_unavail: "– keine Stationen",
    nearby_searching: "Echte Stationen im Umkreis werden gesucht…",
    nearby_none: "Keine Stationen gefunden bzw. Stationsliste nicht erreichbar.",
    nearby_obs: "● Messung",
    nearby_mod: "≈ Modell",
    nearby_footer: "Echte Messstationen im Umkreis (Quelle: Meteostat). Windwerte: Standard ist aktueller Modellwind am Stationsstandort (Open-Meteo, ≈ Modell); die nächstgelegenen Stationen zeigen echte Messungen (● Messung, Weatherbit), solange das Tageskontingent reicht.",
    // Manual station
    manual_station_title: "Eigene Wetterstation hinzufügen",
    manual_station_add: "Hinzufügen",
    manual_station_cors: "CORS-eingeschränkt im Browser — Daten bitte direkt auf der Seite prüfen.",
    manual_station_none: "Noch keine eigenen Stationen konfiguriert.",
    // Location modal
    loc_modal_title: "Standort konfigurieren",
    loc_gps_loading: "Standort wird ermittelt…",
    loc_gps_use: "Meinen aktuellen Standort verwenden",
    loc_spots_section: "Spots",
    loc_recent_section: "Zuletzt verwendet",
    loc_add_section: "Ort hinzufügen",
    loc_add_label: "Google-Maps-Link oder Koordinaten",
    loc_add_name_label: "Ortsname (optional)",
    loc_add_name_placeholder: "z.B. Mein Spot",
    loc_add_btn: "Hinzufügen & wählen",
    loc_add_hint: "In Google Maps auf den Ort tippen → URL kopieren (Koordinaten stehen nach dem @). Oder direkt \"lat, lon\" eingeben.",
    loc_link_error_empty: "Bitte einen Link oder Koordinaten eingeben.",
    loc_parsed_ok: "Erkannt: {lat}°N, {lon}°E",
    // Geo errors
    geo_not_supported: "Geolocation wird von diesem Gerät/Browser nicht unterstützt.",
    geo_denied: "Standortzugriff verweigert. Bitte in den Browser-Einstellungen erlauben.",
    geo_unavail: "Position nicht verfügbar. GPS/Ortungsdienste aktiv?",
    geo_timeout: "Zeitüberschreitung bei der Standortbestimmung.",
    geo_generic: "Standort konnte nicht ermittelt werden.",
    gps_my_location: "Mein Standort",
    // URL parse errors
    parse_shortlink: "Kurz-Link (goo.gl) kann im Browser nicht aufgelöst werden. Bitte den Link in Maps öffnen und die lange URL oder die Koordinaten kopieren.",
    parse_no_coords: "Keine Koordinaten gefunden. Tipp: in Google Maps auf den Ort klicken, die URL aus der Adresszeile kopieren (sollte @Lat,Lon enthalten).",
    // Auth / session
    sess_checking: "Session wird geprüft…",
    auth_title_signup: "Account erstellen",
    auth_title_signin: "Willkommen zurück",
    auth_sub_signup: "Sessions tracken & Score schärfen.",
    auth_sub_signin: "Anmelden und lossurfen.",
    auth_tab_signin: "Anmelden",
    auth_tab_signup: "Registrieren",
    auth_name_label: "Name",
    auth_name_placeholder: "Dein Name",
    auth_email_label: "E-Mail",
    auth_pw_label: "Passwort (min. 10 Zeichen)",
    auth_btn_loading: "Einen Moment…",
    auth_btn_signup: "Account erstellen",
    auth_btn_signin: "Anmelden",
    auth_fail: "Anmeldung fehlgeschlagen.",
    auth_server_err: "Server nicht erreichbar.",
    auth_logged_as: "Eingeloggt als",
    auth_signout: "Abmelden",
    auth_pw_forgot: "Passwort vergessen?",
    auth_pw_reset_email_label: "Deine E-Mail-Adresse",
    auth_pw_reset_btn: "Reset-Link senden",
    auth_pw_reset_ok: "E-Mail wurde gesendet. Bitte prüfe deinen Posteingang.",
    auth_pw_reset_err: "Fehler beim Senden. Bitte prüfe die E-Mail-Adresse.",
    auth_pw_reset_cancel: "Abbrechen",
    auth_pw_new_title: "Neues Passwort festlegen",
    auth_pw_new_label: "Neues Passwort (min. 10 Zeichen)",
    auth_pw_new_repeat: "Neues Passwort wiederholen",
    auth_pw_new_btn: "Passwort speichern",
    auth_pw_new_short: "Das Passwort braucht mindestens 10 Zeichen.",
    auth_pw_new_mismatch: "Die Passwörter stimmen nicht überein.",
    auth_pw_new_fail: "Das Passwort konnte nicht geändert werden. Bitte versuche es erneut.",
    auth_pw_new_ok: "Dein Passwort wurde geändert. Du kannst dich jetzt anmelden.",
    auth_pw_link_expired: "Der Link ist abgelaufen oder wurde schon benutzt. Fordere einen neuen an.",
    // Feedback modal
    fb_modal_label: "Session-Feedback",
    fb_planed_q: "Bist du aufs Foil gekommen?",
    fb_yes: "Ja, geplant",
    fb_no: "Kein Foilen heute",
    fb_wing_label: "Wing-Größe (geflogen)",
    fb_wing_not_set: "— nicht angeben —",
    fb_session_window: "Session-Zeitfenster",
    fb_session_hint: "Wann warst du auf dem Wasser? Der Wind wird aus echten Stationswerten in diesem Fenster abgeleitet.",
    fb_from: "Von",
    fb_to: "Bis",
    fb_session_q: "Wie war die Session?",
    fb_session_lo: "Mau",
    fb_session_hi: "Episch",
    fb_forecast_q: "Wie genau war der Forecast?",
    fb_forecast_lo: "Daneben",
    fb_forecast_hi: "Punktgenau",
    fb_notes_label: "Notizen",
    fb_notes_placeholder: "Thermik-Timing, Böen, alles Merkenswerte",
    fb_submit_loading: "Speichern…",
    fb_submit: "Session loggen",
    fb_done_title: "Gespeichert für {date}",
    fb_done_sub: "Danke — das schärft den Foil-Score für {name}.",
    fb_cal_station: "Aus echten Stationswerten: {wing} m² bei ~{lo}–{hi} kn kalibriert (aus {n} Messung{s}).",
    fb_cal_no_station: "Keine Stationsdaten für dieses Zeitfenster — Session gespeichert, Kalibrierung folgt wenn Daten vorliegen.",
    fb_cal_threshold: "Abhebe-Schwellenwert für {name}: {kn} kn (aus {n} {sessions}).",
    fb_cal_session: "Session",
    fb_cal_sessions: "Sessions",
    fb_cal_range: "Range für {wing} m² an {name}: {lo}–{hi} kn (aus {n} {sessions}).",
    fb_close: "Schließen",
    fb_err_locked: "Feedback ist nur am Tag der Session möglich.",
    fb_err_save: "Speichern fehlgeschlagen.",
    fb_err_server: "Server nicht erreichbar.",
    // History view
    hist_title: "History & MOS-Performance",
    hist_close: "Schließen",
    hist_busy: "Lade Daten…",
    hist_err: "Fehler beim Laden.",
    hist_obs_title: "Beobachteter Wind — letzte {days} Tage",
    hist_obs_pts: "{n} Messpunkte",
    hist_obs_none: "Keine Daten für diese Station.",
    hist_obs_legend_obs: "Beobachtet",
    hist_obs_legend_fc: "Open-Meteo Forecast",
    hist_mos_title: "Beobachtung vs. Open-Meteo Ensemble — Stundenprofil (MOS-Fenster)",
    hist_mos_samples: "{n} Stichproben / Stunde (Ø)",
    hist_mos_none: "MOS-Profil noch nicht verfügbar — {n} Beobachtungen bisher. Wird nach ~2–4 Wochen Datenbasis vom Nightly-Job berechnet.",
    hist_mos_legend_obs: "Beobachtet",
    hist_mos_legend_pred: "Ensemble-Modell",
    hist_bias_title: "MOS-Korrektur pro Stunde (bias_shrunk)",
    hist_bias_sub: "positiv = Modell unterschätzt, negativ = überschätzt",
    hist_bias_none: "MOS-Bias noch nicht verfügbar — folgt automatisch sobald das MOS-Profil berechnet ist.",
    hist_bias_legend_bias: "Korrektur (shrunk)",
    hist_bias_legend_raw: "Roher Bias",
    hist_ml_pairs: "ml_samples lead=0: {n} Paare für diese Station im Zeitfenster",
    hist_ml_missing: "(Neural MOS benötigt ≥60 — noch {n} fehlend)",
    hist_ml_ok: "genug für Neural MOS",
    hist_hour_local: "Stunde (lokal)",
    // Footer
    footer_donate: "Spenden",
    footer_support_title: "App unterstützen",
    footer_loc: "Standort: {name}",
    footer_help: "Hilfe",
    // Chart tooltip labels
    tooltip_forecast: "Forecast",
    tooltip_observed: "Beobachtet",
    tooltip_dir: "Richtung",
    tooltip_temp: "Temperatur",
    tooltip_pres: "Luftdruck",
    tooltip_th: "Thermik-Index",
    // Model source badge
    source_label: "Quelle:",
    neural_mos: "Neural-MOS",
    mos_tier_none: "Rohprognose – kein Stationsmodell",
    mos_tier_provisional: "Stationsmodell vorläufig (wenig Daten)",
    mos_tier_validated: "Stationsmodell validiert",
    mos_reason_few_samples: "wenige Testdaten",
    mos_reason_few_days: "kurzer Testzeitraum",
    mos_reason_tail_untested: "Starkwind ungetestet",
    mos_reason_tail_worse: "im Starkwind nicht besser als Rohprognose",
    mos_reason_not_assessed: "noch nicht bewertet",
    mos_label: "MOS",
    live_station: "Live-Station",
    meas_station: "Messstation",
    live_now_label: "Live jetzt",
    live_sensor_lost: " · Sensor-Kontakt verloren",
    adjusted_label: " + {tag}",
    foil_score_chart: "Wingfoil-Score",
    kite_score_chart: "Kite-Score",
    // Wind regime
    regime_ora: "Ora (Süd)",
    regime_eric: "Eric (W-NW)",
    regime_meltemi: "Meltemi (NW)",
    regime_garbin: "Garbìn (SW)",
    regime_seabreeze: "Meeresbrise (W-SW)",
    // Active users
    active_users_title: "Eingeloggte User",
    // Upload station
    station_url_placeholder: "https://wetterstation.example.com/data",
    // Confidence no-station note
    no_station_compare: "Kein Stationsabgleich verfügbar",
    // Kite profil labels
    kite_model_label: "Kite Modell",
    kite_size_label: "Kite Größe",
    // Foil score card info
    foil_info_meltemi: "Meltemi-Wahrscheinlichkeit: {pct}%",
    foil_info_neural: " (Neural)",
    // Foil window ref table
    ref_manufacturer: "Hersteller",
    ref_freeride: "Freeride Foilwing",
    // Date label format
    date_short: "{wd}, {dd}. {mo}",
  },
  en: {
    // Boot / loading
    boot_loading: "Loading WindFoil…",
    loading_forecast: "Connecting to Open-Meteo Forecast API…",
    loading_era5: "Forecast loaded. Loading ERA5 archive…",
    loading_demo_fc: "Forecast offline → demo data. Loading archive…",
    loading_connect: "Connecting to Open-Meteo…",
    loading_demo_hint: "Demo data will be used if connection fails",
    // Header
    version_label: "Weather Intelligence · v3.52.2",
    sport_foil: "Wingfoiling",
    sport_kite: "Kitesurfing",
    // Loc bar
    loc_remember: "Save",
    loc_remembered: "Saved",
    loc_change: "Change location",
    loc_feedback: "Feedback",
    loc_calibrated: "locally calibrated · from {kn} kn",
    // Rider bar
    profile_foil: "Wingfoil Profile",
    profile_kite: "Kite Profile",
    profile_and_equip: "& Equipment",
    field_weight: "Weight (kg)",
    field_wing: "Wing (m²)",
    field_skill: "Skill level",
    field_plane_kn: "Plane from (kn) · opt.",
    field_plane_kn_title: "Optional: wind speed at which you typically start planing. Overrides the formula.",
    field_plane_placeholder: "e.g. 11",
    skill_beginner: "Beginner",
    skill_intermediate: "Intermediate",
    skill_advanced: "Advanced",
    skill_pro: "Pro",
    btn_analyse: "Run analysis",
    btn_save_profile: "Save profile",
    btn_profile_saved: "Saved",
    // Equipment
    equip_title: "My Equipment",
    equip_auto_select: "Auto setup selection",
    equip_name: "Name",
    equip_wing: "Wing (m²)",
    equip_plane: "from (kn)",
    equip_add: "+ Add",
    equip_none_hint: "Add at least one piece of equipment for auto selection to work.",
    equip_name_placeholder: "e.g. Light wind",
    // Day tabs / scores
    day_heute: "Today",
    day_morgen: "Tomorrow",
    day_uncertain: "≈ uncertain",
    score_foil: "Wingfoil Score",
    score_kite: "Kite Score",
    score_raw_adj: "raw {raw} · adjusted",
    score_best_time: "Best window: {from}–{to}",
    score_auto_rec: "Auto recommendation",
    // Badges
    badge_avg: "Avg {w}",
    badge_max_gust: "Max gust {w}",
    badge_max_temp: "{t}°C max",
    badge_mos_corr: "MOS correction {sign}{w} · {n} days",
    badge_mos_blend: "MOS {pct}% / Breeze {rest}%",
    badge_seabreeze: "Sea breeze +{w}",
    // Thermik
    th_none: "Minimal thermals",
    th_none_desc: "Stable air mass. Wind mostly laminar — good gliding conditions.",
    th_light: "Light thermals",
    th_light_desc: "Occasional updrafts, moderate turbulence possible, mainly midday.",
    th_moderate: "Moderate thermals",
    th_moderate_desc: "Active convection. Thermal wind enhancement expected in the afternoon. Gusts!",
    th_strong: "Strong thermals",
    th_strong_desc: "Intense instability. Storm gusts and thunderstorms possible!",
    th_title: "Thermal analysis — {label}",
    th_breeze_active: "Thermal breeze active:",
    // Confidence
    conf_none: "No comparison",
    conf_high: "High confidence",
    conf_mid: "Medium confidence",
    conf_low: "Low confidence",
    // Wind/gust
    wind_dir_chart: "Wind direction (°)",
    wind_label: "Wind {u}",
    gust_label: "Gusts {u}",
    mwind_label: "Actual wind {u}",
    mgust_label: "Actual gust {u}",
    dir_label: "Direction",
    temp_chart: "Temperature (°C)",
    pres_chart: "Pressure (hPa)",
    th_chart: "Thermal index (0–100)",
    hist_chart: "Historical comparison — ERA5 reanalysis vs. forecast",
    era5_label: "ERA5 avg {u}",
    prog_label: "Forecast avg {u}",
    model_label: "Model",
    station_label: "Station (real)",
    model_spread: "Model spread",
    bias_window: "Avg wind (bias window)",
    // Quick stats
    stat_avg_wind: "Avg wind",
    stat_max_gust: "Max gust",
    stat_temp: "Temperature",
    stat_pres: "Pressure",
    stat_therm_idx: "Thermal index",
    stat_foil_window: "Wingfoil window",
    stat_kite_window: "Kite window",
    // Details divider
    more_details: "More details",
    // Wing size in the score card and chart
    score_wing_size: "Wing {plan}",
    score_gust_cap: "Gusts up to {g} — do not go bigger",
    chart_sizes_aria: "Foil window, sizes:",
    chart_sizes_run: "{from}–{to}h {s} m²",
    chart_sizes_one: "{h}h {s} m²",
    chart_sizes_none: "Foil window, no carrying hour.",
    chart_sizes_wind: "Peak {w} wind, {g} gusts.",
    foil_window_title: "Wingfoil window analysis — rider-specific + foil score",
    kite_window_title: "Kite window analysis — rider-specific + kite score",
    foil_window_ref: "Wing wind ranges",
    kite_window_ref: "Crazyfly kite wind ranges",
    ref_weight_adj: "Manufacturer specs (reference weight {ref} kg). Second column shows your adjusted window for {weight} kg · {skill}.",
    ref_weight_adj_kite: "Manufacturer specs (reference weight ~80 kg). Second column shows your adjusted window for {weight} kg · {skill}.",
    // Recommendation lines
    // Kite rec
    kite_rec_too_little: "<b>Too little wind</b> — {w}, kite needs ≥{min}",
    kite_rec_too_little_tip: "Choose a larger kite or wait for more wind.",
    kite_rec_optimal: "<b>Optimal conditions</b> — {w} in window ({optMin}–{optMax})",
    kite_rec_optimal_rider: "{model} {size}m — ideal for {skill}",
    kite_rec_overpowered: "<b>Overpowered zone</b> — {w} at upper limit",
    kite_rec_overpowered_tip: "Kite too large — consider smaller size or bar depower",
    kite_rec_too_much: "<b>Kite too small / too much wind</b> — {w} > max {max}",
    kite_rec_too_much_tip: "Abort session or use a significantly smaller kite",
    kite_rec_gust: "<b>Gust-Δ {dw}</b> — Increased line tension",
    kite_rec_window: "<br><b>Kite window:</b> Start {min} · Optimal {optMin}–{optMax} · Max {max}",
    // Station / model comparison
    station_cmp_title: "Station ↔ Model · Confidence score",
    station_cmp_loading: "Comparing real station data with model…",
    station_cmp_unavail: "No station backend available. The confidence score requires the proxy ({proxy}) with a valid Weatherbit API key on your host. Until then, the rating is based solely on model + rider inputs.",
    station_cmp_detail: "Large difference between station and model ⇒ low confidence score ⇒ foil score (today) is pulled toward neutral. Source: {src}. Historical bias: Meteostat station vs. Open-Meteo archive (same time window).",
    p10_p90_around: "p10–p90 at {h}:00",
    n_member: "{n} members",
    // Nearby stations
    nearby_title: "Weather stations{radius}",
    nearby_radius: " ({r} km radius)",
    nearby_loading: "loading…",
    nearby_live: "Observation + Model",
    nearby_model: "≈ Model wind",
    nearby_meta: "○ station info only",
    nearby_unavail: "– no stations",
    nearby_searching: "Searching for real stations nearby…",
    nearby_none: "No stations found or station list unavailable.",
    nearby_obs: "● Obs",
    nearby_mod: "≈ Model",
    nearby_footer: "Real weather stations nearby (source: Meteostat). Wind values: default is current model wind at station location (Open-Meteo, ≈ model); the nearest stations show real observations (● Obs, Weatherbit) while the daily quota lasts.",
    // Manual station
    manual_station_title: "Add your own weather station",
    manual_station_add: "Add",
    manual_station_cors: "CORS-restricted in the browser — please check data directly on the site.",
    manual_station_none: "No custom stations configured yet.",
    // Location modal
    loc_modal_title: "Configure location",
    loc_gps_loading: "Locating…",
    loc_gps_use: "Use my current location",
    loc_spots_section: "Spots",
    loc_recent_section: "Recently used",
    loc_add_section: "Add location",
    loc_add_label: "Google Maps link or coordinates",
    loc_add_name_label: "Place name (optional)",
    loc_add_name_placeholder: "e.g. My spot",
    loc_add_btn: "Add & select",
    loc_add_hint: "In Google Maps, tap the location → copy URL (coordinates follow the @). Or enter \"lat, lon\" directly.",
    loc_link_error_empty: "Please enter a link or coordinates.",
    loc_parsed_ok: "Detected: {lat}°N, {lon}°E",
    // Geo errors
    geo_not_supported: "Geolocation is not supported by this device/browser.",
    geo_denied: "Location access denied. Please allow it in browser settings.",
    geo_unavail: "Position unavailable. Is GPS/location services enabled?",
    geo_timeout: "Location request timed out.",
    geo_generic: "Could not determine location.",
    gps_my_location: "My location",
    // URL parse errors
    parse_shortlink: "Short link (goo.gl) cannot be resolved in the browser. Please open the link in Maps and copy the full URL or the coordinates.",
    parse_no_coords: "No coordinates found. Tip: click the location in Google Maps, copy the URL from the address bar (should contain @Lat,Lon).",
    // Auth / session
    sess_checking: "Checking session…",
    auth_title_signup: "Create account",
    auth_title_signin: "Welcome back",
    auth_sub_signup: "Track sessions & sharpen your score.",
    auth_sub_signin: "Sign in and get on the water.",
    auth_tab_signin: "Sign in",
    auth_tab_signup: "Register",
    auth_name_label: "Name",
    auth_name_placeholder: "Your name",
    auth_email_label: "E-Mail",
    auth_pw_label: "Password (min. 10 characters)",
    auth_btn_loading: "One moment…",
    auth_btn_signup: "Create account",
    auth_btn_signin: "Sign in",
    auth_fail: "Sign-in failed.",
    auth_server_err: "Server unreachable.",
    auth_logged_as: "Signed in as",
    auth_signout: "Sign out",
    auth_pw_forgot: "Forgot password?",
    auth_pw_reset_email_label: "Your e-mail address",
    auth_pw_reset_btn: "Send reset link",
    auth_pw_reset_ok: "E-mail sent. Please check your inbox.",
    auth_pw_reset_err: "Error sending. Please check the e-mail address.",
    auth_pw_reset_cancel: "Cancel",
    auth_pw_new_title: "Set a new password",
    auth_pw_new_label: "New password (min. 10 characters)",
    auth_pw_new_repeat: "Repeat new password",
    auth_pw_new_btn: "Save password",
    auth_pw_new_short: "The password needs at least 10 characters.",
    auth_pw_new_mismatch: "The passwords do not match.",
    auth_pw_new_fail: "The password could not be changed. Please try again.",
    auth_pw_new_ok: "Your password has been changed. You can sign in now.",
    auth_pw_link_expired: "This link has expired or was already used. Request a new one.",
    // Feedback modal
    fb_modal_label: "Session feedback",
    fb_planed_q: "Did you get on the foil?",
    fb_yes: "Yes, planed",
    fb_no: "No foiling today",
    fb_wing_label: "Wing size (flown)",
    fb_wing_not_set: "— don't specify —",
    fb_session_window: "Session time window",
    fb_session_hint: "When were you on the water? Wind is derived from real station readings in this window.",
    fb_from: "From",
    fb_to: "To",
    fb_session_q: "How was the session?",
    fb_session_lo: "Bad",
    fb_session_hi: "Epic",
    fb_forecast_q: "How accurate was the forecast?",
    fb_forecast_lo: "Way off",
    fb_forecast_hi: "Spot on",
    fb_notes_label: "Notes",
    fb_notes_placeholder: "Thermal timing, gusts, anything notable",
    fb_submit_loading: "Saving…",
    fb_submit: "Log session",
    fb_done_title: "Saved for {date}",
    fb_done_sub: "Thanks — this sharpens the foil score for {name}.",
    fb_cal_station: "From real station data: {wing} m² calibrated at ~{lo}–{hi} kn (from {n} reading{s}).",
    fb_cal_no_station: "No station data for this time window — session saved, calibration will follow when data is available.",
    fb_cal_threshold: "Planing threshold for {name}: {kn} kn (from {n} {sessions}).",
    fb_cal_session: "session",
    fb_cal_sessions: "sessions",
    fb_cal_range: "Range for {wing} m² at {name}: {lo}–{hi} kn (from {n} {sessions}).",
    fb_close: "Close",
    fb_err_locked: "Feedback is only possible on the day of the session.",
    fb_err_save: "Save failed.",
    fb_err_server: "Server unreachable.",
    // History view
    hist_title: "History & MOS performance",
    hist_close: "Close",
    hist_busy: "Loading data…",
    hist_err: "Error loading data.",
    hist_obs_title: "Observed wind — last {days} days",
    hist_obs_pts: "{n} data points",
    hist_obs_none: "No data for this station.",
    hist_obs_legend_obs: "Observed",
    hist_obs_legend_fc: "Open-Meteo Forecast",
    hist_mos_title: "Observation vs. Open-Meteo Ensemble — hourly profile (MOS window)",
    hist_mos_samples: "{n} samples / hour (avg)",
    hist_mos_none: "MOS profile not yet available — {n} observations so far. Will be computed by the nightly job after ~2–4 weeks of data.",
    hist_mos_legend_obs: "Observed",
    hist_mos_legend_pred: "Ensemble model",
    hist_bias_title: "MOS correction per hour (bias_shrunk)",
    hist_bias_sub: "positive = model underestimates, negative = overestimates",
    hist_bias_none: "MOS bias not yet available — will follow automatically once the MOS profile is computed.",
    hist_bias_legend_bias: "Correction (shrunk)",
    hist_bias_legend_raw: "Raw bias",
    hist_ml_pairs: "ml_samples lead=0: {n} pairs for this station in the time window",
    hist_ml_missing: "(Neural MOS needs ≥60 — {n} more needed)",
    hist_ml_ok: "enough for Neural MOS",
    hist_hour_local: "Hour (local)",
    // Footer
    footer_donate: "Donate",
    footer_support_title: "Support the app",
    footer_loc: "Location: {name}",
    footer_help: "Help",
    // Chart tooltip labels
    tooltip_forecast: "Forecast",
    tooltip_observed: "Observed",
    tooltip_dir: "Direction",
    tooltip_temp: "Temperature",
    tooltip_pres: "Pressure",
    tooltip_th: "Thermal index",
    // Model source badge
    source_label: "Source:",
    neural_mos: "Neural-MOS",
    mos_tier_none: "Raw forecast – no station model",
    mos_tier_provisional: "Station model provisional (limited data)",
    mos_tier_validated: "Station model validated",
    mos_reason_few_samples: "few test samples",
    mos_reason_few_days: "short test period",
    mos_reason_tail_untested: "strong wind untested",
    mos_reason_tail_worse: "not better than raw forecast in strong wind",
    mos_reason_not_assessed: "not yet assessed",
    mos_label: "MOS",
    live_station: "Live station",
    meas_station: "Obs station",
    live_now_label: "Live now",
    live_sensor_lost: " · Sensor contact lost",
    adjusted_label: " + {tag}",
    foil_score_chart: "Wingfoil score",
    kite_score_chart: "Kite score",
    // Wind regime (keep meteorological proper names, translate direction hint)
    regime_ora: "Ora (S)",
    regime_eric: "Eric (W-NW)",
    regime_meltemi: "Meltemi (NW)",
    regime_garbin: "Garbìn (SW)",
    regime_seabreeze: "Sea breeze (W-SW)",
    // Active users
    active_users_title: "Logged-in users",
    // Upload station
    station_url_placeholder: "https://weather-station.example.com/data",
    // Confidence no-station note
    no_station_compare: "No station comparison available",
    // Kite profil labels
    kite_model_label: "Kite model",
    kite_size_label: "Kite size",
    // Foil score card info
    foil_info_meltemi: "Meltemi probability: {pct}%",
    foil_info_neural: " (Neural)",
    // Foil window ref table
    ref_manufacturer: "Manufacturer",
    ref_freeride: "Freeride foil wing",
    // Date label format
    date_short: "{wd}, {dd}. {mo}",
  },
};

function t(key, vars={}) {
  let s = (TRANSLATIONS[lang]||TRANSLATIONS.de)[key] || TRANSLATIONS.de[key] || key;
  for (const [k,v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

// 16-point compass abbreviation from a meteorological bearing (deg the wind comes FROM).
const COMPASS16 = ["N","NNO","NO","ONO","O","OSO","SO","SSO","S","SSW","SW","WSW","W","WNW","NW","NNW"];
const compass = (deg) => deg==null ? "" : COMPASS16[Math.round(((deg%360)+360)%360/22.5)%16];

// WindFoil Weather Intelligence v3.52.2
// Changelog v3.48.4: PWA Safe-Area-Inset Header-Fix fuer iPhone-Notch
// Changelog v3.48.1: Adresse im Impressum eingetragen
// Changelog v3.47.0: Impressum + Datenschutz, toten profile-Router entfernt (src/profile.routes.mjs + recalibratePlaningThreshold)
// Changelog v3.46.0: Harlem-Wing-Größenzeilen (Buttons) ohne weißen Browser-Standardhintergrund; aktive Größe mit goText
// Changelog v3.45.1: Böenhinweis nur mit kleinerer Quiver-Größe; Kite-Größe je Stunde mit Hysterese (prevKite); ReferenceArea-Import und Alias ridingWind entfernt
// Changelog v3.45.0: Wing-Größe je Stunde (hourlyWings), Karten zusammengeführt, Böen-Tiebreak; Größe je Stunde aus WF.hourlyWings, Tagesgröße = dominante Größe der besten Session
// Changelog v3.43.6: nur Versionsanzeige — Bayern-Seen (vergleich.html) ohne Änderung an der Hauptapp
// Changelog v3.43.3: fix(gear): Wing-Größe und Foil-Empfehlung aus dem 65. Perzentil der Fahrstunden (ridingWind, 09-18 Uhr) statt Mittagsmittel 12-16
// Changelog v3.43.0: ML für alle Spots — situatives Neural-MOS, thermalCorrection(dateStr), Backfill 24 Monate
// Changelog v3.41.0: feat(a11y+perf): vollständige Accessibility + esbuild Pre-Build — Babel→esbuild (-617 KB), skip-to-main, aria landmarks, aria-sort, role=dialog+focus-trap, FeedbackModal label/htmlFor, wing-size buttons, delete aria-label
// Changelog v3.39.0: fix(db): foreign_keys + SIGTERM-Handler; fix(a11y): Kontrast #5a7a96→#7fa0be, focus-visible, aria-pressed in alarm.html + vergleich.html; IANA-Timezone-Validierung in feedback.routes.mjs
// Changelog v3.38.0: fix(alerts): Quiver-Scoring im Scheduler; CORS-Allowlist, ADMIN_TOKEN-Query entfernt, /api/stats/active-users hinter adminGuard; XSS-Schutz esc() in alarm.html; preconnect fonts.gstatic.com
// Changelog v3.37.0: feat(alerts): Alarm-Schwelle wahlweise Score oder Knoten — Toggle in alarm.html, gespeichert in user_prefs; DB-Migration 012_alert_unit.sql; kn-Modus prüft mittleren Sessionwind
// Changelog v3.36.2: refactor(gear): pickBestSetup entfernt — ohne Aufrufer seit dem Quiver-Umbau; gear-scoring.test.mjs prüft jetzt riderQuiver/bestWingForWind direkt, Monotonie als harter Assert, Quiver-Stundenscore exakt gegen das Maximum der Einzelgrößen
// Changelog v3.36.1: docs(help): Hilfe beschreibt die Quiver-Logik — ganze Tasche vor Fenster vor Score vor Größe, Harlem-Satz als Default ohne eigenes Material, 78 kg Referenzgewicht, Größenwechsel über die Session
// Changelog v3.36.0: feat(gear): Gear-Empfehlung aus dem ganzen Quiver — Windfenster je Größe zuerst, Score als Maximum über alle fahrbaren Wings, dann die passende Größe; Harlem-Satz als Default ohne eigenes Material, Gewicht immer aus dem Profil; Größenwechsel-Hinweis über die Session; vergleich.html, Regionsseiten und reise.html rechnen mit demselben Quiver
// Changelog v3.35.0: feat(alerts): Push-Alarm nennt den Tag — heute/morgen/übermorgen, danach Wochentag + Datum; dayOffset aus der Zeitzone des Spots statt aus dem Serverkalender · docs(help): Standardschwelle 40 korrigiert
// Changelog v3.34.0: feat(reise): Reiseplaner reise.html — bester Spot im Radius über 7 Tage, Standort bleibt im Browser · fix(alerts): Abo-Abgleich gegen die Sackgasse nach einem verworfenen Endpunkt, Zustellfehler werden geloggt, Standardschwelle 40 und frei editierbar · fix(ux): Scrollen auf dem iPhone in admin.html und im Admin-Dialog
// Changelog v3.33.0: feat(ux): Windrichtungspfeil in Kartenmarkern und Ø-Wind-Spalte — Regionsseiten + vergleich.html, meanDirection() als kanonisches Kreismittel in js/wf-scoring.js
// Changelog v3.32.0: feat(logbuch): Session-Logbuch mit Forecast-Abgleich — logbuch.html, Nachtragen bis 7 Tage, Soll/Ist je Session (Snapshot vs. ERA5), Urteil bei ±8 Punkten, /api/sessions hinter requireAuth
// Changelog v3.31.1: fix(deploy): Schritt 2b prüft Dependencies statt sie neu zu installieren — npm install ohne Version hatte package.json-Ranges überschrieben (nodemailer 9 → 10)
// Changelog v3.31.0: feat(alerts): Windalarm via Web Push — alarm.html, VAPID/Service-Worker, stündlicher Scheduler auf dem bestehenden Forecast-Cache, Entprellung je Spot-Tag, Ruhezeiten 21–7 Uhr, PWA-Manifest + Home-Bildschirm-Icons
// Changelog v3.28.20: fix(hotfix): sizilien.html + skandinavien.html — Renderer-Funktionen (dayLabel, windArrowSvg, buildCard, switchDay) und dayStats-return wiederhergestellt, durch Scoring-Refactor e9f86c4 versehentlich gelöscht; pages-integrity.test.mjs als Regressions-Guard hinzugefügt
// Changelog v3.28.18: Header zweizeilig — Spenden + Uhr in Zeile 1, Controls in Zeile 2; Sardinien-Link mobil ausgeblendet
// Changelog: Robust API fallback, demo-mode, independent fetches, timeout handling
// Changelog v3.18.1: Wingfoiling & Kitesurfing sport toggle; Crazyfly Sculp wind ranges; weight-adjusted kite window; Spot Chioggia (Garbìn)
// Changelog v3.19.0: Fix thermal boost (Eric/Meltemi) applied per-hour to scores, dayScore, session, dayScores[]; fix seaBreeze peakHour (was hardcoded 14)
// Changelog v3.20.0: seaBreeze align cutoff 60°→80° (Eric active from ~SW-W); active threshold 0.3→0.25; chart wind line shows winsEffBoosted (consistent with score)
// Changelog v3.21.0: Ensemble-Median (5–6 Modelle) als Windquelle statt Einzelmodell; p10/p90-Streuung erfasst; Böen im Windverhältnis reskaliert. ACHTUNG: senkt Torbole ~25 % (löst die arome_best_max-Hüllkurve ab) — wird von MOS (Stufe 3–5) wieder ausgeglichen
// Changelog v3.22.0: MOS-Korrektur ersetzt seaBreeze wo Messdaten existieren (Konvexkombination, keine Doppelzählung); Thermik wandert vor die Stationskorrekturen; Pelèr-Faktor blendet gegen MOS aus
// Changelog v3.26.3: Wing-/Kite-Größen-Streifen im Fenster-Chart — beste Ausrüstungsgröße pro 3-Stunden-Slot unterhalb des Charts; foil-Modus mit eigenem Gear oder Harlem-Pace-Tabelle; Kite-Modus nach Crazyfly-Sculp + Fahrergewicht/-skill; farbkodiert grün/gelb/rot nach Fenster-Passung
// Changelog v3.27.0: Meltemi-Boost für Lefkada NW (Kathisma ×2.0) und Vasiliki/Eric (×1.7) — kompensiert systematische Modell-Unterschätzung des Ionian-Meltemi; blendet gegen MOS aus
// Changelog v3.27.1: Diagramm-Zeitachse auf 06:00–23:00 eingeschränkt (Nacht entfernt)
// Changelog v3.28.0: Neural MOS + Meltemi-Klassifikator — MLP (reines JS) lernt Modell-Bias aus Live-Forecast+Obs-Paaren (ml_samples); neuralBiasMs in thermalCorrection; Meltemi-Prob-Badge im UI
// Changelog v3.28.1: LGKL (Kalamata) als MOS-Station für Gialova; ml_samples Bug-Fix (fetchWithTimeout → AbortController)
// Changelog v3.28.2: Lead-Time-Dämpfung — MOS_LEAD_DAMP + MELTEMI_LEAD_DAMP (t+1/t+2 genauer); forecast_archive-Tabelle für zukünftigen vorlaufzeitabhängigen MOS
// Changelog v3.28.3: fc_lead_hours in ml_samples — beide Poller speichern jetzt lead=0/24/48-Rows für vorlaufzeitabhängiges Neural-MOS-Training
// Changelog v3.28.4: Neural-MOS trainiert auf lead=0/24/48 (3× mehr Daten); featureVector hat fc_lead_hours als 10. Feature; thermalCorrection wählt neuralBiasMs/24/48 je nach leadDay
// Changelog v3.28.5: History-Seite (nur Maik+Tom): 3 Charts — Windverlauf 5 Tage, Obs vs. Ensemble-Modell, MOS-Bias pro Stunde; /api/station/history Endpunkt (requireAuth)
// Changelog v3.28.6: History-Button (war: Verlauf); Spot-Tabs: LefkadaNW/Vasiliki (→LGPZ), SurfParkBouka (→LGKL), Talamone (direkt)
// Changelog v3.28.7: Fix History leer — /api/station/history kollidierte mit altem Weatherbit-Endpunkt; umbenannt auf /api/station/obs-history
// Changelog v3.28.8: History-Charts in Knoten — ms2kn-Konvertierung für alle drei Charts; YAxis + Tooltip auf kn
// Changelog v3.28.9: History-Leer-Meldung für neue Stationen (LGKL) mit Obs-Zähler und Zeitschätzung
// Changelog v3.28.10: History Chart 1 zeigt Forecast-Linie (fc_wind_ms aus ml_samples lead=0) neben Beobachtung
// Changelog v3.28.11: Fix silent Bug — localPartsTZ gibt {date} zurück, Poller destructurierte {day} → TypeError schluckte alle lead=24/48-Inserts + talamone-Inserts
// Changelog v3.28.12: SAVED_SPOTS — Ammersee Eching (48.0619/11.1207) + Hollerner See (48.2989/11.6178) im Location-Picker
// Changelog v3.28.13: SAVED_SPOTS Beschreibung — GFS · ICON-D2 für Ammersee Eching + Hollerner See (Mitteleuropa)

// Changelog v2.2.0: Wind units – kn, BF, m/s switchable (display only; internals stay m/s)

// ── Unit conversion (all internals in m/s) ───────────────────────────────────
const msToKn  = ms => ms * 1.94384;
const knToMs  = kn => kn / 1.94384;
const msToBf  = ms => {
  if(ms<0.3) return 0; if(ms<1.6) return 1; if(ms<3.4) return 2;
  if(ms<5.5) return 3; if(ms<8.0) return 4; if(ms<10.8) return 5;
  if(ms<13.9) return 6; if(ms<17.2) return 7; if(ms<20.8) return 8;
  if(ms<24.5) return 9; if(ms<28.5) return 10; if(ms<32.7) return 11;
  return 12;
};
const BF_LABEL = ["0 Windstille","1 Leicht","2 Leicht","3 Leise","4 Mäßig","5 Frisch","6 Stark","7 Steif","8 Stürmisch","9 Sturm","10 Schwerer Sturm","11 Orkan","12 Orkan"];

// ── Crazyfly Kite Catalogue (Quelle: crazyflykites.com, Stand 2026) ──────────
const CRAZYFLY_KITES = [
  { model:"Sculp", desc:"Allround Freeride/Foil", sizes:[
    {m:7, minKn:18, maxKn:40},{m:8, minKn:16, maxKn:38},
    {m:9, minKn:14, maxKn:34},{m:10,minKn:13, maxKn:30},
    {m:12,minKn:10, maxKn:26},{m:14,minKn: 9, maxKn:20},
  ]},
];

function calcKiteWindow(kiteMinKn, kiteMaxKn, skill, weight) {
  const sm={beginner:1.15,intermediate:1.0,advanced:0.9,pro:0.85}[skill]??1.0;
  const wm=Math.max(0.85,Math.min(1.2,weight/80));
  const minMs=knToMs(kiteMinKn)*sm*wm;
  const maxMs=knToMs(kiteMaxKn)/sm;
  const span=maxMs-minMs;
  return{
    minWind:Math.round(minMs*10)/10,
    optMin :Math.round((minMs+span*0.15)*10)/10,
    optMax :Math.round((minMs+span*0.75)*10)/10,
    maxWind:Math.round(maxMs*10)/10,
  };
}

function kiteRec(effW,midG,win,kiteModel,kiteSize,skill,windUnit){
  const lines=[];
  if(effW<win.minWind){
    lines.push(t('kite_rec_too_little',{w:fmtW(effW,windUnit),min:fmtW(win.minWind,windUnit)}));
    lines.push(t('kite_rec_too_little_tip'));
  } else if(effW<=win.optMax){
    lines.push(t('kite_rec_optimal',{w:fmtW(effW,windUnit),optMin:fmtW(win.optMin,windUnit),optMax:fmtW(win.optMax,windUnit)}));
    lines.push(t('kite_rec_optimal_rider',{model:kiteModel,size:kiteSize,skill}));
  } else if(effW<=win.maxWind){
    lines.push(t('kite_rec_overpowered',{w:fmtW(effW,windUnit)}));
    lines.push(t('kite_rec_overpowered_tip'));
  } else {
    lines.push(t('kite_rec_too_much',{w:fmtW(effW,windUnit),max:fmtW(win.maxWind,windUnit)}));
    lines.push(t('kite_rec_too_much_tip'));
  }
  if(midG-effW>4) lines.push(t('kite_rec_gust',{dw:fmtW(midG-effW,windUnit)}));
  lines.push(t('kite_rec_window',{min:fmtW(win.minWind,windUnit),optMin:fmtW(win.optMin,windUnit),optMax:fmtW(win.optMax,windUnit),max:fmtW(win.maxWind,windUnit)}));
  return lines.join("<br>");
}

function cvt(ms, unit) {
  if(unit==="kn") return Math.round(msToKn(ms)*10)/10;
  if(unit==="bf") return msToBf(ms);
  return Math.round(ms*10)/10; // m/s
}
function fmtW(ms, unit) {
  if(unit==="kn") return `${cvt(ms,"kn").toFixed(1)} kn`;
  if(unit==="bf") return `${cvt(ms,"bf")} BF`;
  return `${cvt(ms,"ms").toFixed(1)} m/s`;
}
function unitLabel(unit) {
  return unit==="kn"?"kn":unit==="bf"?"BF":"m/s";
}
// Convert a full array ms→display unit
function cvtArr(arr, unit) { return arr.map(v=>cvt(v,unit)); }

// Two full palettes. The light theme keeps the dark theme's structure and accent
// language (same tokens), just inverted for a crisp bright look. Accents are
// darkened slightly so they stay legible on white.
const THEMES = {
  dark: {
    bg:"#0a0e14",surface:"#111820",panel:"#151d28",border:"#1e2d3d",border2:"#243040",
    sky:"#3a9ad9",signal:"#f07820",caution:"#f5b942",go:"#3ddc84",stop:"#e84040",
    goText:"#3ddc84",cautionText:"#f5b942",
    text:"#d8e4f0",muted:"#7fa0be",dim:"#2a3d52",
    headerBg:"rgba(10,14,20,.97)",gridStroke:"rgba(255,255,255,0.05)",
  },
  light: {
    bg:"#e7edf3",surface:"#f3f6fa",panel:"#ffffff",border:"#cdd9e6",border2:"#b6c6d6",
    sky:"#1f7fc0",signal:"#dd6510",caution:"#b07d10",go:"#149048",stop:"#d62828",
    goText:"#0b6b30",cautionText:"#8a5f00",
    text:"#13202e",muted:"#5b7186",dim:"#9fb1c2",
    headerBg:"rgba(247,249,252,.97)",gridStroke:"rgba(0,0,0,0.06)",
  },
};
// Live palette — mutated in place by applyTheme() so the ~280 C.* reads and the
// derived style objects below all pick up a theme switch on the next render,
// without threading colors through every component.
const C = { ...THEMES.dark };

// ── Demo data generator (realistic Navarino/May values) ──────────────────────
// ── Demo data v2.2.0 ─────────────────────────────────────────────────────────
// Key fix: timestamps generated as "YYYY-MM-DDTHH:00" using LOCAL calendar date
// so dayStartIndices.findIndex("YYYY-MM-DD") always matches correctly
// regardless of user timezone. No Date.toISOString() (= UTC) used.

function localDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth()+1).padStart(2,"0");
  const d = String(date.getDate()).padStart(2,"0");
  return `${y}-${m}-${d}`;
}

// ── Parse coordinates from a Google Maps link or raw coords v2.2.0 ───────────
// Supports formats:
//   https://www.google.com/maps/@36.9833,21.6667,14z
//   https://maps.google.com/?q=36.9833,21.6667
//   https://www.google.com/maps/place/.../@36.98,21.66,15z/data=...!3d36.98!4d21.66
//   https://maps.app.goo.gl/...  (shortened — cannot resolve client-side, user warned)
//   "36.9833, 21.6667"  (plain coordinates)
function parseLocationInput(input) {
  if(!input) return null;
  const str = input.trim();

  // Shortened goo.gl links redirect server-side — can't resolve in browser
  if(/maps\.app\.goo\.gl|goo\.gl\/maps/.test(str)) {
    return { error: t('parse_shortlink') };
  }

  // Try @lat,lon (most common in maps URLs)
  let m = str.match(/@(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if(m) return { lat: parseFloat(m[1]), lon: parseFloat(m[2]) };

  // Try !3dLAT!4dLON (embedded in /data= part — most precise place pin)
  const m3 = str.match(/!3d(-?\d{1,3}\.\d+)/);
  const m4 = str.match(/!4d(-?\d{1,3}\.\d+)/);
  if(m3 && m4) return { lat: parseFloat(m3[1]), lon: parseFloat(m4[1]) };

  // Try q=lat,lon or query=lat,lon or ll=lat,lon
  m = str.match(/[?&](?:q|query|ll|sll)=(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if(m) return { lat: parseFloat(m[1]), lon: parseFloat(m[2]) };

  // Plain "lat, lon"
  m = str.match(/^\s*(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/);
  if(m) return { lat: parseFloat(m[1]), lon: parseFloat(m[2]) };

  return { error: t('parse_no_coords') };
}

// Extract a readable place name from a maps URL (the /place/<name>/ segment)
function parsePlaceName(input) {
  if(!input) return "";
  const m = input.match(/\/place\/([^/@]+)/);
  if(m) {
    try { return decodeURIComponent(m[1].replace(/\+/g," ")).split(",")[0]; }
    catch(e){ return m[1].replace(/\+/g," ").split(",")[0]; }
  }
  return "";
}

function generateDemoDay(lat, lon, dayOffset) {
  // Build the target LOCAL date for this day
  const base = new Date();
  base.setDate(base.getDate() + dayOffset);
  const dateStr = localDateStr(base); // e.g. "2026-05-31"
  const isNavarino = Math.abs(lat - 36.98) < 0.5;
  const windBase = isNavarino ? 4.2 : 3.8;
  const tempBase = isNavarino ? 22  : 20;
  const times=[], winds=[], gusts=[], dirs=[], temps=[], pres=[], cape=[], li=[], cloud=[], humid=[];
  for (let h = 0; h < 24; h++) {
    // Timestamp purely from local calendar — no UTC conversion
    times.push(`${dateStr}T${String(h).padStart(2,"0")}:00`);
    const seaFactor = h>=10 && h<=19 ? Math.sin(Math.PI*(h-10)/9) : 0;
    const nightDip  = h<7 ? 0.55 : h<10 ? 0.75 : 1.0;
    const w = Math.max(0.5, windBase*nightDip + seaFactor*3.8 + (Math.random()-0.5)*0.8 + dayOffset*0.3);
    winds.push(Math.round(w*10)/10);
    gusts.push(Math.round(w*(1.25+Math.random()*0.2)*10)/10);
    const dir = h<10 ? 45+Math.random()*30 : 240+Math.random()*40;
    dirs.push(Math.round(dir));
    const tVal = tempBase + (h<6 ? -3 : h<14 ? (h-6)*1.1 : (24-h)*0.6-1) + Math.random()*0.8 - dayOffset*0.5;
    temps.push(Math.round(tVal*10)/10);
    pres.push(Math.round((1013+Math.sin(h/8)*1.5+Math.random()*0.5-dayOffset*0.3)*10)/10);
    cape.push(h>=11&&h<=17 ? Math.round(Math.random()*600) : 0);
    li.push(h>=11&&h<=17 ? -(Math.random()*2.5) : 1+Math.random());
    cloud.push(Math.round(Math.random()*30+(h>14?10:0)));
    humid.push(Math.round(55+Math.random()*20-seaFactor*8));
  }
  return{time:times,windspeed_10m:winds,windgusts_10m:gusts,winddirection_10m:dirs,
         temperature_2m:temps,surface_pressure:pres,cape,lifted_index:li,cloudcover:cloud,relativehumidity_2m:humid};
}

function buildDemoForecast(lat, lon) {
  const keys=["time","windspeed_10m","windgusts_10m","winddirection_10m","temperature_2m",
               "surface_pressure","cape","lifted_index","cloudcover","relativehumidity_2m"];
  const merged = Object.fromEntries(keys.map(k=>[k,[]]));
  for(let d=0; d<7; d++){
    const day = generateDemoDay(lat, lon, d);
    keys.forEach(k => merged[k].push(...day[k]));
  }
  return { hourly: merged };
}

function buildDemoHistorical(lat, lon) {
  const times=[], winds=[], temps=[];
  for(let d=7; d>=1; d--){
    const day = generateDemoDay(lat, lon, -d);
    times.push(...day.time); winds.push(...day.windspeed_10m); temps.push(...day.temperature_2m);
  }
  return { hourly:{ time:times, windspeed_10m:winds, temperature_2m:temps } };
}

// ── API with timeout + fallback ───────────────────────────────────────────────
async function fetchWithTimeout(url, ms = 7000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(tid);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch(e) {
    clearTimeout(tid);
    throw e;
  }
}

// Pick the best high-resolution model for a given spot.
// Météo-France AROME-HD (1.5 km) is the gold standard for Alpine/lake thermal
// winds (Lago di Garda: Ora/Peler etc.). Its grid covers France plus most of
// mainland Italy up to ~lon 16 — Torbole, Venedig, Rom, Sardinien are inside;
// Sizilien / Süd-Apulien fall outside and use Open-Meteo best_match instead.
function pickForecastModel(lat, lon) {
  const inAromeItaly = lat >= 36 && lat <= 47.2 && lon >= 6.5 && lon <= 16;
  return inAromeItaly ? "meteofrance_arome_france_hd" : "";
}

const MODEL_LABELS = {
  meteofrance_arome_france_hd:"AROME-HD 1.5km",
  arome_best_max:"AROME-HD + Best (max/h)",
  ens_median_v1:"Ensemble-Median",
};

// Local thermal-wind regime — the dominant afternoon thermal-breeze direction,
// a human label, and its typical peak hour. Geography differs per spot (the
// Gardasee's "Ora" funnels up the lake from the south; a coastal sea breeze
// blows W-SW off the open sea), so the alignment target must be spot-specific
// instead of the old hard-coded 250°.
// Great-circle distance (Haversine, km) — used for the special-spot match radius.
function haversineKm(lat1, lon1, lat2, lon2){
  const R=6371, toRad=d=>d*Math.PI/180;
  const dLat=toRad(lat2-lat1), dLon=toRad(lon2-lon1);
  const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.min(1, Math.sqrt(a)));
}
// Match radius (km) for special-calculation spots: a saved/entered coordinate
// within this distance of the spot centre still triggers the spot-specific
// thermal-regime (and, on the backend, live-station) calculation.
const SPECIAL_RADIUS_KM = 5;
// Lago di Garda: a long lake, kept as a bounding box (Torbole/Riva north end
// down to the south basin) rather than a single 5 km circle, which could not
// cover the whole lake. The point spots below use the SPECIAL_RADIUS_KM circle.
function isGardaSpot(lat, lon){
  return lat>=45.4 && lat<=45.95 && lon>=10.5 && lon<=11.0;
}
// Vasiliki / Ponti bay at the south tip of Lefkada — the famous "Eric" thermal
// funnels in from the WNW (around Cape Doukato), not the open-sea W-SW. Needs
// the synoptic NW (Meltemi) gradient on top of the heating, hence its on/off
// character. Box covers the south-Lefkada corner.
function isVasilikiSpot(lat, lon){
  return haversineKm(lat, lon, 38.6297, 20.6103) <= SPECIAL_RADIUS_KM;
}
// Kathisma / NW coast of Lefkada — open Ionian exposure to the Meltemi (NW).
// No funnel effect; pure synoptic gradient, earlier peak than Vasiliki's Eric.
function isLefkadaNWSpot(lat, lon){
  return haversineKm(lat, lon, 38.7520, 20.5790) <= SPECIAL_RADIUS_KM;
}
// Chioggia / Sottomarina — south end of the Venice Lagoon (Laguna Veneta).
// Dominant thermal wind: Garbìn (SW ~225°) from the Adriatic in summer afternoons.
// Winter: Bora (NE ~40°) dominates synoptically; AROME-HD 1.5km covers the area.
function isChioggiaSpot(lat, lon){
  return haversineKm(lat, lon, 45.2271, 12.3046) <= 8;
}
function thermalRegime(lat, lon){
  // Lago di Garda — afternoon "Ora" comes up the lake from the south.
  if(isGardaSpot(lat,lon))
    return { dir:195, labelKey:"regime_ora", originDE:"vom Gardasee-Süden", originEN:"from the south end of Lake Garda", peakHour:15 };
  // Vasiliki (Lefkada) — cross-shore "Eric" from the WNW, afternoon peak.
  if(isVasilikiSpot(lat,lon))
    return { dir:290, labelKey:"regime_eric", originDE:"um Kap Doukato", originEN:"around Cape Doukato", peakHour:16 };
  // Kathisma / NW Lefkada — direct Meltemi from the NW, afternoon peak.
  if(isLefkadaNWSpot(lat,lon))
    return { dir:315, labelKey:"regime_meltemi", originDE:"vom Ionischen Meer", originEN:"from the Ionian Sea", peakHour:15 };
  // Chioggia / Laguna Veneta — Garbìn (SW) sea breeze off the Adriatic, afternoon peak.
  if(isChioggiaSpot(lat,lon))
    return { dir:225, labelKey:"regime_garbin", originDE:"vom Adriatischen Meer", originEN:"from the Adriatic Sea", peakHour:14 };
  // Generic coastal sea breeze.
  return { dir:250, labelKey:"regime_seabreeze", originDE:"vom Meer", originEN:"from the sea", peakHour:14 };
}
// Helper: get translated label and origin for a regime object
function regimeLabel(regime) { return t(regime.labelKey||"regime_seabreeze"); }
function regimeOrigin(regime) { return lang==="en" ? (regime.originEN||regime.originDE) : regime.originDE; }

function hasWindData(fc){
  return fc && fc.hourly && Array.isArray(fc.hourly.windspeed_10m)
    && fc.hourly.windspeed_10m.some(v => v != null);
}

// Per-hour upper-envelope merge of two forecasts that share the same hourly
// time grid. For each hour keep whichever model reports the stronger wind, and
// carry THAT model's gust + direction so speed/dir stay self-consistent.
// Garda's Pelèr/Ora are channeled valley winds a single grid often under-
// forecasts; the envelope recovers the stronger, more realistic value (AROME
// resolves the morning Pelèr better, best_match/ICON the afternoon Ora peak).
function mergeForecastsMax(a, b){
  if(!hasWindData(a)) return b;
  if(!hasWindData(b)) return a;
  // Both come from forecast_days=7 + timezone=auto, so they start at the same
  // local 00:00; bail out (use a) if the grids don't actually line up.
  if(a.hourly.time?.[0] !== b.hourly.time?.[0]) return a;
  const out = JSON.parse(JSON.stringify(a));
  const ha=a.hourly, hb=b.hourly, ho=out.hourly;
  const n = Math.min(ha.windspeed_10m.length, hb.windspeed_10m.length);
  for(let i=0;i<n;i++){
    const wa=ha.windspeed_10m[i], wb=hb.windspeed_10m[i];
    if(wb!=null && (wa==null || wb>wa)){
      ho.windspeed_10m[i]=wb;
      if(hb.windgusts_10m?.[i]!=null)      ho.windgusts_10m[i]=hb.windgusts_10m[i];
      if(hb.winddirection_10m?.[i]!=null)  ho.winddirection_10m[i]=hb.winddirection_10m[i];
    }
  }
  return out;
}

// ── Pelèr boost (channeled north wind, Lago di Garda) ─────────────────────────
// The Pelèr funnels DOWN the lake from the north (night → forenoon). It is a
// narrow, terrain-channeled jet that even AROME-HD 1.5km systematically under-
// forecasts BOTH in strength AND direction: on 2026-06-23 the measured Torbole
// station ran ~1.4–2× the model and blew steady N (~360°), while the grid put
// the same flow at ~30–100° (E) in the morning and even drew a phantom afternoon
// S-"Ora" that never filled. A narrow north window therefore misses it. At this
// north-end spot the forenoon wind is Pelèr-dominated regardless of the grid's
// exact bearing, so we lift every forenoon hour whose direction is NOT the
// southern Ora sector. Heuristic first pass — should be auto-calibrated against
// the real station feed (/api/station/measured) once enough days are logged.
const PELER = { windFactor:1.40, gustFactor:1.45, oraBearing:195, oraGuard:70, lastHour:12 };
function isPelerHour(hour, dir){
  if(dir==null || hour==null || hour>PELER.lastHour) return false;
  return angDiff(dir, PELER.oraBearing) > PELER.oraGuard; // not within 70° of the S-Ora
}
function applyPelerBoost(fc, lat, lon, mos){
  if(!isGardaSpot(lat,lon) || !hasWindData(fc)) return fc;
  const h=fc.hourly, dirs=h.winddirection_10m||[], times=h.time||[];
  const ens=fc.__ens;
  let boosted=0, anyMosFaded=false;
  for(let i=0;i<h.windspeed_10m.length;i++){
    const hour = times[i] ? parseInt(times[i].slice(11,13),10) : null;
    if(!isPelerHour(hour, dirs[i])) continue;
    // B3-Guard: der 1.40er Pelèr-Faktor ist eine raise-only-Heuristik für genau
    // das, was MOS an dieser Stunde misst. Sobald MOS greift, fährt er gegen
    // 1.00 — sonst zählt der Vormittags-Pelèr am Gardasee doppelt.
    const mh = (mos && mos.hours) ? mos.hours[hour] : null;
    const mw = (mh && mh.n >= MOS_MIN_SAMPLES)
      ? mosWeight(mh.n, mos.station ? mos.station.km : null) : 0;
    const wf = 1 + (PELER.windFactor - 1) * (1 - mw);
    const gf = 1 + (PELER.gustFactor - 1) * (1 - mw);
    if(h.windspeed_10m[i]!=null) h.windspeed_10m[i]=Math.round(h.windspeed_10m[i]*wf*100)/100;
    if(h.windgusts_10m && h.windgusts_10m[i]!=null) h.windgusts_10m[i]=Math.round(h.windgusts_10m[i]*gf*100)/100;
    // Sobald das Ensemble verdrahtet ist, ist ES die angezeigte Windquelle —
    // bliebe es hier unkorrigiert, wäre der Pelèr-Boost am Gardasee durch das
    // Verdrahten still verschwunden. p10/p90 mit anheben, sonst läge die
    // Windlinie ausserhalb ihres eigenen Streuungsbands.
    if(ens){
      for(const k of ["wind","p10","p90"]){
        if(ens[k] && ens[k][i]!=null) ens[k][i]=Math.round(ens[k][i]*wf*100)/100;
      }
      if(ens.spread && ens.spread[i]!=null) ens.spread[i]=Math.round((ens.p90[i]-ens.p10[i])*100)/100;
    }
    boosted++;
    if(mw > 0) anyMosFaded = true;
  }
  if(boosted) fc.__pelerBoost = true;
  if(anyMosFaded) fc.__pelerFaded = true;
  return fc;
}

// ── Meltemi / Eric boost (Lefkada NW + Vasiliki) ──────────────────────────────
// Open-Meteo systematically under-forecasts the Ionian Meltemi at both spots by
// a factor of ~3–4× (grid resolves the synoptic gradient but not the coastal
// acceleration and terrain channeling). LGPZ airport (~28 km, sheltered) itself
// only sees ~55% of Kathisma beach wind. A multiplicative lift comparable to the
// Pelèr is the cleanest fix: ×2.0 for the open NW coast (Kathisma / Lefkada NW),
// ×1.7 for the funnel-in-a-bay geometry at Vasiliki (Eric corridor). Both factors
// fade against MOS weight so that once enough station samples exist the heuristic
// steps back (same B3-guard as Pelèr). Active only during daytime Meltemi window
// (09–21) when wind direction aligns with the spot's regime within ±80°.
const MELTEMI_BOOST = { windFactor: 2.0, gustFactor: 2.1 }; // Kathisma / NW Lefkada
const ERIC_BOOST    = { windFactor: 1.7, gustFactor: 1.8 }; // Vasiliki / Eric
function applyMeltemBoost(fc, lat, lon, mos) {
  const isLeft = isLefkadaNWSpot(lat, lon);
  const isVas  = isVasilikiSpot(lat, lon);
  if ((!isLeft && !isVas) || !hasWindData(fc)) return fc;
  const regime = thermalRegime(lat, lon);
  const cfg    = isLeft ? MELTEMI_BOOST : ERIC_BOOST;
  const h = fc.hourly, dirs = h.winddirection_10m || [], times = h.time || [];
  const ens = fc.__ens;
  const t0Date = times[0] ? times[0].slice(0, 10) : null;
  for (let i = 0; i < h.windspeed_10m.length; i++) {
    const hour = times[i] ? parseInt(times[i].slice(11, 13), 10) : null;
    if (hour == null || hour < 9 || hour > 21) continue;
    const align = dirs[i] != null ? Math.max(0, 1 - angDiff(dirs[i], regime.dir) / 80) : 0;
    if (align < 0.25) continue; // wind not from the Meltemi/Eric sector
    const iDate  = times[i] ? times[i].slice(0, 10) : t0Date;
    const leadDay = (t0Date && iDate)
      ? Math.round((new Date(iDate) - new Date(t0Date)) / 86400000) : 0;
    const leadDamp = MELTEMI_LEAD_DAMP[Math.min(leadDay, 3)];
    const mh = (mos && mos.hours) ? mos.hours[hour] : null;
    const mw = (mh && mh.n >= MOS_MIN_SAMPLES)
      ? mosWeight(mh.n, mos.station ? mos.station.km : null) : 0;
    const wf = 1 + (cfg.windFactor - 1) * (1 - mw) * leadDamp;
    const gf = 1 + (cfg.gustFactor - 1) * (1 - mw) * leadDamp;
    if (h.windspeed_10m[i]  != null) h.windspeed_10m[i]  = Math.round(h.windspeed_10m[i]  * wf * 100) / 100;
    if (h.windgusts_10m && h.windgusts_10m[i] != null)
                                      h.windgusts_10m[i]  = Math.round(h.windgusts_10m[i]  * gf * 100) / 100;
    if (ens) {
      for (const k of ["wind", "p10", "p90"]) {
        if (ens[k] && ens[k][i] != null) ens[k][i] = Math.round(ens[k][i] * wf * 100) / 100;
      }
      if (ens.spread && ens.spread[i] != null)
        ens.spread[i] = Math.round((ens.p90[i] - ens.p10[i]) * 100) / 100;
    }
  }
  fc.__meltemBoost = isLeft ? "Meltemi" : "Eric";
  return fc;
}

// <<live-boost>>
// Live-Station-Nowcast-Boost: hebt HEUTE den vom Modell unterschätzten Wind an
// echten Live-Stationen (z. B. Talamone) an. Nowcast-Anker für aktuelle + nächste
// Stunde(n) direkt an Live verankert (raise-only, böen-bewusst); danach Fenster-Boost
// mit multiplikativem Lift. Non-mutating: liefert eine neue Wind-Kopie.
const LIVE_BOOST_MIN_RATIO   = 1.2;          // Station muss >=20% über Modell liegen
const LIVE_BOOST_KMAX        = 2.0;          // Clamp des Boost-Faktors
const LIVE_BOOST_MIN_MODEL   = 3 / 1.94384;  // Modell-Mindestwind (m/s) für stabiles Verhältnis
const LIVE_BOOST_WIN_START   = 11;           // Thermik-Fenster (lokale Stunde)
const LIVE_BOOST_WIN_END     = 19;
const LIVE_BOOST_ACTIVE_MIN  = 11;           // nur wenn "jetzt" innerhalb der Thermik-Aktivzeit
const LIVE_BOOST_ACTIVE_MAX  = 20;
const LIVE_GUST_BLEND        = 0.5;          // Anteil der Böe im "Jetzt"-Anker (0=nur Grundwind, 1=nur Böe)
const LIVE_ANCHOR_HOURS      = 2;            // aktuelle + (N-1) Folgestunden direkt an Live verankern

// wins/gusts: 24h-Slices (m/s) des Tages. Gibt { wins, gust, k, applied, station, nowKn } zurück.
function applyLiveStationBoost(wins, gust, live, isToday) {
  const none = { wins, gust, k: 1, applied: false, station: null, nowKn: null };
  if (!isToday || !live || !live.ok || live.sensorOk === false || live.wind == null) return none;
  const nowH = live.time ? parseInt(live.time.slice(0,2),10) : new Date().getHours();
  if (!(nowH >= LIVE_BOOST_ACTIVE_MIN && nowH <= LIVE_BOOST_ACTIVE_MAX)) return none;
  const modelNow = wins[nowH];
  if (modelNow == null || modelNow < LIVE_BOOST_MIN_MODEL) return none;

  // Böen-bewusster "Jetzt"-Wind: Grundwind + Anteil Richtung jüngster Spitzenböe.
  const gustMs  = (live.gustMax != null ? live.gustMax
                 : live.gust != null ? live.gust : live.wind);
  const effLive = live.wind + LIVE_GUST_BLEND * Math.max(0, gustMs - live.wind);

  const bw = wins.slice(), bg = gust ? gust.slice() : gust;
  let applied = false;

  // (1) Direkter Nowcast-Anker für aktuelle + nächste Stunde(n) — Realität gewinnt
  //     jetzt, RAISE-ONLY (nie einen guten Forecast kappen), böen-bewusst.
  for (let h = nowH; h < nowH + LIVE_ANCHOR_HOURS && h <= 23; h++) {
    if (bw[h] != null && effLive > bw[h]) { bw[h] = Math.round(effLive * 100) / 100; applied = true; }
    if (bg && gustMs != null && (bg[h] == null || gustMs > bg[h])) bg[h] = Math.round(gustMs * 100) / 100;
  }

  // (2) Fenster-weiter multiplikativer Lift für den Rest des Thermikfensters,
  //     verankert am GRUNDWIND-Verhältnis (konservativ, keine Böen-Extrapolation).
  let k = live.wind / modelNow;
  if (k >= LIVE_BOOST_MIN_RATIO) {
    k = Math.min(k, LIVE_BOOST_KMAX);
    for (let h = LIVE_BOOST_WIN_START; h <= LIVE_BOOST_WIN_END; h++) {
      if (h >= nowH && h < nowH + LIVE_ANCHOR_HOURS) continue; // schon verankert
      if (bw[h] != null) { const v = Math.round(bw[h] * k * 100) / 100; if (v > bw[h]) { bw[h] = v; applied = true; } }
      if (bg && bg[h] != null) { const v = Math.round(bg[h] * k * 100) / 100; if (v > bg[h]) bg[h] = v; }
    }
  } else { k = 1; }

  return applied
    ? { wins: bw, gust: bg, k: Math.round(k * 100) / 100, applied: true,
        station: live.label || live.key || "Live-Station",
        nowKn: Math.round(msToKn(effLive) * 10) / 10 }
    : none;
}
// <</live-boost>>

// <<measured-correction>>
// Distanzgewichtete, RAISE-ONLY Pro-Stunde-Korrektur des Tages-Winds an der
// echten Messreihe (measured-Station). Nahe Station = starkes Gewicht, ferne =
// schwach (Proxy). Non-mutating; nur wo die Station mehr misst als das Modell.
const STATION_TRUST_AT_SPOT = 0.8;   // Blend-Gewicht bei ~0 km Entfernung
const STATION_MAX_KM        = 50;    // ab hier kein Vertrauen mehr (Gewicht 0)
function measuredWeight(km) {
  if (km == null) return STATION_TRUST_AT_SPOT;
  return Math.max(0, STATION_TRUST_AT_SPOT * (1 - Math.min(km, STATION_MAX_KM) / STATION_MAX_KM));
}
// wins/gust: 24h-Slices (m/s) des ANGEZEIGTEN Tages. measured: State-Objekt vom
// /api/station/measured-Feed. activeDateStr: 'YYYY-MM-DD' des angezeigten Tages.
function applyMeasuredStationCorrection(wins, gust, measured, activeDateStr) {
  const none = { wins, gust, applied: false, station: null, km: null, weight: 0 };
  if (!measured || !measured.ok || !measured.hourly || measured.date !== activeDateStr) return none;
  const mw = measured.hourly.wind || [], mg = measured.hourly.gust || [];
  const w = measuredWeight(measured.km);
  if (w <= 0) return none;
  const bw = wins.slice(), bg = gust ? gust.slice() : gust;
  let applied = false;
  for (let h = 0; h < bw.length; h++) {
    if (mw[h] != null && bw[h] != null && mw[h] > bw[h]) {
      bw[h] = Math.round((bw[h] + (mw[h] - bw[h]) * w) * 100) / 100; applied = true;
    }
    if (bg && mg[h] != null && bg[h] != null && mg[h] > bg[h]) {
      bg[h] = Math.round((bg[h] + (mg[h] - bg[h]) * w) * 100) / 100;
    }
  }
  return applied
    ? { wins: bw, gust: bg, applied: true, station: measured.label || measured.source || "Station",
        km: measured.km ?? null, weight: Math.round(w * 100) / 100 }
    : none;
}
// <</measured-correction>>

// <<ensemble>>
// Ensemble-Median statt Einzelmodell.
//
// Warum: an Lefkada spannen die Modelle für denselben Nachmittag 2.99–5.41 m/s
// auf (81 % Spannweite). Die App zeigte bisher icon_eu — im unteren Drittel.
// Das ist die Ursache des wiederkehrenden "Forecast zu niedrig", nicht die
// Thermik-Formel. (AROME deckt Lefkada gar nicht ab; best_match fällt dort auf
// ICON-EU 7 km zurück.)
//
// Median, nicht Mittel: ein Mittel wird vom GFS-Ausreißer hochgezogen und
// springt, sobald ein Member aus der Domain fällt. Die MOS-Bias-Korrektur lernt
// später das Residuum gegen genau diese Größe — ein bewegliches Ziel wäre nicht
// lernbar. Gewichte wären mangels Verifikationsdaten geraten und nur als
// "gelernt" etikettierte Heuristik.
//
// NUR Windgeschwindigkeit. Richtung bräuchte einen zirkulären Median (0/360-Wrap);
// seaBreeze und computeThermik hängen beide an der Richtung, ein naiver Median
// dort erzeugt Alignment-Fehler statt sie zu vermeiden. Richtung, Böen, CAPE und
// Lifted Index bleiben vom Trägermodell.
const ENS_CORE = ["ecmwf_ifs025","ecmwf_aifs025_single","icon_eu","icon_global","gfs_seamless"];
const ENS_MIN_MEMBERS  = 3;    // pro STUNDE; darunter ist ein Median nicht aussagekräftig
const ENS_LONG_RANGE   = 0.8;  // ab dieser Abdeckung gilt ein Member als durchgehend

const ensR2 = v => (v == null || !Number.isFinite(v)) ? null : Math.round(v * 100) / 100;

// best_match wird NIE aufgenommen: es aliast je nach Region auf icon_eu oder gfs
// und würde dasselbe Modell zweimal in den Median stimmen lassen.
function ensembleMembers(lat, lon) {
  const hi = pickForecastModel(lat, lon);
  return hi ? [hi, ...ENS_CORE] : ENS_CORE.slice();
}

// Open-Meteo liefert Member als `windspeed_10m_<model>`. Modelle außerhalb ihrer
// räumlichen Domain fehlen KOMPLETT — kein null-gefülltes Array, der Key
// existiert einfach nicht (verifiziert: AROME an Lefkada).
//
// Abdeckung wird hier NICHT global geprüft. Die Modelle haben sehr
// unterschiedliche Vorhersagelängen: AROME ~48 h, ICON-EU ~120 h, IFS/GFS 168 h.
// Eine globale Schwelle über das 7-Tage-Fenster würde AROME (29 %) und ICON-EU
// (71 %) rauswerfen — also ausgerechnet die hochauflösenden Modelle, die für
// Tag 1–2 am meisten wert sind. Zugelassen wird deshalb jeder Member mit
// mindestens einem verwertbaren Wert; welche Member eine konkrete Stunde tragen,
// entscheidet combineEnsemble pro Stunde.
function admitMembers(hourly, members, n) {
  const out = [];
  for (const m of members) {
    const arr = hourly?.[`windspeed_10m_${m}`];
    if (!Array.isArray(arr) || arr.length < n) continue;
    let ok = 0;
    for (let i = 0; i < n; i++) if (Number.isFinite(arr[i])) ok++;
    if (ok > 0) out.push({ model: m, arr, coverage: ok / n });
  }
  return out;
}

// Lineare Interpolation zwischen Rängen. Bei 5–6 Membern liegt p10 sonst immer
// exakt auf dem Minimum und p90 auf dem Maximum — das Streuungsband wäre dann
// nur "min bis max" und ein einzelner Ausreißer würde es allein aufspannen.
function quantile(values, q) {
  const a = values.slice().sort((x, y) => x - y);
  if (!a.length) return null;
  const pos = (a.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return lo === hi ? a[lo] : a[lo] + (a[hi] - a[lo]) * (pos - lo);
}
const median = arr => quantile(arr, 0.5);

// → {wind,p10,p90,spread,nMembers,members,membersLong,n} | null
//
// Einzelne Stunden können null sein (zu wenige Member zu DIESER Stunde). Der
// Aufrufer muss dort auf den Trägerwind zurückfallen — combineEnsemble erfindet
// keinen Wert, wo keiner gerechnet wurde.
//
// Die Member-Zusammensetzung ändert sich über den Horizont: Tag 1 trägt AROME
// mit, ab ~Tag 5 nur noch IFS/AIFS/GFS/ICON-global. Das ist gewollt und ehrlich —
// `nMembers[i]` macht es sichtbar, und die Streuung wächst dort ohnehin.
function combineEnsemble(hourly, members) {
  const n = hourly?.time?.length || 0;
  if (!n) return null;
  const adm = admitMembers(hourly, members, n);
  if (adm.length < ENS_MIN_MEMBERS) return null;
  const wind = new Array(n).fill(null), p10 = new Array(n).fill(null),
        p90  = new Array(n).fill(null), spread = new Array(n).fill(null),
        nMembers = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const v = [];
    for (const m of adm) if (Number.isFinite(m.arr[i])) v.push(m.arr[i]);
    nMembers[i] = v.length;
    if (v.length < ENS_MIN_MEMBERS) continue;
    wind[i]   = ensR2(quantile(v, 0.50));
    p10[i]    = ensR2(quantile(v, 0.10));
    p90[i]    = ensR2(quantile(v, 0.90));
    spread[i] = ensR2(p90[i] - p10[i]);
  }
  return {
    wind, p10, p90, spread, nMembers, n,
    members: adm.map(m => m.model),
    membersLong: adm.filter(m => m.coverage >= ENS_LONG_RANGE).map(m => m.model),
  };
}

// Böen kommen vom Trägermodell, der Wind vom Ensemble. Weichen beide auseinander,
// entstehen wind > gust-Lücken — und die "Böen deutlich über Wind"-Warnung
// (midG - effW > 4) feuert grundlos. Also die Böe im selben Verhältnis mitziehen,
// gedeckelt, damit ein Trägerwind nahe null den Faktor nicht explodieren lässt.
const GUST_K_MIN = 0.75, GUST_K_MAX = 1.35, GUST_CARRIER_FLOOR_MS = 1.0;
function rescaleGusts(gust, carrierWind, ensWind) {
  if (!Array.isArray(gust)) return gust;
  return gust.map((g, i) => {
    const c = carrierWind?.[i], e = ensWind?.[i];
    if (!Number.isFinite(g) || !Number.isFinite(c) || !Number.isFinite(e)) return g;
    if (c < GUST_CARRIER_FLOOR_MS) return g;
    return ensR2(g * Math.min(GUST_K_MAX, Math.max(GUST_K_MIN, e / c)));
  });
}

// Ensemble und Trägermodell müssen auf DERSELBEN Zeitachse liegen — beide Calls
// gehen getrennt raus und können unterschiedliche timezone/Startstunde liefern.
// Passt das nicht, wird das Ensemble komplett verworfen statt stundenweise
// verschoben verrechnet (Muster von mergeForecastsMax).
function ensembleGridMatches(fcHourly, ensHourly) {
  const a = fcHourly?.time, b = ensHourly?.time;
  return !!(Array.isArray(a) && Array.isArray(b) && a.length && a.length === b.length && a[0] === b[0]);
}
// <</ensemble>>

// <<thermal-correction>>
// Genau EINE Thermik-Korrektur je Stunde: entweder gelernt (MOS) oder
// modelliert (seaBreeze) oder ein Übergang — aber NIE beides addiert.
//
// Warum das arithmetisch gesperrt sein muss und nicht per Tuning: der MOS-Bias
// ist als median(obs − ensembleMedian_raw) definiert. Alles, was seaBreeze()
// modelliert, steckt da bereits drin — es wurde ja mitgemessen. Beides zu
// addieren stapelt zuverlässig +3.5 auf +3.0. Eine Konvexkombination kann per
// Konstruktion nicht über max(a,b) hinaus, egal wie die Gewichte stehen.
const MOS_MIN_SAMPLES = 8;   // Spiegelt den Serverwert; darunter zählt MOS nicht
const MOS_W_K         = 8;   // Übergabe-Dämpfung. NICHT 15 — sonst wird MOS nie wirksam
// Lead-day-Dämpfung: MOS wurde auf t+0-Daten gelernt; für t+1/t+2 schlägt der
// Bias-Charakter um. Konservative Abnahme bis 40 % bei t+3+.
const MOS_LEAD_DAMP   = [1.00, 0.75, 0.55, 0.40];
// Meltemi-Boost-Dämpfung: synoptische Meltemi-Systeme sind 48 h vorher sichtbar,
// aber das Modell trifft Stärke und Timing besser als bei t+0. Daher sanftere
// Dämpfung als MOS — aber das Modell braucht weniger "Hilfe" für t+2.
const MELTEMI_LEAD_DAMP = [1.00, 0.80, 0.62, 0.48];
const clamp01 = v => Math.max(0, Math.min(1, v));

// Zwei Dämpfungen, die sich multiplizieren, und das ist Absicht:
//   Server, n/(n+10):  schützt den WERT      — wenig Daten ⇒ Bias gegen 0
//   hier,   n/(n+8):   steuert die ÜBERGABE  — plus Distanz zur Station
// Bei n=13 und km=0 ergibt das 0.62; zusammen mit dem Server 0.57 × 0.62 ≈ 0.35.
// Wer einen der beiden Faktoren ändert, muss den anderen kennen.
function mosWeight(n, km) {
  if (!n || n < MOS_MIN_SAMPLES) return 0;
  return clamp01((n / (n + MOS_W_K)) * (measuredWeight(km) / STATION_TRUST_AT_SPOT));
}

// mos: Antwort von /api/station/mos oder null.
// leadDay: 0=heute, 1=morgen, 2=übermorgen — dämpft die LINEARE MOS-Korrektur,
// weil der gelernte Bias ein t+0-Bias ist. Neural ist je Vorlaufzeit trainiert
// und wird deshalb nicht zusätzlich gedämpft.
// dateStr 'YYYY-MM-DD' (optional): Tag der Stunde → situative Neural-Korrektur
// mos.neuralFc[dateStr][hour] (Netz × echte Prognose-Features, server-seitig
// durch ein Eval-Gate freigegeben). Gewicht nur über die Distanz zur Station.
// sb wird IMMER mitgeliefert — die UI liest dayData.sb an zwei Stellen.
function neuralFcBias(mos, dateStr, hour) {
  const day = mos && mos.neuralFc && dateStr ? mos.neuralFc[dateStr] : null;
  return day && day[hour] != null ? day[hour] : null;
}
function thermalCorrection(hour, dir, month, regime, mos, leadDay = 0, dateStr = null) {
  const sb  = seaBreeze(dir, hour, month, regime);
  const sbB = sb.active ? sb.boost : 0;
  const m   = (mos && mos.hours) ? mos.hours[hour] : null;
  const fcB = neuralFcBias(mos, dateStr, hour);
  const stationKey = mos?.station?.key ?? null;
  const stationKm  = mos?.station?.km  ?? null;
  if (fcB != null) {
    const wf = clamp01(measuredWeight(stationKm) / STATION_TRUST_AT_SPOT);
    if (wf > 0) return {
      addMs: Math.round((wf * fcB + (1 - wf) * sbB) * 100) / 100,
      source: wf >= 0.85 ? "neural_mos" : "neural_blend", subtype: "situativ",
      mosWeight: wf, n: m ? m.n : 0, sb, leadDay, stationKey, stationKm,
    };
  }
  // Neuronaler Bias je nach Vorlaufzeit (lead=0 heute, lead=24 morgen, lead=48 übermorgen)
  const neuralBias = m
    ? (leadDay >= 2 ? m.neuralBiasMs48 : leadDay >= 1 ? m.neuralBiasMs24 : m.neuralBiasMs) ?? null
    : null;
  const linearBias = (m && m.n >= MOS_MIN_SAMPLES) ? m.biasShrunkMs : null;
  const bias = neuralBias ?? linearBias;
  const leadDamp = neuralBias != null ? 1 : MOS_LEAD_DAMP[Math.min(leadDay, 3)];
  const w    = bias != null ? mosWeight(m.n, stationKm) * leadDamp : 0;
  if (w <= 0) return { addMs: sbB, source: "seabreeze", mosWeight: 0, n: m ? m.n : 0, sb, leadDay };
  const source  = neuralBias != null ? (w >= 0.85 ? "neural_mos" : "neural_blend")
                                     : (w >= 0.85 ? "mos" : "blend");
  const subtype = neuralBias != null ? "table" : "linear";
  return {
    addMs: Math.round((w * bias + (1 - w) * sbB) * 100) / 100,
    source, subtype, mosWeight: w, n: m.n, sb, leadDay, stationKey, stationKm,
  };
}
// <</thermal-correction>>

async function tryFetchForecast(lat, lon) {
  const base = {
    latitude:lat, longitude:lon,
    hourly:"temperature_2m,windspeed_10m,windgusts_10m,winddirection_10m,surface_pressure,relativehumidity_2m,cloudcover,cape,lifted_index",
    wind_speed_unit:"ms", forecast_days:7, timezone:"auto",
  };
  const fetchModel = (models) => {
    const p = new URLSearchParams(models ? { ...base, models } : base);
    return fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${p}`);
  };
  const model = pickForecastModel(lat, lon);
  if (model) {
    try {
      // Fetch the high-res model AND the global best_match in parallel, then
      // take the per-hour stronger wind. A single grid (even AROME 1.5km)
      // under-forecasts the channeled Gardasee winds; the envelope is closer
      // to reality, especially the afternoon Ora peak.
      const [arome, best] = await Promise.all([
        fetchModel(model).catch(()=>null),
        fetchModel("").catch(()=>null),
      ]);
      if (hasWindData(arome) && hasWindData(best)) {
        const merged = mergeForecastsMax(arome, best);
        merged.__model = "arome_best_max";
        return merged;
      }
      // AROME's grid ends near lon 16 — if this point is outside it (all-null
      // winds) silently fall through to whichever model has data.
      if (hasWindData(arome)) { arome.__model = model; return arome; }
      if (hasWindData(best))  { best.__model = "best_match"; return best; }
    } catch(_) { /* fall back to best_match below */ }
  }
  const fc = await fetchModel("");
  fc.__model = "best_match";
  return fc;
}

// Zweiter, schlanker Call NEBEN tryFetchForecast. Das Trägermodell bleibt
// unverändert und liefert weiterhin Richtung, Böen, CAPE, Lifted Index und
// Druck — hier wird ausschliesslich windspeed_10m je Member geholt.
//
// Gemessen bei forecast_days=7: Trägermodell 11.1 KB, dieser Call 11.6 KB,
// ein "fettes" Ensemble mit allen neun Variablen dagegen 42.3 KB. Der schlanke
// Zuschnitt macht ausserdem strukturell unmöglich, dass jemand später Böen aus
// dem Ensemble erwartet — zwei der Modelle (AIFS, IFS025) rechnen gar keine.
async function tryFetchEnsemble(lat, lon) {
  const members = ensembleMembers(lat, lon);
  const p = new URLSearchParams({
    latitude: lat, longitude: lon, hourly: "windspeed_10m",
    wind_speed_unit: "ms", forecast_days: 7, timezone: "auto",
    models: members.join(","),
  });
  const j = await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${p}`);
  return { hourly: j?.hourly, ens: combineEnsemble(j?.hourly, members) };
}

// Hängt das Ensemble ans Trägerobjekt — aber nur, wenn beide auf derselben
// Zeitachse liegen. Beide Calls gehen getrennt raus (eigenes timezone=auto,
// eigener Modellauf); bei Versatz wird das Ensemble komplett verworfen statt
// stundenweise verschoben verrechnet. Ein fehlendes Ensemble ist nie fatal —
// die App rechnet dann wie vorher mit dem Trägermodell.
function attachEnsemble(fc, res) {
  if (!fc || !res?.ens) return fc;
  if (!ensembleGridMatches(fc.hourly, res.hourly)) { fc.__ensRejected = "grid_mismatch"; return fc; }
  fc.__ens = res.ens;
  fc.__carrierModel = fc.__model;   // Quelle für Böen/CAPE/Richtung, fürs Badge
  fc.__model = "ens_median_v1";
  return fc;
}

async function tryFetchHistorical(lat, lon) {
  // Use local date to avoid UTC-vs-local day mismatch
  const now = new Date();
  const localDateStr = d => {
    const y=d.getFullYear(), mo=String(d.getMonth()+1).padStart(2,'0'), dy=String(d.getDate()).padStart(2,'0');
    return `${y}-${mo}-${dy}`;
  };
  const end = new Date(now); end.setDate(now.getDate()-1);
  const start = new Date(now); start.setDate(now.getDate()-8);
  const fmt = localDateStr;
  const params = new URLSearchParams({
    latitude:lat, longitude:lon,
    start_date:fmt(start), end_date:fmt(end),
    hourly:"windspeed_10m,temperature_2m",
    wind_speed_unit:"ms", timezone:"auto",
  });
  return fetchWithTimeout(`https://archive-api.open-meteo.com/v1/archive?${params}`, 8000);
}

// ── Thermik ───────────────────────────────────────────────────────────────────
// Smallest angle between two compass bearings (0–180°).
function angDiff(a, b){ let d=Math.abs(a-b)%360; return d>180?360-d:d; }

function computeThermik(h, idx, regime) {
  const cape=(h.cape?.[idx]??0), li=(h.lifted_index?.[idx]??0), temp=(h.temperature_2m?.[idx]??20);
  const cloud=(h.cloudcover?.[idx]??50), humid=(h.relativehumidity_2m?.[idx]??60);
  const hour = h.time?.[idx] ? parseInt(h.time[idx].slice(11,13),10) : 12;
  const solar = Math.max(0, Math.sin(Math.PI*(hour-6)/12));
  const capePts = Math.min(40,(cape/3000)*40);
  const liPts = li<0 ? Math.min(30,Math.abs(li)*5) : li>2 ? -10 : 0;
  const tempPts = Math.max(0,(temp-20)*1.5);
  const cloudF = 1-(cloud/100)*0.6;
  const humidF = Math.max(0.4,1-((humid-40)/120));
  // Thermal lake/valley breeze (Ora etc.): a sun-driven wind that does NOT
  // register in CAPE/lifted-index. When the afternoon wind aligns with the
  // spot's thermal regime, credit it so a pumping Ora day no longer reads
  // "Kaum Thermik".
  let breezePts = 0;
  if(regime && hour>=11 && hour<=18){
    const dir=h.winddirection_10m?.[idx];
    if(dir!=null) breezePts = Math.max(0,1-angDiff(dir,regime.dir)/60)*solar*25;
  }
  return Math.round(Math.max(0,Math.min(100,(capePts+liPts+tempPts)*solar*cloudF*humidF+breezePts)));
}

function classifyThermik(max) {
  if(max<10) return{icon:"",labelKey:"th_none",descKey:"th_none_desc",color:C.go};
  if(max<30) return{icon:"",labelKey:"th_light",descKey:"th_light_desc",color:C.caution};
  if(max<60) return{icon:"",labelKey:"th_moderate",descKey:"th_moderate_desc",color:C.caution};
  return{icon:"",labelKey:"th_strong",descKey:"th_strong_desc",color:C.stop};
}
// Resolve translated label/desc from classifyThermik result
function thermikLabel(info) { return t(info.labelKey); }
function thermikDesc(info) { return t(info.descKey); }

function seaBreeze(windDir, hour, month, regime) {
  if(hour<10||hour>19) return{active:false,boost:0,align:0};
  // Align against the spot's thermal-breeze direction (Garda Ora ~195°, coastal
  // sea breeze 250°), wrap-around safe so e.g. 198° still matches a 195° target.
  const target = regime?.dir ?? 250;
  const align=Math.max(0,1-angDiff(windDir,target)/80);
  const season=[0,.4,.5,.7,.9,1,1,1,.8,.6,.4,.2,.3][month]??0.5;
  const hf=Math.sin(Math.PI*(hour-10)/9);
  const boost=align*season*hf*3.5;
  return{active:align>0.25,boost:Math.round(boost*10)/10,align};
}

// <<wing-scoring>>
// ── FoilScore — Aliase auf WF (wf-scoring.js ist die kanonische Quelle) ───────
// var statt const: der wing-scoring.test.mjs-Sandbox liest diese via vm-Context,
// und vm-Sandbox exportiert nur var-Deklarationen an den Context, keine const.
var calcWindow         = WF.calcWindow;
var WING_BRANDS        = WF.WING_BRANDS;
var DEFAULT_WING_BRAND = WF.DEFAULT_WING_BRAND;
var TABLE_BLEND        = WF.TABLE_BLEND;
var FEEDBACK_BLEND     = WF.FEEDBACK_BLEND;
var FEEDBACK_MIN_SAMPLES = WF.FEEDBACK_MIN_SAMPLES;
var wingTableWindow    = WF.wingTableWindow;
var wingWindow         = WF.wingWindow;
var rangeToWindow      = WF.rangeToWindow;
var blendWindows       = WF.blendWindows;
var scoreHour          = WF.scoreHour;
var riderQuiver        = WF.riderQuiver;
var bestWingForWind    = WF.bestWingForWind;
var scorerFor          = WF.scorerFor;
var carries            = WF.carries;
var sessionWings       = WF.sessionWings;
var hourlyWings        = WF.hourlyWings;
var dominantWing       = WF.dominantWing;
var wingAdvice         = WF.wingAdvice;
var scoreDay    = (winds, win, start=0) => WF.scoreDay(winds, win, { start });
var bestSession = (winds, win, start=0) => WF.bestSession(winds, win, { start });
// <</wing-scoring>>

// localStorage helpers (safe — no crash if storage unavailable, e.g. in preview)
function loadStored(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch(e) { return fallback; }
}
function saveStored(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; }
  catch(e) { return false; }
}
// Persist a setting to localStorage AND the per-user server store. iOS Safari
// drops localStorage (Private Browsing / "Block All Cookies" / ITP), so the
// server copy is the durable one; the local write is just an offline cache.
// Fire-and-forget — the UI already updated from React state.
function savePref(key, val) {
  saveStored(key, val);
  fetch(`/api/prefs/${key}`, {
    method: "PUT", credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value: val }),
  }).catch(()=>{});
}

// ── Real station vs model: confidence scoring v2.2.0 ─────────────────────────
const PROXY_BASE = "/api/station";

async function fetchStationCurrent(lat, lon) {
  try {
    const r = await fetch(`${PROXY_BASE}/current?lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(7000) });
    if(!r.ok) throw new Error(`Proxy ${r.status}`);
    return r.json();
  } catch(e) { return { ok:false, error:e.message }; }
}
async function fetchStationHistory(lat, lon, days=7) {
  try {
    const r = await fetch(`${PROXY_BASE}/history?lat=${lat}&lon=${lon}&days=${days}`, { signal: AbortSignal.timeout(12000) });
    if(!r.ok) throw new Error(`Proxy ${r.status}`);
    return r.json();
  } catch(e) { return { ok:false, error:e.message }; }
}
// Station-vs-model wind bias over an overlapping window (Meteostat history vs
// Open-Meteo archive, both m/s). Replaces the Weatherbit history that the plan
// never returned. First (uncached) call downloads a bulk file → generous timeout.
async function fetchStationBias(lat, lon) {
  try {
    const r = await fetch(`${PROXY_BASE}/bias?lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(20000) });
    if(!r.ok) throw new Error(`Proxy ${r.status}`);
    return r.json();
  } catch(e) { return { ok:false, error:e.message }; }
}
// Gelernte Stunden-Bias-Korrektur (MOS): wie weit der Ensemble-Median an dieser
// Station je LOKALER Stunde systematisch neben der Beobachtung liegt.
// Nicht zu verwechseln mit fetchStationBias() darüber — das ist ein EINZELNER
// Mittelwert-Bias einer Meteostat-Station gegen das Archiv und speist nur den
// Konfidenz-Score. Das hier ist vorzeichenbehaftet, stundenaufgelöst und wird auf
// den Wind angewendet. Antwortet rauschfrei mit ok:false, wo es keine Station
// oder noch keine gelernten Daten gibt.
async function fetchStationMos(lat, lon) {
  try {
    const r = await fetch(`${PROXY_BASE}/mos?lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(8000) });
    if(!r.ok) throw new Error(`Proxy ${r.status}`);
    return r.json();
  } catch(e) { return { ok:false, error:e.message }; }
}

function computeConfidence({ stationCurrent, modelCurrentWind, modelCurrentDir, stationHistMeanWind, modelHistMeanWind, ensSpreadMs }) {
  const parts=[], notes=[];
  if(stationCurrent && stationCurrent.ok && modelCurrentWind!=null && stationCurrent.wind!=null){
    const errMs=Math.abs(stationCurrent.wind-modelCurrentWind);
    parts.push({w:0.45,v:Math.max(0,100-(errMs/6)*100)});
    notes.push(`Wind-Δ aktuell ${errMs.toFixed(1)} m/s`);
  }
  if(stationCurrent && stationCurrent.ok && modelCurrentDir!=null && stationCurrent.dir!=null){
    let dd=Math.abs(stationCurrent.dir-modelCurrentDir)%360; if(dd>180) dd=360-dd;
    parts.push({w:0.20,v:Math.max(0,100-(dd/90)*100)});
    notes.push(`Richtungs-Δ ${Math.round(dd)}°`);
  }
  if(stationHistMeanWind!=null && modelHistMeanWind!=null){
    const bias=Math.abs(stationHistMeanWind-modelHistMeanWind);
    parts.push({w:0.35,v:Math.max(0,100-(bias/4)*100)});
    notes.push(`Hist. Bias ${bias.toFixed(1)} m/s`);
  }
  // ACHTUNG, kein Tippfehler: w:1 gegenüber 0.45/0.20/0.35 (Summe 1.0) ist Absicht.
  // Der Part verdoppelt die Gewichtssumme und halbiert damit das Gewicht ALLER
  // Stations-Parts — die Modell-Streuung soll den Score kräftig Richtung 50 ziehen,
  // wenn die Modelle sich uneinig sind. Nicht "korrigieren".
  if(ensSpreadMs!=null){
    parts.push({w:1,v:Math.max(0,100-(ensSpreadMs/4)*100)});
    notes.push(`Modell-Streuung ${ensSpreadMs.toFixed(1)} m/s`);
  }
  if(!parts.length) return { confidence:null, notes:[t('no_station_compare')] };
  const wsum=parts.reduce((a,p)=>a+p.w,0);
  return { confidence: Math.round(parts.reduce((a,p)=>a+p.v*p.w,0)/wsum), notes };
}

function applyConfidence(rawScore, confidence) {
  if(confidence==null) return { score:rawScore, adjusted:false, confidence:null };
  const pull=(1-confidence/100)*0.4;
  return { score:Math.round(rawScore*(1-pull)+50*pull), adjusted:confidence<80, confidence };
}

function classifyConfidence(c) {
  if(c==null) return { labelKey:"conf_none", color:C.muted, icon:"○" };
  if(c>=80)   return { labelKey:"conf_high", color:C.go, icon:"●" };
  if(c>=55)   return { labelKey:"conf_mid", color:C.caution, icon:"◐" };
  return { labelKey:"conf_low", color:C.stop, icon:"◔" };
}
function confidenceLabel(info) { return t(info.labelKey); }

// ── Chart helpers ─────────────────────────────────────────────────────────────
const TT = {
  contentStyle:{background:C.panel,border:`1px solid ${C.border}`,borderRadius:4,fontSize:11,fontFamily:"monospace",color:C.text},
  labelStyle:{color:C.muted}, itemStyle:{color:C.text},
};
const ax = { tick:{fill:C.muted,fontSize:10,fontFamily:"monospace"}, axisLine:{stroke:C.border}, tickLine:false };
const gr = { stroke:C.gridStroke };

// Arrow glyph for the wind-direction chart: a small shaft+head pointing in the
// direction the wind BLOWS TO. Meteo `dir` = where it comes FROM, so +180; SVG
// 0° points right, so −90 to make 0° point up (North).
const DirArrow = (props) => {
  const { cx, cy, payload } = props;
  if(cx==null || cy==null || payload?.dir==null) return null;
  const rot = payload.dir + 180 - 90;
  return (
    <g transform={`translate(${cx},${cy}) rotate(${rot})`}>
      <path d="M-7,0 L5,0 M5,0 L0,-4 M5,0 L0,4" stroke={C.caution} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
};

// ── Auth Gate ─────────────────────────────────────────────────────────────────
// Calls Better Auth REST endpoints directly — no client bundle needed in page.
// Auth palette derived from the main app theme (C) so login/registration
// matches the dashboard look instead of the old standalone teal scheme.
const CA={deep:C.panel,panel:C.surface,p2:C.bg,foam:C.text,
  haze:C.muted,lift:C.signal,coral:C.stop,line:C.border2};

// Switch palette in place. Rewrites C plus every style object derived from it
// (chart tooltip/axes/grid + auth palette), so a re-render re-themes everything.
function applyTheme(name){
  Object.assign(C, THEMES[name] || THEMES.dark);
  Object.assign(TT.contentStyle, { background:C.panel, border:`1px solid ${C.border}`, color:C.text });
  Object.assign(TT.labelStyle, { color:C.muted });
  Object.assign(TT.itemStyle, { color:C.text });
  Object.assign(ax.tick, { fill:C.muted });
  Object.assign(ax.axisLine, { stroke:C.border });
  gr.stroke = C.gridStroke;
  Object.assign(CA, { deep:C.panel, panel:C.surface, p2:C.bg, foam:C.text,
    haze:C.muted, lift:C.signal, coral:C.stop, line:C.border2 });
}

// ── History View (nur für Maik + Tom) ────────────────────────────────────────
const HISTORY_EMAILS = ['booehmemaik@gmail.com', 'genrich@live.de'];

const HISTORY_SPOTS = [
  { label: 'LefkadaNW',     key: 'LGPZ',     boost: 2.0 },
  { label: 'Vasiliki',      key: 'LGPZ',     boost: 1.7 },
  { label: 'SurfParkBouka', key: 'LGKL',     boost: 1.0 },
  { label: 'Talamone',      key: 'talamone', boost: 1.0 },
];

function HistoryView({ onClose }) {
  const [data, setData]       = useState(null);
  const [busy, setBusy]       = useState(true);
  const [err,  setErr]        = useState('');
  const [spotIdx, setSpotIdx] = useState(0);
  const curSpot = HISTORY_SPOTS[spotIdx];

  useEffect(() => {
    setBusy(true);
    fetch('/api/station/obs-history?days=5', { credentials: 'include' })
      .then(r => r.json())
      .then(d => { setData(d); setBusy(false); })
      .catch(() => { setErr(t('hist_err')); setBusy(false); });
  }, []);

  const HBG  = '#0d1117';
  const LINE = '#1e2a38';
  const MUTED= '#6b7f96';
  const FOAM = '#e0ecf8';
  const ACT  = '#38bdf8';
  const OBS  = '#34d399';
  const MOD  = '#fb923c';
  const BIAS_P = '#38bdf8';
  const BIAS_N = '#f87171';

  const stObs  = data ? data.obs.filter(r=>r.station_key===curSpot.key) : [];
  const stMos  = data ? data.mos.filter(r=>r.station_key===curSpot.key) : [];
  const stMl   = data ? data.ml.filter(r=>r.station_key===curSpot.key)  : [];

  const boost = curSpot.boost ?? 1.0;
  const ms2kn = ms => ms != null ? Math.round(ms * boost * 1.94384 * 10) / 10 : null;

  // Chart 1: Windverlauf letzte 5 Tage — Obs + Forecast (aus ml_samples lead=0)
  const mlByTs = Object.fromEntries(stMl.map(r => [r.ts, r.fc_wind_ms]));
  const obsData = stObs.map(r => ({
    t:   new Date(r.ts).getTime(),
    lbl: new Date(r.ts).toLocaleDateString('de-DE',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}),
    obs: ms2kn(r.wind_ms),
    fc:  ms2kn(mlByTs[r.ts] ?? null),
  }));

  // Chart 2: Obs vs. Modell (MOS-Profil: obs_median vs pred_median pro Stunde)
  const mosData = stMos.map(r => ({
    h:    r.hour_local,
    obs:  ms2kn(r.obs_median_ms),
    pred: ms2kn(r.pred_median_ms),
    n:    r.n_samples,
  }));

  // Chart 3: MOS-Bias pro Stunde — Bias auch boosten, zeigt spot-spezifische Abweichung
  const biasData = stMos.map(r => ({
    h:    r.hour_local,
    bias: r.bias_shrunk_ms != null ? Math.round(r.bias_shrunk_ms * boost * 1.94384 * 100) / 100 : 0,
    mad:  r.bias_ms        != null ? Math.round(r.bias_ms        * boost * 1.94384 * 100) / 100 : 0,
  }));

  const gr = { stroke: LINE };
  const tt = { contentStyle: { background: '#1a2332', border: `1px solid ${LINE}`, fontSize: 12 }, labelStyle: { color: FOAM } };


  const tick = { fill: MUTED, fontSize: 11 };
  const chartH = 200;

  return (
    <div style={{ position:'fixed', inset:0, background:HBG, overflowY:'auto', zIndex:200, fontFamily:'system-ui,sans-serif' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 20px', paddingTop:'calc(12px + env(safe-area-inset-top))',
          background:'#0b0f17', borderBottom:`1px solid ${LINE}`, position:'sticky', top:0, zIndex:10 }}>
        <span style={{ fontSize:14, fontWeight:700, color:FOAM, letterSpacing:'.05em' }}>{t('hist_title')}</span>
        <div style={{ display:'flex', gap:6, marginLeft:8 }}>
          {HISTORY_SPOTS.map((sp, i) => (
            <button key={sp.label} onClick={()=>setSpotIdx(i)}
              style={{ padding:'3px 10px', borderRadius:6, border:`1px solid ${i===spotIdx?ACT:LINE}`,
                background: i===spotIdx?ACT:'transparent', color: i===spotIdx?'#000':MUTED,
                fontSize:12, cursor:'pointer', fontWeight: i===spotIdx?700:400 }}>
              {sp.label}
            </button>
          ))}
        </div>
        <button onClick={onClose} style={{ marginLeft:'auto', padding:'4px 14px',
            borderRadius:6, border:`1px solid ${LINE}`, background:'transparent',
            color:MUTED, fontSize:13, cursor:'pointer' }}>{t('hist_close')}</button>
      </div>

      {busy && <p style={{ color:MUTED, textAlign:'center', marginTop:60 }}>{t('hist_busy')}</p>}
      {err  && <p style={{ color:'#f87171', textAlign:'center', marginTop:60 }}>{err}</p>}

      {data && !busy && (
        <div style={{ padding:'24px 20px', maxWidth:1200, margin:'0 auto' }}>

          {/* Chart 1: Windverlauf */}
          <div style={{ marginBottom:32 }}>
            <h3 style={{ color:FOAM, fontSize:14, fontWeight:600, margin:'0 0 12px' }}>
              {t('hist_obs_title',{days:data.days})}
              <span style={{ color:MUTED, fontWeight:400, fontSize:12, marginLeft:8 }}>{t('hist_obs_pts',{n:stObs.length})}</span>
            </h3>
            {stObs.length === 0
              ? <p style={{color:MUTED,fontSize:13}}>{t('hist_obs_none')}</p>
              : (
              <ResponsiveContainer width="100%" height={chartH}>
                <LineChart data={obsData} margin={{top:4,right:8,bottom:4,left:0}}>
                  <CartesianGrid {...gr} strokeDasharray="3 3" />
                  <XAxis dataKey="lbl" tick={{...tick,fontSize:9}} interval={Math.floor(obsData.length/8)} angle={-30} textAnchor="end" height={40}/>
                  <YAxis tick={tick} unit=" kn" width={52} domain={['auto','auto']}/>
                  <Tooltip {...tt} formatter={(v,n)=>[v!=null?v+' kn':'–', n==='obs'?t('hist_obs_legend_obs'):t('hist_obs_legend_fc')]}/>
                  <Legend wrapperStyle={{fontSize:12,color:MUTED}}/>
                  <Line type="monotone" dataKey="obs" stroke={OBS} dot={false} strokeWidth={1.5} name="obs" connectNulls={false}/>
                  <Line type="monotone" dataKey="fc"  stroke={MOD} dot={false} strokeWidth={1.5} name="fc"  connectNulls={false} strokeDasharray="4 3"/>
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Chart 2: Obs vs. Modell (MOS-Stundenprofil) */}
          <div style={{ marginBottom:32 }}>
            <h3 style={{ color:FOAM, fontSize:14, fontWeight:600, margin:'0 0 12px' }}>
              {t('hist_mos_title')}
              {stMos[0] && <span style={{ color:MUTED, fontWeight:400, fontSize:12, marginLeft:8 }}>
                {t('hist_mos_samples',{n:stMos[0].n})}
              </span>}
            </h3>
            {stMos.length === 0
              ? <p style={{color:MUTED,fontSize:13}}>{t('hist_mos_none',{n:stObs.length})}</p>
              : (
              <ResponsiveContainer width="100%" height={chartH}>
                <LineChart data={mosData} margin={{top:4,right:8,bottom:4,left:0}}>
                  <CartesianGrid {...gr} strokeDasharray="3 3" />
                  <XAxis dataKey="h" tick={tick} tickFormatter={h=>`${h}:00`}/>
                  <YAxis tick={tick} unit=" kn" width={52} domain={['auto','auto']}/>
                  <Tooltip {...tt} labelFormatter={h=>`${h}:00`}
                    formatter={(v,n)=>[v!=null?v+' kn':'–', n==='obs'?t('hist_mos_legend_obs'):t('hist_mos_legend_pred')]}/>
                  <Legend wrapperStyle={{fontSize:12,color:MUTED}}/>
                  <Line type="monotone" dataKey="obs"  stroke={OBS} dot={false} strokeWidth={2} name="obs"/>
                  <Line type="monotone" dataKey="pred" stroke={MOD} dot={false} strokeWidth={2} name="pred" strokeDasharray="5 3"/>
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Chart 3: MOS-Bias (angewendete Korrektur) */}
          <div style={{ marginBottom:32 }}>
            <h3 style={{ color:FOAM, fontSize:14, fontWeight:600, margin:'0 0 12px' }}>
              {t('hist_bias_title')}
              <span style={{ color:MUTED, fontWeight:400, fontSize:12, marginLeft:8 }}>
                {t('hist_bias_sub')}
              </span>
            </h3>
            {biasData.length === 0
              ? <p style={{color:MUTED,fontSize:13}}>{t('hist_bias_none')}</p>
              : (
              <ResponsiveContainer width="100%" height={chartH}>
                <BarChart data={biasData} margin={{top:4,right:8,bottom:4,left:0}}>
                  <CartesianGrid {...gr} strokeDasharray="3 3" />
                  <XAxis dataKey="h" tick={tick} tickFormatter={h=>`${h}:00`}/>
                  <YAxis tick={tick} unit=" kn" width={52} domain={['auto','auto']}/>
                  <ReferenceLine y={0} stroke={LINE} strokeWidth={1}/>
                  <Tooltip {...tt} labelFormatter={h=>`${h}:00`}
                    formatter={(v,n)=>[v!=null?v+' kn':'–', n==='bias'?t('hist_bias_legend_bias'):t('hist_bias_legend_raw')]}/>
                  <Bar dataKey="bias" name="bias" radius={[3,3,0,0]}>
                    {biasData.map((d,i)=>(
                      <Cell key={i} fill={d.bias >= 0 ? BIAS_P : BIAS_N}/>
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* ML-Samples Info */}
          <div style={{ padding:'12px 16px', background:'#0b0f17', borderRadius:8, border:`1px solid ${LINE}` }}>
            <span style={{ fontSize:12, color:MUTED }}>
              {t('hist_ml_pairs',{n:stMl.length})}
              {stMl.length < 60 && <span style={{color:'#fbbf24', marginLeft:8}}>
                {t('hist_ml_missing',{n:60-stMl.length})}
              </span>}
              {stMl.length >= 60 && <span style={{color:OBS, marginLeft:8}}>{t('hist_ml_ok')}</span>}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

const AuthCtx = React.createContext(null);

function AuthGate({children}){
  const [sess,setSess]=useState(null); // null=loading, false=anon, obj=authed
  const [histOpen,setHistOpen]=useState(false);
  const [mode,setMode]=useState('signin');
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [pw,setPw]=useState('');
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState('');
  const [linkExpired]=useState(()=>new URLSearchParams(window.location.search).get('error')==='INVALID_TOKEN');
  const [resetOpen,setResetOpen]=useState(linkExpired);
  const [resetEmail,setResetEmail]=useState('');
  const [resetBusy,setResetBusy]=useState(false);
  const [resetMsg,setResetMsg]=useState(linkExpired?'expired':''); // '' | 'ok' | 'err' | 'expired'
  const [resetToken,setResetToken]=useState(()=>new URLSearchParams(window.location.search).get('token')||'');
  const [newPw,setNewPw]=useState('');
  const [newPw2,setNewPw2]=useState('');
  const [newPwErr,setNewPwErr]=useState('');
  const [newPwBusy,setNewPwBusy]=useState(false);
  const [pwChanged,setPwChanged]=useState(false);
  // Own theme state so the login screen and the authenticated header bar
  // both re-render when the palette switches.
  const [agTheme,setAgTheme]=useState(()=>loadStored('wf_theme','dark'));

  // Keep in sync when App (a child) changes the theme via localStorage.
  useEffect(()=>{
    function onStorage(e){
      if(e.key==='wf_theme'&&e.newValue){
        const val=JSON.parse(e.newValue);
        setAgTheme(val==='light'?'light':'dark');
      }
    }
    window.addEventListener('storage',onStorage);
    return()=>window.removeEventListener('storage',onStorage);
  },[]);

  // Apply the palette synchronously so all CA.* reads below reflect the
  // current theme — same pattern App uses.
  applyTheme(agTheme==='light'?'light':'dark');

  function toggleAuthTheme(){
    const next=agTheme==='light'?'dark':'light';
    setAgTheme(next);
    saveStored('wf_theme',next);
  }

  useEffect(()=>{
    fetch('/api/auth/get-session',{credentials:'include'})
      .then(r=>r.json()).then(d=>setSess(d&&d.user?d:false)).catch(()=>setSess(false));
  },[]);

  useEffect(()=>{
    const url=new URL(window.location.href);
    const hasToken=url.searchParams.has('token');
    const hasError=url.searchParams.get('error')==='INVALID_TOKEN';
    if(!hasToken&&!hasError)return;
    if(hasToken)url.searchParams.delete('token');
    if(hasError)url.searchParams.delete('error');
    window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  },[]);

  async function submit(){
    setErr('');setPwChanged(false);setBusy(true);
    try{
      const url=mode==='signup'?'/api/auth/sign-up/email':'/api/auth/sign-in/email';
      const body=mode==='signup'?{name,email,password:pw}:{email,password:pw};
      const r=await fetch(url,{method:'POST',credentials:'include',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const d=await r.json();
      if(!r.ok)setErr(d.message||d.error||t('auth_fail'));
      else setSess(d);
    }catch{setErr(t('auth_server_err'));}
    finally{setBusy(false);}
  }

  async function doSignOut(){
    await fetch('/api/auth/sign-out',{method:'POST',credentials:'include'});
    setSess(false);setEmail('');setPw('');setErr('');
  }

  async function requestReset(){
    setResetBusy(true);setResetMsg('');
    try{
      const r=await fetch('/api/auth/request-password-reset',{method:'POST',
        credentials:'include',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:resetEmail,redirectTo:'/'})});
      setResetMsg(r.ok?'ok':'err');
    }catch{setResetMsg('err');}
    finally{setResetBusy(false);}
  }

  function closeNewPw(){
    setResetToken('');setNewPw('');setNewPw2('');setNewPwErr('');
  }

  async function submitNewPw(e){
    e.preventDefault();
    if(newPw.length<10){setNewPwErr(t('auth_pw_new_short'));return;}
    if(newPw!==newPw2){setNewPwErr(t('auth_pw_new_mismatch'));return;}
    setNewPwErr('');setNewPwBusy(true);
    try{
      const r=await fetch('/api/auth/reset-password',{method:'POST',
        credentials:'include',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({newPassword:newPw,token:resetToken})});
      const d=r.ok?null:await r.json().catch(()=>null);
      if(!r.ok&&d?.code!=='INVALID_TOKEN'){setNewPwErr(t('auth_pw_new_fail'));return;}
      if(sess)await doSignOut().catch(()=>setSess(false));
      closeNewPw();setMode('signin');setErr('');
      setPwChanged(r.ok);setResetOpen(!r.ok);setResetMsg(r.ok?'':'expired');
    }catch{setNewPwErr(t('auth_server_err'));}
    finally{setNewPwBusy(false);}
  }

  const INP={width:'100%',boxSizing:'border-box',background:CA.p2,color:CA.foam,
    border:`1px solid ${CA.line}`,borderRadius:10,padding:'11px 12px',fontSize:16};

  // Box-shadow intensity differs by theme: strong on dark, subtle on light.
  const cardShadow=agTheme==='light'
    ?'0 8px 32px -8px rgba(0,0,0,.18)'
    :'0 30px 70px -30px rgba(0,0,0,.75)';

  if(resetToken)return(
    <div style={{minHeight:'100dvh',display:'grid',placeItems:'center',boxSizing:'border-box',
        background:C.bg,padding:'max(20px, env(safe-area-inset-top)) 20px max(20px, env(safe-area-inset-bottom))'}}>
      <form onSubmit={submitNewPw} noValidate style={{width:'100%',maxWidth:380,background:CA.deep,
          border:`1px solid ${CA.line}`,borderRadius:18,padding:26,
          boxShadow:cardShadow}}>
        <div style={{fontSize:13,letterSpacing:'.05em',color:CA.lift,fontWeight:600,marginBottom:6}}>WindFoil</div>
        <h1 style={{fontSize:21,fontWeight:600,color:CA.foam,margin:'0 0 20px'}}>{t('auth_pw_new_title')}</h1>
        {newPwErr&&<p role="alert" style={{color:CA.coral,fontSize:13,margin:'0 0 12px'}}>{newPwErr}</p>}
        {[
          ['wf-new-pw','auth_pw_new_label',newPw,setNewPw],
          ['wf-new-pw2','auth_pw_new_repeat',newPw2,setNewPw2],
        ].map(([id,label,value,setValue])=>(
          <div key={id} style={{marginBottom:12}}>
            <label htmlFor={id} style={{display:'block',fontSize:12,color:CA.haze,marginBottom:6}}>{t(label)}</label>
            <input id={id} style={INP} type="password" autoComplete="new-password"
              value={value} onChange={e=>setValue(e.target.value)}/>
          </div>
        ))}
        <button type="submit" disabled={newPwBusy||sess===null}
          style={{width:'100%',padding:13,border:'none',borderRadius:11,cursor:'pointer',marginTop:8,
            background:CA.lift,color:'#fff',fontWeight:700,fontSize:14,
            opacity:(newPwBusy||sess===null)?0.5:1}}>
          {newPwBusy?t('auth_btn_loading'):t('auth_pw_new_btn')}
        </button>
        <button type="button" onClick={closeNewPw} disabled={newPwBusy}
          style={{width:'100%',padding:'10px 0',marginTop:8,border:`1px solid ${CA.line}`,borderRadius:11,
            cursor:'pointer',background:'transparent',color:CA.haze,fontSize:13}}>
          {t('auth_pw_reset_cancel')}
        </button>
      </form>
    </div>
  );

  if(sess===null)return(
    <div style={{minHeight:'100vh',display:'grid',placeItems:'center',background:CA.deep}}>
      <p style={{color:CA.haze,fontFamily:'monospace'}}>{t('sess_checking')}</p>
    </div>
  );

  if(!sess)return(
    <div style={{minHeight:'100dvh',display:'grid',placeItems:'center',boxSizing:'border-box',
        background:C.bg,padding:'max(20px, env(safe-area-inset-top)) 20px max(20px, env(safe-area-inset-bottom))'}}>
      <div style={{width:'100%',maxWidth:380,background:CA.deep,
          border:`1px solid ${CA.line}`,borderRadius:18,padding:26,
          boxShadow:cardShadow}}>
        {/* Header row: branding + theme toggle */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:6}}>
          <div style={{fontSize:13,letterSpacing:'.05em',
            color:CA.lift,fontWeight:600}}>WindFoil</div>
          <button onClick={toggleAuthTheme}
            title={agTheme==='light'?'Dark Mode':'Light Mode'}
            style={{background:'transparent',border:`1px solid ${C.border2}`,color:C.muted,
              borderRadius:8,padding:'5px 12px',fontSize:13,
              cursor:'pointer',lineHeight:1.2}}>
            {agTheme==='light'?'☾':'☀'}
          </button>
        </div>
        <h1 style={{fontSize:21,fontWeight:600,color:CA.foam,margin:'0 0 4px'}}>
          {mode==='signup'?t('auth_title_signup'):t('auth_title_signin')}</h1>
        <p style={{fontSize:13,color:CA.haze,margin:'0 0 20px'}}>
          {mode==='signup'?t('auth_sub_signup'):t('auth_sub_signin')}</p>
        <div style={{display:'flex',gap:6,background:CA.p2,padding:4,borderRadius:11,marginBottom:18}}>
          {['signin','signup'].map(m=>(
            <button key={m} onClick={()=>{setMode(m);setErr('');setResetOpen(false);setResetMsg('');setPwChanged(false);}}
              style={{flex:1,padding:9,border:'none',borderRadius:8,cursor:'pointer',
                background:mode===m?CA.panel:'transparent',
                color:mode===m?CA.foam:CA.haze,fontWeight:600,fontSize:13}}>
              {m==='signin'?t('auth_tab_signin'):t('auth_tab_signup')}
            </button>
          ))}
        </div>
        {pwChanged&&(
          <p role="status" style={{fontSize:13,color:CA.foam,margin:'0 0 12px',
              background:`${C.go}22`,border:`1px solid ${C.go}44`,
              borderRadius:8,padding:'8px 10px'}}>
            {t('auth_pw_new_ok')}
          </p>
        )}
        {err&&<p style={{color:CA.coral,fontSize:13,margin:'0 0 12px'}}>{err}</p>}
        {mode==='signup'&&(
          <div style={{marginBottom:12}}>
            <label style={{display:'block',fontSize:12,color:CA.haze,marginBottom:6}}>{t('auth_name_label')}</label>
            <input style={INP} value={name} onChange={e=>setName(e.target.value)}
              autoComplete="name" placeholder={t('auth_name_placeholder')}/>
          </div>
        )}
        <div style={{marginBottom:12}}>
          <label style={{display:'block',fontSize:12,color:CA.haze,marginBottom:6}}>{t('auth_email_label')}</label>
          <input style={INP} type="email" value={email} onChange={e=>setEmail(e.target.value)}
            autoComplete="email" placeholder="mail@example.com"/>
        </div>
        <div style={{marginBottom:mode==='signin'&&!resetOpen?8:20}}>
          <label style={{display:'block',fontSize:12,color:CA.haze,marginBottom:6}}>
            {t('auth_pw_label')}</label>
          <input style={INP} type="password" value={pw} onChange={e=>setPw(e.target.value)}
            autoComplete={mode==='signup'?'new-password':'current-password'}
            onKeyDown={e=>e.key==='Enter'&&submit()}/>
        </div>
        {mode==='signin'&&!resetOpen&&(
          <div style={{textAlign:'right',marginBottom:16}}>
            <button onClick={()=>{setResetOpen(true);setResetEmail(email);setResetMsg('');}}
              style={{background:'none',border:'none',padding:0,cursor:'pointer',
                color:CA.lift,fontSize:13,textDecoration:'underline',textUnderlineOffset:3}}>
              {t('auth_pw_forgot')}
            </button>
          </div>
        )}
        {mode==='signin'&&resetOpen&&(
          <div style={{background:CA.p2,border:`1px solid ${CA.line}`,borderRadius:12,
              padding:'14px 14px 16px',marginBottom:16}}>
            <label style={{display:'block',fontSize:12,color:CA.haze,marginBottom:6}}>
              {t('auth_pw_reset_email_label')}
            </label>
            <input style={{...INP,marginBottom:10}} type="email" value={resetEmail}
              onChange={e=>{setResetEmail(e.target.value);setResetMsg('');}}
              placeholder="mail@example.com"
              onKeyDown={e=>e.key==='Enter'&&!resetBusy&&requestReset()}/>
            {resetMsg==='ok'&&(
              <p style={{fontSize:13,color:CA.foam,margin:'0 0 10px',
                  background:`${C.go}22`,border:`1px solid ${C.go}44`,
                  borderRadius:8,padding:'8px 10px'}}>
                {t('auth_pw_reset_ok')}
              </p>
            )}
            {resetMsg==='expired'&&(
              <p role="alert" style={{fontSize:13,color:CA.coral,margin:'0 0 10px'}}>{t('auth_pw_link_expired')}</p>
            )}
            {resetMsg==='err'&&(
              <p style={{fontSize:13,color:CA.coral,margin:'0 0 10px'}}>{t('auth_pw_reset_err')}</p>
            )}
            <div style={{display:'flex',gap:8}}>
              <button onClick={requestReset} disabled={resetBusy||!resetEmail}
                style={{flex:1,padding:'10px 0',border:'none',borderRadius:9,cursor:'pointer',
                  background:CA.lift,color:'#fff',fontWeight:700,fontSize:13,
                  opacity:(resetBusy||!resetEmail)?0.5:1}}>
                {resetBusy?t('auth_btn_loading'):t('auth_pw_reset_btn')}
              </button>
              <button onClick={()=>{setResetOpen(false);setResetMsg('');}}
                style={{padding:'10px 14px',border:`1px solid ${CA.line}`,borderRadius:9,
                  cursor:'pointer',background:'transparent',color:CA.haze,fontSize:13}}>
                {t('auth_pw_reset_cancel')}
              </button>
            </div>
          </div>
        )}
        <button onClick={submit} disabled={busy}
          style={{width:'100%',padding:13,border:'none',borderRadius:11,cursor:'pointer',
            background:CA.lift,color:'#fff',fontWeight:700,fontSize:14,opacity:busy?0.5:1}}>
          {busy?t('auth_btn_loading'):mode==='signup'?t('auth_btn_signup'):t('auth_btn_signin')}
        </button>
      </div>
    </div>
  );

  const isHistUser = HISTORY_EMAILS.includes(sess.user?.email);

  return(
    <AuthCtx.Provider value={sess.user?.email||null}>
    <div>
      <div style={{display:'flex',alignItems:'center',gap:8,
          padding:'8px 16px',paddingTop:'calc(8px + env(safe-area-inset-top))',
          background:CA.deep,borderBottom:`1px solid ${CA.line}`,minWidth:0,
          position:'sticky',top:0,zIndex:201,
          backdropFilter:'blur(20px)',WebkitBackdropFilter:'blur(20px)'}}>
        <div className="wf-hdr-nav" style={{display:'flex',gap:6,alignItems:'center',flexWrap:'nowrap',flex:1,minWidth:0}}>
          {[
            {href:'/sardinia.html',    label:'Sardinien'},
            {href:'/sizilien.html',    label:'Sizilien'},
            {href:'/spanien.html',     label:'Spanien'},
            {href:'/skandinavien.html',label:'Skandinavien'},
            {href:'/lefkada.html',     label:'Lefkada'},
            {href:'/peloponnes.html',  label:'Peloponnes'},
            {href:'/italia.html',      label:'Italien'},
            {href:'/vergleich.html',   label:'Vergleich'},
            {href:'/watcher.html',     label:'Watcher'},
            {href:'/alarm.html',       label:'Windalarm'},
            {href:'/logbuch.html',     label:'Logbuch'},
            {href:'/reise.html',       label:'Reiseplaner'},
          ].map(({href,label})=>(
            <a key={href} href={href}
              style={{padding:'6px 10px',borderRadius:8,cursor:'pointer',flexShrink:0,
                border:`1px solid ${CA.line}`,background:'transparent',
                color:CA.foam,fontSize:13,fontWeight:600,textDecoration:'none',
                display:'inline-flex',alignItems:'center',whiteSpace:'nowrap'}}>
              {label}
            </a>
          ))}
          {isHistUser && (
            <button onClick={()=>setHistOpen(o=>!o)}
              style={{padding:'6px 10px',borderRadius:8,cursor:'pointer',flexShrink:0,
                border:`1px solid ${histOpen?CA.lift:CA.line}`,
                background:histOpen?CA.lift:'transparent',
                color:histOpen?'#fff':CA.foam,fontSize:13,fontWeight:600,whiteSpace:'nowrap'}}>
              History
            </button>
          )}
        </div>
        <button onClick={doSignOut}
          style={{padding:'6px 10px',borderRadius:8,cursor:'pointer',flexShrink:0,
            border:`1px solid ${CA.line}`,background:'transparent',
            color:CA.foam,fontSize:13,fontWeight:600,whiteSpace:'nowrap'}}>
          {t('auth_signout')}
        </button>
      </div>
      {histOpen && isHistUser
        ? <HistoryView onClose={()=>setHistOpen(false)}/>
        : children}
    </div>
    </AuthCtx.Provider>
  );
}

// ── Session feedback (post-session debrief) ────────────────────────────────────
// Wires the frontend to the existing /api/feedback backend. Resolves the current
// location to a spot first (/api/feedback/spot), then submits the debrief. The
// backend only accepts feedback for the spot-local "today".
function FeedbackModal({ loc, forecast, gear, onClose, onCalibrated }) {
  const [planed,setPlaned]     = useState(null);   // null | true | false
  const [wingM2,setWingM2]     = useState(null);   // geflogene Wing-Größe (m²)
  const [rating,setRating]     = useState(0);
  const [match,setMatch]       = useState(0);
  const [notes,setNotes]       = useState("");
  const [busy,setBusy]         = useState(false);
  const [err,setErr]           = useState("");
  const [done,setDone]         = useState(null);   // calibration result

  // Zeitfenster: von/bis als HH:MM strings (spot-lokal, Browser-Timezone).
  // Default: von = jetzt − 2 h, bis = jetzt (gerundet auf Minute).
  const defaultTimes = (() => {
    const now = new Date();
    const pad = n => String(n).padStart(2,"0");
    const fmt = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const from = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    return { from: fmt(from), to: fmt(now) };
  })();
  const [startTime,setStartTime] = useState(defaultTimes.from);
  const [endTime,setEndTime]     = useState(defaultTimes.to);

  // distinct wing sizes from gear list for the select
  const wingOptions = (() => {
    if(!gear || !gear.length) return [];
    const seen = new Set();
    return gear.map(g=>parseFloat(g.wing)).filter(s=>!isNaN(s)&&seen.size<seen.add(s).size||!seen.has(s)&&!seen.add(s)).sort((a,b)=>a-b);
  })();

  const tz = (()=>{ try{ return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; }catch{ return "UTC"; } })();

  const dialogRef = useRef(null);
  useEffect(()=>{
    const el = dialogRef.current;
    if(!el) return;
    const focusable = el.querySelectorAll('button,input,select,textarea,[tabindex]:not([tabindex="-1"])');
    if(focusable.length) focusable[0].focus();
    function onKey(e){ if(e.key==='Escape') onClose(); }
    document.addEventListener('keydown',onKey);
    return()=>document.removeEventListener('keydown',onKey);
  },[]);

  // HH:MM → ISO-8601 UTC (heute, spot-Browser-Timezone)
  function timeToIso(hhmm) {
    if(!hhmm) return null;
    const [hh,mm] = hhmm.split(":").map(Number);
    const d = new Date();
    d.setHours(hh, mm, 0, 0);
    return d.toISOString();
  }

  async function submit() {
    setBusy(true); setErr("");
    try{
      const sr = await fetch("/api/feedback/spot",{method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({name:loc.name,lat:loc.lat,lon:loc.lon,timezone:tz})});
      if(!sr.ok) throw new Error("spot");
      const { spot } = await sr.json();
      const startedAt = timeToIso(startTime);
      const endedAt   = timeToIso(endTime);
      const r = await fetch("/api/feedback",{method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({spotId:spot.id,planed,
          wingM2:wingM2||null,
          startedAt, endedAt,
          rating:rating||null,conditionsMatched:match||null,notes:notes.trim()||null,
          forecast:forecast||undefined})});
      const d = await r.json();
      if(!r.ok){
        setErr(d.error==="feedback_locked"
          ? t('fb_err_locked')
          : (d.error || t('fb_err_save')));
      } else {
        const cal=d.calibration||{};
        setDone({...cal,
          wingCalibration: d.wingCalibration||[],
          _wingM2: wingM2,
          observed: d.observed,
          obsRange: d.obsRange||null,
        });
        if(onCalibrated) onCalibrated(cal);
      }
    }catch{ setErr(t('fb_err_server')); }
    finally{ setBusy(false); }
  }

  const Meter = ({value,onChange,lo,hi}) => (
    <div>
      <div style={{display:"flex",gap:6}}>
        {[1,2,3,4,5].map(n=>(
          <button key={n} type="button" onClick={()=>onChange(n)}
            style={{flex:1,height:34,borderRadius:10,cursor:"pointer",
              border:`1px solid ${value>=n&&value?C.signal:C.border2}`,
              background:value>=n&&value?C.signal:C.bg}} />
        ))}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",marginTop:5,fontSize:10,color:C.muted}}>
        <span>{lo}</span><span>{hi}</span>
      </div>
    </div>
  );

  const dateLabel = new Intl.DateTimeFormat("de-DE",{weekday:"short",day:"2-digit",month:"short"}).format(new Date());
  const lbl = {display:"block",fontSize:13,fontWeight:600,color:C.text,marginBottom:8};
  const inputStyle = {background:C.bg,color:C.text,border:`1px solid ${C.border2}`,borderRadius:10,padding:"8px 10px",fontSize:15,fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif"};

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="fb-modal-title" style={{position:"fixed",top:0,left:0,right:0,height:"100dvh",background:"rgba(0,0,0,.85)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:16,paddingBottom:"max(16px, env(safe-area-inset-bottom))",boxSizing:"border-box",fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif"}}>
      <div ref={dialogRef} style={{background:C.panel,border:`1px solid ${C.border2}`,borderRadius:20,width:"100%",maxWidth:480,maxHeight:"100%",overflow:"auto",color:C.text}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:`1px solid ${C.border}`}}>
          <div>
            <div style={{fontFamily:"monospace",fontSize:12,color:C.signal,fontWeight:600}}>{t('fb_modal_label')}</div>
            <strong id="fb-modal-title" style={{fontSize:14}}>{loc.name}</strong>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontFamily:"monospace",fontSize:11,color:C.muted}}>{dateLabel}</span>
            <button onClick={onClose} aria-label={t('fb_close')} style={{background:"none",border:"none",color:C.muted,fontSize:16,cursor:"pointer"}}>✕</button>
          </div>
        </div>

        <div style={{padding:16}}>
          {done ? (
            <div style={{textAlign:"center",padding:"12px 4px"}}>
              <div style={{width:48,height:48,borderRadius:"50%",margin:"0 auto 12px",display:"grid",placeItems:"center",background:"rgba(61,220,132,0.16)",border:`1px solid ${C.go}`,color:C.go,fontSize:24}}>✓</div>
              <p style={{fontSize:15,fontWeight:700,marginBottom:6}}>{t('fb_done_title',{date:dateLabel})}</p>
              <p style={{color:C.muted,fontSize:13,margin:0}}>{t('fb_done_sub',{name:loc.name})}</p>

              {done.observed && done.obsRange ? (
                <div style={{marginTop:14,padding:12,borderRadius:8,background:C.bg,border:`1px solid ${C.signal}`,textAlign:"left",fontSize:13,color:C.text}}>
                  <span>{t('fb_cal_station',{wing:done._wingM2||"?",lo:done.obsRange.lowKn,hi:done.obsRange.highKn,n:done.obsRange.samples,s:done.obsRange.samples===1?"":lang==="en"?"s":"en"})}</span>
                </div>
              ) : (
                <div style={{marginTop:14,padding:12,borderRadius:8,background:C.bg,border:`1px solid ${C.border2}`,textAlign:"left",fontSize:13,color:C.muted}}>
                  <span>{t('fb_cal_no_station')}</span>
                </div>
              )}

              {done.rolling!=null && (
                <div style={{marginTop:10,padding:12,borderRadius:8,background:C.bg,border:`1px solid ${C.border2}`,textAlign:"left",fontSize:13,color:C.text}}>
                  <span>{t('fb_cal_threshold',{name:loc.name,kn:done.rolling,n:done.samples,sessions:done.samples===1?t('fb_cal_session'):t('fb_cal_sessions')})}</span>
                </div>
              )}
              {(() => {
                const wc = done.wingCalibration;
                const wm = done._wingM2;
                if(!wm || !Array.isArray(wc)) return null;
                const entry = wc.find(r=>r.wingM2===wm);
                if(!entry || entry.minKn==null || entry.maxKn==null) return null;
                return (
                  <div style={{marginTop:10,padding:12,borderRadius:8,background:C.bg,border:`1px solid ${C.border2}`,textAlign:"left",fontSize:13,color:C.text}}>
                    <span>{t('fb_cal_range',{wing:wm,name:loc.name,lo:entry.minKn,hi:entry.maxKn,n:entry.samples,sessions:entry.samples===1?t('fb_cal_session'):t('fb_cal_sessions')})}</span>
                  </div>
                );
              })()}
              <button onClick={onClose} style={{marginTop:16,width:"100%",padding:12,border:"none",borderRadius:10,cursor:"pointer",background:C.signal,color:"#fff",fontWeight:700,fontSize:14}}>{t('fb_close')}</button>
            </div>
          ) : (
          <>
            {err && <p style={{color:C.stop,fontSize:13,margin:"0 0 12px"}}>{err}</p>}

            <div style={{marginBottom:18}}>
              <span id="lbl-planed" style={lbl}>{t('fb_planed_q')}</span>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                <button type="button" aria-labelledby="lbl-planed" onClick={()=>setPlaned(true)}
                  style={{padding:"14px 10px",borderRadius:8,cursor:"pointer",fontWeight:600,fontSize:14,
                    border:`1px solid ${planed===true?C.go:C.border2}`,
                    background:planed===true?"rgba(61,220,132,0.16)":C.bg,
                    color:planed===true?C.go:C.text}}>{t('fb_yes')}</button>
                <button type="button" aria-labelledby="lbl-planed" onClick={()=>setPlaned(false)}
                  style={{padding:"14px 10px",borderRadius:8,cursor:"pointer",fontWeight:600,fontSize:14,
                    border:`1px solid ${planed===false?C.stop:C.border2}`,
                    background:planed===false?"rgba(232,64,64,0.14)":C.bg,
                    color:planed===false?C.stop:C.text}}>{t('fb_no')}</button>
              </div>
            </div>

            <div style={{marginBottom:18}}>
              <label style={{...lbl,display:"block"}} htmlFor="fb-wing-select">{t('fb_wing_label')}</label>
              {wingOptions.length > 0 ? (
                <select id="fb-wing-select" value={wingM2||""} onChange={e=>setWingM2(e.target.value?parseFloat(e.target.value):null)}
                  style={{width:"100%",...inputStyle}}>
                  <option value="">{t('fb_wing_not_set')}</option>
                  {wingOptions.map(s=><option key={s} value={s}>{s} m²</option>)}
                </select>
              ) : (
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontFamily:"monospace",fontSize:22,fontWeight:700,color:C.text}}>{wingM2!=null?`${wingM2} m²`:"—"}</span>
                  <div style={{display:"flex",gap:6}}>
                    <button type="button" onClick={()=>setWingM2(w=>w!=null?Math.max(1,Math.round((w-0.5)*2)/2):null)} style={{width:36,height:36,borderRadius:6,cursor:"pointer",border:`1px solid ${C.border2}`,background:C.panel,color:C.text,fontSize:16}}>−</button>
                    <button type="button" onClick={()=>setWingM2(w=>w!=null?Math.min(20,Math.round((w+0.5)*2)/2):3.0)} style={{width:36,height:36,borderRadius:6,cursor:"pointer",border:`1px solid ${C.border2}`,background:C.panel,color:C.text,fontSize:16}}>+</button>
                  </div>
                </div>
              )}
            </div>

            <div style={{marginBottom:18}}>
              <span id="lbl-session-window" style={lbl}>{t('fb_session_window')}</span>
              <p style={{fontSize:11,color:C.muted,marginTop:0,marginBottom:10}}>{t('fb_session_hint')}</p>
              <div aria-labelledby="lbl-session-window" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                <div>
                  <label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}} htmlFor="fb-time-from">{t('fb_from')}</label>
                  <input id="fb-time-from" type="time" value={startTime} onChange={e=>setStartTime(e.target.value)}
                    style={{width:"100%",boxSizing:"border-box",...inputStyle}} />
                </div>
                <div>
                  <label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}} htmlFor="fb-time-to">{t('fb_to')}</label>
                  <input id="fb-time-to" type="time" value={endTime} onChange={e=>setEndTime(e.target.value)}
                    style={{width:"100%",boxSizing:"border-box",...inputStyle}} />
                </div>
              </div>
            </div>

            <div style={{marginBottom:18}}>
              <span id="lbl-rating" style={lbl}>{t('fb_session_q')}</span>
              <Meter value={rating} onChange={setRating} lo={t('fb_session_lo')} hi={t('fb_session_hi')} />
            </div>

            <div style={{marginBottom:18}}>
              <span id="lbl-match" style={lbl}>{t('fb_forecast_q')}</span>
              <Meter value={match} onChange={setMatch} lo={t('fb_forecast_lo')} hi={t('fb_forecast_hi')} />
            </div>

            <div style={{marginBottom:18}}>
              <span style={lbl}>{t('fb_notes_label')}</span>
              <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}
                placeholder={t('fb_notes_placeholder')}
                style={{width:"100%",boxSizing:"border-box",background:C.bg,color:C.text,border:`1px solid ${C.border2}`,borderRadius:14,padding:"10px 12px",fontSize:14,fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",resize:"vertical"}} />
            </div>

            <button type="button" disabled={busy} onClick={submit}
              style={{width:"100%",padding:14,border:"none",borderRadius:8,cursor:busy?"not-allowed":"pointer",background:C.signal,color:"#fff",fontWeight:700,fontSize:15,opacity:busy?0.5:1}}>
              {busy ? t('fb_submit_loading') : t('fb_submit')}
            </button>
          </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
function App() {
  const userEmail = React.useContext(AuthCtx);
  const [loc,setLoc]           = useState(()=>loadStored("wf_loc",{lat:48.0703,lon:11.1167,name:"Wörthsee / Pilsensee"}));
  const [rider,setRider]       = useState(()=>loadStored("wf_rider",{weight:80,wingSize:5.0,skill:"intermediate",planeKn:""}));
  const [ri,setRi]             = useState(()=>loadStored("wf_rider",{weight:80,wingSize:5.0,skill:"intermediate",planeKn:""}));
  const [gear,setGear]         = useState(()=>loadStored("wf_gear",[])); // [{id,name,wing,planeKn}]
  const [useGear,setUseGear]   = useState(()=>loadStored("wf_usegear",false));
  const [profileSaved,setProfileSaved] = useState(false);
  const [locSaved,setLocSaved] = useState(false);
  const [newGear,setNewGear]   = useState({name:"",wing:"5.0",planeKn:""});
  const [forecast,setForecast] = useState(null);
  const [historical,setHist]   = useState(null);
  const [loading,setLoading]   = useState(true);
  const [loadMsg,setLoadMsg]   = useState(()=>t("loading_connect"));
  const [apiStatus,setApiStatus]= useState({forecast:"…",historical:"…"});
  const [activeDay,setActiveDay]= useState(0);
  const [measured,setMeasured] = useState(null); // real station feed for the active day (null = none)
  const [live,setLive] = useState(null); // current-only real station snapshot (null = none)
  const [mosNoStation,setMosNoStation] = useState(false);
  const [mos,setMos] = useState(null); // gelernte Stunden-Bias-Korrektur (null = keine Station/keine Daten)
  const [clock,setClock]       = useState("");
  const [activeUsers,setActiveUsers] = useState(null);
  const [windUnit,setWindUnit]  = useState("kn"); // 'ms' | 'kn' | 'bf'
  const [theme,setThemeState]   = useState(()=>loadStored("wf_theme","dark")); // 'dark' | 'light'
  const [langState,setLangState] = useState(()=>loadStored("wf_lang","de")); // 'de' | 'en'
  // Apply the palette synchronously so the style object S (built below) and all
  // C.* reads in this render already reflect the active theme.
  applyTheme(theme==="light"?"light":"dark");
  // Update module-level lang so t() calls in this render see the current language.
  lang = langState;
  // Persisting setter (localStorage cache + per-user server store).
  const setTheme = (tval)=>{ setThemeState(tval); savePref("wf_theme", tval); };
  // Keep the page/body background (visible during overscroll) in sync.
  useEffect(()=>{
    const bg = (THEMES[theme]||THEMES.dark).bg;
    document.documentElement.style.background = bg;
    document.body.style.background = bg;
  },[theme]);
  useEffect(()=>{
    document.getElementById("htmlRoot").setAttribute("lang", langState);
  },[langState]);
  const [showLoc,setShowLoc]   = useState(false);
  const [showFeedback,setShowFeedback] = useState(false);
  // Per-location calibrated planing threshold (from this spot's feedback only).
  const [spotCal,setSpotCal]   = useState(null); // {rolling,samples,wingRanges?} | null

  // Pull the calibrated planing threshold + wing ranges for the CURRENT location
  // (if the rider has logged feedback there). Read-only — never creates a spot.
  // Falls back to null (=> formula / manual override) when signed out or no local feedback.
  useEffect(()=>{
    let cancelled=false;
    if(loc&&loc.lat!=null&&loc.lon!=null){
      fetch(`/api/feedback/spot-calibration?lat=${loc.lat}&lon=${loc.lon}`,{credentials:"include"})
        .then(r=>r.ok?r.json():null)
        .then(d=>{
          if(!cancelled) {
            const cal = d&&d.calibration&&d.calibration.rolling!=null ? d.calibration : null;
            const wr = d&&Array.isArray(d.wingRanges) ? d.wingRanges : [];
            setSpotCal(cal ? {...cal, wingRanges: wr} : (wr.length ? {rolling:null,samples:0,wingRanges:wr} : null));
          }
        })
        .catch(()=>{ if(!cancelled) setSpotCal(null); });
    }
    return ()=>{ cancelled=true; };
  },[loc&&loc.lat,loc&&loc.lon]);

  // Hydrate the active spot + recent list from the SERVER on mount. This is what
  // makes manually added spots survive on iOS Safari, where localStorage is
  // dropped (Private Browsing / "Block All Cookies" / ITP). localStorage is now
  // only an offline cache; the server copy wins when it's available.
  useEffect(()=>{
    let cancelled=false;
    fetch("/api/locations",{credentials:"include"})
      .then(r=>r.ok?r.json():null)
      .then(d=>{
        if(cancelled||!d) return;
        if(Array.isArray(d.recent)&&d.recent.length){ setRecent(d.recent); saveStored("wf_loc_recent",d.recent); }
        if(d.active&&d.active.lat!=null&&d.active.lon!=null){ setLoc(d.active); saveStored("wf_loc",d.active); }
      })
      .catch(()=>{});
    return ()=>{ cancelled=true; };
  },[]);

  // Hydrate rider profile / gear / auto-setup toggle from the SERVER on mount,
  // for the same iOS-Safari reason as the locations above. setRider (not just
  // setRi) so the loaded profile immediately drives the analysis.
  useEffect(()=>{
    let cancelled=false;
    fetch("/api/prefs",{credentials:"include"})
      .then(r=>r.ok?r.json():null)
      .then(d=>{
        if(cancelled||!d) return;
        if(d.wf_rider&&typeof d.wf_rider==="object"){ setRider(d.wf_rider); setRi(d.wf_rider); saveStored("wf_rider",d.wf_rider); }
        if(Array.isArray(d.wf_gear)){ setGear(d.wf_gear); saveStored("wf_gear",d.wf_gear); }
        if(typeof d.wf_usegear==="boolean"){ setUseGear(d.wf_usegear); saveStored("wf_usegear",d.wf_usegear); }
        if(d.wf_theme==="light"||d.wf_theme==="dark"){ setThemeState(d.wf_theme); saveStored("wf_theme",d.wf_theme); }
        if(d.wf_lang==="de"||d.wf_lang==="en"){ setLangState(d.wf_lang); saveStored("wf_lang",d.wf_lang); }
      })
      .catch(()=>{});
    return ()=>{ cancelled=true; };
  },[]);
  const [geoStatus,setGeoStatus]= useState(""); // "", "loading", "error"
  const [geoError,setGeoError] = useState("");
  // Last 5 manually entered / GPS locations, most-recent first (persisted).
  const [recent,setRecent]     = useState(()=>loadStored("wf_loc_recent",[]));
  const [custom,setCustom]     = useState({link:"",name:""});
  const [linkError,setLinkError]= useState("");
  const [stations,setStations] = useState([]);
  const [stationUrl,setStationUrl] = useState("");
  const [nearbyStations,setNearbyStations] = useState([]);
  const [nearbyStatus,setNearbyStatus] = useState(""); // "", "loading", "live", "meta", "unavailable"
  const [nearbyRadius,setNearbyRadius] = useState(null); // chosen search radius (km)
  const [stationCmp,setStationCmp] = useState(null); // { current, hist, confidence, notes, available }
  const [stationCmpStatus,setStationCmpStatus] = useState(""); // "", "loading", "ok", "unavailable"

  // Sport-Modus
  const [sport,setSport] = useState(()=>{ try{return localStorage.getItem("windfoil.sport")??"foil";}catch{return"foil";} });
  useEffect(()=>{ try{localStorage.setItem("windfoil.sport",sport);}catch{} },[sport]);

  // Kite Rider-Profil
  const DEFAULT_KITE={kiteModel:"Sculp",kiteSize:9,skill:"intermediate",weight:80};
  const [kiteRider,setKiteRider]=useState(DEFAULT_KITE);
  const [kiteRi,setKiteRi]=useState(DEFAULT_KITE);

  // Admin tab
  const [adminOpen,setAdminOpen]     = useState(false);
  const [adminPw,setAdminPw]         = useState("");
  const [adminAuthed,setAdminAuthed] = useState(false);
  const [adminToken,setAdminToken]   = useState("");
  const [adminBusy,setAdminBusy]     = useState(false);
  const [adminOut,setAdminOut]       = useState("");
  const [adminErr,setAdminErr]       = useState("");
  const [adminTab,setAdminTab]       = useState("actions"); // "actions" | "users"
  const [users,setUsers]             = useState([]);
  const [usersMsg,setUsersMsg]       = useState("");
  const [pwInputs,setPwInputs]       = useState({}); // userId -> new password draft
  const [adminIsAdmin,setAdminIsAdmin] = useState(false); // true wenn eingeloggter User selbst Admin ist

  useEffect(()=>{
    const t=setInterval(()=>setClock(new Date().toLocaleTimeString("de-DE")),1000);
    return()=>clearInterval(t);
  },[]);
  useEffect(()=>{
    const load=()=>fetch("/api/stats/active-users").then(r=>r.json()).then(d=>setActiveUsers(d.activeUsers)).catch(()=>{});
    load();
    const t=setInterval(load,60000);
    return()=>clearInterval(t);
  },[]);

  // ── Find REAL weather stations near the spot ────────────────────────────────
  // Server-side discovery via Meteostat (keyless bulk metadata, haversine within
  // an adaptive radius); current wind for the nearest few comes from the
  // Weatherbit-backed proxy. Replaces the old fake "grid sample" approximation.
  async function fetchNearbyStations(lat, lon) {
    setNearbyStatus("loading");
    try {
      const r = await fetch(`${PROXY_BASE}/nearby?lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(15000) });
      const d = await r.json();
      if(d && d.ok && Array.isArray(d.stations) && d.stations.length){
        setNearbyStations(d.stations);
        setNearbyRadius(d.radiusKm ?? null);
        setNearbyStatus(d.stations.some(s=>s.src==="obs") ? "live" : d.stations.some(s=>s.src==="model") ? "model" : "meta");
        return;
      }
      setNearbyStations([]);
      setNearbyRadius(null);
      setNearbyStatus("unavailable");
    } catch(e) {
      setNearbyStations([]);
      setNearbyRadius(null);
      setNearbyStatus("unavailable");
    }
  }

  // ── Reverse geocode coords → place name via Open-Meteo (no key needed) ──────
  async function reverseGeocode(lat, lon) {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?latitude=${lat}&longitude=${lon}&count=1&language=de`;
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if(r.ok){
        const d = await r.json();
        if(d.results && d.results[0]){
          const p = d.results[0];
          return [p.name, p.admin1, p.country].filter(Boolean).join(", ");
        }
      }
    } catch(e) { /* fall through */ }
    return null;
  }

  // ── Use the device's current GPS position ───────────────────────────────────
  function useMyLocation() {
    setGeoError("");
    if(!("geolocation" in navigator)){
      setGeoError(t('geo_not_supported'));
      return;
    }
    setGeoStatus("loading");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude  * 10000) / 10000;
        const lon = Math.round(pos.coords.longitude * 10000) / 10000;
        const name = await reverseGeocode(lat, lon);
        const nl = { lat, lon, name: name || `${t('gps_my_location')} (${lat.toFixed(3)}°, ${lon.toFixed(3)}°)` };
        setLoc(nl);
        pushRecent(nl);
        setGeoStatus("");
        setShowLoc(false);
      },
      (err) => {
        setGeoStatus("error");
        const msg = err.code === 1 ? t('geo_denied')
                  : err.code === 2 ? t('geo_unavail')
                  : err.code === 3 ? t('geo_timeout')
                  : t('geo_generic');
        setGeoError(msg);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  const loadData = useCallback(async(l) => {
    setLoading(true);
    setApiStatus({forecast:"…",historical:"…"});
    setLoadMsg(t("loading_forecast"));

    // Fetch forecast independently – fallback to demo
    let fc = null;
    try {
      // Trägermodell und Ensemble parallel. Das Ensemble ist NICHT fatal: fällt
      // es aus, rechnet die App wie vorher mit dem Trägermodell weiter.
      const [fcRes, ensRes, mosRes] = await Promise.all([
        tryFetchForecast(l.lat, l.lon),
        tryFetchEnsemble(l.lat, l.lon).catch(()=>null),
        fetchStationMos(l.lat, l.lon).catch(()=>null),
      ]);
      fc = fcRes;
      // MOS MUSS vor applyPelerBoost feststehen: der Pelèr-Faktor blendet sich aus,
      // sobald MOS an dieser Stunde sicher ist (B3, Doppelzählung am Gardasee). Käme
      // mos aus einem eigenen useEffect, entschiede ein Race, ob der Guard greift.
      const mosData = (mosRes && mosRes.ok) ? mosRes : null;
      setMos(mosData);
      setMosNoStation(mosRes?.error === "no_mos_station");
      attachEnsemble(fc, ensRes);
      applyPelerBoost(fc, l.lat, l.lon, mosData);   // lift the under-forecast channeled N-wind at Garda
      applyMeltemBoost(fc, l.lat, l.lon, mosData);  // lift the under-forecast Meltemi/Eric at Lefkada
      const ml = MODEL_LABELS[fc.__model];
      const ensTag = fc.__ens ? ` (${fc.__ens.members.length})` : "";
      const boostTag = fc.__pelerBoost ? " +Pelèr" : fc.__meltemBoost ? ` +${fc.__meltemBoost}` : "";
      setApiStatus(s=>({...s,forecast:(ml ? `${ml}${ensTag}` : "Live")+boostTag}));
      setLoadMsg(t("loading_era5"));
    } catch(e) {
      setApiStatus(s=>({...s,forecast:"Demo"}));
      fc = buildDemoForecast(l.lat, l.lon);
      setLoadMsg(t("loading_demo_fc"));
    }
    setForecast(fc);

    // Fetch historical independently – fallback to demo
    let hist = null;
    try {
      hist = await tryFetchHistorical(l.lat, l.lon);
      setApiStatus(s=>({...s,historical:"Live"}));
    } catch(e) {
      setApiStatus(s=>({...s,historical:"Demo"}));
      hist = buildDemoHistorical(l.lat, l.lon);
    }
    setHist(hist);
    setActiveDay(0);
    setLoading(false);
    // Load nearby stations in the background (non-blocking)
    fetchNearbyStations(l.lat, l.lon);
    // Real station vs model comparison (non-blocking)
    runStationComparison(l.lat, l.lon, fc, hist);
  },[]);

  // ── Compare REAL station data to the model → confidence score ──────────────
  async function runStationComparison(lat, lon, fc, hist) {
    setStationCmpStatus("loading");
    const [cur, bias] = await Promise.all([
      fetchStationCurrent(lat, lon),
      fetchStationBias(lat, lon),
    ]);
    const biasOk = !!(bias && bias.ok);

    // If neither a current observation nor a station bias is available, graceful.
    if((!cur || !cur.ok) && !biasOk){
      setStationCmp({ available:false, current:cur, bias });
      setStationCmpStatus("unavailable");
      return;
    }

    // Model current values (this hour) from forecast
    const nowH = new Date().getHours();
    const modelCurrentWind = fc?.hourly?.windspeed_10m?.[nowH] ?? null;
    const modelCurrentDir  = fc?.hourly?.winddirection_10m?.[nowH] ?? null;

    // Historical means come from the overlapping-window bias (real station obs vs
    // Open-Meteo archive over the SAME dates/hours). Both already in m/s.
    const stationHistMeanWind = biasOk ? bias.stationMeanMs : null;
    const modelHistMeanWind   = biasOk ? bias.modelMeanMs   : null;

    // Median der Ensemble-Streuung über die Mittagsstunden (Index 11..18).
    // Die direkte Indizierung folgt der bereits bestehenden Annahme dieser Funktion
    // (siehe modelCurrentWind oben, das fc.hourly.windspeed_10m[nowH] genauso direkt
    // indiziert): das Array beginnt bei Mitternacht des heutigen Tages.
    // fc trägt __ens hier bereits — loadData ruft uns nach attachEnsemble auf.
    const spreads = (fc?.__ens?.spread || []).slice(11,19).filter(v=>v!=null);
    const ensSpreadMs = spreads.length ? spreads.slice().sort((a,b)=>a-b)[Math.floor(spreads.length/2)] : null;

    const { confidence, notes } = computeConfidence({
      stationCurrent: cur, modelCurrentWind, modelCurrentDir,
      stationHistMeanWind, modelHistMeanWind, ensSpreadMs,
    });

    setStationCmp({
      available:true, current:cur, bias,
      modelCurrentWind, modelCurrentDir,
      stationHistMeanWind, modelHistMeanWind,
      confidence, notes,
    });
    setStationCmpStatus("ok");
  }

  useEffect(()=>{ loadData(loc); },[loc]);

  // ── Real measured-station overlay (ground truth vs forecast) ──────────────
  // For spots with a live anemometer (e.g. Torbole) fetch the actual measured
  // wind/gust for the displayed day. Backend no-ops for spots without one, so
  // the overlay simply doesn't appear elsewhere. Keyed by the day's date so it
  // stays correct when switching day tabs.
  useEffect(()=>{
    if(!forecast || !forecast.hourly.time.length){ setMeasured(null); return; }
    const times=forecast.hourly.time;
    const [fy,fm,fd]=times[0].slice(0,10).split('-').map(Number);
    const t=new Date(fy,fm-1,fd+activeDay);
    const ds=`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
    let cancelled=false;
    fetch(`/api/station/measured?lat=${loc.lat}&lon=${loc.lon}&date=${ds}`)
      .then(r=>r.json())
      .then(d=>{ if(!cancelled) setMeasured(d&&d.ok?d:null); })
      .catch(()=>{ if(!cancelled) setMeasured(null); });
    return ()=>{ cancelled=true; };
  },[forecast,activeDay,loc]);

  // ── Live "now" marker for spots with a current-only anemometer (e.g. Talamone)
  // Backend no-ops (ok:false) where no live station exists. Refreshes each minute
  // to track the ~60 s feed; independent of the displayed day (always "now").
  useEffect(()=>{
    if(!loc){ setLive(null); return; }
    let cancelled=false;
    const load=()=>fetch(`/api/station/live?lat=${loc.lat}&lon=${loc.lon}`)
      .then(r=>r.json())
      .then(d=>{ if(!cancelled) setLive(d&&d.ok?d:null); })
      .catch(()=>{ if(!cancelled) setLive(null); });
    load();
    const id=setInterval(load,60000);
    return ()=>{ cancelled=true; clearInterval(id); };
  },[loc]);

  // ── Compute day start indices from actual calendar dates ──────────────────
  // API may start mid-day (e.g. 17:00 local time) — find index where each
  // calendar day (00:00) begins, so "Heute" = today's 00:00 not hour[0]
  const dayStartIndices = (() => {
    if(!forecast) return [0,24,48,72,96,120,144];
    const times = forecast.hourly.time;
    if(!times.length) return [0,24,48,72,96,120,144];
    // CRITICAL: data is in the SPOT's timezone (timezone=auto), which may differ
    // from the user's browser clock. Anchor "today" to the FIRST timestamp's
    // calendar date in the data itself, so days are always correct for any user.
    const firstDateStr = times[0].slice(0,10);          // "2026-05-30"
    const [fy,fm,fd] = firstDateStr.split('-').map(Number);
    const result = [];
    for(let d=0; d<7; d++){
      // Build the target date by adding d days to the data's first date
      const target = new Date(fy, fm-1, fd + d);
      const y=target.getFullYear(), m=String(target.getMonth()+1).padStart(2,'0'), dy=String(target.getDate()).padStart(2,'0');
      const prefix = `${y}-${m}-${dy}`;
      let idx = times.findIndex(t => typeof t==="string" && t.startsWith(prefix));
      if(idx === -1) idx = d * 24;
      result.push(idx);
    }
    return result;
  })();

  // Effective planing threshold for the ACTIVE location: a spot-calibrated value
  // (derived from THIS spot's feedback) takes precedence over the rider's manual
  // override; otherwise null => fall back to the formula. This keeps the local
  // wind assessment shaping only the local score, never the global rider profile.
  const effPlaneMs = (spotCal && spotCal.rolling!=null) ? knToMs(spotCal.rolling)
                   : (rider.planeKn ? knToMs(parseFloat(rider.planeKn)) : null);

  // Wing-range map for the active spot: { [String(wingM2)]: {minKn,maxKn,samples} }
  // Built from the wingRanges array in spotCal (populated by /spot-calibration response).
  const spotWingMap = (() => {
    const wr = spotCal && spotCal.wingRanges;
    if(!Array.isArray(wr) || !wr.length) return null;
    const m = {};
    for(const r of wr) m[String(r.wingM2)] = r;
    return m;
  })();

  // ── Active window helper: foil or kite mode ─────────────────────────────────
  function getActiveWin(){
    if(sport==="kite"){
      const kite=CRAZYFLY_KITES.find(k=>k.model===kiteRider.kiteModel);
      const size=kite?.sizes.find(s=>s.m===kiteRider.kiteSize);
      if(kite&&size) return calcKiteWindow(size.minKn,size.maxKn,kiteRider.skill,kiteRider.weight);
    }
    const effPlaneMsRi = (spotCal && spotCal.rolling!=null) ? knToMs(spotCal.rolling)
                       : (ri.planeKn ? knToMs(parseFloat(ri.planeKn)) : null);
    return wingWindow(ri.weight,ri.wingSize,ri.skill, effPlaneMsRi, DEFAULT_WING_BRAND, spotWingMap?.[String(ri.wingSize)]);
  }

  // Alle fahrbaren Wings, nicht nur eins: ohne eingetragenes Material gilt der
  // volle Harlem-Satz, mit Material die eigene Tasche. Das Gewicht kommt immer
  // aus dem Profil, die Tabelle skaliert damit.
  const quiver = sport==="foil"
    ? riderQuiver(ri, (useGear && gear.length) ? gear : null, { wingRanges: spotWingMap })
    : null;

  // ── Derived day data ────────────────────────────────────────────────────────
  const dayData = (() => {
    if(!forecast) return null;
    const h=forecast.hourly, s=dayStartIndices[activeDay] ?? activeDay*24;
    // Wind kommt aus dem Ensemble-Median, Böen/Richtung/CAPE vom Trägermodell.
    // Stunden ohne Ensemble-Wert (zu wenige Member) fallen auf den Träger zurück —
    // combineEnsemble erfindet dort bewusst keinen Wert.
    const carrierWins=h.windspeed_10m.slice(s,s+24);
    const ensD=forecast.__ens ? {
      wind:  forecast.__ens.wind.slice(s,s+24),
      p10:   forecast.__ens.p10.slice(s,s+24),
      p90:   forecast.__ens.p90.slice(s,s+24),
      spread:forecast.__ens.spread.slice(s,s+24),
      nMembers:forecast.__ens.nMembers.slice(s,s+24),
      members:forecast.__ens.members,
    } : null;
    const wins=ensD ? ensD.wind.map((w,i)=> w==null ? carrierWins[i] : w) : carrierWins;
    const gustRaw=h.windgusts_10m.slice(s,s+24);
    const gust=ensD ? rescaleGusts(gustRaw, carrierWins, wins) : gustRaw;
    const dirs=h.winddirection_10m.slice(s,s+24);
    const temp=h.temperature_2m.slice(s,s+24);
    const pres=h.surface_pressure.slice(s,s+24);
    const labels=Array.from({length:24},(_,i)=>{
      const t=h.time[s+i];
      // Parse directly from ISO string to avoid timezone offset bugs
      if(t){ const hh=t.slice(11,13), mm=t.slice(14,16); return `${hh}:${mm}`; }
      return `${String(i).padStart(2,'0')}:00`;
    });
    const regime=thermalRegime(loc.lat,loc.lon);
    const thermik=Array.from({length:24},(_,i)=>computeThermik(h,s+i,regime));
    const activeDateStr = h.time[s] ? h.time[s].slice(0,10) : null;
    // Thermik VOR den Stationskorrekturen — siehe Kommentar oben zu k.
    const month_n=new Date().getMonth()+1;
    const tcs = wins.map((w,i)=> thermalCorrection(i, dirs[i]??180, month_n, regime, mos, activeDay, activeDateStr));
    const winsTh = wins.map((w,i)=> w==null ? w : Math.round((w + tcs[i].addMs)*100)/100);
    const lb = applyLiveStationBoost(winsTh, gust, live, activeDay===0);
    const mc = applyMeasuredStationCorrection(lb.wins, lb.gust, measured, activeDateStr);
    const winsEff = mc.wins, gustEff = mc.gust;
    const slice=(arr,a,b)=>arr.slice(a,b).filter(Boolean);
    const midW=slice(winsEff,12,16).reduce((a,b)=>a+b,0)/4||winsEff[12]||0;
    const midG=slice(gustEff,12,16).reduce((a,b)=>a+b,0)/4||gustEff[12]||0;
    const midDir=dirs[14]??dirs[12]??180;
    const tcPeak=thermalCorrection(regime?.peakHour??14,midDir,month_n,regime,mos,activeDay,activeDateStr);
    const sb=tcPeak.sb;
    // winsEff enthält die Thermik bereits (siehe winsTh oben). Ein zweiter
    // Durchgang wäre genau die Doppelzählung, gegen die thermalCorrection baut.
    const winsEffBoosted=winsEff;
    // Größe je Stunde (WF.hourlyWings) ist die einzige Quelle: Chart-Ticks,
    // Session-Plan und Tagesgröße leiten sich daraus ab. win = Fenster der
    // Tagesgröße, pickedGear = der zugehörige Eintrag der Materialliste.
    const hourWings = quiver ? hourlyWings(winsEffBoosted, quiver, gustEff) : [];
    const scoreSrc = quiver || getActiveWin();
    const session=bestSession(winsEffBoosted,scoreSrc); // {score,startHour,endHour}
    const sessWings = quiver && session.startHour!=null
      ? sessionWings(winsEffBoosted, quiver, session.startHour, session.endHour, 0, gustEff) : [];
    const pickedWing = dominantWing(sessWings);
    let win, pickedGear=null;
    if(quiver && pickedWing!=null){
      win = (quiver.find(q=>q.wing===pickedWing)||{}).win;
      if(useGear && gear.length) pickedGear = gear.find(g=>parseFloat(g.wing)===pickedWing) || null;
    }
    if(!win) win=getActiveWin();
    const scores=winsEffBoosted.map(scorerFor(scoreSrc));
    const avgW=winsEffBoosted.reduce((a,b)=>a+b,0)/winsEffBoosted.length;
    const maxG=Math.max(...gustEff);
    const maxT=Math.max(...temp);
    const maxTh=Math.max(...thermik);
    const dayScore=scoreDay(winsEffBoosted,scoreSrc);
    const sessGust = session.startHour!=null
      ? Math.max(0,...gustEff.slice(session.startHour, session.endHour).filter(g=>typeof g==="number"&&isFinite(g))) : 0;
    const wingPlan = wingAdvice(sessWings);
    // Ob gewechselt wird, entscheidet die Anzahl der Größen — nicht ein Zeichen im
    // formatierten String: der Separator gehört wingAdvice, nicht dem Aufrufer.
    const wingPlanChanges = new Set(sessWings.map(w=>w.wing)).size > 1;
    const thInfo=classifyThermik(maxTh);
    return{wins,gust,dirs,temp,pres,labels,thermik,win,scores,avgW,maxG,maxT,maxTh,midW,midG,sb,regime,hourWings,sessGust,winsEffBoosted,dayScore,thInfo,pickedGear,pickedWing,session,wingPlan,wingPlanChanges,liveBoost:lb,measuredCorr:mc,ens:ensD,carrierWins,thermal:tcPeak,thermalHours:tcs};
  })();

  const dayScores = forecast ? Array.from({length:7},(_,d)=>{
    const start = dayStartIndices[d] ?? d*24;
    // Dieselbe Windquelle wie dayData — sonst bewerten die Tages-Tabs einen
    // anderen Wind als der angezeigte Tag. Genau diese Inkonsistenz war der
    // Bug, den v3.19.0 für die Thermik behoben hat.
    const srcW = forecast.__ens
      ? forecast.__ens.wind.map((w,i)=> w==null ? forecast.hourly.windspeed_10m[i] : w)
      : forecast.hourly.windspeed_10m;
    const dstr = forecast.hourly.time[start] ? forecast.hourly.time[start].slice(0,10) : null;
    let slice = srcW.slice(start, start+24);
    let gslice= forecast.__ens
      ? rescaleGusts(forecast.hourly.windgusts_10m.slice(start,start+24),
                     forecast.hourly.windspeed_10m.slice(start,start+24), slice)
      : forecast.hourly.windgusts_10m.slice(start, start+24);
    const dirs_d=forecast.hourly.winddirection_10m.slice(start,start+24);
    const regime_d=thermalRegime(loc.lat,loc.lon);
    const month_d=new Date().getMonth()+1;
    slice=slice.map((w,i)=> w==null ? w : Math.round((w + thermalCorrection(i, dirs_d[i]??180, month_d, regime_d, mos, d, dstr).addMs)*100)/100);
    if (d === 0) { const lb=applyLiveStationBoost(slice,gslice,live,true); slice=lb.wins; gslice=lb.gust; }
    if (d === activeDay) { const mc=applyMeasuredStationCorrection(slice,gslice,measured,dstr); slice=mc.wins; gslice=mc.gust; }
    // Quiver bewertet den ganzen Tag — kein Einzelfenster aus dem Mittagswind.
    const scoreSrcD = quiver || getActiveWin();
    return scoreDay(slice, scoreSrcD, 0);
  }) : [];

  const dayNames = forecast ? (() => {
    const times = forecast.hourly.time;
    const firstDateStr = (times && times.length) ? times[0].slice(0,10) : null;
    // Anchor day labels to the data's first calendar date (spot timezone)
    const [fy,fm,fd] = firstDateStr ? firstDateStr.split('-').map(Number) : [0,0,0];
    // Is the data's first day actually "today" in the user's perception?
    // We label relative to the data itself for consistency across timezones.
    return Array.from({length:7},(_,d)=>{
      if(!firstDateStr) return `Tag ${d+1}`;
      const target = new Date(fy, fm-1, fd + d);
      if(d===0) return t('day_heute');
      if(d===1) return t('day_morgen');
      const loc_code = lang==="en" ? "en-GB" : "de-DE";
      return target.toLocaleDateString(loc_code,{weekday:'short',day:'numeric',month:'numeric'});
    });
  })() : [];

  const histData = (() => {
    if(!historical||!dayData) return [];
    const hw=historical.hourly.windspeed_10m, ht=historical.hourly.time;
    const days=Math.floor(hw.length/24);
    const res=[];
    for(let d=0;d<Math.min(days,7);d++){
      const sl=hw.slice(d*24,d*24+24).filter(v=>v!=null);
      const avg=sl.length?sl.reduce((a,b)=>a+b,0)/sl.length:0;
      let label=`T-${days-d}`;
      if(ht[d*24]){ const [y,mo,dy]=ht[d*24].slice(0,10).split('-').map(Number); const loc_code=lang==="en"?"en-GB":"de-DE"; label=new Date(y,mo-1,dy).toLocaleDateString(loc_code,{weekday:'short',day:'numeric'}); }
      res.push({label,era5:Math.round(avg*10)/10,prog:null});
    }
    res.push({label:t('day_heute'),era5:null,prog:Math.round(cvt(dayData.avgW,windUnit)*10)/10});
  // convert era5 values too
  return res.map(r=>({...r,era5:r.era5!=null?Math.round(cvt(r.era5,windUnit)*10)/10:null}));
  })();

  // ── Kite-Hinweis (Kite-Modus der Score-Karte) ──────────────────────────────
  const kiteHint = (dayData && sport==="kite")
    ? kiteRec(dayData.midW,dayData.midG,dayData.win,kiteRider.kiteModel,kiteRider.kiteSize,kiteRider.skill,windUnit) : "";

  // ── Chart data ──────────────────────────────────────────────────────────────
  // Real measured series for THIS day (only when the feed's date matches the
  // displayed day). Aligned to the chart by the row's clock hour, not its index.
  const activeDateStr = forecast ? (forecast.hourly.time[dayStartIndices[activeDay]]||"").slice(0,10) : null;
  const meas = (measured && measured.ok && measured.date===activeDateStr) ? measured.hourly : null;
  const windData  = dayData?dayData.labels.map((l,i)=>{
    const hh=parseInt(l.slice(0,2),10);
    const mw = meas && meas.wind[hh]!=null ? cvt(meas.wind[hh],windUnit) : null;
    const mg = meas && meas.gust[hh]!=null ? cvt(meas.gust[hh],windUnit) : null;
    // Streuungsband = rohes Ensemble-p10/p90, BEWUSST nicht MOS-korrigiert. Es
    // beantwortet "wie uneinig sind die Modelle", nicht "wie systematisch falsch
    // liegen sie" — das sind zwei verschiedene Fragen, die nicht vermischt werden.
    const band = dayData.ens && dayData.ens.p10[i]!=null && dayData.ens.p90[i]!=null
      ? [cvt(dayData.ens.p10[i],windUnit), cvt(dayData.ens.p90[i],windUnit)] : null;
    return {h:l,wind:cvt(dayData.winsEffBoosted[i],windUnit),gust:cvt(dayData.gust[i],windUnit),score:dayData.scores[i],mwind:mw,mgust:mg,band,hh};
  }).filter(d=>d.hh>=6&&d.hh<=23):[];
  // Per-hour best gear/kite size — only when wind is actually within the equipment window
  const gearByHour = (() => {
    if (!dayData) return null;
    const { winsEffBoosted, labels } = dayData;
    let prevKite = null;
    return labels.map((_, i) => {
      const w = winsEffBoosted[i];
      if (!w || w < 0.5) { prevKite = null; return null; }
      if (sport === "kite") {
        const kite = CRAZYFLY_KITES.find(k => k.model === kiteRider.kiteModel);
        if (!kite) { prevKite = null; return null; }
        let best = null, bestPri = -1, prevPri = 0;
        for (const s of kite.sizes) {
          const adj = calcKiteWindow(s.minKn, s.maxKn, kiteRider.skill, kiteRider.weight);
          const inOpt = w >= adj.optMin && w <= adj.optMax;
          const inRange = w >= adj.minWind && w <= adj.maxWind;
          const pri = inOpt ? 2 : inRange ? 1 : 0;
          if (pri > bestPri) { bestPri = pri; best = { m: s.m, pri }; }
          if (s.m === prevKite) prevPri = pri;
        }
        if (prevPri > 0 && prevPri >= bestPri) best = { m: prevKite, pri: prevPri };
        if (!best || best.pri <= 0) { prevKite = null; return null; }
        prevKite = best.m;
        return { label: String(best.m), score: best.pri === 2 ? 88 : 50 };
      }
      const hw = dayData.hourWings[i];
      return hw ? { label: String(hw.wing), score: hw.score } : null;
    });
  })();
  // Custom XAxis tick: 3h time labels top row; wing/kite size as a number in every
  // hour that has one. Hours without a carrying size show nothing.
  const FensterTick = ({x, y, payload, ghour, lbls}) => {
    const i = (lbls??[]).indexOf(payload?.value);
    const g = i >= 0 ? ghour?.[i] : null;
    const show3h = i >= 0 && i % 3 === 0;
    if (!show3h && !g) return null;
    return (
      <g transform={`translate(${x},${y})`}>
        {show3h && <text textAnchor="middle" fill={ax.tick.fill} fontSize={9} fontFamily="monospace" dy={11}>{payload?.value}</text>}
        {g && <text textAnchor="middle" fill={g.score >= 75 ? C.goText : C.cautionText} fontSize={String(g.label).length > 1 ? 9 : 10} fontFamily="monospace" fontWeight="bold" dy={23}>{g.label}</text>}
      </g>
    );
  };

  const sizesAria = (() => {
    if (!dayData || !gearByHour) return undefined;
    const runs = [];
    dayData.labels.forEach((l, i) => {
      const hh = parseInt(l.slice(0,2), 10);
      const g = gearByHour[i];
      if (hh < 6 || hh > 23 || !g) return;
      const last = runs[runs.length - 1];
      if (last && last.s === g.label && last.to === hh - 1) last.to = hh;
      else runs.push({ from: hh, to: hh, s: g.label });
    });
    if (!runs.length) return t('chart_sizes_none');
    const seq = runs.map(r => r.from === r.to
      ? t('chart_sizes_one', { h: r.from, s: r.s })
      : t('chart_sizes_run', { from: r.from, to: r.to, s: r.s }));
    const wind = t('chart_sizes_wind', { w: fmtW(Math.max(...dayData.wins), windUnit), g: fmtW(dayData.maxG, windUnit) });
    return `${t('chart_sizes_aria')} ${seq.join(', ')}. ${wind}`;
  })();

  const dirData   = dayData?dayData.labels.map((l,i)=>({idx:i,dir:dayData.dirs[i]})):[];
  const tempData  = dayData?dayData.labels.map((l,i)=>({h:l,temp:dayData.temp[i]})):[];
  const presData  = dayData?dayData.labels.map((l,i)=>({h:l,pres:Math.round(dayData.pres[i])})):[];
  const thData    = dayData?dayData.labels.map((l,i)=>({h:l,th:dayData.thermik[i]})):[];

  const sc2col = s => s>=75?C.go:s>=45?C.caution:C.stop;

  // ── Styles ──────────────────────────────────────────────────────────────────
  // ── Admin login: password → server validates against env file → returns token ─
  // The password is NEVER stored in the frontend. It is sent to the proxy, which
  // checks it against ADMIN_PASSWORD (from windfoil.env) and returns the token.
  async function adminLogin() {
    setAdminErr("");
    if (!adminPw) { setAdminErr("Bitte Passwort eingeben."); return; }
    setAdminBusy(true);
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPw }),
      });
      const d = await r.json();
      if (d.ok && d.token) {
        setAdminToken(d.token);   // held only in memory for this session
        setAdminAuthed(true);
        setAdminPw("");           // clear password from state
        setAdminErr("");
      } else {
        setAdminErr(d.error || "Login fehlgeschlagen.");
      }
    } catch(e) { setAdminErr("Server nicht erreichbar (läuft der Proxy?)."); }
    setAdminBusy(false);
  }

  // Öffnet das Admin-Modal und prüft zuerst, ob der eingeloggte User selbst Admin
  // ist. Falls ja, wird automatisch ein Token via session-login geholt und der
  // Passwort-Flow übersprungen.
  async function openAdminModal() {
    setAdminOpen(true);
    setAdminErr(""); setAdminOut(""); setAdminTab("actions"); setUsersMsg("");
    try {
      const meRes = await fetch("/api/admin/me", { credentials: "include" });
      const meData = await meRes.json();
      if (meData.isAdmin) {
        setAdminIsAdmin(true);
        setAdminBusy(true);
        try {
          const slRes = await fetch("/api/admin/session-login", {
            method: "POST",
            credentials: "include",
            headers: { "X-WF-Admin": "1" },
          });
          const slData = await slRes.json();
          if (slData.ok && slData.token) {
            setAdminToken(slData.token);
            setAdminAuthed(true);
            setAdminErr("");
          } else {
            setAdminErr(slData.error || "Session-Login fehlgeschlagen.");
          }
        } catch(e) { setAdminErr("Server nicht erreichbar."); }
        setAdminBusy(false);
      } else {
        setAdminIsAdmin(false);
      }
    } catch(e) { /* Fehler ignorieren — normaler Passwort-Flow bleibt */ }
  }
  async function adminRun(path, label) {
    setAdminBusy(true); setAdminOut(`▶ ${label}…`); setAdminErr("");
    try {
      const r = await fetch(`/api/admin/${path}`, { headers: { "X-Admin-Token": adminToken } });
      const d = await r.json();
      setAdminOut((d.output || JSON.stringify(d)).trim());
      if (!d.ok) setAdminErr("Aktion meldete einen Fehler (siehe Ausgabe).");
    } catch(e) { setAdminErr("Server nicht erreichbar."); setAdminOut(""); }
    setAdminBusy(false);
  }
  // ── Admin: user management ──────────────────────────────────────────────────
  async function adminApi(path, opts={}) {
    const headers = { "X-Admin-Token": adminToken, ...(opts.headers||{}) };
    if (opts.body) headers["Content-Type"] = "application/json";
    const r = await fetch(`/api/admin/${path}`, { ...opts, headers });
    return r.json();
  }
  async function loadUsers() {
    setUsersMsg(""); setAdminBusy(true);
    try {
      const d = await adminApi("users");
      if (d.ok) setUsers(d.users); else setUsersMsg(d.error || "Laden fehlgeschlagen.");
    } catch(e) { setUsersMsg("Server nicht erreichbar."); }
    setAdminBusy(false);
  }
  async function toggleUser(u) {
    setUsersMsg(""); setAdminBusy(true);
    try {
      const d = await adminApi("users/set-disabled",
        { method:"POST", body: JSON.stringify({ id:u.id, disabled: !u.disabled }) });
      if (d.ok) await loadUsers(); else { setUsersMsg(d.error || "Fehler."); setAdminBusy(false); }
    } catch(e) { setUsersMsg("Server nicht erreichbar."); setAdminBusy(false); }
  }
  async function resetUserPw(u) {
    const pw = (pwInputs[u.id]||"").trim();
    if (pw.length < 10) { setUsersMsg("Passwort muss mindestens 10 Zeichen haben."); return; }
    setUsersMsg(""); setAdminBusy(true);
    try {
      const d = await adminApi("users/reset-password",
        { method:"POST", body: JSON.stringify({ id:u.id, password: pw }) });
      if (d.ok) { setUsersMsg(`✓ Passwort für ${u.email} gesetzt.`); setPwInputs(p=>({...p,[u.id]:""})); }
      else setUsersMsg(d.error || "Fehler.");
    } catch(e) { setUsersMsg("Server nicht erreichbar."); }
    setAdminBusy(false);
  }
  async function deleteUser(u) {
    if (!window.confirm(`Benutzer „${u.email}" endgültig löschen?\n\nAlle Daten (Spots, Equipment, Sessions, Profil, Einstellungen) werden unwiderruflich entfernt.`)) return;
    setUsersMsg(""); setAdminBusy(true);
    try {
      const d = await adminApi("users/delete",
        { method:"POST", body: JSON.stringify({ id:u.id }) });
      if (d.ok) { setUsersMsg(`✓ Benutzer ${u.email} gelöscht.`); await loadUsers(); }
      else { setUsersMsg(d.error || "Fehler."); setAdminBusy(false); }
    } catch(e) { setUsersMsg("Server nicht erreichbar."); setAdminBusy(false); }
  }

  // Remember a location in the rolling "last 5" history (dedupe by coords,
  // most-recent first). Covers both manual entries and the GPS location.
  //
  // Source of truth is the SERVER (per-user) — iOS Safari silently drops
  // localStorage (Private Browsing / "Block All Cookies" / ITP purge), so the
  // old localStorage-only list kept vanishing on reload. We still mirror to
  // localStorage as an offline cache. Pass {active:true} to also persist it as
  // the saved/default spot ("★ merken").
  function pushRecent(l, opts) {
    if(!l || l.lat==null || l.lon==null) return;
    const active = !!(opts && opts.active);
    const key = x => `${(+x.lat).toFixed(4)},${(+x.lon).toFixed(4)}`;
    const k = key(l);
    const entry = { lat:+l.lat, lon:+l.lon, name:l.name };
    const next = [entry, ...recent.filter(r=>key(r)!==k)].slice(0,8);
    setRecent(next); saveStored("wf_loc_recent", next);
    if(active) saveStored("wf_loc", l);
    fetch("/api/locations",{method:"POST",credentials:"include",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({lat:+l.lat,lon:+l.lon,name:l.name,setActive:active})})
      .then(r=>r.ok?r.json():null)
      .then(d=>{ if(d&&Array.isArray(d.recent)){ setRecent(d.recent); saveStored("wf_loc_recent",d.recent); } })
      .catch(()=>{});
  }

  const S={
    wrap:{fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",background:C.bg,color:C.text,minHeight:"100vh",fontSize:14},
    hdr:{background:C.headerBg,borderBottom:`1px solid ${C.border}`,padding:"10px 16px",backdropFilter:"blur(20px)",display:"flex",flexDirection:"column",gap:4,position:"sticky",top:"calc(env(safe-area-inset-top) + 48px)",zIndex:100},
    hdrRow1:{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8},
    hdrRow2:{display:"flex",alignItems:"center",justifyContent:"flex-end",flexWrap:"wrap",gap:6},
    locBar:{background:C.panel,borderBottom:`1px solid ${C.border}`,padding:"12px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8},
    riderBar:{background:C.panel,borderBottom:`1px solid ${C.border}`,borderTop:`1px solid ${C.border}`,padding:"14px 20px"},
    main:{padding:"14px clamp(10px,3vw,18px) calc(40px + env(safe-area-inset-bottom))",maxWidth:1200,margin:"0 auto"},
    card:{background:C.panel,border:`1px solid ${C.border2}`,borderRadius:14,padding:"16px 20px",marginBottom:12,boxShadow:"0 1px 3px rgba(0,0,0,0.3),0 1px 2px rgba(0,0,0,0.2)"},
    sec:{fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",fontSize:11,color:C.muted,letterSpacing:"0.01em",marginBottom:8},
    btn:{background:C.signal,color:"#fff",border:"none",borderRadius:10,fontWeight:700,fontSize:14,padding:"10px 20px",cursor:"pointer"},
    btnG:{background:"transparent",border:`1px solid ${C.border2}`,color:C.muted,borderRadius:8,fontSize:13,padding:"8px 14px",cursor:"pointer"},
    inp:{background:C.bg,border:`1px solid ${C.border2}`,color:C.text,borderRadius:8,padding:"8px 12px",fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",fontSize:12,outline:"none"},
    fl:{fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",fontSize:11,color:C.muted,letterSpacing:"0",display:"block",marginBottom:4},
    fi:{background:C.bg,border:`1px solid ${C.border2}`,color:C.text,borderRadius:8,padding:"0 10px",fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",fontSize:14,outline:"none",height:44,width:"100%",boxSizing:"border-box"},
    grid2:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:14,marginBottom:12},
    grid6:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:10,marginBottom:12},
    cw:{height:190}, cwL:{height:210},
  };

  return (
    <div style={S.wrap}>
      {/* HEADER */}
      <header style={S.hdr}>
        {/* Row 1: logo + Spenden + clock */}
        <div style={S.hdrRow1}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <svg width="38" height="38" viewBox="0 0 32 32" fill="none" style={{display:"block",flexShrink:0}} aria-label="WindFoil">
              <path d="M5 11.5h11.5a2.7 2.7 0 1 0-2.7-2.7" stroke={C.signal} strokeWidth="2.6" strokeLinecap="round"/>
              <path d="M5 20.5h15a2.7 2.7 0 1 1-2.7 2.7" stroke={C.signal} strokeWidth="2.6" strokeLinecap="round"/>
              <path d="M5 16h6.6a2.3 2.3 0 1 0-2.3-2.3" stroke={C.muted} strokeWidth="2.4" strokeLinecap="round"/>
            </svg>
            <div>
              <div style={{fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",fontWeight:600,fontSize:15,letterSpacing:"0.06em",color:C.text}}>WindFoil</div>
              <div style={{fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',sans-serif",fontSize:10,color:C.muted}}>{t('version_label')}</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <a href="https://paypal.me/boehmemaik" target="_blank" rel="noopener noreferrer"
              title={t('footer_support_title')}
              style={{background:"transparent",border:`1px solid ${C.border2}`,color:C.muted,borderRadius:8,padding:"5px 12px",fontSize:11,cursor:"pointer",textDecoration:"none",lineHeight:"1.6"}}>
              {t('footer_donate')}
            </a>
            <span style={{fontFamily:"monospace",fontSize:13,color:C.signal,minWidth:44,textAlign:"right"}}>{clock}</span>
          </div>
        </div>
        {/* Row 2: controls */}
        <div style={S.hdrRow2}>
          <span style={{display:"flex",gap:6,fontSize:9,fontFamily:"monospace"}}>
            <span title="Forecast API">FC:{apiStatus.forecast}</span>
            <span title="Historical API">ERA5:{apiStatus.historical}</span>
          </span>
          {/* Sport-Umschalter */}
          <div style={{display:"flex",gap:3}}>
            {[{k:"foil",lk:"sport_foil"},{k:"kite",lk:"sport_kite"}].map(({k,lk})=>(
              <button key={k} onClick={()=>setSport(k)} style={{background:sport===k?C.signal:"transparent",border:`1px solid ${sport===k?C.signal:C.border2}`,color:sport===k?"#fff":C.muted,borderRadius:8,padding:"5px 12px",fontSize:10,cursor:"pointer"}}>
                {t(lk)}
              </button>
            ))}
          </div>
          <div style={{display:"flex",gap:3}}>
            {["ms","kn","bf"].map(u=>(
              <button key={u} onClick={()=>setWindUnit(u)} style={{background:windUnit===u?C.signal:"transparent",border:`1px solid ${windUnit===u?C.signal:C.border2}`,color:windUnit===u?"#fff":C.muted,borderRadius:8,padding:"5px 12px",fontSize:10,cursor:"pointer",textTransform:"uppercase"}}>
                {u==="ms"?"m/s":u==="kn"?"kn":"BF"}
              </button>
            ))}
          </div>
          <button onClick={()=>setTheme(theme==="light"?"dark":"light")}
            title={theme==="light"?"Dark Mode":"Light Mode"}
            style={{background:"transparent",border:`1px solid ${C.border2}`,color:C.muted,borderRadius:8,padding:"5px 12px",fontSize:13,cursor:"pointer",lineHeight:1.2}}>
            {theme==="light"?"☾":"☀"}
          </button>
          <button onClick={()=>{ const nl=langState==="de"?"en":"de"; setLangState(nl); savePref("wf_lang",nl); }}
            style={{background:"transparent",border:`1px solid ${C.border2}`,color:C.muted,borderRadius:8,padding:"5px 12px",fontSize:10,cursor:"pointer"}}>
            {langState==="de"?"EN":"DE"}
          </button>
          {activeUsers!=null && <span title={t('active_users_title')} style={{fontFamily:"monospace",fontSize:10,color:C.muted,display:"flex",alignItems:"center",gap:3}}>
            <span style={{width:6,height:6,borderRadius:"50%",background:C.go,display:"inline-block"}}/>
            {activeUsers}
          </span>}
        </div>
      </header>

      {/* LOC BAR */}
      <div style={S.locBar}>
        <div style={{display:"flex",alignItems:"center",gap:10,fontSize:15}}>
          
          <b style={{color:"#fff",fontSize:16,letterSpacing:"0.02em"}}>{loc.name}</b>
          <span style={{fontFamily:"monospace",fontSize:11,color:C.sky}}>{loc.lat.toFixed(4)}°N, {loc.lon.toFixed(4)}°E</span>
          {spotCal && spotCal.rolling!=null && (
            <span title={`Abhebe-Schwellenwert aus ${spotCal.samples} Session(s) an diesem Spot — gilt nur lokal`}
              style={{fontFamily:"monospace",fontSize:10,color:C.go,background:"rgba(61,220,132,0.12)",border:`1px solid ${C.go}`,borderRadius:4,padding:"2px 7px"}}>
              {t('loc_calibrated',{kn:spotCal.rolling})}
            </span>
          )}
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          <button style={{...S.btnG,borderColor:locSaved?C.go:C.border2,color:locSaved?C.go:C.muted}}
            title={t('loc_remember')}
            onClick={()=>{ pushRecent(loc,{active:true}); setLocSaved(true); setTimeout(()=>setLocSaved(false),2000); }}>
            {locSaved ? t('loc_remembered') : t('loc_remember')}
          </button>
          <button style={S.btnG} onClick={()=>setShowLoc(true)}>{t('loc_change')}</button>
          <button style={{...S.btnG,borderColor:C.signal,color:C.signal}}
            title={t('loc_feedback')}
            onClick={()=>setShowFeedback(true)}>{t('loc_feedback')}</button>
        </div>
      </div>

      {/* RIDER BAR */}
      <div style={S.riderBar}>
        <div style={{fontFamily:"monospace",fontSize:12,color:C.signal,marginBottom:12,fontWeight:600}}>{sport==="kite"?t('profile_kite'):t('profile_foil')} &amp; {t('profile_and_equip')}</div>

        {/* Rider fields — unified grid */}
        {sport==="foil" && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(155px,1fr))",gap:10,marginBottom:10}}>
          {[
            {lk:"field_weight",k:"weight",step:1,min:40,max:150},
            {lk:"field_wing",k:"wingSize",step:.5,min:2,max:12},
          ].map(f=>(
            <div key={f.k}>
              <label style={S.fl}>{t(f.lk)}</label>
              <input type="number" value={ri[f.k]} step={f.step} min={f.min} max={f.max}
                onChange={e=>setRi(r=>({...r,[f.k]:parseFloat(e.target.value)}))}
                style={S.fi} />
            </div>
          ))}
          <div>
            <label style={S.fl}>{t('field_skill')}</label>
            <select value={ri.skill} onChange={e=>setRi(r=>({...r,skill:e.target.value}))} style={S.fi}>
              {["beginner","intermediate","advanced","pro"].map(s=><option key={s} value={s}>{t(`skill_${s}`)}</option>)}
            </select>
          </div>
          <div>
            <label style={S.fl} title={t('field_plane_kn_title')}>{t('field_plane_kn')}</label>
            <input type="number" value={ri.planeKn} step={0.5} min={4} max={30} placeholder={t('field_plane_placeholder')}
              onChange={e=>setRi(r=>({...r,planeKn:e.target.value}))}
              style={S.fi} />
          </div>
        </div>}

        {/* ── KITE-MODUS ── */}
        {sport==="kite" && <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:10}}>
          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            <label style={{fontFamily:"monospace",fontSize:11,color:C.muted}}>{t('field_weight')}</label>
            <input type="number" value={kiteRi.weight} step={1} min={40} max={150}
              onChange={e=>setKiteRi(r=>({...r,weight:parseFloat(e.target.value)}))}
              style={{...S.inp,width:100,fontSize:13}} />
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            <label style={{fontFamily:"monospace",fontSize:11,color:C.muted}}>{t('kite_model_label')}</label>
            <select value={kiteRi.kiteModel}
              onChange={e=>{
                const model=e.target.value;
                const firstSize=CRAZYFLY_KITES.find(k=>k.model===model)?.sizes[0]?.m??9;
                setKiteRi(r=>({...r,kiteModel:model,kiteSize:firstSize}));
              }}
              style={{...S.inp,width:120,fontSize:13}}>
              {CRAZYFLY_KITES.map(k=><option key={k.model} value={k.model}>{k.model}</option>)}
            </select>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            <label style={{fontFamily:"monospace",fontSize:11,color:C.muted}}>{t('kite_size_label')}</label>
            <select value={kiteRi.kiteSize}
              onChange={e=>setKiteRi(r=>({...r,kiteSize:parseInt(e.target.value)}))}
              style={{...S.inp,width:300,fontSize:13}}>
              {(CRAZYFLY_KITES.find(k=>k.model===kiteRi.kiteModel)?.sizes??[]).map(s=>{
                const adjW=calcKiteWindow(s.minKn,s.maxKn,"intermediate",kiteRi.weight);
                return <option key={s.m} value={s.m}>{s.m} m  ·  Hersteller {s.minKn}–{s.maxKn} kn  ·  für {kiteRi.weight}kg {Math.round(msToKn(adjW.minWind))}–{Math.round(msToKn(adjW.maxWind))} kn</option>;
              })}
            </select>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            <label style={{fontFamily:"monospace",fontSize:11,color:C.muted}}>{t('field_skill')}</label>
            <select value={kiteRi.skill} onChange={e=>setKiteRi(r=>({...r,skill:e.target.value}))}
              style={{...S.inp,width:140,fontSize:13}}>
              {["beginner","intermediate","advanced","pro"].map(s=><option key={s} value={s}>{t(`skill_${s}`)}</option>)}
            </select>
          </div>
        </div>}

        {/* Action buttons */}
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}}>
          <button style={{...S.btn,flex:"1 1 180px",touchAction:"manipulation"}}
            onClick={()=>{ if(sport==="kite"){ setKiteRider({...kiteRi}); } else { setRider({...ri}); } setActiveDay(0); }}>{t('btn_analyse')}</button>
          <button style={{...S.btn,flex:"1 1 180px",background:"transparent",border:`1px solid ${C.go}`,color:C.go,touchAction:"manipulation"}}
            onClick={()=>{ savePref("wf_rider",ri); setRider({...ri}); setProfileSaved(true); setTimeout(()=>setProfileSaved(false),2000); }}>
            {profileSaved ? t('btn_profile_saved') : t('btn_save_profile')}
          </button>
        </div>

        {/* EQUIPMENT MANAGER */}
        <div style={{paddingTop:12,borderTop:`1px solid ${C.border}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
            <span style={{fontFamily:"monospace",fontSize:12,color:C.muted}}>{t('equip_title')}</span>
            <label style={{display:"flex",alignItems:"center",gap:6,fontSize:11,color:useGear?C.go:C.muted,cursor:"pointer"}}>
              <input type="checkbox" checked={useGear} onChange={e=>{setUseGear(e.target.checked); savePref("wf_usegear",e.target.checked); setActiveDay(0);}} />
              {t('equip_auto_select')}
            </label>
          </div>

          {/* existing gear chips */}
          {gear.length>0 && (
            <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:10}}>
              {gear.map(g=>{
                const isRec = useGear && dayData?.pickedGear?.id===g.id;
                return (
                <div key={g.id} style={{display:"flex",alignItems:"center",gap:6,background:isRec?`${C.go}1e`:C.bg,border:`1px solid ${isRec?C.go:C.border2}`,borderRadius:6,padding:"5px 8px",fontSize:11}}>
                  {isRec && <span title="heute empfohlen" style={{color:C.go,fontWeight:700}}>✓</span>}
                  <span style={{color:isRec?C.go:C.text,fontWeight:isRec?700:400}}>{g.name||`${g.wing}m²`}</span>
                  <span style={{color:C.muted,fontFamily:"monospace",fontSize:10}}>{g.wing}m²{g.planeKn?` · ab ${g.planeKn}kn`:""}</span>
                  <button onClick={()=>{const ng=gear.filter(x=>x.id!==g.id); setGear(ng); savePref("wf_gear",ng); setActiveDay(0);}}
                    style={{background:"none",border:"none",color:C.stop,cursor:"pointer",fontSize:13,padding:0,lineHeight:1}}>×</button>
                </div>
                );})}
            </div>
          )}

          {/* add new gear — unified grid */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))",gap:8,alignItems:"end"}}>
            <div>
              <label style={S.fl}>{t('equip_name')}</label>
              <input value={newGear.name} placeholder={t('equip_name_placeholder')} onChange={e=>setNewGear(g=>({...g,name:e.target.value}))} style={{...S.fi,height:38}} />
            </div>
            <div>
              <label style={S.fl}>{t('equip_wing')}</label>
              <input type="number" step={0.5} value={newGear.wing} onChange={e=>setNewGear(g=>({...g,wing:e.target.value}))} style={{...S.fi,height:38}} />
            </div>
            <div>
              <label style={S.fl}>{t('equip_plane')}</label>
              <input type="number" step={0.5} value={newGear.planeKn} placeholder="opt." onChange={e=>setNewGear(g=>({...g,planeKn:e.target.value}))} style={{...S.fi,height:38}} />
            </div>
            <div>
              <label style={S.fl}>&nbsp;</label>
              <button style={{...S.btn,width:"100%",height:38,fontSize:11,padding:0,touchAction:"manipulation"}}
                onClick={()=>{
                  if(!newGear.wing) return;
                  const entry={...newGear,id:Date.now()};
                  const ng=[...gear,entry];
                  setGear(ng); savePref("wf_gear",ng);
                  setNewGear({name:"",wing:"5.0",planeKn:""});
                  setActiveDay(0);
                }}>{t('equip_add')}</button>
            </div>
          </div>
          {useGear && gear.length===0 && (
            <p style={{fontSize:10,color:C.caution,marginTop:8}}>{t('equip_none_hint')}</p>
          )}
        </div>
      </div>

      <div style={S.main}>

        {/* LOADING */}
        {loading && (
          <div style={{textAlign:"center",padding:"60px 0",color:C.muted}}>
            <div style={{fontSize:40,marginBottom:12,display:"inline-block",animation:"spin 1s linear infinite"}}>⟳</div>
            <p style={{fontFamily:"monospace",fontSize:13,marginBottom:6}}>{loadMsg}</p>
            <p style={{fontFamily:"monospace",fontSize:10,color:C.dim}}>{t('loading_demo_hint')}</p>
          </div>
        )}

        {!loading && forecast && dayData && (
          <>
            {/* BADGES ROW */}
            <div style={{display:"flex",flexWrap:"wrap",gap:7,marginBottom:12}}>
              {[
                {icon:"",label:t('badge_avg',{w:fmtW(dayData.avgW,windUnit)}),c:dayData.avgW>=dayData.win.optMin&&dayData.avgW<=dayData.win.optMax?C.go:dayData.avgW<dayData.win.minWind?C.stop:C.caution},
                {icon:"",label:t('badge_max_gust',{w:fmtW(dayData.maxG,windUnit)}),c:dayData.maxG>dayData.win.maxWind?C.stop:C.caution},
                {icon:"",label:t('badge_max_temp',{t:dayData.maxT.toFixed(0)}),c:C.sky},
                {icon:dayData.thInfo.icon,label:thermikLabel(dayData.thInfo),c:dayData.thInfo.color},
                ...(()=>{ // Correction badge: shows WHERE the thermal boost comes from.
                  const tc=dayData.thermal;
                  if(tc && tc.source==="mos"){
                    const sign = tc.addMs<0 ? "−" : "+";
                    return [{icon:"",label:t('badge_mos_corr',{sign,w:fmtW(Math.abs(tc.addMs),windUnit),n:tc.n}),c:C.signal}];
                  }
                  if(tc && tc.source==="blend"){
                    const pct=Math.round(tc.mosWeight*100);
                    return [{icon:"",label:t('badge_mos_blend',{pct,rest:100-pct}),c:C.signal}];
                  }
                  return dayData.sb.active?[{icon:"",label:t('badge_seabreeze',{w:fmtW(dayData.sb.boost,windUnit)}),c:C.sky}]:[];
                })(),
              ].map((b,i)=>(
                <div key={i} style={{border:`1px solid ${b.c}`,borderRadius:4,padding:"6px 10px",fontSize:12,color:b.c,display:"flex",alignItems:"center",gap:6,background:C.surface}}>
                  {b.label}
                </div>
              ))}
            </div>

            {/* DAY TABS */}
            <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
              {dayNames.map((name,d)=>{
                const rawSc=dayScores[d];
                const tabConf=(d===0 && stationCmp?.available)?stationCmp.confidence:null;
                const sc=tabConf!=null?applyConfidence(rawSc,tabConf).score:rawSc;
                const active=d===activeDay;
                const uncertain=d>=4;
                return(
                  <button key={d} onClick={()=>setActiveDay(d)} style={{
                    background:active?C.signal:C.surface, border:`1px solid ${active?C.signal:C.border2}`,
                    color:active?"#fff":C.muted, borderRadius:8, padding:"8px 14px", cursor:"pointer",
                    display:"flex", flexDirection:"column", alignItems:"center", gap:2, minWidth:90,
                    opacity:uncertain?0.72:1 }}>
                    
                    <span style={{fontFamily:"monospace",fontSize:10}}>{name}</span>
                    <span style={{fontFamily:"monospace",fontWeight:600,fontSize:18,color:active?"#fff":sc2col(sc)}}>{sc}</span>
                    {uncertain&&<span style={{fontSize:7,color:active?"rgba(255,255,255,.6)":C.caution,fontFamily:"monospace",letterSpacing:"0.05em"}}>{t('day_uncertain')}</span>}
                  </button>
                );
              })}
            </div>

            {/* FOIL-SCORE */}
            {(()=>{
              const conf = (activeDay===0 && stationCmp?.available) ? stationCmp.confidence : null;
              const adj = applyConfidence(dayData.dayScore, conf);
              const cc = classifyConfidence(conf);
              const scoreColor = sc2col(adj.score);
              return (
                <section aria-labelledby="score-card-title" style={{...S.card,marginBottom:12,display:"flex",alignItems:"center",gap:20,flexWrap:"wrap",borderLeft:`3px solid ${scoreColor}`}}>
                  <div style={{textAlign:"center",minWidth:100}}>
                    <div style={{fontFamily:"monospace",fontWeight:500,fontSize:56,color:scoreColor,lineHeight:1}}>{adj.score}</div>
                    <h2 id="score-card-title" style={{fontFamily:"monospace",fontSize:11,fontWeight:400,color:C.muted,margin:"4px 0 0"}}>{sport==="kite"?t('score_kite'):t('score_foil')}</h2>
                    {adj.adjusted && <div style={{fontSize:9,color:C.caution,marginTop:3}}>{t('score_raw_adj',{raw:dayData.dayScore})}</div>}
                  </div>
                  <div style={{flex:1,minWidth:160}}>
                    {dayData.session && dayData.session.startHour!=null && dayData.dayScore>0 && (
                      <div style={{fontSize:14,color:C.go,fontFamily:"monospace",fontWeight:700,marginBottom:4}}>
                        {t('score_best_time',{from:String(dayData.session.startHour).padStart(2,"0"),to:String(dayData.session.endHour).padStart(2,"0")})}
                      </div>
                    )}
                    {sport!=="kite" && dayData.wingPlan && (
                      <div style={{fontSize:18,color:C.text,fontFamily:"monospace",fontWeight:700,marginBottom:6}}>
                        {t('score_wing_size',{plan:dayData.wingPlan})}
                      </div>
                    )}
                    {sport!=="kite" && dayData.wingPlan && dayData.sessGust>dayData.win.optMax && quiver && quiver.some(q=>q.wing<dayData.pickedWing) && (
                      <div style={{fontSize:14,color:C.cautionText,marginBottom:6}}>
                        {t('score_gust_cap',{g:fmtW(dayData.sessGust,windUnit)})}
                      </div>
                    )}
                    {dayData.pickedGear ? (
                      <div style={{display:"inline-flex",alignItems:"center",gap:8,flexWrap:"wrap",background:C.surface,border:`1px solid ${C.border2}`,borderRadius:8,padding:"7px 12px"}}>
                        <span style={{fontFamily:"monospace",fontSize:11,color:C.muted}}>{t('score_auto_rec')}</span>
                        <b style={{fontSize:15,color:C.go,fontFamily:"monospace"}}>{dayData.pickedGear.name||`${dayData.pickedGear.wing} m²`}</b>
                        <span style={{fontSize:11,color:C.muted}}>· {dayData.pickedGear.wing} m² · {rider.weight} kg</span>
                      </div>
                    ) : (
                      <div style={{fontSize:11,color:C.muted}}>{sport==="kite"?`${kiteRider.kiteModel} ${kiteRider.kiteSize}m · ${kiteRider.weight}kg · ${kiteRider.skill}`:`${rider.weight}kg · ${rider.wingSize}m²${rider.planeKn?` · ab ${rider.planeKn}kn`:""}`}</div>
                    )}
                    {sport==="kite" && kiteHint && (
                      <div style={{marginTop:8,fontSize:12,color:C.muted,lineHeight:1.7}} dangerouslySetInnerHTML={{__html:kiteHint}} />
                    )}
                    {conf!=null && (
                      <div style={{marginTop:6,fontSize:11,color:cc.color}}>{cc.icon} {confidenceLabel(cc)} ({conf}%)</div>
                    )}
                    {dayData.liveBoost?.applied && (
                      <div style={{marginTop:6,fontSize:10,color:C.signal,fontFamily:"monospace"}}>
                        {dayData.liveBoost.nowKn != null
                          ? `↑ Live-Station ${dayData.liveBoost.station}: jetzt ~${dayData.liveBoost.nowKn} kn`
                          : `↑ an Live-Station ${dayData.liveBoost.station} angepasst (×${dayData.liveBoost.k})`}
                      </div>
                    )}
                    {dayData.measuredCorr?.applied && (
                      <div style={{marginTop:6,fontSize:10,color:C.signal,fontFamily:"monospace"}}>
                        ↑ an Station {dayData.measuredCorr.station}{dayData.measuredCorr.km >= 2 ? ` (~${dayData.measuredCorr.km} km)` : ""} angepasst
                      </div>
                    )}
                    {forecast?.__model && MODEL_LABELS[forecast.__model] && (
                      <div style={{marginTop:6,fontSize:10,color:C.muted,fontFamily:"monospace"}}>
                        {t('source_label')} {MODEL_LABELS[forecast.__model]}
                        {(dayData.thermal?.source==="neural_mos"||dayData.thermal?.source==="neural_blend")
                          ? ` + ${t('neural_mos')}${dayData.thermal.subtype==="situativ" ? " (situativ)" : dayData.thermal.subtype==="table" ? " (Tabelle)" : ""}`
                          : (dayData.thermal?.source==="mos"||dayData.thermal?.source==="blend") ? ` + ${t('mos_label')}` : ""}
                        {dayData.thermal?.stationKey && (dayData.thermal?.source==="neural_mos"||dayData.thermal?.source==="neural_blend"||dayData.thermal?.source==="mos"||dayData.thermal?.source==="blend")
                          ? ` · ${dayData.thermal.stationKey}${dayData.thermal.stationKm != null ? ` ${dayData.thermal.stationKm} km` : ""}`
                          : ""}
                        {dayData.liveBoost?.applied ? ` + ${t('live_station')}` : dayData.measuredCorr?.applied ? ` + ${t('meas_station')}` : ""}
                        {mosNoStation
                          ? ` · ${t('mos_tier_none')}`
                          : mos?.neuralEval
                            ? (mos.neuralEval.tier === 'validated'
                              ? ` · ${t('mos_tier_validated')}`
                              : <span title={(mos.neuralEval.tierReasons||[]).map(r=>t(`mos_reason_${r}`)).join(", ") || undefined}>{` · ${t('mos_tier_provisional')}`}</span>)
                            : ""}
                      </div>
                    )}
                    {mos?.meltemProb != null && (
                      <div style={{marginTop:6,fontSize:10,fontFamily:"monospace",
                        color: mos.meltemProb >= 0.6 ? C.go : mos.meltemProb >= 0.35 ? C.caution : C.muted}}>
                        {t('foil_info_meltemi',{pct:Math.round(mos.meltemProb * 100)})}
                        {mos.neuralActive ? t('foil_info_neural') : ""}
                      </div>
                    )}
                  </div>
                </section>
              );
            })()}

            {/* FOIL WINDOW */}
            <div style={S.card}>
              <div style={S.sec}>{sport==="kite"?t('kite_window_title'):t('foil_window_title')}</div>
              {meas && <div style={{fontSize:10,color:C.muted,fontFamily:"monospace",marginBottom:6}}>
                Weiß/rot = echte Station ({measured.source}{measured.km>=2?`, ~${measured.km} km entfernt`:""}{measured.latest?`, zuletzt ${measured.latest}`:""}) vs. Forecast (blau/orange)
              </div>}
              {live && live.wind!=null && <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",margin:"2px 0 8px",padding:"6px 10px",borderRadius:8,background:"rgba(61,220,132,0.08)",border:`1px solid ${C.go}44`,fontSize:11}}>
                <span style={{display:"inline-flex",alignItems:"center",gap:5,color:C.go,fontWeight:600,whiteSpace:"nowrap"}}>
                  <span style={{width:7,height:7,borderRadius:"50%",background:live.sensorOk?C.go:C.stop}} />
                  {t('live_now_label')}
                </span>
                <span style={{color:C.text,fontFamily:"monospace"}}>
                  {fmtW(live.wind,windUnit)} {unitLabel(windUnit)}
                  {live.gust!=null && <> · Böe {fmtW(live.gust,windUnit)}</>}
                  {live.dir!=null && <> · {compass(live.dir)} {Math.round(live.dir)}°</>}
                </span>
                <span style={{color:C.muted,fontFamily:"monospace",fontSize:10}}>
                  {live.source}{live.time?` · ${live.time}`:""}{live.sensorOk?"":t('live_sensor_lost')}
                </span>
              </div>}
              <div style={S.cwL} role="img" aria-label={sizesAria}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={windData} margin={{top:5,right:5,bottom:gearByHour&&gearByHour.some(g=>g)?20:5,left:5}}>
                    {/* Zuerst gerendert ⇒ liegt unter allen Linien. */}
                    {dayData.ens && <Area yAxisId="l" dataKey="band" name="Modell-Streuung" stroke="none" fill={C.sky} fillOpacity={0.12} isAnimationActive={false} legendType="none" />}
                    <CartesianGrid {...gr} />
                    <XAxis dataKey="h" {...ax} interval={gearByHour?0:3} tick={gearByHour?<FensterTick ghour={gearByHour.slice(6)} lbls={dayData.labels.slice(6)}/>:undefined} />
                    <YAxis yAxisId="l" {...ax} />
                    <YAxis yAxisId="r" orientation="right" domain={[0,100]} {...ax} tick={{...ax.tick,fill:C.go}} />
                    <Tooltip {...TT} />
                    <Legend verticalAlign="top" wrapperStyle={{fontSize:10,fontFamily:"monospace",color:C.muted,paddingBottom:4}} />
                    <Line yAxisId="l" type="monotone" dataKey="wind" name={t('wind_label',{u:unitLabel(windUnit)})} stroke={C.sky} strokeWidth={2} dot={false} />
                    <Line yAxisId="l" type="monotone" dataKey="gust" name={t('gust_label',{u:unitLabel(windUnit)})} stroke={C.signal} strokeDasharray="4 3" strokeWidth={1.5} dot={false} />
                    {meas && windData.some(d=>d.mwind!=null) && <Line yAxisId="l" type="monotone" dataKey="mwind" name={t('mwind_label',{u:unitLabel(windUnit)})} stroke={C.text} strokeWidth={2} dot={false} connectNulls />}
                    {meas && windData.some(d=>d.mgust!=null) && <Line yAxisId="l" type="monotone" dataKey="mgust" name={t('mgust_label',{u:unitLabel(windUnit)})} stroke={C.stop} strokeDasharray="2 2" strokeWidth={1.5} dot={false} connectNulls />}
                    {(()=>{ // live "now" marker — only on today's tab, at the current clock hour
                      if(!(live && activeDay===0 && live.wind!=null && live.time)) return null;
                      const lh=`${live.time.slice(0,2)}:00`;
                      if(!windData.some(d=>d.h===lh)) return null;
                      return <ReferenceDot yAxisId="l" x={lh} y={cvt(live.wind,windUnit)} r={5} fill={C.go} stroke="#fff" strokeWidth={1.5} ifOverflow="extendDomain" label={{value:"Live",position:"top",fontSize:9,fill:C.go,fontFamily:"monospace"}} />;
                    })()}
                    <Line yAxisId="r" type="monotone" dataKey="score" name={sport==="kite"?t('kite_score_chart'):t('foil_score_chart')} stroke={C.go} strokeWidth={1.5} dot={false} strokeOpacity={0.8} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* CRAZYFLY REFERENCE PANEL (kite mode only) */}
            {sport==="kite" && (
              <div style={S.card}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:4}}>
                  <span style={S.sec}>{t('kite_window_ref')}</span>
                  <span style={{fontFamily:"monospace",fontSize:9,color:C.muted}}>crazyflykites.com · Stand 2026</span>
                </div>
                <div style={{fontSize:10,color:C.muted,marginBottom:10,lineHeight:1.5}}>
                  {lang==="en"
                    ? <>Manufacturer specs (reference weight ~80 kg). Second column shows your adjusted window for <b style={{color:C.text}}>{kiteRider.weight} kg · {t(`skill_${kiteRider.skill}`)}</b>.</>
                    : <>Herstellerangaben (Referenzgewicht ~80 kg). Die zweite Spalte zeigt dein angepasstes Fenster für <b style={{color:C.text}}>{kiteRider.weight} kg · {t(`skill_${kiteRider.skill}`)}</b>.</>}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:8}}>
                  {CRAZYFLY_KITES.map(kite=>(
                    <div key={kite.model} style={{background:C.bg,border:`1px solid ${kiteRider.kiteModel===kite.model?C.signal:C.border2}`,borderRadius:6,padding:"10px 12px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:6}}>
                        <b style={{fontFamily:"monospace",fontSize:12,color:kiteRider.kiteModel===kite.model?C.signal:C.text}}>{kite.model}</b>
                        <span style={{fontSize:9,color:C.muted}}>{kite.desc}</span>
                      </div>
                      <div style={{display:"grid",gridTemplateColumns:"auto 1fr 1fr",gap:"3px 8px",fontSize:10,color:C.dim,marginBottom:4,paddingLeft:6}}>
                        <span></span><span>{t('ref_manufacturer')}</span><span>{kiteRider.weight} kg</span>
                      </div>
                      {kite.sizes.map(s=>{
                        const isActive=kiteRider.kiteModel===kite.model&&kiteRider.kiteSize===s.m;
                        const adj=calcKiteWindow(s.minKn,s.maxKn,kiteRider.skill,kiteRider.weight);
                        return(
                          <div key={s.m} style={{display:"grid",gridTemplateColumns:"auto 1fr 1fr",gap:"3px 8px",
                            fontSize:11,color:isActive?C.go:C.muted,marginBottom:3,
                            borderLeft:`2px solid ${isActive?C.go:"transparent"}`,paddingLeft:6}}>
                            <span>{s.m} m</span>
                            <span style={{fontFamily:"monospace",color:C.dim}}>{s.minKn}–{s.maxKn} kn</span>
                            <span style={{fontFamily:"monospace",color:isActive?C.go:C.muted}}>{Math.round(msToKn(adj.minWind))}–{Math.round(msToKn(adj.maxWind))} kn</span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* HARLEM PACE REFERENCE PANEL (foil mode only) */}
            {sport==="foil" && (
              <div style={S.card}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:4}}>
                  <span style={S.sec}>{t('foil_window_ref')}</span>
                  <span style={{fontFamily:"monospace",fontSize:9,color:C.muted}}>Harlem Pace · Stand 2026</span>
                </div>
                <div style={{fontSize:10,color:C.muted,marginBottom:10,lineHeight:1.5}}>
                  {lang==="en"
                    ? <>Manufacturer specs (reference weight {WING_BRANDS[DEFAULT_WING_BRAND].refWeightKg} kg). Second column shows your adjusted window for <b style={{color:C.text}}>{ri.weight} kg · {t(`skill_${ri.skill}`)}</b>.</>
                    : <>Herstellerangaben (Referenzgewicht {WING_BRANDS[DEFAULT_WING_BRAND].refWeightKg} kg). Die zweite Spalte zeigt dein angepasstes Fenster für <b style={{color:C.text}}>{ri.weight} kg · {t(`skill_${ri.skill}`)}</b>.</>}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:8}}>
                  {Object.entries(WING_BRANDS).map(([brandName,brand])=>(
                    <div key={brandName} style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"10px 12px"}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:6}}>
                        <b style={{fontFamily:"monospace",fontSize:12,color:C.text}}>{brandName}</b>
                        <span style={{fontSize:9,color:C.muted}}>{t('ref_freeride')}</span>
                      </div>
                      <div style={{display:"grid",gridTemplateColumns:"auto 1fr 1fr",gap:"3px 8px",fontSize:10,color:C.dim,marginBottom:4,paddingLeft:6}}>
                        <span></span><span>{t('ref_manufacturer')}</span><span>{ri.weight} kg</span>
                      </div>
                      {Object.entries(brand.sizes).map(([sz,data])=>{
                        const size=Number(sz);
                        // Die empfohlene Größe kommt aus dem Quiver — auch ohne eigenes
                        // Material, wo früher stur die Profilgröße hervorgehoben wurde.
                        const activeSize = dayData?.pickedWing ?? parseFloat(ri.wingSize);
                        const isActive = size === activeSize;
                        const adj=wingTableWindow(ri.weight,size,brandName);
                        const adjOk=adj&&!adj.outOfRange;
                        return(
                          <button key={sz} type="button" title={`${size} m² auswählen`}
                            onClick={()=>{ setRi(r=>({...r,wingSize:size})); setRider(r=>({...r,wingSize:size})); setActiveDay(0); }}
                            style={{display:"grid",gridTemplateColumns:"auto 1fr 1fr",gap:"3px 8px",
                            background:"none",border:"none",borderRadius:0,width:"100%",textAlign:"left",
                            font:"inherit",cursor:"pointer",padding:0,
                            fontSize:11,color:isActive?C.goText:C.muted,marginBottom:3,
                            borderLeft:`2px solid ${isActive?C.go:C.border}`,paddingLeft:6}}>
                            <span>{size} m²</span>
                            <span style={{fontFamily:"monospace",color:C.dim}}>{data.rangeKn[0]}–{data.rangeKn[1]} kn</span>
                            <span style={{fontFamily:"monospace",color:isActive?C.goText:C.muted}}>
                              {adjOk?`${Math.round(msToKn(adj.minWind))}–${Math.round(msToKn(adj.maxWind))} kn`:"—"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* QUICK STATS */}
            <div style={S.grid6}>
              {[
                {v:cvt(dayData.avgW,windUnit).toFixed(windUnit==="bf"?0:1),u:unitLabel(windUnit),l:t('stat_avg_wind')},
                {v:cvt(dayData.maxG,windUnit).toFixed(windUnit==="bf"?0:1),u:unitLabel(windUnit),l:t('stat_max_gust')},
                {v:dayData.maxT.toFixed(0),u:"°C",l:t('stat_temp')},
                {v:Math.round(Math.max(...dayData.pres)),u:"hPa",l:t('stat_pres')},
                {v:dayData.maxTh,u:"",l:t('stat_therm_idx')},
                {v:`${cvt(dayData.win.optMin,windUnit).toFixed(windUnit==="bf"?0:1)}–${cvt(dayData.win.optMax,windUnit).toFixed(windUnit==="bf"?0:1)}`,u:unitLabel(windUnit),l:sport==="kite"?t('stat_kite_window'):t('stat_foil_window')},
              ].map((s,i)=>(
                <div key={i} style={{...S.card,marginBottom:0,padding:"10px 12px"}}>
                  <div style={{fontFamily:"monospace",fontWeight:700,fontSize:19,color:"#fff"}}>{s.v}<span style={{fontSize:10,color:C.muted,marginLeft:3}}>{s.u}</span></div>
                  <div style={{fontFamily:"monospace",fontSize:11,color:C.muted,marginTop:4}}>{s.l}</div>
                </div>
              ))}
            </div>

            {/* DETAILS DIVIDER */}
            <div style={{display:"flex",alignItems:"center",gap:10,margin:"20px 0 12px"}}>
              <div style={{flex:1,height:1,background:C.border}} />
              <span style={{fontFamily:"monospace",fontSize:11,color:C.dim,letterSpacing:"0.01em"}}>{t('more_details')}</span>
              <div style={{flex:1,height:1,background:C.border}} />
            </div>
            {/* GRID 2: Direction + Temp */}
            <div style={S.grid2}>
              <div style={S.card}>
                <div style={S.sec}>{t('wind_dir_chart')}</div>
                <div style={S.cw}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart><CartesianGrid {...gr} />
                      <XAxis dataKey="idx" type="number" domain={[0,23]} {...ax} tickFormatter={v=>`${v}:00`} interval={5} />
                      <YAxis dataKey="dir" domain={[0,360]} {...ax} tickFormatter={v=>["N","NE","E","SE","S","SW","W","NW","N"][Math.round(v/45)]||v} />
                      <Tooltip {...TT} formatter={v=>[`${v}°`,t('tooltip_dir')]} />
                      <Scatter data={dirData} fill={C.caution} shape={<DirArrow/>} />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div style={S.card}>
                <div style={S.sec}>{t('temp_chart')}</div>
                <div style={S.cw}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={tempData}><CartesianGrid {...gr} />
                      <XAxis dataKey="h" {...ax} interval={3} />
                      <YAxis {...ax} />
                      <Tooltip {...TT} />
                      <Line type="monotone" dataKey="temp" stroke="#ff6b6b" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* GRID 2: Thermik + Druck */}
            <div style={S.grid2}>
              <div style={S.card}>
                <div style={S.sec}>{t('th_chart')}</div>
                <div style={S.cw}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={thData}><CartesianGrid {...gr} />
                      <XAxis dataKey="h" {...ax} interval={3} />
                      <YAxis domain={[0,100]} {...ax} />
                      <Tooltip {...TT} />
                      <Bar dataKey="th" radius={[2,2,0,0]}>
                        {thData.map((d,i)=><Cell key={i} fill={d.th<25?"rgba(61,220,132,0.75)":d.th<55?"rgba(245,185,66,0.75)":"rgba(232,64,64,0.75)"} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div style={S.card}>
                <div style={S.sec}>{t('pres_chart')}</div>
                <div style={S.cw}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={presData}><CartesianGrid {...gr} />
                      <XAxis dataKey="h" {...ax} interval={3} />
                      <YAxis {...ax} domain={["auto","auto"]} />
                      <Tooltip {...TT} />
                      <Line type="monotone" dataKey="pres" stroke="#a78bfa" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* HISTORICAL */}
            <div style={S.card}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                <span style={S.sec}>{t('hist_chart')}</span>
                <span style={{fontFamily:"monospace",fontSize:9,color:C.muted}}>{apiStatus.historical}</span>
              </div>
              <div style={S.cwL}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={histData}><CartesianGrid {...gr} />
                    <XAxis dataKey="label" {...ax} />
                    <YAxis {...ax} />
                    <Tooltip {...TT} />
                    <Legend wrapperStyle={{fontSize:10,fontFamily:"monospace",color:C.muted}} />
                    <Bar dataKey="era5" name={t('era5_label',{u:unitLabel(windUnit)})} fill="rgba(58,154,217,0.55)" stroke={C.sky} strokeWidth={1} radius={[3,3,0,0]} />
                    <Bar dataKey="prog" name={t('prog_label',{u:unitLabel(windUnit)})} fill="rgba(61,220,132,0.55)" stroke={C.go} strokeWidth={1} radius={[3,3,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* THERMIK BOX */}
            <div style={{...S.card,borderLeft:`3px solid ${C.caution}`,display:"flex",gap:12}}>
              
              <div>
                <strong style={{color:C.caution,fontSize:13}}>{t('th_title',{label:thermikLabel(dayData.thInfo)})}</strong>
                <p style={{fontSize:12,color:C.muted,marginTop:4,lineHeight:1.7}}>
                  {thermikDesc(dayData.thInfo)}
                  {dayData.sb.active&&<><br/><br/><b style={{color:C.sky}}>{t('th_breeze_active')}</b> {regimeLabel(dayData.regime)} ({regimeOrigin(dayData.regime)}) +{fmtW(dayData.sb.boost,windUnit)} ~{dayData.regime.peakHour}:00. {Math.round(dayData.sb.align*100)}%.</>}
                </p>
              </div>
            </div>

            {/* STATION vs MODEL COMPARISON (confidence) */}
            <div style={{...S.card,borderLeft:`3px solid ${C.sky}`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
                <span style={S.sec}>{t('station_cmp_title')}</span>
                <span style={{fontFamily:"monospace",fontSize:9,color:C.muted}}>
                  {stationCmpStatus==="loading"?(lang==="en"?"comparing…":"Abgleich…"):stationCmpStatus==="ok"?"aktiv":stationCmpStatus==="unavailable"?"○ keine Station":""}
                </span>
              </div>

              {stationCmpStatus==="loading" && (
                <p style={{fontSize:11,color:C.dim}}>{t('station_cmp_loading')}</p>
              )}

              {stationCmpStatus==="unavailable" && (
                <div style={{fontSize:11,color:C.muted,lineHeight:1.6}}>
                  {lang==="en"
                    ? <>No station backend available. The confidence score requires the proxy (<code style={{color:C.caution}}>proxy-server.js</code>) with a valid Weatherbit API key on your host. Until then, the rating is based solely on model + rider inputs.</>
                    : <>Kein Stations-Backend erreichbar. Der Vertrauens-Score benötigt den Proxy (<code style={{color:C.caution}}>proxy-server.js</code>) mit gültigem Weatherbit-API-Key auf deinem Host. Bis dahin basiert die Bewertung allein auf Modell + Rider-Angaben.</>}
                </div>
              )}

              {stationCmpStatus==="ok" && stationCmp?.available && (()=>{
                const cc = classifyConfidence(stationCmp.confidence);
                const cur = stationCmp.current;
                return (
                  <div>
                    {/* Confidence bar */}
                    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
                      <span style={{fontFamily:"monospace",fontWeight:500,fontSize:32,color:cc.color,lineHeight:1}}>{stationCmp.confidence ?? "–"}%</span>
                      <div style={{flex:1}}>
                        <div style={{fontSize:12,color:cc.color,marginBottom:4}}>{cc.icon} {confidenceLabel(cc)}</div>
                        <div style={{height:6,background:C.bg,borderRadius:8,overflow:"hidden"}}>
                          <div style={{height:"100%",width:`${stationCmp.confidence ?? 0}%`,background:cc.color,transition:"width .4s"}} />
                        </div>
                      </div>
                    </div>

                    {/* Side-by-side comparison */}
                    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:8,marginBottom:10}}>
                      <div style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"8px 10px"}}>
                        <div style={{fontSize:11,color:C.muted,marginBottom:4}}>{t('station_label')}</div>
                        <div style={{fontSize:12,color:C.text}}>{cur?.ok && cur.wind!=null?fmtW(cur.wind,windUnit):"–"}</div>
                        <div style={{fontSize:11,color:C.muted}}>{cur?.ok && cur.dir!=null?Math.round(cur.dir)+"°":"–"} · {cur?.ok && cur.temp!=null?cur.temp.toFixed(0)+"°C":"–"}</div>
                        {cur?.station_id && <div style={{fontFamily:"monospace",fontSize:8,color:C.dim,marginTop:4}}>ID {cur.station_id}</div>}
                      </div>
                      <div style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"8px 10px"}}>
                        <div style={{fontSize:11,color:C.muted,marginBottom:4}}>{t('model_label')}</div>
                        <div style={{fontSize:12,color:C.text}}>{stationCmp.modelCurrentWind!=null?fmtW(stationCmp.modelCurrentWind,windUnit):"–"}</div>
                        <div style={{fontSize:11,color:C.muted}}>{stationCmp.modelCurrentDir!=null?Math.round(stationCmp.modelCurrentDir)+"°":"–"}</div>
                      </div>
                      <div style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"8px 10px"}}>
                        <div style={{fontSize:11,color:C.muted,marginBottom:4}}>{t('bias_window')}</div>
                        <div style={{fontSize:11,color:C.text}}>{t('station_label').split(' ')[0]} {stationCmp.stationHistMeanWind!=null?fmtW(stationCmp.stationHistMeanWind,windUnit):"–"}</div>
                        <div style={{fontSize:11,color:C.muted}}>{t('model_label')} {stationCmp.modelHistMeanWind!=null?fmtW(stationCmp.modelHistMeanWind,windUnit):"–"}</div>
                        {stationCmp.bias?.ok && (
                          <div style={{fontFamily:"monospace",fontSize:8,color:C.dim,marginTop:3}}>
                            {stationCmp.bias.station?.name} · {stationCmp.bias.station?.km}km · {stationCmp.bias.samples}h · {stationCmp.bias.periodStart}…{stationCmp.bias.periodEnd}
                          </div>
                        )}
                      </div>
                      {/* Vierte Zelle — das Grid ist auto-fit/minmax(150px,1fr), passt sich selbst an. */}
                      {dayData?.ens && (()=>{
                        const ph = Math.min(23, Math.max(0, dayData.regime?.peakHour ?? 14));
                        const p10 = dayData.ens.p10[ph], p90 = dayData.ens.p90[ph];
                        const n = dayData.ens.nMembers?.[ph] ?? dayData.ens.members?.length ?? null;
                        return (
                          <div style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"8px 10px"}}>
                            <div style={{fontSize:11,color:C.muted,marginBottom:4}}>{t('model_spread')}</div>
                            <div style={{fontSize:12,color:C.text}}>{p10!=null&&p90!=null?`${fmtW(p10,windUnit)} – ${fmtW(p90,windUnit)}`:"–"}</div>
                            <div style={{fontSize:11,color:C.muted}}>{t('p10_p90_around',{h:String(ph).padStart(2,"0")})}</div>
                            {n!=null && <div style={{fontFamily:"monospace",fontSize:8,color:C.dim,marginTop:4}}>{t('n_member',{n})}</div>}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Divergence notes */}
                    {stationCmp.notes?.length>0 && (
                      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                        {stationCmp.notes.map((n,i)=>(
                          <span key={i} style={{fontFamily:"monospace",fontSize:10,color:C.muted,background:C.bg,border:`1px solid ${C.border2}`,borderRadius:4,padding:"3px 8px"}}>{n}</span>
                        ))}
                      </div>
                    )}

                    <div style={{fontSize:9,color:C.dim,marginTop:10,lineHeight:1.5}}>
                      {t('station_cmp_detail',{src:cur?.source||"Weatherbit"})}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* NEARBY STATIONS */}
            <div style={S.card}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
                <span style={S.sec}>{t('nearby_title',{radius:nearbyRadius?t('nearby_radius',{r:nearbyRadius}):""})}</span>
                <span style={{fontFamily:"monospace",fontSize:9,color:C.muted}}>
                  {nearbyStatus==="loading"?t('nearby_loading'):nearbyStatus==="live"?t('nearby_live'):nearbyStatus==="model"?t('nearby_model'):nearbyStatus==="meta"?t('nearby_meta'):nearbyStatus==="unavailable"?t('nearby_unavail'):""}
                </span>
              </div>
              {nearbyStatus==="loading" && (
                <p style={{fontSize:11,color:C.dim}}>{t('nearby_searching')}</p>
              )}
              {nearbyStatus==="unavailable" && (
                <p style={{fontSize:11,color:C.dim}}>{t('nearby_none')}</p>
              )}
              {nearbyStations.length>0 && (
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:8}}>
                  {nearbyStations.map((st,i)=>{
                    const dirTxt = st.dir!=null ? ["N","NO","O","SO","S","SW","W","NW"][Math.round(st.dir/45)%8] : "–";
                    return (
                      <div key={i} style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"10px 12px"}}>
                        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6,gap:6}}>
                          <b style={{color:C.text,fontSize:12}}>{st.name}</b>
                          <span style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
                            <span style={{fontFamily:"monospace",fontSize:8,color:st.src==="obs"?C.go:C.muted}}
                              title={st.src==="obs"?"Echte Stationsmessung (Weatherbit)":"Modellwind am Stationsstandort (Open-Meteo)"}>
                              {st.src==="obs"?t('nearby_obs'):st.src==="model"?t('nearby_mod'):""}
                            </span>
                            <span style={{fontFamily:"monospace",fontSize:9,color:C.muted}}>{st.km} km</span>
                          </span>
                        </div>
                        <div style={{display:"flex",gap:10,flexWrap:"wrap",fontSize:11,color:C.muted}}>
                          <span style={{color:C.sky}}>{st.wind!=null?fmtW(st.wind,windUnit):"–"}</span>
                          <span style={{color:C.signal}}>⬆ {st.gust!=null?fmtW(st.gust,windUnit):"–"}</span>
                          <span>{dirTxt}</span>
                          <span>{st.temp!=null?st.temp.toFixed(0)+"°":"–"}</span>
                        </div>
                        <div style={{fontFamily:"monospace",fontSize:8,color:C.dim,marginTop:5}}>
                          {st.lat.toFixed(3)}°, {st.lon.toFixed(3)}°{st.country?` · ${st.country}`:""}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div style={{fontSize:9,color:C.dim,marginTop:8,lineHeight:1.5}}>
                {t('nearby_footer')}
              </div>
            </div>

            {/* MANUAL EXTERNAL STATIONS */}
            <div style={S.card}>
              <div style={S.sec}>{t('manual_station_title')}</div>
              <div style={{display:"flex",gap:8,marginBottom:10}}>
                <input type="url" value={stationUrl} onChange={e=>setStationUrl(e.target.value)}
                  placeholder={t('station_url_placeholder')}
                  style={{...S.inp,flex:1}} />
                <button style={{...S.btn,fontSize:11,padding:"5px 12px"}} onClick={()=>{if(stationUrl.trim()){setStations(s=>[...s,{url:stationUrl.trim()}]);setStationUrl("");}}}>
                  {t('manual_station_add')}
                </button>
              </div>
              {stations.map((st,i)=>(
                <div key={i} style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:4,padding:"8px 12px",marginBottom:6,fontSize:11,color:C.muted}}>
                  <b style={{color:C.text,display:"block",marginBottom:3}}>{st.url}</b>
                  {t('manual_station_cors')}
                </div>
              ))}
              {!stations.length&&<p style={{fontSize:11,color:C.dim}}>{t('manual_station_none')}</p>}
            </div>
          </>
        )}
      </div>

      {/* FEEDBACK MODAL */}
      {showFeedback&&(
        <FeedbackModal loc={loc} gear={gear} onClose={()=>setShowFeedback(false)}
          onCalibrated={cal=>setSpotCal(cal&&cal.rolling!=null?cal:null)}
          forecast={forecast ? {source:"foil-score",
            predictedScore:(activeDay===0&&dayData)?dayData.dayScore:null,
            predictedWindKt:(activeDay===0&&dayData)?dayData.midW:null} : null} />
      )}

      {/* LOC MODAL */}
      {showLoc&&(
        <div role="dialog" aria-modal="true" aria-labelledby="loc-modal-title" onKeyDown={e=>{ if(e.key==='Escape') setShowLoc(false); }} style={{position:"fixed",top:0,left:0,right:0,height:"100dvh",background:"rgba(0,0,0,.85)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:16,paddingBottom:"max(16px, env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
          <div style={{background:C.panel,border:`1px solid ${C.border2}`,borderRadius:20,width:"100%",maxWidth:460,maxHeight:"100%",overflow:"auto"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:`1px solid ${C.border}`}}>
              <strong id="loc-modal-title" style={{fontFamily:"monospace",fontSize:14}}>{t('loc_modal_title')}</strong>
              <button onClick={()=>setShowLoc(false)} style={{background:"none",border:"none",color:C.muted,fontSize:16,cursor:"pointer"}}>✕</button>
            </div>
            <div style={{padding:16}}>
              {/* Mein Standort (GPS) */}
              <button autoFocus onClick={useMyLocation} disabled={geoStatus==="loading"}
                style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:8,
                  background:geoStatus==="loading"?C.surface:"rgba(58,154,217,0.12)",
                  border:`1px solid ${C.sky}`,color:C.sky,borderRadius:6,
                  padding:"10px 12px",fontSize:13,fontFamily:"monospace",cursor:geoStatus==="loading"?"wait":"pointer",
                  marginBottom:12}}>
                {geoStatus==="loading"
                  ? <><span style={{display:"inline-block",animation:"spin 1s linear infinite"}}>⟳</span> {t('loc_gps_loading')}</>
                  : <>{t('loc_gps_use')}</>}
              </button>
              {geoError && (
                <div style={{fontSize:11,color:C.caution,lineHeight:1.5,background:"rgba(245,185,66,0.08)",
                  border:`1px solid ${C.caution}`,borderRadius:4,padding:"6px 10px",marginBottom:12}}>
                  {geoError}
                </div>
              )}
              {/* Gespeicherte Spots */}
              {(()=>{
                const SAVED_SPOTS=[
                  {lat:45.2271134,lon:12.3046255,name:"Chioggia",          desc:"AROME-HD · Garbìn/Bora"},
                  {lat:48.0619,   lon:11.1207,   name:"Ammersee Eching",   desc:"GFS · ICON-D2 · Thermik/Föhn"},
                  {lat:48.2989,   lon:11.6178,   name:"Hollerner See",     desc:"GFS · ICON-D2 · Thermik"},
                ];
                return(
                  <div style={{marginBottom:14}}>
                    <div style={{fontFamily:"monospace",fontSize:11,color:C.muted,marginBottom:6}}>{t('loc_spots_section')}</div>
                    <div style={{display:"flex",flexDirection:"column",gap:6}}>
                      {SAVED_SPOTS.map((s,i)=>(
                        <button key={i} onClick={()=>{ setLoc(s); pushRecent(s,{active:true}); setShowLoc(false); }}
                          style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:4,color:C.text,textAlign:"left",padding:"8px 12px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
                          <span>
                            <b style={{display:"block",fontSize:13}}>{s.name}</b>
                            <span style={{fontSize:10,color:C.muted,fontFamily:"monospace"}}>{s.lat.toFixed(4)}°N {s.lon.toFixed(4)}°E · {s.desc}</span>
                          </span>
                          <span style={{fontSize:12,color:C.signal}}>·</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
              {recent.length>0&&(
                <div style={{marginBottom:14}}>
                  <div style={{fontFamily:"monospace",fontSize:11,color:C.muted,marginBottom:6}}>{t('loc_recent_section')}</div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {recent.map((r,i)=>(
                      <button key={i} onClick={()=>{ setLoc(r); pushRecent(r,{active:true}); setShowLoc(false); }}
                        style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:4,color:C.text,textAlign:"left",padding:"8px 12px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
                        <span>
                          <b style={{display:"block",fontSize:13}}>{r.name}</b>
                          <span style={{fontSize:10,color:C.muted,fontFamily:"monospace"}}>{(+r.lat).toFixed(4)}°N {(+r.lon).toFixed(4)}°E</span>
                        </span>
                        <span style={{fontSize:12,color:C.sky}}>↵</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {/* Ort hinzufügen (Google-Maps-Link oder Koordinaten) */}
              <div style={{marginTop:14,borderTop:`1px solid ${C.border}`,paddingTop:14,display:"flex",flexDirection:"column",gap:10}}>
                <div style={{fontFamily:"monospace",fontSize:11,color:C.muted}}>{t('loc_add_section')}</div>
                <div>
                  <label style={{fontFamily:"monospace",fontSize:11,color:C.muted,display:"block",marginBottom:4}}>{t('loc_add_label')}</label>
                  <textarea value={custom.link} rows={3}
                    onChange={e=>{setCustom(c=>({...c,link:e.target.value}));setLinkError("");}}
                    placeholder="https://www.google.com/maps/@36.9833,21.6667,14z&#10;oder: 36.9833, 21.6667"
                    style={{...S.inp,width:"100%",resize:"vertical",lineHeight:1.4}} />
                </div>
                <div>
                  <label style={{fontFamily:"monospace",fontSize:11,color:C.muted,display:"block",marginBottom:4}}>{t('loc_add_name_label')}</label>
                  <input value={custom.name} onChange={e=>setCustom(c=>({...c,name:e.target.value}))}
                    placeholder={parsePlaceName(custom.link)||t('loc_add_name_placeholder')}
                    style={{...S.inp,width:"100%"}} />
                </div>
                {(()=>{ const parsed=parseLocationInput(custom.link);
                  if(custom.link&&parsed&&!parsed.error) return (
                    <div style={{fontSize:11,color:C.go,fontFamily:"monospace",background:"rgba(61,220,132,0.08)",border:`1px solid ${C.go}`,borderRadius:4,padding:"6px 10px"}}>{t('loc_parsed_ok',{lat:parsed.lat.toFixed(4),lon:parsed.lon.toFixed(4)})}</div>);
                  if(custom.link&&parsed&&parsed.error) return (
                    <div style={{fontSize:11,color:C.caution,lineHeight:1.5,background:"rgba(245,185,66,0.08)",border:`1px solid ${C.caution}`,borderRadius:4,padding:"6px 10px"}}>{parsed.error}</div>);
                  return null; })()}
                {linkError && (<div style={{fontSize:11,color:C.stop,fontFamily:"monospace"}}>{linkError}</div>)}
                <button style={S.btn} onClick={()=>{
                  const parsed=parseLocationInput(custom.link);
                  if(!parsed){ setLinkError(t('loc_link_error_empty')); return; }
                  if(parsed.error){ setLinkError(parsed.error); return; }
                  const name=custom.name.trim()||parsePlaceName(custom.link)||`${parsed.lat.toFixed(3)}°N ${parsed.lon.toFixed(3)}°E`;
                  const nl={lat:parsed.lat,lon:parsed.lon,name};
                  setLoc(nl); pushRecent(nl,{active:true}); setCustom({link:"",name:""}); setLinkError(""); setShowLoc(false);
                }}>{t('loc_add_btn')}</button>
                <div style={{fontSize:10,color:C.dim,lineHeight:1.5}}>{t('loc_add_hint')}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{background:C.surface,borderTop:`1px solid ${C.border}`,padding:"8px 20px calc(14px + env(safe-area-inset-bottom))",textAlign:"center",fontFamily:"monospace",fontSize:9,color:C.muted,display:"flex",justifyContent:"center",alignItems:"center",gap:24,flexWrap:"wrap"}}>
        <span>WindFoil Weather Intelligence v3.52.2</span>
        {userEmail && <span style={{color:C.muted}}>{t('auth_logged_as')}: {userEmail}</span>}
        <span>Open-Meteo · ERA5 ECMWF · Rider-Input</span>
        <span>{t('footer_loc',{name:loc.name})}</span>
        <a href="/sardinia.html" style={{color:C.sky,textDecoration:"none"}}>🏝 Sardinien</a>
        <a href="/sizilien.html" style={{color:C.sky,textDecoration:"none"}}>🏝 Sizilien</a>
        <a href="/spanien.html" style={{color:C.sky,textDecoration:"none"}}>🇪🇸 Spanien</a>
        <a href="/lefkada.html" style={{color:C.sky,textDecoration:"none"}}>Lefkada</a>
        <a href="/peloponnes.html" style={{color:C.sky,textDecoration:"none"}}>Peloponnes</a>
        <a href="/italia.html" style={{color:C.sky,textDecoration:"none"}}>🇮🇹 Italien</a>
        <a href="/vergleich.html" style={{color:C.sky,textDecoration:"none"}}>Vergleich</a>
        <a href="/watcher.html" style={{color:C.sky,textDecoration:"none"}}>🔭 Watcher</a>
        <a href="/alarm.html" style={{color:C.sky,textDecoration:"none"}}>Windalarm</a>
        <a href="/logbuch.html" style={{color:C.sky,textDecoration:"none"}}>Logbuch</a>
        <a href="/reise.html" style={{color:C.sky,textDecoration:"none"}}>Reiseplaner</a>
        <a href="/help.html" style={{color:C.sky,textDecoration:"none"}}>{t('footer_help')}</a>
        <a href="/impressum.html" style={{color:C.sky,textDecoration:"none"}}>Impressum</a>
        <button onClick={openAdminModal}
          title="Admin"
          style={{background:"none",border:"none",color:C.dim,cursor:"pointer",fontSize:12,padding:0}}>⚙</button>
      </div>

      {/* ADMIN MODAL */}
      {adminOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="admin-modal-title" onKeyDown={e=>{ if(e.key==='Escape') {setAdminOpen(false);setAdminAuthed(false);setAdminToken("");setAdminPw("");setAdminOut("");setAdminErr("");setAdminTab("actions");setUsers([]);setUsersMsg("");setPwInputs({});} }} style={{position:"fixed",top:0,left:0,right:0,height:"100dvh",background:"rgba(0,0,0,.85)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:16,paddingBottom:"max(16px, env(safe-area-inset-bottom))",boxSizing:"border-box"}}>
          <div style={{background:C.panel,border:`1px solid ${C.border2}`,borderRadius:20,width:"100%",maxWidth:560,maxHeight:"100%",overflow:"auto"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 16px",borderBottom:`1px solid ${C.border}`}}>
              <strong id="admin-modal-title" style={{fontFamily:"monospace",fontSize:14}}>⚙ Admin</strong>
              <button onClick={()=>{setAdminOpen(false);setAdminAuthed(false);setAdminToken("");setAdminPw("");setAdminOut("");setAdminErr("");setAdminTab("actions");setUsers([]);setUsersMsg("");setPwInputs({});}}
                style={{background:"none",border:"none",color:C.muted,fontSize:16,cursor:"pointer"}}>✕</button>
            </div>
            <div style={{padding:16}}>

              {!adminAuthed ? (
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  <label style={{fontFamily:"monospace",fontSize:10,color:C.muted}}>Admin-Passwort</label>
                  <input type="password" value={adminPw} autoFocus
                    onChange={e=>setAdminPw(e.target.value)}
                    onKeyDown={e=>{if(e.key==="Enter") adminLogin();}}
                    style={{...S.inp,width:"100%",fontSize:14}} />
                  <button style={{...S.btn,opacity:adminBusy?0.6:1}} disabled={adminBusy} onClick={adminLogin}>
                    {adminBusy?"Prüfe…":"Anmelden"}
                  </button>
                  <p style={{fontSize:9,color:C.dim,lineHeight:1.5}}>
                    Das Passwort wird serverseitig geprüft (windfoil.env). Es wird nicht im Browser gespeichert.
                  </p>
                </div>
              ) : (
                <div style={{display:"flex",flexDirection:"column",gap:12}}>
                  <div style={{display:"flex",gap:6}}>
                    {[["actions","Aktionen"],["users","Benutzer"]].map(([t,l])=>(
                      <button key={t} onClick={()=>{ setAdminTab(t); if(t==="users") loadUsers(); }}
                        style={{background:adminTab===t?C.signal:"none",border:`1px solid ${adminTab===t?C.signal:C.border2}`,color:adminTab===t?"#fff":C.muted,borderRadius:4,padding:"4px 12px",fontSize:12,cursor:"pointer"}}>{l}</button>
                    ))}
                  </div>

                  {adminTab==="actions" && (<>
                  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                    <button style={{...S.btn,opacity:adminBusy?0.6:1}} disabled={adminBusy}
                      onClick={()=>adminRun("deploy","Deployment")}>🚀 Deploy starten</button>
                    <button style={{...S.btn,background:"transparent",border:`1px solid ${C.sky}`,color:C.sky,opacity:adminBusy?0.6:1}} disabled={adminBusy}
                      onClick={()=>adminRun("restart-proxy","Proxy-Neustart")}>♻ Proxy neu starten</button>
                    <button style={{...S.btn,background:"transparent",border:`1px solid ${C.muted}`,color:C.muted,opacity:adminBusy?0.6:1}} disabled={adminBusy}
                      onClick={()=>adminRun("status","Status")}>Status</button>
                  </div>
                  {adminBusy && <div style={{fontSize:11,color:C.caution}}>läuft… (kann bis zu 2 Min dauern)</div>}
                  {adminOut && (
                    <pre style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"10px 12px",fontSize:11,color:C.text,fontFamily:"monospace",whiteSpace:"pre-wrap",maxHeight:340,overflow:"auto",margin:0}}>{adminOut}</pre>
                  )}
                  </>)}

                  {adminTab==="users" && (
                    <div style={{display:"flex",flexDirection:"column",gap:10}}>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                        <span style={{fontSize:11,color:C.muted,fontFamily:"monospace"}}>{users.length} Benutzer</span>
                        <button style={S.btnG} disabled={adminBusy} onClick={loadUsers}>↻ Aktualisieren</button>
                      </div>
                      {usersMsg && <div style={{fontSize:11,color:usersMsg.startsWith("✓")?C.go:C.caution}}>{usersMsg}</div>}
                      {users.length===0 && !adminBusy && <div style={{fontSize:11,color:C.dim}}>Keine Benutzer gefunden.</div>}
                      {users.map(u=>(
                        <div key={u.id} style={{background:C.bg,border:`1px solid ${C.border2}`,borderRadius:6,padding:"10px 12px",display:"flex",flexDirection:"column",gap:8}}>
                          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                            <div style={{minWidth:0}}>
                              <div style={{fontSize:13,color:C.text,fontWeight:600,display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                                {u.name||"—"}
                                <span style={{fontSize:10,color:u.disabled?C.stop:C.go}}>{u.disabled?"● gesperrt":"● aktiv"}</span>
                                {u.isOwner && <span style={{fontSize:10,color:C.caution,background:`${C.caution}22`,border:`1px solid ${C.caution}`,borderRadius:4,padding:"1px 6px"}}>&#128081; Owner</span>}
                                {!u.isOwner && u.is_admin ? <span style={{fontSize:10,color:C.signal,background:`${C.signal}22`,border:`1px solid ${C.signal}`,borderRadius:4,padding:"1px 6px"}}>&#9881; Admin</span> : null}
                              </div>
                              <div style={{fontSize:11,color:C.muted,fontFamily:"monospace",overflow:"hidden",textOverflow:"ellipsis"}}>{u.email}</div>
                            </div>
                            <div style={{display:"flex",gap:6,flexShrink:0,flexWrap:"wrap"}}>
                              {!u.isOwner && (
                                <button disabled={adminBusy} onClick={()=>toggleUser(u)}
                                  style={{...S.btnG,borderColor:u.disabled?C.go:C.stop,color:u.disabled?C.go:C.stop,opacity:adminBusy?0.6:1}}>
                                  {u.disabled?"Freischalten":"Sperren"}
                                </button>
                              )}
                              {!u.isOwner && (
                                <button disabled={adminBusy}
                                  onClick={async()=>{ await adminApi("users/set-admin",{method:"POST",body:JSON.stringify({id:u.id,isAdmin:!u.is_admin})}); await loadUsers(); }}
                                  style={{...S.btnG,borderColor:u.is_admin?C.stop:C.signal,color:u.is_admin?C.stop:C.signal,opacity:adminBusy?0.6:1}}>
                                  {u.is_admin?"Admin entziehen":"Admin machen"}
                                </button>
                              )}
                            </div>
                          </div>
                          {!u.isOwner && (
                            <div style={{display:"flex",gap:6}}>
                              <input type="text" autoComplete="off" placeholder="Neues Passwort (min. 10)"
                                value={pwInputs[u.id]||""} onChange={e=>setPwInputs(p=>({...p,[u.id]:e.target.value}))}
                                style={{...S.inp,flex:1,fontSize:12}} />
                              <button disabled={adminBusy} style={S.btnG} onClick={()=>resetUserPw(u)}>PW setzen</button>
                              <button disabled={adminBusy} onClick={()=>deleteUser(u)}
                                style={{...S.btnG,borderColor:C.stop,color:C.stop,opacity:adminBusy?0.6:1}}>Löschen</button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {adminErr && <div style={{fontSize:11,color:C.stop,marginTop:10}}>{adminErr}</div>}
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

    const boot=document.getElementById("boot"); if(boot) boot.remove();
    ReactDOM.createRoot(document.getElementById("root")).render(<AuthGate><App/></AuthGate>);
