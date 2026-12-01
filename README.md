# Hypothek-Tracker

Web-App, um die Hypothek einer Wohnung zu verfolgen und festzuhalten, **wer wann wie viel amortisiert hat**.

- Übersicht: Restschuld, bisher amortisiert, Zins pro Jahr, geschätzte Zinskosten, Belehnung, Fortschritt, Verlauf + Prognose
- **Eigenmittel** (z. B. CHF 400'000) pro Person und Herkunft: Pensionskasse, Säule 3a, liquide Mittel. Sie sind die Basis, spätere Amortisationen kommen dazu
- Anteil pro Person (CHF und %) aus Eigenmittel + Amortisation sowie Einzahlungen pro Jahr
- Mehrere Tranchen (Fest-, SARON-, variable Hypothek) mit Laufzeit, Zinssatz, Zinsänderungen und Anschlusstranche
- Zahlungen erfassen, bearbeiten, löschen, filtern; Export als JSON und CSV
- Läuft komplett im Browser (kein Server, kein Build). Die «Datenbank» ist eine JSON-Datei in einem GitHub-Repo.

## So funktioniert die Datenhaltung

```
Browser (GitHub Pages)  ──GitHub API + Token──▶  privates Repo «hypothek-daten»
   index.html, app.js                              data/hypothek.json
```

Jede Änderung ist ein Commit im Daten-Repo. Die Git-Historie ist damit der Änderungsverlauf (wer, wann, was) und gleichzeitig dein Backup. Wird gleichzeitig von zwei Personen gespeichert, lädt die App den neusten Stand und wendet die Änderung erneut an.

**Wichtig zum Datenschutz:** GitHub Pages ist öffentlich erreichbar. Deshalb liegen die **Daten in einem separaten, privaten Repo** und werden nur mit einem persönlichen Token geladen. Im öffentlichen App-Repo steht kein einziger Betrag.

## Einrichtung (einmalig, ca. 10 Minuten)

### 1. App-Repo anlegen und veröffentlichen

1. Auf GitHub ein neues Repo erstellen, z. B. `hypothek-tracker` (kann öffentlich sein, enthält nur Code).
2. Den Inhalt dieses Ordners hineinlegen (`index.html`, `app.js`, `style.css`, `README.md`):

   ```powershell
   cd hypothek-tracker
   git init -b main
   git add .
   git commit -m "Hypothek-Tracker"
   git remote add origin https://github.com/<BENUTZER>/hypothek-tracker.git
   git push -u origin main
   ```
3. Im Repo: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`** → Save.
4. Nach etwa einer Minute ist die App unter `https://<BENUTZER>.github.io/hypothek-tracker/` erreichbar.

### 2. Daten-Repo anlegen

1. Neues **privates** Repo erstellen, z. B. `hypothek-daten`. Es darf leer sein, die Datei `data/hypothek.json` legt die App beim ersten Speichern selbst an.

### 3. Zugriffs-Token erstellen

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. *Repository access:* **Only select repositories** → nur `hypothek-daten`.
3. *Permissions → Repository permissions → Contents:* **Read and write**.
4. Ablaufdatum nach Wunsch setzen, Token kopieren (beginnt mit `github_pat_`).

### 4. In der App verbinden

1. App-URL öffnen → **Einstellungen → Speicherort der Daten → GitHub-Repository**.
2. Benutzer, Repo-Name `hypothek-daten` und Token eintragen → **Speichern & verbinden**.
3. Unter *Einstellungen* die Personen erfassen, dann unter *Tranchen* die Hypothek anlegen. Danach können Amortisationen erfasst werden.

### Zweite Person

Die zweite Person braucht einen **eigenen GitHub-Account**, der im Daten-Repo als Collaborator mit Schreibrechten eingeladen wird (Repo → Settings → Collaborators). Sie erstellt dann denselben Token-Typ für `hypothek-daten` und verbindet die App auf ihrem Gerät. So sieht die Git-Historie auch, wer eine Änderung gemacht hat.

## Hinweise

- **Token:** Er wird nur im `localStorage` deines Browsers gespeichert und geht ausschliesslich an `api.github.com`. Auf fremden oder gemeinsam genutzten Geräten nicht verwenden. Bei Verlust den Token auf GitHub widerrufen.
- **Demo-Modus:** Ohne GitHub-Verbindung speichert die App nur im Browser (mit «Beispieldaten laden» ausprobierbar). Diese Daten sind nicht geteilt und gehen beim Löschen der Browserdaten verloren.
- **Zinskosten** sind eine Schätzung (tagesgenau, Basis 365 Tage, auf Basis der erfassten Zinssätze und Amortisationen), nicht die Bankabrechnung.
- **Prognose** in der Übersicht nutzt die «geplante Amortisation pro Jahr» der aktuell aktiven Tranchen und ist auf 15 Jahre begrenzt.
- **Tranche läuft aus:** Mit «Anschlusstranche anlegen» wird die alte Tranche am Vortag beendet, und die neue startet mit der dann offenen Restschuld. So bleibt die Restschuld im Verlauf lückenlos.

## Datenformat

`source` ist `pk` (Pensionskasse), `s3a` (Säule 3a) oder `liquid` (liquide Mittel).

`data/hypothek.json` (Beispiel siehe `data.example.json`):

```json
{
  "schemaVersion": 1,
  "property": { "name": "Unsere Wohnung", "purchasePrice": null },
  "persons":  [{ "id": "…", "name": "Anna" }],
  "equity":   [{ "id": "…", "date": "2024-04-01", "personId": "…", "source": "pk", "amount": 100000, "note": "" }],
  "tranches": [{ "id": "…", "name": "Festhypothek 5 J.", "type": "fest", "amount": 500000,
                 "startDate": "2024-04-01", "endDate": "2029-03-31",
                 "rates": [{ "from": "2024-04-01", "rate": 1.85 }], "plannedAnnual": 10000, "note": "" }],
  "payments": [{ "id": "…", "date": "2026-12-15", "personId": "…", "trancheId": "…", "amount": 5000, "note": "" }]
}
```

## Lokal ausprobieren

```powershell
python -m http.server 8765
```

Dann `http://localhost:8765` öffnen.
