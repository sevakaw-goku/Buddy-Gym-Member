# BUDDY GYM – kontrollierter Livegang zum 01.01.2027

Release-Kandidat: `feature/release-candidate-2027-01-01`.
Der freizugebende Stand ist **ein konkreter Commit mit vollständig grünem CI-Lauf**,
nicht automatisch jeder spätere Branch-Stand. [Aktuelle Go-/No-Go-Entscheidung und Yamchu-Auftrag](RELEASE_READINESS.md).

- [x] **Teilnehmerreparatur:** durch Dot veröffentlicht; vier Live-Tests erfolgreich. Nicht wiederholen.
- [ ] **Abnahme:** Teilnehmer ohne E-Mail, gemeinsame Gürtelhistorie, 17 Einheiten
  und parallele Dienstagstrainings, Anwesenheitskorrekturen, Trainerrollen,
  Einladung/Bestätigung, Vorfälle, Statistik und Rangliste in der Preview geprüft.
- [ ] **Umgebungen getrennt:** `buddy-gym-trainer-app` bleibt das Testprojekt.
  Für Produktion separates Firebase-Spark-Projekt und passende Web-/Admin-
  Konfiguration vorbereiten. Produktionsvariablen erst nach Freigabe ändern.
- [ ] **Bestand gesichert:** App-Daten als JSON durch berechtigte Person sichern;
  veröffentlichte Regeln und bestehende Administrator-Freigaben separat sichern.
  Keine Lösch-/Reset-/automatische Importaktion; Testdaten nicht ungeprüft übernehmen.
- [ ] **Anmeldung und Server:** E-Mail/Passwort, Bestätigungsdomain und HTTPS-
  `APP_ORIGIN` stimmen; bestehender Testadministrator bleibt unverändert.
  Produktivadministrator gezielt einrichten und Rollenprüfung nachweisen.
- [ ] **Versand freigegeben:** tatsächlicher Zustelltest mit genehmigtem Testkonto;
  Absenderdomain bestätigt, Free-Kontingent und Vercel-Tarif für Gym-Nutzung geprüft.
  Keine kostenpflichtigen Dienste oder Upgrades automatisch aktivieren.
- [ ] **Regeln passend zur App:** nächsten Test-Regelstand `docs/firestore-test-release.rules` mit Server
  und App gemeinsam prüfen. `docs/firestore-pr3-members-only.rules` ist lediglich
  die getestete Teilnehmerreparatur und reicht nicht für die vollständige App.
- [ ] **Freigabe:** genau diesen Commit nach ausdrücklicher Abnahme zur
  Produktionsbereitstellung freigeben. Erst dann `VITE_APP_STAGE=production`
  und das getrennte Projekt verwenden; danach Produktions-Smoke-Test.
- [ ] **Rückfallplan:** bei Fehlern Schreibbetrieb stoppen, Erfassungsentwürfe sichern,
  geprüften gemeinsamen App-/Server-/Regelstand wiederherstellen. Kein Datenreset
  und kein blindes Zurückrollen auf alte Regeln, die Gürtelfelder ablehnen.

Codex hat weder in `main` gemergt noch Konfiguration, veröffentlichte Regeln,
Benutzer oder bestehende Daten geändert und keine echten E-Mails gesendet. Die
kleine Testreparatur wurde inzwischen durch Dot bestätigt abgeschlossen. Aktuell
keine echten Einladungen versenden; die bestehende Versand-Checklistenposition
ist eine spätere Freigabe und kein Auftrag zur Aktivierung.
