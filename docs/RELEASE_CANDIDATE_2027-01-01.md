# BUDDY GYM – Release-Kandidat für den 01.01.2027

> **Aktualisierung 31.12.2026:** Dot hat die Teilnehmerreparatur abgeschlossen;
> alle vier Teilnehmer-Live-Tests waren erfolgreich. Nicht erneut durchführen.
> Massgeblich für den nächsten Auftrag ist [RELEASE_READINESS.md](RELEASE_READINESS.md).


Arbeitsstand: `feature/release-candidate-2027-01-01`, aufbauend auf den PRs
#3–#6. Ein zusammengefasster Draft-PR gegen `main` macht den gesamten Kandidaten
prüfbar; er ist keine Merge- oder Veröffentlichungsfreigabe. Die verbindliche
Commit-ID und die erfolgreichen CI-Läufe stehen im Release-PR.

## Was vorbereitet und geprüft wird

| Kernbereich | Abdeckung |
|---|---|
| Teilnehmer | Zentral, Name ohne E-Mail, alphabetische Suche, häufige Personen zuerst, Neuanlage direkt im Training, Namenskorrektur |
| Gürtel | Ein Rang/Datum für Gi, No-Gi und BJJ Kids, farbige Anzeige, unverlierbare frühere Ränge |
| Trainingsplan | 17 Einheiten, zwei getrennte Dienstagstrainings um 18:15, administrative Bearbeitung und Trainerzuordnung |
| Anwesenheit | Einheit + Datum als Identität, Mehrfachauswahl, Nachbearbeitung, parallele Einheiten getrennt, erhaltene Historie bei Trainingslöschung, Revisionskonflikte |
| Trainer | E-Mail/Passwort mit gespeicherter Sitzung, Rollen, De-/Reaktivierung, serverseitige Einladungen, einmalige/ablaufende/widerrufbare Links |
| Vorfälle | Dokumentieren und erledigen/wieder öffnen |
| Auswertung | Jahreszähler, Wochen-/Monatsmittel, Gi/No-Gi seit Gürtelvergabe, Ranglisten für Sportarten und kombinierte Einheiten |
| Geräte | Chromium Desktop/Handy/Tablet und WebKit im iPhone-Profil; kleine Editorhöhe, lange Namen und Navigation |
| Jahreswechsel | Am 01.01.2027 Jahreszähler 0 bei ausschliesslichen Vorjahresbesuchen, Vorjahreshistorie weiter abrufbar, Gürtelstatistik bleibt erhalten |

Die Browserprüfungen verwenden ausschliesslich lokale Demo-Daten bzw. die
Auth-/Firestore-Emulatoren `demo-buddy-gym`. Der Test-Mailer speichert Nachrichten
nur im Testprozess; echte E-Mails werden nicht gesendet. Die WebKit-/Geräteprofile
sind Browseremulation, keine Abnahme auf einem physischen iPhone mit dessen
Bildschirmtastatur und Home-Indikator.

## Festgestellte Fehler und Korrekturen

1. **Teilnehmer scheitern an alten Regeln:** Bestätigter Live-Stand ist PR #3,
   Commit `0c92e05afe02b35c80529347bb0aba360d9475a3`, nicht der spätere
   Einladungs-Branch. Der vollständige kombinierte Text liegt in
   [firestore-pr3-members-only.rules](firestore-pr3-members-only.rules).
   Tests vergleichen exakt diese Datei mit der alten Basis und beweisen:
   ausserhalb von `match /members/{id}` bleibt jedes Byte unverändert.
   [Genaue Beschreibung und Prüfsummen](FIRESTORE_MEMBER_PERMISSION_FIX.md).
2. **Weitere alte Feldlisten:** PR #3 lehnt `discipline` bei neuen Trainings und
   Anwesenheiten ab. Einladungsdaten sind dort ebenfalls nicht lesbar. Das sind
   durch Regeln/Emulator bestätigte Konfigurationsblocker für die neue App.
   Für den vollständigen Kandidaten ist deshalb der separat getestete aktuelle
   Gesamtstand `firestore.rules` erforderlich. Die Teilnehmerreparatur erweitert
   absichtlich keine dieser übrigen Regeln.
3. **Menü verdeckt Speichern:** Bei abgebrochenem Seitenwechsel mit ungespeicherter
   Auswahl blieb das Handy-Menü offen. Es wird nun geschlossen; die Anwesenheits-
   auswahl bleibt erhalten und kann direkt gespeichert werden.
4. **Geteilte Firebase-ID:** Preview und Production enthalten dieselbe Projekt-ID.
   Der Kandidat bricht einen Vercel-Production-Build ohne expliziten Produktions-
   Modus und ein separates, übereinstimmendes Web-/Admin-Projekt ab. Preview und
   lokale Entwicklung bleiben im Testmodus. Tests prüfen die Sperren und den
   ausdrücklich zulässigen getrennten Produktionsfall mit Platzhaltern.
