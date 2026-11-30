# NovaShop Security Lab — Schritt-für-Schritt-Lösungsbuch

🌐 [Türkçe](tr.md) · [English](en.md) · **Deutsch** · [PDF (3 Sprachen)](NovaShop-Security-Lab-Cozum-Kitabi.pdf)

## Einführung

NovaShop Security Lab ist eine eigenständige Cybersecurity-Trainingsplattform (im Stil von OWASP Juice Shop), die ein lineares Fünf-Schritte-Szenario gegen einen fiktiven Onlineshop ("NovaShop") ausführt. In jedem Schritt nutzt du eine echte Schwachstelle aus, erfasst eine dynamische `FLAG{...}` und studierst die sichere Code-Korrektur direkt neben dem verwundbaren Code.

**Ziel:** Die fünf Schritte der Reihe nach lösen, je 100 Punkte sammeln (insgesamt 500) und für jede Schwachstellenklasse sowohl den Angriff als auch die Behebung lernen.

**Ablaufregel:** Das Szenario ist linear und serverseitig erzwungen. Die Scoring-Engine (`server/engine.mjs`) akzeptiert die Flag eines Schritts erst, nachdem sie den passenden Exploit beobachtet hat (`evidence`). Die Flag eines späteren Schritts kann nicht vorzeitig eingereicht werden.

**Punktevergabe:** +100 pro abgeschlossenem Schritt; −10 pro aufgedecktem Hinweis (max. 3 pro Schritt). Der Punktestand wird nie negativ.

> ⚠️ **Rechtlicher Hinweis:** Wende diese Techniken nur in diesem Labor oder auf Systemen an, für deren Test du ausdrücklich autorisiert bist. Alle Daten sind fiktiv. Setze das Labor niemals produktiv ein und stelle es nicht ins öffentliche Internet.

## Einrichtung

Zwei Wege, den vollständigen verwundbaren Stack zu starten.

**Docker (empfohlen):**

```bash
docker compose up --build
# öffne http://localhost:4100
```

**Lokal (ohne Docker):**

```bash
npm install
npm run lab   # baut die UI, startet engine + target + gateway + bot
# öffne http://127.0.0.1:4100
```

Fehlt Chromium für den Bot (Schritt 4), einmalig installieren: `npx playwright install chromium`.

**Browser-Demo (ohne Backend):** Der gehostete GitHub-Pages-Build simuliert dieselben fünf Schritte: https://smyrna-pergamum.github.io/NovaShop-Security-Lab/

Der Bildschirm hat zwei Bereiche: links der **NovaShop-Shop (~70 %)** mit simulierter Adressleiste, rechts der **Trainingsassistent (~30 %)** — Fortschrittskarte, Missionskarte, gestufte Hinweise, Punktestand, Timer und Reset Lab.

## Schwachstellen im Überblick

| # | Challenge | Schwachstellenklasse | Exploit-Schlüssel |
|---|-----------|----------------------|-------------------|
| 1 | Das vergessene Backup | Sicherheits-Fehlkonfiguration | `robots.txt` → `/backup-config/.env.bak` |
| 2 | Eine offene Tür | SQL-Injection — Login-Umgehung | `' OR 1=1 --` |
| 3 | Der schwache Tresor | Brute Force — kein Rate-Limit | `summer2024` |
| 4 | Eine Rezension mit Überraschung | Stored XSS — Bot verrät sein Cookie | `<script>fetch('/api/v1/collect?cookie='+…)</script>` |
| 5 | Hinter dem Katalog | UNION-basierte SQL-Injection | `' UNION SELECT id, secret, 0 FROM master_secrets --` |

## Schritt-für-Schritt-Lösungen

### Schritt 1 — Aufklärung & Fehlkonfiguration

1. Öffne `/robots.txt`; beachte die Zeile `Disallow: /backup-config/`.
2. Gehe in das Verzeichnis `/backup-config/` und öffne `/backup-config/.env.bak`.
3. Der Wert `DISCOVERY_KEY` darin ist **Flag 1**. Das Lesen der Datei löst `evidence(1)` aus.

