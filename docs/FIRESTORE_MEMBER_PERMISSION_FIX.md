# Teilnehmer speichern: gezielte Firestore-Korrektur

## Stand und nachgewiesener Mechanismus

Die App in `feature/mobile-roster-belt-statistics` erzeugt neue Teilnehmer in
`src/App.tsx` mit `bjjBelt` (auch `null`), `beltHistory: []`, `email: ''` und
`revision: 0`. `saveRemote()` in `src/store.ts` liest das Zieldokument in einer
Transaktion und schreibt es mit `revision: 1` nach `members/{id}`.

Die laut Yamchus Console-Prüfung tatsächlich veröffentlichten Regeln aus PR #3, Commit
`0c92e05afe02b35c80529347bb0aba360d9475a3`, erlauben bei Teilnehmern nur
`id`, `name`, `email`, `joined`, `revision`. `hasOnly()` lehnt deshalb den neuen
Schreibvorgang ab, selbst wenn der Coach korrekt freigegeben ist. Auch ohne
ausgewählten Gürtel sendet die App die beiden zusätzlichen Felder.

Yamchu hat das Zielprojekt als **`buddy-gym-trainer-app`**, Firestore
**`(default)`**, und das bestehende Konto als `active: true`, `role: admin`
bestätigt. Die veröffentlichte Regeldatei entspricht dem genannten PR-#3-Commit;
allein der letzte Zeilenumbruch kann abweichen. Der neue Test verwendet genau
diese Basis, nicht den späteren Einladungs-Branch.

Vercel Preview und Production konfigurieren derzeit dieselbe Firebase-ID.
Der veröffentlichte `main`-Commit
`cc707b64bdf7173e43d510df6e1abd5e9a02c5b7` ist laut Yamchus Prüfung eine
rein lokale Demo und nutzt diese Firebase-Konfiguration noch nicht. Das ist
**keine dauerhaft getrennte Test-/Produktionskonfiguration**. Ein zukünftiger
Firebase-Produktivbuild braucht einen eigenen, ausdrücklich freigegebenen
Umstieg; siehe [Release-Checkliste](RELEASE_CANDIDATE_2027-01-01.md).

Codex hat keinen angemeldeten Firebase-Zugang und veröffentlicht hier nichts.
Vorhandene Daten und Kontorollen bleiben unverändert.

## Genaue Korrektur

[firestore-members-replacement.rules](firestore-members-replacement.rules)
enthält den vollständigen Ersatz **nur für `match /members/{id}`**.
[firestore-pr3-members-only.rules](firestore-pr3-members-only.rules) ist der
vollständige kombinierte Gesamttext auf exakt der bestätigten PR-#3-Basis. Der Block
verwendet unverändert die bestehenden Funktionen `allowed()`, `base()`,
`text()` und `date()`. Der `belt()`-Helfer liegt absichtlich innerhalb dieses
Blocks: Die ältere Regeldatei besitzt ihn noch nicht. Die Validierung entspricht
der Teilnehmerregel des aktuellen mobilen Branches.

- Bestehende fünf Felder und die beiden optionalen Gürtelfelder sind erlaubt.
- Ein leerer interner E-Mail-Wert bleibt gültig; Teilnehmer brauchen keine
  E-Mail-Adresse.
- Der aktuelle Gürtel ist `null` oder eine Karte mit gültiger Farbe und
  ISO-Datum. Zusätzliche Gürtelfelder bleiben verboten.
- Bei der Neuanlage muss die Gürtelhistorie leer sein. Bei jeder späteren
  Gürteländerung muss genau der bisherige Gürtel angehängt werden, sofern er
  vorhanden war. Namenskorrekturen lassen die Historie unverändert.
- Dokument-ID und Revisionsprüfung bleiben erhalten. Teilnehmer löschen bleibt
  verboten. Zugriff setzt weiterhin bestätigte E-Mail und eine aktive
  `users/{uid}`-Freigabe als `trainer` oder `admin` voraus.

**Nicht die vollständige `firestore.rules` aus dem mobilen Branch veröffentlichen.**
Sie enthält zusätzliche Änderungen an Trainings- und Anwesenheitsregeln, die
nicht zu dieser Reparatur gehören. Den Ersatzblock nur nach Prüfung der
tatsächlich aktiven Regeln anwenden. Bestehende zusätzliche Schutzprüfungen
dürfen dabei nicht entfallen.

## Überprüfung

`npm run test:rules` startet ausschliesslich den lokalen Firestore-Emulator
mit Projekt `demo-buddy-gym` und führt die bestehenden Tests sowie
`tests/member-permissions.test.ts` aus. Diese neue Regression prüft:

1. Alte Regeln erlauben den bisherigen Schreibvorgang, lehnen jedoch die
   tatsächlichen neuen Schreibvorgänge ohne Gürtel und mit violettem Gürtel
   (`2024-08-01`) bei demselben aktiven, bestätigten Coach ab.
2. Sowohl die gezielt korrigierte alte Regeldatei als auch die aktuellen Regeln
   erlauben diese Neuanlagen, Namenskorrekturen und korrekte Gürtelwechsel.
3. Löschen, Erfinden oder Umschreiben der Historie, unzulässige Gürtelfelder,
   falsche Revisionen und unzulässige Zusatzfelder werden abgelehnt.
4. Anonyme, unbestätigte, inaktive und nicht freigegebene Nutzer sowie Nutzer
   mit unzulässiger Rolle können Teilnehmer weder lesen noch anlegen.
   Eigenmächtige Änderungen von Kontofreigaben und Trainerrollen bleiben gesperrt.
5. Die Korrektur lässt jedes Byte ausserhalb des Teilnehmerblocks unverändert.
   Die alte Testregeldatei ist auf den oben genannten PR-#3-Commit festgelegt
   (SHA-256 `dda1a1f61461ffcde65c5d120a77571ff0c5e9d10364c5d27962fd4041f2199c`).
   Der kombinierte Gesamttext hat SHA-256
   `e5411ff5dad2b7e17d9be48739d37bcf0162968983503e321c47aa3b4c6f59e4`.
   Auch der Export ohne abschliessenden Zeilenumbruch wird unverändert behandelt.
6. Unveränderte übrige Regeln werden zusätzlich funktional geprüft: Trainingsplan
   bleibt administrativ geschützt, Anwesenheits-Snapshots bleiben unveränderlich,
   ungültige Vorfälle und unbekannte Sammlungen bleiben gesperrt. Die alte
   administrative Paarprüfung von `users` und `trainers` bleibt exakt erhalten.

Der Emulator-Download wird in der Codex-Cloud mit HTTP 403 `Domain forbidden`
blockiert. Der gleiche Testbefehl läuft deshalb auch im bestehenden
GitHub-Actions-Workflow auf einem Ubuntu-Runner. Ein Veröffentlichungsschritt ist
in diesem Workflow nicht enthalten. Vor einer Veröffentlichung muss der zu
diesem Reparatur-Commit gehörende Testlauf erfolgreich sein.

## Abgrenzung zur vollständigen App-Freigabe

Diese kleine Reparatur behebt nur Teilnehmer-Schreibvorgänge. Der PR-#3-Stand
lehnt weiterhin neue `discipline`-Felder bei Trainings/Anwesenheiten ab und kennt
die neuen Einladungs-Sammlungen nicht. Das wird im Emulator absichtlich als
bestehende Einschränkung bestätigt. Für die vollständige App muss der separat
geprüfte aktuelle Release-Regelstand mit dem Server und der App abgestimmt
werden; die Teilnehmerreparatur ersetzt diesen Schritt nicht.

## Kopierfertiger Auftrag an Dot

> Bitte prüfe ausschliesslich die Buddy-Gym-Testversion. Repository:
> https://github.com/sevakaw-goku/Buddy-Gym-Member, Branch
> `feature/release-candidate-2027-01-01`. Lies zuerst diese Anleitung und
> `docs/RELEASE_CANDIDATE_2027-01-01.md`.
>
> Das bestätigte Projekt ist `buddy-gym-trainer-app`, Firestore `(default)`.
> Sichere den veröffentlichten Regeltext lesend und vergleiche ihn mit
> `tests/fixtures/firestore-pr3-live-baseline.rules`. Prüfe den abgeschlossenen,
> erfolgreichen GitHub-Actions-Lauf des aktuellen Release-Commits. Der geprüfte
> Gesamttext für die reine Teilnehmerreparatur liegt unter
> `docs/firestore-pr3-members-only.rules`. Zeige den Diff: Ausschliesslich
> `match /members/{id}` darf sich ändern. Auch einen eventuell fehlenden letzten
> Zeilenumbruch des Live-Exports erhalten. Bei anderen Abweichungen stoppen.
>
> Prüfe ausserdem lesend die Preview-Konfiguration für Auth-Domain, Web-/Admin-
> Projektzuordnung, exakten `APP_ORIGIN`, Einladungsserver und Versandbereitschaft.
> Keine Geheimnisse ausgeben. Preview und Production verwenden derzeit dieselbe
> Firebase-ID; Production ist noch die lokale Demo. Daher nichts nach main
> übernehmen, keine produktiven Variablen ändern, keine Regeln veröffentlichen,
> keinen echten Versand aktivieren und keine bestehenden Daten/Rollen ändern.
> Melde die fehlenden Einstellungen aus der Release-Checkliste konkret zurück.
> Ein Freigabetext für eine spätere Veröffentlichung wird separat vorbereitet.