5. **Veraltete Abhängigkeiten:** Die Laufzeitprüfung meldete anfangs 16 betroffene
   Pakete, darunter Meldungen mit hoher und kritischer Einstufung. Firebase Web
   SDK 13.5.1, Admin SDK 14.7.0 und gezielte kompatible Unterabhängigkeitsupdates
   beseitigen die gemeldeten Laufzeitbefunde. `npm run audit:runtime` meldet danach
   0 bekannte Probleme und ist Teil der CI. Das ist eine Prüfung der bekannten
   npm-Meldungen für Laufzeitpakete, kein allgemeiner Sicherheitsbeweis.
   Der kompatible Regeltester 6.0.0 benötigt Node 24.12+; lokal und in der CI
   wird Node 24 LTS verwendet. Keine Dienste oder Firebase-Tarife ändern sich.
6. **Teilnehmerauswahl im Vorfall:** Die Auswahl hat jetzt eine eindeutige
   zugängliche Bezeichnung. Die erweiterte Browserprüfung kann damit dieselbe
   Auswahl wie ein Coach ausführen, statt an einer aus Optionsnamen zusammengesetzten
   Beschriftung hängen zu bleiben.

## Zwei unterschiedliche Regeldateien – unterschiedliche Zwecke

| Datei | Zweck | Unterschied zur bestätigten Live-Basis |
|---|---|---|
| `tests/fixtures/firestore-pr3-live-baseline.rules` | Unveränderliche Testbasis aus dem bestätigten Commit | Keiner; mögliche letzte Leerzeile gesondert geprüft |
| `docs/firestore-pr3-members-only.rules` | Reine Teilnehmerreparatur | Ausschliesslich der Teilnehmerblock samt lokalem Gürtel-Helfer |
| `firestore.rules` | Vollständiger, mit RC-Server und RC-App geprüfter Release-Regelstand | Zusätzlich Sportartenvalidierung, Einladungsleserechte für Administratoren und ausschliesslich serverseitige Verwaltung von `users`/`trainers` |

Keine der Dateien wird durch Tests oder Build veröffentlicht. Alle Regeltests
benutzen die Loopback-Adresse `127.0.0.1:8185` und das Projekt `demo-buddy-gym`.
In dieser Cloud blockiert die Netzwerkfreigabe den Emulator-Download mit 403;
GitHub Actions führt die echten Emulatoren und alle Tests aus. Ein Deployment-
Schritt ist nicht Teil des Workflows.

## Test- und Produktionskonfiguration