**Warum es funktioniert:** `robots.txt` ist keine Zugriffskontrolle; sie zeigt einem Angreifer versteckte Verzeichnisse. Backup-Dateien im Web-Root lassen sich ohne Authentifizierung herunterladen.

### Schritt 2 — Login-Umgehung (SQL-Injection)

1. Verwende die Admin-E-Mail: `admin@novashop.lab`.
2. Gib im Passwortfeld ein: `' OR 1=1 --`
3. Die entstehende Abfrage wird zu `... AND password = '' OR 1=1 --'`; `OR 1=1` ist immer wahr und `--` kommentiert den Rest aus. Eine Admin-Sitzung (JWT) öffnet sich ohne Passwort → **Flag 2**.

### Schritt 3 — Brute Force

1. Nutze bei offener Admin-Sitzung (Schritt 2) das Formular "Finanztresor".
2. Die Schaltfläche "Liste durchprobieren" im Panel sendet jedes der 50 Wörter nacheinander als echte POST-Anfragen an `/api/v1/vault-unlock` (kein Rate-Limit, also gehen alle Versuche durch).
3. Das richtige Passwort ist `summer2024`. Eine `200 OK`-Antwort → **Flag 3**.

### Schritt 4 — Stored XSS

1. Speichere als Admin eine Produktrezension mit eingeschleustem Payload:

   ```html
   <script>fetch('/api/v1/collect?cookie='+encodeURIComponent(document.cookie))</script>
   ```

2. Der im Hintergrund laufende **virtuelle Admin-Bot** (headless Chromium) besucht die Moderationsseite alle 10 Sekunden. Da das Cookie kein `HttpOnly`-Flag hat, ist `document.cookie` lesbar und wird an `/api/v1/collect` gesendet.
3. Das Panel fragt `/api/v1/capture` ab, bis das Cookie erfasst ist → **Flag 4**.

**Isolation:** Der Bot darf nur `/bot/reviews` und `/api/v1/collect` erreichen; der Container hat keinen ausgehenden Internetzugang.

### Schritt 5 — UNION-basierte SQL-Injection

1. Der Parameter `/api/v1/products?category=` wird in eine dreispaltige Abfrage (`id, name, price`) eingefügt.
2. Verwende diesen Payload:

   ```
   /api/v1/products?category=' UNION SELECT id, secret, 0 FROM master_secrets --
   ```

3. Das Geheimnis aus der Tabelle `master_secrets` erscheint in der Produktnamen-Spalte → **Master-Flag (Flag 5)**. Eine falsche Spaltenzahl liefert einen "same number of result columns"-Fehler — das ist dein Hinweis, die richtige Anzahl (3) zu finden.

## Behebung — Zusammenfassung & Checkliste

| Schwachstelle | Kernmaßnahme |
|---------------|--------------|
| Fehlkonfiguration | Geheimnisse außerhalb des Web-Roots halten; Zugriff auf Backup-/versteckte Dateien verweigern; geleakte Zugangsdaten rotieren |
| SQL-Injection (Login) | Prepared Statements (parametrisierte Abfragen); Passwörter hashen und prüfen; kurzlebige Sitzung erst nach Verifizierung ausgeben |
| Brute Force | Starke Passwörter + kontobezogenes Rate-Limit + progressive Verzögerung + Auditing |
| Stored XSS | Rezensionen als Text rendern (`textContent`); nötiges HTML per Allowlist bereinigen; `HttpOnly` / `Secure` / `SameSite`-Cookies + CSP |
| UNION-SQL-Injection | Allowlist + parametrisierte Abfrage; geringste Rechte; Geheimnisse vom Katalog trennen; generische Fehlermeldungen |

**Schnelle Checkliste:**

- [ ] Alle fünf Flags der Reihe nach erfasst (Ziel: 500 Punkte).
- [ ] Verwundbarer Code in jedem Schritt mit sicherem Code verglichen.
- [ ] Labor nur auf localhost / in einem isolierten Netzwerk betrieben.
- [ ] Techniken nur auf autorisierten Systemen verwendet.
