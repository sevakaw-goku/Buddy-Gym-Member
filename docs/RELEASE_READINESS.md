# Release-Entscheidung – Stand 31.12.2026

> Neueste Rückmeldung: API-Start von RC `136d8be` ist live bestätigt
> (405 `method-not-allowed`, Node v24.24.0, `requireModule=false`).
> Admin-Secrets sind laut Yamchu nur im Test-Preview-Branch hinterlegt.
> Ein formatgültiger nicht vorhandener Einladungstoken ergibt aber weiterhin
> 500; Ursache offen. [Aktuelle sichere Diagnose und Prüfauftrag](SAFE_API_DIAGNOSTICS.md).
> Diese Rückmeldung ersetzt die älteren API-Start-/Secret-Fehlstände unten.
> Teilnehmerreparatur bleibt abgeschlossen. Keine weitere Regelveröffentlichung.

Aktuelle API-Startkorrektur und gezielter Yamchu-Prüfauftrag:
[Node 24, JWKS/JOSE und isolierte Vercel-Kaltstarts](NODE_MODULE_COMPATIBILITY.md).
Die konkreten Commit-/CI-/Preview-Ergebnisse stehen in PR #7. Ein geschütztes
HTTP 401 ersetzt keinen Nachweis von GET 405 in der echten Preview.

> **Neue bestätigte Blocker:** Der API-Modulfehler von RC 178a58d sowie die
> tatsächlich fehlenden Server-/Mailvariablen sind jetzt bekannt.
> [Aktuelle Korrektur, Artefakt-/Live-API-Test und Yamchu-Auftrag](API_BUNDLING_FIX.md).
> APP_ORIGIN ist branchspezifisch gespeichert, eine Identitätsprüfung blockierte
> das Redeploy. Firebase verlangt eine Entscheidung zu Nutzungsbedingungen.
> Keine neuen Schlüssel erzeugen. Jede weitere Regelveröffentlichung bleibt gesperrt.


**GO für technische Prüfung des RC; NO-GO für den produktiven Livegang.**
Der Release-Commit wird nach erfolgreicher CI im Draft-PR #7 festgehalten.
Eine Produktionsfreigabe wird ausschliesslich separat vom Eigentümer erteilt.

## Erledigt und belegt

- Dot hat laut Rückmeldung des Eigentümers die Teilnehmerreparatur in
  `buddy-gym-trainer-app`, Firestore `(default)`, veröffentlicht. Alle vier
  Live-Prüfungen waren erfolgreich: neu ohne Gürtel, neu mit Gürtel,
  Namensänderung und Gürtelwechsel mit erhaltener Historie. **Nicht wiederholen.**
- Repository/PR-Prüfung durch Codex: PR #7 ist offen und Draft; `main` steht
  weiterhin auf `cc707b64bdf7173e43d510df6e1abd5e9a02c5b7`. Ausgangs-RC ist
  `917d6052a70662cf9695759d642057fb2bd15897`; seine 106 Tests und Vercel-Preview
  waren erfolgreich. Der aktuelle Arbeitsstand baut darauf auf.
- Die bisherigen Funktionsprüfungen nutzen Auth-/Firestore-Emulatoren und einen
  Test-Mailer: Login, E-Mail-Bestätigung, Rollen, einmalige/ablaufende/widerrufene
  Einladungen, Teilnehmer, Gürtel, Trainingsplan und Anwesenheiten sind abgedeckt.
  Sie sind kein Nachweis der tatsächlichen Vercel-Servervariablen oder Zustellung.

## Tatsächlich offene Punkte