| Einstellung | Bisheriger Testbetrieb | Zukünftiger kontrollierter Produktivbetrieb |
|---|---|---|
| Vercel-Branch | Feature-/RC-Preview | Erst nach Abnahme konkreten Commit freigeben |
| Aktuell ausgelieferte Production | `main` bei `cc707b64bdf7173e43d510df6e1abd5e9a02c5b7`, rein lokale Demo laut Yamchu und Quellcode | Noch kein Firebase-Produktivbuild veröffentlicht |
| `VITE_APP_STAGE` | Nicht gesetzt oder `test` | Erst nach Freigabe `production` |
| `VITE_FIREBASE_PROJECT_ID` | `buddy-gym-trainer-app` | Separates Firebase-Spark-Projekt; nicht diese Test-ID und keine `demo-*`-ID |
| Datenbank | `(default)` | `(default)` des getrennten Projekts |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_APP_ID` | Öffentliche Web-App-Konfiguration des Testprojekts | Öffentliche Web-App-Konfiguration des separaten Projekts |
| `FIREBASE_ADMIN_PROJECT_ID` | Muss zur Web-Projekt-ID passen | Muss zur getrennten Web-Projekt-ID passen |
| `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` | Geschützte Servervariablen, Einrichtung prüfen | Eigene passende Serveridentität; niemals `VITE_*` |
| `APP_ORIGIN` | Exakte stabile Preview-HTTPS-Origin ohne Pfad/letzten Slash; muss zum geöffneten Einladungslink passen | Exakte freigegebene Produktions-Origin |
| `INVITATIONS_ENABLED` | Standard `false`, erst nach genehmigter Versandeinrichtung aktivieren | Erst nach genehmigtem Zustelltest aktivieren |
| `RESEND_API_KEY`, `INVITATION_FROM` | Geschützte Werte, bestätigte Absenderdomain; Status noch zu prüfen | Separat passende, genehmigte Konfiguration |
| Firebase Authorized domains | Tatsächliche Preview-Domain | Tatsächliche Produktions-Domain |

Die vorhandene gemeinsame Vercel-Projektkonfiguration wird in diesem Auftrag
nicht geändert. Die Buildsperre wirkt erst für diesen Kandidaten; die aktuell
ausgelieferte lokale Demo wird dadurch nicht verändert. Sie ist ein Schutz
gegen versehentliche Bereitstellung, kein Ersatz für die Prüfung der Variablen.
`VITE_APP_STAGE` enthält keine Administratorberechtigung und ersetzt weder
Authentication noch Firestore-Regeln. Nur in einem freigegebenen Produktions-
Build werden die Testdaten-Hinweise ausgeblendet; bis dahin bleiben sie sichtbar.

Zum Prüfen des erlaubten Production-Buildpfads wurden ausschliesslich erfundene
Konfigurationswerte verwendet, keine Verbindung zu einem echten Produktivprojekt.
Ein künstlicher privater Testwert darf dabei nicht im Browser-Bundle erscheinen.

## Verbleibende Freigabeblocker

- **Regelveröffentlichung und Preview-Abnahme:** Der alte PR-#3-Regelstand ist
  weiterhin der gemeldete Live-Stand. Es wurde keine Regel veröffentlicht.
  Vor dem vollständigen Preview-Test müssen RC-App, Server und vollständige
  RC-Regeln ausdrücklich für den abgegrenzten Testbetrieb abgestimmt werden.
- **Externer Versand und Server:** Vorhandene Vercel-Servervariablen, feste
  Origin, Auth-Domains, tatsächliche Zustellung und Passwort-/Bestätigungslinks
  wurden aus dieser Codex-Umgebung nicht live eingesehen. Sie sind **ungeprüft**,
  nicht pauschal als fehlend zu verstehen. Resend/Absenderdomain/Free-Limits und
  der vorhandene Vercel-Tarif müssen vor Aktivierung für die Gym-Nutzung passen;
  siehe [Einladungs-Einrichtung](TRAINER_INVITATIONS.md). Kein Dienst aktiviert.
- **Produktionsabgrenzung:** Separates Spark-Projekt und Produktionsvariablen
  sind noch zu planen/freizugeben. Das bestehende Testkonto bleibt unverändert.
  Authentifizierungs-UIDs sind projektspezifisch; keine automatische Übertragung
  von Passwörtern, Rollen oder bestehenden Konten.
- **Abnahme am Zielgerät:** Eine Person prüft auf dem tatsächlich genutzten Handy
  Anmeldung, Tastatur, Datumseingabe, Speichern und Wiederöffnen. Emulator und
  WebKit-Prüfung ersetzen diesen kurzen letzten Bediencheck nicht.

## Sicherer Ablauf bis zum Zieltermin

1. **Technische Vorbereitung:** grüner Build und vollständige CI für den konkreten
   Release-Commit, konsolidierter Draft-PR und diese Checkliste. Keine Änderungen
   an `main`, echten Datensätzen oder Rollen.
2. **Teilnehmerreparatur abgeschlossen:** Vier Live-Tests sind erfolgreich.
   Nun gelten die Voraussetzungen und der Regel-Gesamttext aus
   `RELEASE_READINESS.md`, der den reparierten Teilnehmerblock unverändert erhält.
3. **Bis spätestens 31.12.:** erlaubte Kernabläufe in der echten Preview prüfen;
   Einladungen und E-Mail-Bestätigung ausschliesslich im Emulator, ohne echten Versand. Bestehende
   Teilnehmer/Administratorrollen dabei nicht als Testobjekte verändern.
4. **Kontrollierter Livegang am 01.01.:** nur nach erledigter
   [Go-Live-Checkliste](GO_LIVE_CHECKLIST.md) und expliziter Freigabe. Getrenntes
   Produktionsprojekt, vertrauenswürdiger Administrator, neue Produktions-Origin
   und vollständige RC-Regeln gemeinsam prüfen. Die initialen 17 Einheiten
   werden nur bei fehlenden IDs/Initialisierungsmarker angelegt; kein Reset.
5. **Beobachtung/Rückfall:** Produktion zunächst mit autorisierten Testpersonen
   prüfen, danach erst echte Daten erfassen. Bei Fehlern Schreibbetrieb stoppen,
   Daten/Entwürfe sichern und gemeinsam passenden App-/Server-/Regelstand
   wiederherstellen. Keine Daten löschen, nicht auf unpassende PR-#3-Regeln
   zurückrollen und keine ungeprüften Testdaten übernehmen.

Der Termin ist an die noch offene externe Einrichtung und Abnahme gebunden;
ein grüner Emulator-Test allein ist keine Produktionsfreigabe.

## Nächster Auftrag

Die frühere Teilnehmerreparatur ist abgeschlossen. Verwende ausschliesslich den
aktuellen [Yamchu-Auftrag mit Go-/No-Go-Kriterien](RELEASE_READINESS.md).
Keine alten Reparatur- oder Versandaufträge erneut ausführen.
