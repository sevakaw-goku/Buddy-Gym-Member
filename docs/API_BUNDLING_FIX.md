# Preview-API: Modul-Bundling und Kaltstart

Aktuelle Folgekorrektur: [Node-/JWKS-Kompatibilität](NODE_MODULE_COMPATIBILITY.md).
Der dort dokumentierte ESM-Ladefehler ist zusätzlich zur hier erledigten
TS-/JS-Importkorrektur aufgetreten. Der neue Artefakttest prüft beide Runtime-Modi.

## Ursache und Korrektur

RC `178a58d` konnte auf Vercel gebaut werden, aber die API startete nicht:
`api/invitations.js` importierte weiterhin `../server/http.ts`. Vercel hatte die
Serverdateien als `server/http.js`, `server/runtime.js` und
`server/invitations.js` verpackt. Die referenzierte `.ts`-Datei fehlte.

Der Fehler wurde mit dem offiziellen `@vercel/node`-Builder reproduziert. Der
Kaltstart eines isoliert ausgepackten Artefakts scheiterte mit demselben
`ERR_MODULE_NOT_FOUND`. Die bisherigen Tests führten die TS-Quellen direkt aus;
der Produktionsbuild prüfte den Server nur mit `noEmit`. Ein tatsächlicher
Function-Kaltstart war damit nicht abgedeckt.

`api/tsconfig.json` verwendet jetzt die NodeNext-Konfiguration aus
`tsconfig.server.json`. `rewriteRelativeImportExtensions: true` schreibt beim
Emit die relativen `.ts`-Imports in `.js` um. Serverdateien werden weiterhin
über den regulären Vercel-Trace ermittelt; es werden keine Roh-TS-Dateien als
Laufzeit-Workaround kopiert. An Berechtigungen, Geschäftslogik, Teilnehmerregeln,
Firebase-Daten oder Zugangsdaten ändert die Korrektur nichts.

## Neue Prüfungen

- `npm run test:artifact`: Der offizielle, fest versionierte Vercel-Builder
  erzeugt ein Produktionsartefakt. Nur dessen Dateien werden in ein separates
  Verzeichnis ausserhalb des Repositorys kopiert. Ein frischer Node-Prozess
  ohne Firebase-Schlüssel, Token, Emulatorvariablen oder Modul-Loader lädt den
  tatsächlichen API-Einstieg. Verifiziert werden GET 405, fehlender Origin 503,
  fehlende Admin-SDK-Konfiguration 503 und fremder Origin 403. Eine Ergebnisdatei
  belegt die Ausführung; Exit-Code 0 allein reicht nicht als Erfolg.
- Der CI-Job `preview-api` wartet auf Vercels erfolgreichen Commit-Status für
  genau den aktuellen RC-Commit und ruft danach ausschliesslich die feste
  RC-Preview auf. GET muss JSON mit 405 liefern. POST verwendet nur `preview`
  und einen absichtlich ungültigen Token, ohne Login oder Autorisierungsheader.
  Kein Versand, keine gültige Einladung, kein Teilnehmer- oder Rollen-Schreibzugriff.
- Das Ergebnis liegt im CI-Artefakt `preview-api-result`. 503 wegen fehlendem
  Admin SDK oder 403 wegen nicht passendem Origin werden als konkrete
  Konfigurationsblocker ausgewiesen. Sie sind keine vollständige Betriebsabnahme.
  HTTP 500, HTML, Zugriffsschutz oder eine nicht bereitgestellte Version lassen
  die Prüfung fehlschlagen. Zugriffsschutz wird nicht umgangen.

## Bekannte externe Blocker laut neuem Yamchu-Bericht

| Punkt | Stand |
|---|---|
| Firebase Admin SDK | Alle drei Servervariablen fehlen. Nur gültige vorhandene Zugangsdaten des Testprojekts verwenden, keine neuen Schlüssel erzeugen. IAM erst prüfen, wenn die Console zugänglich ist. |
| `APP_ORIGIN` | Ausschliesslich für den RC-Branch hinterlegt, zum Berichtszeitpunkt noch nicht live. Eine neue automatische Git-Preview kann die Änderung übernehmen. Der echte HTTP-Test weist aus, ob der Origin inzwischen passt. |
| Vercel-Identitätsprüfung | Eine erforderliche Identitätsbestätigung kann nur der Kontoinhaber im offiziellen Vercel-Dialog abschliessen. Kein Umgehen und keine Production-Neubereitstellung. |
| Firebase-Nutzungsbedingungen | Console blockiert; Entscheidung/Annahme durch den berechtigten Eigentümer erforderlich. Authorized Domain, IAM und Live-Regeln sind bis dahin nicht erneut prüfbar. **Regelveröffentlichung bleibt gesperrt.** |
| E-Mail | `RESEND_API_KEY`, `INVITATION_FROM`, `INVITATIONS_ENABLED` fehlen; kein Resend-Login, Absenderdomain ungeprüft. Nichts aktivieren oder versenden. |
| Live-Abnahme | Vollständige Abnahme erst nach den obigen Punkten; Emulator-/Artefakt-Erfolg allein genügt nicht. |

## Auftrag für Yamchu nach grünem Commit

> Prüfe PR #7 und den aktuellen Commit auf Branch
> `feature/release-candidate-2027-01-01`. Lies die Ergebnisse des CI-Jobs
> `preview-api` und diese Datei. Übernimm keine alte erfolgreiche Bereitstellung
> als Nachweis für den neuen Commit.
>
> Falls der neue Commit automatisch als Preview bereitsteht, prüfe in der
> tatsächlichen RC-Preview GET `/api/invitations`: erwartet 405 JSON mit
> `code: method-not-allowed`. Eine weiterhin echte 500-Antwort samt neuem
> Modulfehler/Deployment-ID zurückmelden. 503 bei einem ungültigen Preview-Token
> wegen fehlendem Admin SDK ist der bekannte nächste Konfigurationsblocker.
>
> Falls Vercel die Bereitstellung durch eine Identitätsprüfung sperrt, melde
> genau diesen Dialog dem Kontoinhaber zur persönlichen Bestätigung. Keine
> Identitäten oder MFA umgehen. Danach ausschliesslich den geprüften RC-Commit
> als Preview bereitstellen und denselben API-Test ausführen.
>
> Keine neuen Schlüssel erzeugen; vorhandene geeignete Testprojekt-Zugangsdaten
> nur in geschützte Preview-Variablen übernehmen, nie in Code oder Chat.
> Firebase-Nutzungsbedingungen dem Eigentümer zur Entscheidung vorlegen.
> Keine Regeln veröffentlichen, bestehende Daten/Rollen oder Production ändern,
> keine echten Einladungen und keine kostenpflichtigen Dienste aktivieren.
