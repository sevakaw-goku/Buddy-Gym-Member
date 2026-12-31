# Sichere Diagnose des Preview-POST-Fehlers

## Ausgangspunkt und Umfang

Yamchu hat RC `136d8be` in Deployment
`dpl_ByTxRKKmMR9oAq99hKB7KVtHrkeM` erneut als Preview bereitgestellt.
Die Admin-SDK-Variablen sind laut Rückmeldung nur im Test-Preview-Branch
hinterlegt. Ein formatgültiger, nicht vorhandener Einladungstoken ergab
HTTP 500 `server-error`, Node v24.24.0, `requireModule=false`, 13 ms und keine
beobachteten ausgehenden API-Anfragen. **Die tatsächliche Ursache ist offen.**
Diese Beobachtung allein beweist weder einen falschen Schlüssel noch ein
IAM- oder Firestore-Problem. Die erfolgreiche API-Startkorrektur und die
abgeschlossene Teilnehmerreparatur werden nicht wiederholt.

## Protokollierte Grenzen

`server/runtime.ts` trennt die bisherigen Operationen in Phasen. Die
Validierungen, die vorhandene Behandlung literaler `\\n` im privaten Schlüssel
und die SDK-Parameter bleiben erhalten. `server/http.ts` protokolliert die
Service-Erzeugung und HTTP-Fehler. Zwei kleine Messgrenzen in
`server/invitations.ts` erfassen den tatsächlichen Firestore-Lesezugriff sowie
die vorhandene Token-/Kontoprüfung, bevor Fehler in öffentliche API-Codes
umgewandelt werden.

| Phase | Bedeutung |
|---|---|
| `origin-config` | Vorhandene Prüfung des exakten HTTPS-Origin |
| `firebase-config` | Vorhandene Prüfung der Servervariablen, Projektübereinstimmung und Emulator-Sperre |
| `credential-parse` | Lokales `cert(...)` einschliesslich SDK-Verarbeitung des privaten Schlüssels |
| `admin-app-init` | Initialisierung der benannten Admin-App nach erfolgreichem Credential-Parsing |
| `admin-app-reuse` | Bereits in diesem Prozess initialisierte App; kein neues Parsing behaupten |
| `firestore-client-init` | Lokale Erstellung/Beschaffung des Firestore-Clients |
| `auth-client-init` | Lokale Erstellung/Beschaffung des Auth-Clients |
| `service-init` | Gesamte Service-Erzeugung innerhalb der HTTP-Anfrage |
| `firestore-preview-read` | Ausschliesslich die zwei tatsächlichen `.get()`-Operationen für Einladung und Token-Dokument |
| `auth-id-token-check` | Bestehendes `verifyIdToken(..., true)` bei authentifizierten Aktionen |
| `auth-user-read` | Bestehender Auth-Kontoabruf nach erfolgreicher Tokenprüfung |
| `auth-verification` | Übergeordnete Actor-Prüfung; beim anonymen Preview-Test nicht aufgerufen |
| `http-request` | Öffentlicher Fehlerabschluss; ursprüngliche SDK-Details bleiben verborgen |

Format: `[BUDDY API diagnostic]` gefolgt von JSON mit ausschliesslich
`phase`, `result` (`start`, `ok`, `error`) und optional `code`.
Die Vercel-Anfragezuordnung gruppiert die Ereignisse; es werden keine Header
oder benutzerseitigen Korrelationswerte in die Diagnostik übernommen.

Nur exakte freigegebene Fehlercodes werden übernommen. Numerische gRPC-Codes
werden in feste Namen übersetzt. Ausgewählte Modul-/TLS-/Netzwerkcodes sowie bekannte
Firebase-/API-Codes sind erlaubt. Unbekanntes wird `redacted`. Die Prüfung
verschachtelter `cause`-Objekte ist auf drei Ebenen begrenzt. Es gibt keine
Suche nach Geheimnissen in Fehlertexten: Texte werden überhaupt nicht gelesen
oder ausgegeben. Die vollständige Liste steht in `server/diagnostics.ts`.

Keine Schlüssel, Zertifikatinhalte, Tokens/Hashes, E-Mail-Adressen, UIDs,
Projekt-/Umgebungswerte, Dokumentpfade, Request-/Response-Objekte, SDK-Meldungen,
Stacks oder Metadaten werden vom Logger ausgegeben. Ein Ausfall des Loggers
darf die eigentliche Anfrage oder ihren ursprünglichen Fehler nicht verändern.
Das öffentliche HTTP-Fehlerformat bleibt unverändert; keine Diagnosecodes
werden zusätzlich an Browserantworten angehängt.

## Interpretation ohne vorschnelle Schlussfolgerung

- `credential-parse / error / app/invalid-credential`: Lokale SDK-Verarbeitung
  des Dienstkontos ist fehlgeschlagen. Noch kein Firestore- oder IAM-Nachweis.
  Vorhandene Werte nur geschützt auf Vollständigkeit und Format prüfen;
  keine Werte ausgeben und keine Ersatzschlüssel erzeugen.
- `admin-app-init` oder Client-Initialisierung scheitert: lokalen SDK-Start
  untersuchen; fehlender Netzwerkverkehr allein erklärt die Ursache nicht.
