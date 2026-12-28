# Teilnehmer speichern: gezielte Firestore-Korrektur

## Stand und nachgewiesener Mechanismus

Die App in `feature/mobile-roster-belt-statistics` erzeugt neue Teilnehmer in
`src/App.tsx` mit `bjjBelt` (auch `null`), `beltHistory: []`, `email: ''` und
`revision: 0`. `saveRemote()` in `src/store.ts` liest das Zieldokument in einer
Transaktion und schreibt es mit `revision: 1` nach `members/{id}`.

Die Regeln aus `feature/trainer-email-invitations`, Commit
`ada89e15a263d838a22c147986b4d48eebac4281`, erlauben bei Teilnehmern nur
`id`, `name`, `email`, `joined`, `revision`. `hasOnly()` lehnt deshalb den neuen
Schreibvorgang ab, selbst wenn der Coach korrekt freigegeben ist. Auch ohne
ausgewählten Gürtel sendet die App die beiden zusätzlichen Felder.

Das ist anhand der beiden Quellversionen überprüfbar und wird durch die
Emulator-Regressionstests verglichen. **Damit ist noch nicht bestätigt, dass
genau diese ältere Regelversion im tatsächlich verwendeten Testprojekt
veröffentlicht ist.**

In dieser Codex-Umgebung sind kein Firebase-Login und keine Google-Cloud-Identität
vorhanden. Die Vercel-Vorschau ist über die Netzwerkfreigabe nicht erreichbar.
Eine tatsächliche Firebase-Projekt-ID, die veröffentlichten Regeln und die
Freigabe des betroffenen Coaches konnten daher nicht ausgelesen werden.
Es wurde nichts in Firebase veröffentlicht und kein Benutzerkonto verändert.

## Genaue Korrektur

[firestore-members-replacement.rules](firestore-members-replacement.rules)
enthält den vollständigen Ersatz **nur für `match /members/{id}`**. Der Block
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
   Die alte Testregeldatei ist auf den oben genannten Commit festgelegt
   (SHA-256 `d93eef0c0bee12c6a8991d91c9f70b914ef5d324d4e140310fd4d3c9b355c9c8`).

Der Emulator-Download wird in der Codex-Cloud mit HTTP 403 `Domain forbidden`
blockiert. Der gleiche Testbefehl läuft deshalb auch im bestehenden
GitHub-Actions-Workflow auf einem Ubuntu-Runner. Ein Veröffentlichungsschritt ist
in diesem Workflow nicht enthalten. Vor einer Veröffentlichung muss der zu
diesem Reparatur-Commit gehörende Testlauf erfolgreich sein.

## Kopierfertiger Auftrag an Dot

> Bitte behebe den Teilnehmer-Speicherfehler ausschliesslich im Firebase-Testprojekt
> der Buddy-Gym-App. Keine Produktion verändern, keine bestehenden Daten löschen
> oder zurücksetzen und keine Kontorollen oder Freigaben verändern.
>
> Repository: https://github.com/sevakaw-goku/Buddy-Gym-Member
>
> Reparatur-Branch: `feature/member-rules-compatibility`.
> Anleitung: `docs/FIRESTORE_MEMBER_PERMISSION_FIX.md`.
> Getesteter Ersatzblock: `docs/firestore-members-replacement.rules`.
>
> 1. Öffne die Testvorschau
>    https://buddy-gym-member-git-feature-mobile-roster-d43f41-sevakaw-goku.vercel.app.
>    Ermittle die tatsächlich verwendete Firebase-Projekt-ID aus der ausgelieferten
>    App-Konfiguration oder dem Projektpfad ihrer Firestore-Netzwerkanfragen.
>    Gleiche sie mit der Vercel-Preview-Konfiguration und dem Firebase-Projekt ab.
>    Vercel-Projektname oder Branchname allein reichen nicht. Prüfe, dass dieselbe
>    Firebase-Projekt-ID nicht auch für Produktion verwendet wird. Falls Test und
>    Produktion dieselbe Datenbank verwenden oder die Zuordnung unklar bleibt:
>    nichts veröffentlichen, sondern die konkrete Unklarheit melden.
> 2. Exportiere bzw. sichere die tatsächlich veröffentlichten Regeln dieser
>    Firestore-Datenbank. Lies beim betroffenen Coach die Authentication-UID und
>    den E-Mail-Bestätigungsstatus sowie `users/{uid}`: `active` muss der boolesche
>    Wert `true` sein, `role` muss `trainer` (oder beim bestehenden Administrator
>    `admin`) sein. Nichts an den Konten ändern. Keine Tokens, Schlüssel oder
>    Teilnehmerdaten in den Bericht kopieren.
> 3. Vergleiche die aktiven Teilnehmerregeln mit dem tatsächlichen Schreibvorgang:
>    `id`, `name`, `email: ''`, `joined`, `revision: 1`, `bjjBelt: null` bzw.
>    `{color: 'purple', since: '2024-08-01'}`, `beltHistory: []`.
>    Wenn `hasOnly()` dort nur die alten fünf Felder zulässt und die übrigen
>    Teilnehmerprüfungen der dokumentierten alten Regel entsprechen, ersetze nur
>    den vollständigen `match /members/{id}`-Block durch den Ersatzblock.
>    Er enthält einen lokal begrenzten Gürtel-Helfer. Alle anderen Regeln müssen
>    exakt erhalten bleiben. Falls die aktiven Regeln anders aufgebaut sind,
>    zusätzliche Schutzprüfungen enthalten oder diesen Fehler bereits beheben:
>    keine Regeln überschreiben, sondern den relevanten Unterschied melden.
> 4. Prüfe den erfolgreichen GitHub-Actions-Lauf dieses Reparatur-Commits. Falls
>    die aktive Datei ausserhalb des Teilnehmerblocks vom geprüften alten Stand
>    abweicht, teste zusätzlich den aus den tatsächlich veröffentlichten Regeln
>    und dem Ersatzblock zusammengesetzten Gesamttext mit demselben lokalen
>    Firestore-Emulator, bevor du ihn veröffentlichst. Veröffentliche nur bei
>    eindeutigem, von Produktion getrenntem Testprojekt und erfolgreicher Prüfung.
> 5. Veröffentliche die korrigierten Regeln über Firebase Console → Firestore
>    Database → Regeln im identifizierten Testprojekt. Dafür ist kein Vercel-
>    Redeployment erforderlich. Prüfe danach in der Test-App mit einem bestehenden
>    aktiven Coach und ausschliesslich eindeutig fiktiven Testpersonen: neu ohne
>    Gürtel speichern, neu mit violettem Gürtel und Datum 2024-08-01 speichern,
>    Namen korrigieren, Gürtel ändern und erhaltene Historie kontrollieren.
>    Keine echten Teilnehmer als Testobjekte verändern und keine inaktiven Konten
>    reaktivieren; deren Sperre ist im Emulator zu prüfen.
> 6. Melde Firebase-Projekt-ID und Datenbank-ID, Nachweis der Trennung von
>    Produktion, bestätigte Ursache, Vorher-/Nachher-Diff ausschliesslich des
>    Teilnehmerblocks, erfolgreichen Testlauf, Veröffentlichungszeit und Ergebnis
>    der Speichertests. Teile mit, falls die Coach-Freigabe stattdessen abweicht;
>    keine Administratorrechte als Umgehung vergeben.