| Punkt | Nachweis / aktueller Stand | Freigabekriterium |
|---|---|---|
| Übrige Testregeln passen noch nicht zum RC | Laut bestätigtem Reparaturumfang wurde ausschliesslich `members` geändert. Die restliche PR-#3-Basis lehnt `discipline` bei Trainings/Anwesenheiten und Lesezugriff auf `invitations` ab. Die Emulator-Regression weist diese Inkompatibilität nach. | Nächsten, exakt geprüften Gesamttext nach Ziel-/Basisprüfung im Testprojekt einsetzen; reparierten Teilnehmerblock erhalten. |
| Preview-Server und Mail-Voraussetzungen nicht einsehbar | Codex hat keine Firebase-/Vercel-Admin-Verbindung, keine lokalen Zugangsdaten und keinen erlaubten Netzwerkzugriff auf die Preview (Proxy CONNECT HTTP 403). Deshalb ist nicht feststellbar, welche dieser Einstellungen inzwischen erledigt sind. | Yamchu prüft die unten aufgeführten Einstellungen im angemeldeten Browser und liefert den Status je Feld. Ungeprüft bedeutet nicht fehlend. |
| Vollständige Abnahme in der echten Preview noch nicht belegt | Die vier Teilnehmer-Live-Tests sind erledigt. Live-Login mit Trainerrolle, API-Rechte und übrige Speicherabläufe sind hier nicht verifizierbar. Ein echter Einladungs-/Bestätigungsversand ist in diesem Auftrag ausdrücklich verboten. | Erlaubte Live-Prüfungen mit fiktiven Daten protokollieren. Einladungen weiterhin vollständig im Emulator testen; keine tatsächliche Zustellung behaupten. |

Produktionsprojekt, Produktionsvariablen und Produktionsbereitstellung bleiben
separat. Die bisherige gemeinsame konfigurierte Firebase-ID ist keine dauerhafte
Umgebungstrennung. Der RC blockiert Production-Builds mit dem bekannten Testprojekt.
Es wird kein Produktivprojekt angelegt oder freigeschaltet und kein Tarif aktiviert.

## Nächster Test-Regelstand ohne erneute Teilnehmerreparatur

`docs/firestore-test-release.rules` ist der vollständige nächste Test-Regeltext.
Sein `match /members/{id}`-Block ist bytegleich mit der bereits reparierten
Basis `docs/firestore-pr3-members-only.rules`. Der Gürtel-Helfer bleibt dort lokal.
Der sonstige Text entspricht dem geprüften RC; der dann unbenutzte globale
Gürtel-Helfer wird nicht ergänzt.

Änderungen gegenüber der reparierten Basis:

- Erlaubte, validierte optionale Sportart bei Trainings und Anwesenheiten;
  Anwesenheits-Snapshots und Revisionen bleiben geschützt.
- Administratoren können die Einladungsübersicht lesen. Niemand schreibt
  Einladungs-/Token-/Limitdokumente direkt über das Browser-SDK.
- `users` und `trainers` werden nur über die bereits vorhandene, authentifizierte
  Serverfunktion verwaltet. Browser-Schreibrechte werden dafür gesperrt, auch für
  Administratoren. Bestehende Dokumente, Kontorollen und Zuordnungen ändern sich
  dadurch nicht. **Serverkonfiguration vorher prüfen.**

Prüfsummen mit letztem LF:

| Datei | SHA-256 |
|---|---|
| Bereits reparierte Basis | `e5411ff5dad2b7e17d9be48739d37bcf0162968983503e321c47aa3b4c6f59e4` |
| Nächster Test-Gesamttext | `746ef3dfd7367afe2909c88e8e564547e528481e5c6bc305e5b89807cef056c6` |

Eine fehlende letzte Leerzeile ist beim Vergleich gesondert zu behandeln.
Andere Abweichungen des tatsächlich veröffentlichten Textes zuerst melden,
nicht überschreiben. Codex veröffentlicht hier keine Regeln.

`npm run test:rules` prüft beide bisherigen Stände sowie diesen neuen Gesamttext.
`npm run test:integration` lädt über `firebase.preview-test.json` genau diesen
Text in `demo-buddy-gym` und prüft den vollständigen Auth-/Erfassungsablauf in
Handy-, Tablet- und WebKit-Profilen. Beide Befehle verwenden ausschliesslich
lokale Emulatoren. In der Cloud laufen sie wegen des blockierten JAR-Downloads
über GitHub Actions; der Workflow enthält keinen Veröffentlichungsschritt.

## Erwartete Preview-Konfiguration

Vercel-Projekt `buddy-gym-member`, Branch `feature/release-candidate-2027-01-01`.
Aktuelle stabile RC-Preview:
https://buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app