- `firestore-preview-read / error / grpc/permission-denied`: Fehler entstand
  am tatsächlichen Lesezugriff. Bestehende IAM-/Projekt-/Datenbank-Konfiguration
  prüfen, ohne Rollen oder Regeln automatisch zu verändern. Admin SDK wird
  durch IAM gesteuert und umgeht Browser-Firestore-Regeln.
- `grpc/unauthenticated` bzw. erlaubter TLS-/Netzwerkcode: entsprechende
  Authentifizierungs-/Transportgrenze prüfen. Niemals Zertifikats-, Signatur-
  oder TLS-Prüfungen deaktivieren. Ein grober SDK-Code beweist nicht die
  konkrete zugrunde liegende Ursache.
- `firestore-preview-read / ok`, danach HTTP 410 `invalid-invitation`:
  erwartetes Ergebnis für die nicht vorhandene Einladung. Das belegt Lesen,
  keine Schreibrechte und keinen funktionierenden Mailversand.
- HTTP 410 **ohne** Read-Phase kann bereits aus der Formatprüfung kommen und
  ist kein IAM-Nachweis. `redacted` bleibt ein offener Diagnosefall; nicht
  durch ungefiltertes Loggen von SDK-Fehlern umgehen.

## Prüfungen

`npm run test:diagnostics` prüft Allowlist/Redaktion mit künstlichen
Geheimnis-Markern, verschachtelte TLS-Fehler, zyklische und fehlerhafte
Fehlerobjekte, Ausfall des Loggers, Origin-/Konfigurationsfehler, echte lokale
SDK-Ablehnung eines **fiktiven ungültigen** Schlüssels, anonyme Read-Probes,
Firestore-Permission-Fehler und unveränderte Auth-Fehlerantworten. Es werden
keine gültigen Schlüssel erzeugt und keine echten Dienste aufgerufen.

Der offizielle Vercel-Artefakttest prüft die neue Diagnostik in beiden
isolierten Node-Modi, einschliesslich kontrollierter HTTP-500-Antwort und
`credential-parse`-Ereignis bei einem fiktiven ungültigen Schlüssel. Keine
Roh-TS-Dateien, geerbten Zugangsdaten oder Source-Fallbacks.

Der zusätzliche Server-Emulatortest verwendet ausschliesslich `demo-buddy-gym`
und einen nicht vorhandenen formatgültigen Token: tatsächliche Firestore-Reads,
HTTP 410, keine angelegten Einladungsdokumente und keine Mail. Die bestehenden
Regel-/Rollen-/Browserprüfungen bleiben erhalten.

Der CI-Preview-Probe verwendet jetzt ebenfalls einen formatgültigen fiktiven
Token und behauptet bei 410 nicht mehr nur eine lokale SDK-Initialisierung.
Vercel-Zugriffsschutz bleibt aktiv; HTTP 401 ist kein bestandener Live-Test.

## Auftrag für Yamchu nach erfolgreicher RC-CI

> Verwende ausschliesslich den neuen RC-Commit aus PR #7, Branch
> `feature/release-candidate-2027-01-01`, in der Vercel-Preview von
> `buddy-gym-member`. Prüfe Ready und exakte Commit-ID. Nur falls nötig denselben
> neuen RC als Preview bereitstellen. Die vorhandenen branchspezifischen
> Test-Secrets und `INVITATIONS_ENABLED=false` erhalten. Kein Production-Deploy.
>
> Öffne die stabile RC-Preview in deiner normal angemeldeten Vercel-Sitzung.
> Verwende ausschliesslich das Testprojekt `buddy-gym-trainer-app`, `(default)`.
> Die Sentinel-Einladungs-ID unten muss weiterhin nicht vorhanden sein.
> Führe einmal den folgenden Read-only-POST aus. Kein Firebase-Bearer-Token,
> kein echter Einladungslink, keine Versandaktion.
>
> Melde Commit, Deployment-ID, Zeitpunkt, HTTP-Status/öffentlichen Fehlercode
> und nur die zu dieser Anfrage gehörenden `[BUDDY API diagnostic]`-Ereignisse.
> Nenne die erste fehlgeschlagene innere Phase. Keine Original-Exceptions,
> Stacks, Secretwerte oder vollständigen Request-/Response-Logs kopieren.
> Bei Erfolg erwartet: `firestore-preview-read / ok` und 410 `invalid-invitation`.
> Bei 500 liefern die freigegebenen Ereignisse die nächste überprüfbare Grenze;
> erst danach eine konkrete Korrektur vorschlagen.
>
> Keine Regeln, bestehenden Daten oder Rollen ändern. Keine neuen Schlüssel,
> keine echten Einladungen oder anderen E-Mails und keine kostenpflichtigen
> Dienste. Sevi, Kenji und Ste nicht als Testobjekte verwenden. Erfolgreiche
> Teilnehmerreparatur und bereits bestätigte API-Startkorrektur nicht wiederholen.

```js
(async () => {
  const expected = 'https://buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app';
  if (location.origin !== expected) throw new Error('Nur in der RC-Preview ausführen.');
  const r = await fetch('/api/invitations', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'preview',
      token: '00000000-0000-0000-0000-000000000000.' + 'A'.repeat(43)
    })
  });
  const data = await r.json().catch(() => ({}));
  console.log({ status: r.status, code: data.code ?? 'keine API-JSON-Antwort' });
})();
```
