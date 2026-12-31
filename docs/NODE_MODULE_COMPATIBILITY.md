# Node-/JWKS-Kompatibilität des Release-Kandidaten

## Nachgewiesene Ursache

Der installierte, im Lockfile festgehaltene Produktionspfad ist:

```text
API → server/runtime → firebase-admin/auth 14.7.0
    → jwks-rsa 4.1.0 (CommonJS)
    → jose 6.2.13 (ESM)
```

`firebase-admin` lädt `jwks-rsa` synchron. Dessen Einstieg lädt auch die
Passport-Integration, obwohl die App sie nicht verwendet. Sowohl `src/utils.js`
als auch `src/integrations/passport.js` laden `jose` mit `require()`.
Ohne Nodes synchrone ESM-Unterstützung scheitert bereits der API-Import mit
`ERR_REQUIRE_ESM`, bevor der HTTP-Handler seine 405-Antwort erzeugen kann.

Dieser Fehler wurde mit Node **24.19.0** und
`--no-experimental-require-module` zunächst am SDK, danach im isolierten
Vercel-Funktionspaket reproduziert. Das Patchen nur eines Ladepfads reicht
nicht: Der zweite verursachte beim nächsten Artefakttest denselben Fehler.

Der private Runtime-Log aus Vercel ist aus dieser Umgebung nicht lesbar.
Die genaue Patchversion und die Startoptionen dieses konkreten Deployments
sind daher noch kein unabhängig beobachteter Befund. Der neue API-Einstieg
protokolliert bei jedem Kaltstart ausschliesslich `[BUDDY API runtime]` mit
`node` und `requireModule`; keine Umgebungswerte oder Zugangsdaten.

Ein weiterer Artefaktbefund: Die bisherige offene Engine-Angabe `>=24.12.0`
liess den aktuellen Vercel-Builder `nodejs26.x` auswählen. Sie lautet jetzt
**`24.x`**. CI und Funktionspaket verwenden damit dieselbe unterstützte
Hauptversion. Der Artefakttest verlangt explizit `nodejs24.x`.

## Begrenzte Kompatibilitätskorrektur

Zum Prüfzeitpunkt sind `firebase-admin 14.7.0` und `jwks-rsa 4.1.0` die
aktuellen Registry-Releases. Es erfolgt kein Downgrade von `jose` oder der
Authentifizierungsbibliotheken und kein Einschalten experimenteller
Runtime-Funktionen als Voraussetzung für den Betrieb.

`patches/jwks-rsa-4.1.0.patch` dokumentiert zwei Änderungen: `jose` wird in
den bereits asynchronen JWKS-Ladepfad per `await import('jose')` geladen;
die Passport-Callback-Funktion lädt es ebenfalls asynchron und leitet einen
Importfehler an ihren Callback weiter. Algorithmusauswahl, Tokenprüfung,
Signaturprüfung, Schlüsselverarbeitung und App-Berechtigungen bleiben erhalten.

`scripts/ensure-jwks-compat.mjs` wendet diese Korrektur nach `npm ci`/`npm install`
auf genau die von Firebase Admin aufgelöste Paketinstanz an. Vor dem Schreiben
prüft es Version und SHA-256 beider ursprünglichen Dateien sowie die erwarteten
Ergebnisdateien. Unbekannte Versionen oder Inhalte brechen die Installation ab.
Ein wiederholter Lauf ist erlaubt. `prebuild` prüft die bereits angewandte
Korrektur nochmals; Installationen mit abgeschalteten Lifecycle-Skripten können
dadurch keinen ungepatchten Release-Build erzeugen.

Dies ist ein bewusst lokaler Kompatibilitätspatch, kein behauptetes Upstream-
Release. Beim nächsten JWKS-Update muss er geprüft und bei vorhandener
Upstream-Korrektur entfernt werden. Lockfile, Patch und Guard gehören zusammen.

## Abnahme des tatsächlichen Funktionspakets

`npm run test:artifact` verwendet den fest versionierten offiziellen
`@vercel/node`-Builder im Produktionsmodus. Es kopiert ausschliesslich dessen
Ausgabedateien in ein Verzeichnis ausserhalb des Repositorys. Zwei frische
Node-Prozesse laden das Paket ohne Firebase-Schlüssel, geerbte Loader oder
Quellcode-Rückfall:

1. Node 24 mit seinen Standardoptionen.
2. Node 24 mit deaktiviertem synchronem ESM-Require, deaktivierter Modul-
   Erkennung und deaktiviertem TypeScript-Stripping.

Beide prüfen zusätzlich beide JWKS-/Passport-Ladepfade ohne Netzwerk oder
Schlüsselmaterial. HTTP-Verträge: GET **405 / method-not-allowed**, fehlende
Konfiguration **503 / not-configured**, fremder Origin **403**.
Eine eigene Ergebnisdatei je Kaltstart verhindert einen falschen Erfolg durch
einen blossen Exit-Code. CI veröffentlicht `vercel-artifact-runtime-report`.

Alle vorhandenen Server-Endpunkte sind abgedeckt: aktuell allein
`api/invitations.ts`. Neue JS-/TS-Endpunkte lassen die Inventarprüfung
fehlschlagen, bis ihr eigener Kaltstartvertrag ergänzt ist.

Der anschliessende CI-Job `preview-api` prüft den echten RC-Preview-HTTP-Endpunkt
nach erfolgreichem Vercel-Commit-Status. Ein vorgeschaltetes HTTP 401 durch den
Preview-Schutz ist ausdrücklich **kein bestandener API-Test**. In diesem Fall
folgt die Prüfung in Yamchus normal angemeldeter Sitzung; Schutz bleibt aktiv.

## Auftrag für Yamchu bei geschützter Preview

> Prüfe ausschliesslich die Preview von PR #7 im Repository
> https://github.com/sevakaw-goku/Buddy-Gym-Member, Branch
> `feature/release-candidate-2027-01-01`. Verwende den neuen Commit aus dem PR,
> nicht eine ältere Bereitstellung. Kontrolliere in Vercel vor dem Test, dass
> dessen Deployment Ready ist und genau diesen Commit verwendet.
>
> Öffne in deiner normal angemeldeten Browsersitzung
> https://buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app
> und führe den folgenden GET-Test in den DevTools aus. Falls eine persönliche
> Identitätsbestätigung erforderlich ist, dem Kontoinhaber zur Bestätigung
> melden; keine Zugriffsschutz-Einstellung ändern und keine Bypass-Schlüssel
> erzeugen.
>
> Erwartet: HTTP 405 und JSON `code: method-not-allowed`. Suche danach im
> Runtime-Log dieses Deployments nach `[BUDDY API runtime]`. Melde Commit,
> Deployment-ID, Zeit, HTTP-Status/Fehlercode sowie `node` und `requireModule`.
> Bei HTTP 500 zusätzlich den ersten Modulfehler und Stack nennen, ohne Secrets.
> Falls kein neuer Kaltstart protokolliert ist, keinen Kaltstart behaupten.
> Der CI-Artefakttest belegt die zwei isolierten Kaltstarts unabhängig davon.
>
> Kein Login-Token an die API schicken, keine Einladung oder Mail auslösen,
> keine Schlüssel erzeugen und keine Daten, Rollen, Regeln oder Production
> verändern. Bei 405 ist dieser Startfehler zur nächsten Konfigurationsprüfung
> freigegeben; die vollständige Release-Abnahme bleibt separat.

```js
(async () => {
  const expected = 'https://buddy-gym-member-git-feature-release-candid-c7934b-sevakaw-goku.vercel.app';
  if (location.origin !== expected) throw new Error('Nur in der RC-Preview ausführen.');
  const response = await fetch('/api/invitations', {
    method: 'GET', credentials: 'same-origin', cache: 'no-store', redirect: 'error'
  });
  const body = await response.json().catch(() => ({}));
  console.log({ status: response.status, code: body.code ?? 'keine API-JSON-Antwort' });
})();
```

Der konkrete Commit und die Ergebnisse des echten HTTP-Tests stehen im PR.
Diese Änderung veröffentlicht keine Regeln, aktiviert keinen Versand und
verändert weder bestehende Daten/Rollen noch die produktive Bereitstellung.