| Einstellung | Erwartung / sichere Prüfung |
|---|---|
| `VITE_APP_STAGE` | Nicht gesetzt oder `test`; niemals `production` in Preview |
| Vier `VITE_FIREBASE_*`-Werte | Web-App des Projekts `buddy-gym-trainer-app`; alle vollständig; keine Admin-Geheimnisse |
| `FIREBASE_ADMIN_PROJECT_ID` | `buddy-gym-trainer-app`, identisch zum Web-Projekt |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Vorhanden, dediziertes gültiges Dienstkonto des Testprojekts; Wert nicht im Bericht nötig |
| `FIREBASE_ADMIN_PRIVATE_KEY` | In Vercel geschützt vorhanden; gültig und nicht widerrufen; niemals ausgeben, in Code/Chat/DevTools kopieren oder neue Schlüssel ungefragt erzeugen |
| Dienstkonto-Berechtigungen | Firestore-Lese-/Schreibzugriff und lesender Authentication-Zugriff; vorhandene IAM-Bindungen nur prüfen, keine bestehenden Rollen verändern |
| `APP_ORIGIN` | Exakt `https://buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app`, ohne letzten Slash oder Pfad |
| Firebase Authorized domains | `buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app`, ohne Protokoll/Pfad; Domain der tatsächlich getesteten RC-Preview prüfen |
| `INVITATIONS_ENABLED` | Istwert `true`/`false` melden; für diese Abnahme nicht aktivieren und keine Einladungsaktion auslösen |
| `RESEND_API_KEY` | Nur Vorhandensein und bestehende Versandberechtigung prüfen; Wert nicht anzeigen |
| `INVITATION_FROM` | Zu einer bereits bestätigten Resend-Absenderdomain passend; keine neue Domain oder Leistung kaufen |
| Resend-Absenderdomain | Im bereits vorhandenen Provider-Konto Status lesen; DNS/Domain nicht ungefragt verändern |
| Emulatorvariablen | `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `VITE_USE_FIREBASE_EMULATORS` nicht in Vercel verwenden |

Nur die sichtbare Existenz eines Schlüssels beweist noch keine gültigen
Berechtigungen. Eine erfolgreiche Vercel-Bereitstellung beweist weder Server-
Credentials noch tatsächliche E-Mail-Zustellung.

## Ausführbarer Auftrag für Yamchu

> Setze die Betriebsabnahme von BUDDY GYM anhand von PR #7 im Repository
> https://github.com/sevakaw-goku/Buddy-Gym-Member fort. Verwende den konkreten
> grünen RC-Commit aus dem PR. Lies `docs/RELEASE_READINESS.md`.
> Die Teilnehmerreparatur und ihre vier Live-Tests sind erledigt. Nicht erneut
> veröffentlichen, nicht zurücksetzen und keine bestehenden Personen/Rollen bearbeiten.
>
> 1. Prüfe in Vercel `buddy-gym-member`, dass die RC-Preview genau diesen Commit
>    ausliefert. Prüfe ausserdem, dass Production unverändert die lokale Demo
>    cc707b64 ist. Bei Abweichung keine Deployment-/Regeländerung durchführen.
> 2. Prüfe alle Felder der obigen Preview-Tabelle im angemeldeten Vercel-/Firebase-
>    und vorhandenen Resend-Browserkonto. Ordne jeden Punkt ein als **passend**,
>    **abweichend**, **fehlt** oder **nicht prüfbar**. Prüfe auch Scope Preview/
>    Branch und ob die Einstellung im aktuellen Deployment enthalten ist.
>    Keine Secretwerte, Tokens, Teilnehmerlisten oder privaten Schlüssel ausgeben.
> 3. Ein falsches `APP_ORIGIN` darf ausschliesslich für diesen Preview-Branch auf
>    den oben genannten exakten Wert korrigiert werden. Eine fehlende Authorized
>    domain darf nur dem bestätigten Firebase-Testprojekt hinzugefügt werden.
>    Gültige vorhandene Admin-SDK-Werte ausschliesslich in geschützten Preview-
>    Variablen hinterlegen; keine bestehenden IAM-/Trainerrollen verändern und
>    keine neuen Schlüssel ohne gesonderte Freigabe erzeugen. Danach nur die
>    Preview neu bereitstellen. Andere fehlende Zugangsdaten konkret melden.
>    Keine Production-Variablen und keinen Versand aktivieren.
> 4. Führe die unten stehende sichere Diagnose in der DevTools-Konsole genau der
>    RC-Preview aus. Sie verwendet keinen Firebase-ID-Token, liest keine
>    Teilnehmerdaten und löst keine Einladungs-/Versandaktion aus. Melde nur
>    Statuscodes und die öffentlichen Fehlercodes.
> 5. **Derzeit gesperrt:** Keine weiteren Regeln veröffentlichen. Die Firebase-
>    Console ist wegen der offenen Nutzungsbedingungen nicht erneut prüfbar.
>    Erst nach Entscheidung des Eigentümers und einer neuen expliziten
>    Testfreigabe den bestehenden Regel-/IAM-/Domainstand lesend neu prüfen.
>    Die bereits erfolgreiche Teilnehmerreparatur bleibt erhalten.
> 6. Prüfe danach in der Preview mit einem vorhandenen autorisierten **Testkonto**:
>    Login und Neuladen, Teilnehmerliste und Statistik lesen, Trainerübersicht
>    ohne Regelfehler, gespeicherte Anwesenheiten lesen. Weitere Schreibtests nur
>    an während dieser Abnahme neu erstellten fiktiven Testdaten. Bei fehlendem
>    Trainer-Testkonto keinen bestehenden Account umrollen. Bereits erfolgreiche
>    Teilnehmer-Live-Tests nicht wiederholen. Keine bestehenden Trainings,
>    Anwesenheiten oder Rollen verändern.
> 7. Keine Schaltfläche «Einladung senden», «Erneut senden», «Bestätigungslink
>    senden» oder «Passwort vergessen» betätigen. Keine echten E-Mails, auch nicht
>    an fiktive Adressen, versenden. Einladungsannahme/E-Mail-Bestätigung/Rollen-
>    wechsel werden in diesem Auftrag vollständig im Emulator geprüft. Den
>    tatsächlichen Versand ausdrücklich als **nicht ausgeführt** protokollieren.
> 8. Liefere die ausgefüllte Tabelle, geprüfte Commit-/Deployment-ID, Regel-Diff
>    und Zeit/Version einer allfälligen Test-Regelveröffentlichung, Ergebnisse der
>    erlaubten Live-Checks und ausschliesslich die noch verbleibenden Blocker.
>    Keine Produktionsfreigabe erteilen, nicht in main mergen und nichts bezahlen.

### Sichere Diagnose in der RC-Preview

Die Werte werden direkt im Browser angezeigt, ohne Firebase-ID-Token oder Secret.
Vorhandene Same-Origin-Cookies dürfen die normale Vercel-Preview-Anmeldung nutzen;
die App-API erhält keinen Authorization-Header.

```js
(async () => {
  const expected = 'https://buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app';
  if (location.origin !== expected) throw new Error('Nur in der RC-Preview ausführen.');
  const rows = [];
  for (const method of ['GET', 'POST']) {
    const r = await fetch('/api/invitations', {
      method,
      credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      ...(method === 'POST' ? {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preview', token: 'ungueltiger-diagnosetoken' })
      } : {})
    });
    const data = await r.json().catch(() => ({}));
    rows.push({ method, status: r.status, code: data.code ?? 'keine API-JSON-Antwort' });
  }
  console.table(rows);
})();
```

Erwartet: GET **405 / method-not-allowed**, POST **410 / invalid-invitation**.
GET 405 bestätigt nur die Route. POST 410 bestätigt passenden Origin und
initialisierbare SDK-Konfiguration, **nicht** IAM-Zugriff oder Mailbereitschaft.
POST 503 `not-configured`: Origin bzw. SDK-Einrichtung prüfen; POST 403
`origin-denied`: Origin stimmt nicht. HTML/Redirect/404: Preview-Schutz bzw.
Funktionsdeployment prüfen, Schutz nicht umgehen. Andere Fehler dokumentieren.

## Separate Produktionsfreigabe – nur vorbereiten

Nach geschlossenen Testblockern bekommt der Eigentümer einen konkreten Freigabe-
vorschlag mit Commit, Produktionsziel, Kostenstatus und Rückfallplan. Bis zu
seiner Bestätigung erfolgen kein Merge nach `main`, keine produktiven Variablen,
Regeln, Konten oder Datenänderungen. Ein echter Zustelltest bedarf wegen des
aktuellen Versandverbots eines gesonderten, erlaubten Schritts; er wird durch
diesen Auftrag nicht vorweggenommen.
