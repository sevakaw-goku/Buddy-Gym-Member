# Mobile Coach-App: Kontaktbuch, Gürtel und Rangliste

**Aktuelle Freigabe:** Für Test-/Produktionskonfiguration und Regelveröffentlichung
gilt die [Release-Checkliste](RELEASE_CANDIDATE_2027-01-01.md). Die kleine
Teilnehmerreparatur allein aktualisiert weder Anwesenheitsfelder noch Einladungsrechte.

Dieser Test-Branch baut auf der Firebase-/Einladungs-Erweiterung auf. Er wird nicht direkt nach `main` übernommen und setzt keine bestehende Datenbank zurück. Die 17 Einheiten, Trainer-IDs, Zuordnungen, Teilnehmer, Anwesenheiten und Vorfälle bleiben erhalten. Es sind keine neuen kostenpflichtigen Dienste oder zusätzlichen Versanddienste erforderlich.

## Am Handy bedienen

- Seitenköpfe zeigen nur den Haupttitel, ohne dekorative Zeile darüber oder Beschreibung darunter.
- Dunkelblaue Oberfläche mit grossen Bedienflächen, Suche und einer unteren Navigation für Heute, Anwesenheit, Teilnehmer, Statistiken und Rangliste. Trainingsplan, Trainer und Vorfälle bleiben über das Menü erreichbar.
- Mit E-Mail und Passwort anmelden. Firebase behält die Anmeldung auf diesem Gerät auch nach einem Neuladen beziehungsweise Schliessen des Browsers bei, bis abgemeldet oder die Browser-Speicherdaten entfernt werden. Die App speichert kein Passwort im Klartext. Deaktivierte oder unbestätigte Konten erhalten weiterhin keinen Datenzugriff. Firestore-Personendaten werden weiterhin nur im Arbeitsspeicher zwischengespeichert.
- Unter Anwesenheit Datum und Einheit wählen. Danach klappt die Auswahl kompakt zu; «Training wechseln» öffnet sie wieder. Die Speichern-Leiste bleibt am Handy erreichbar.
- «Häufig zuerst» zeigt höchstens zehn Personen mit den meisten Teilnahmen in den letzten **90 Tagen über alle Sportarten**; weitere Personen folgen alphabetisch. Keine Person erscheint doppelt. «Alle A–Z» zeigt die vollständige alphabetische Liste. Die Suche findet auch Personen ausserhalb der häufigen Teilnehmer; Namen werden ohne Unterschied von Gross-/Kleinschreibung und Akzenten gesucht.
- Mehrere Kästchen markieren oder die Suchergebnisse gesammelt auswählen, dann Anwesenheit speichern. Jeder bestätigte aktive Coach kann **jede** Einheit erfassen und vergangene Erfassungen korrigieren, auch ohne persönliche Trainingszuordnung.
- Ist jemand erstmals dabei: «Teilnehmer hinzufügen», Name und gegebenenfalls BJJ-Gürtel eingeben, speichern. Trainierende benötigen keine E-Mail-Adresse und kein eigenes Login. Im geöffneten Training wird die neue Person direkt zur bestehenden Auswahl hinzugefügt; die Anwesenheit anschliessend speichern.
- Nur Coaches benötigen eine E-Mail-Adresse für ihr Login beziehungsweise ihre Einladung. Vorhandene ältere E-Mail-Angaben von Trainierenden bleiben als Bestandsdaten erhalten, werden im Kontaktbuch und im Teilnehmerformular aber nicht mehr angezeigt.
- Jeder Coach kann Namen und Gürteldaten bearbeiten. Die technische Teilnehmer-ID bleibt erhalten, daher bleiben Anwesenheiten nach einer Namenskorrektur korrekt zugeordnet.
- Trainingsplan, neue/gelöschte Einheiten, Trainerzuordnungen, Einladungen und Kontorechte werden weiterhin nur von Administratoren verwaltet. Die Änderungen an Coach-Rechten sind in den Firestore-Regeln umgesetzt, nicht nur im UI.

## Fünf Sportarten

| Bereich | Bisherige Einheiten |
|---|---|
| MMA | MMA Wettkämpfer (Di/Mi), MMA Wrestling, MMA Basics |
| Kickboxen/Boxen | Kickboxing (Mo/Mi/Fr), Morning Boxing |
| No-Gi | Grappling No-Gi (Mo/Sa), Grappling No-Gi Wettkämpfer |
| Gi | Brazilian Jiu-Jitsu Gi (Di/Fr/So) |
| Kids | BJJ Kleinkinder, Kids Martial Arts U14 (Mi/Fr) |

Die parallelen Dienstagseinheiten behalten ihre unterschiedlichen IDs. Neue Einheiten erhalten eine explizite Sportart; Administratoren können diese im Trainingseditor auswählen. Bei vorhandenen Einheiten ohne Sportart wird die bekannte Trainingsbezeichnung genutzt. Unbekannte eigene Bezeichnungen werden nicht ungefragt als MMA/Gi eingeordnet und können administrativ zugeordnet werden.

Neue Anwesenheiten speichern die Sportart als historischen Stand zusammen mit Trainingsname und Zeiten. Dieser Stand wird bei späteren Korrekturen nicht geändert, auch wenn das Training umbenannt oder gelöscht wird. Ältere Anwesenheiten bleiben unverändert; ihre gespeicherte Bezeichnung wird zur Einordnung genutzt, ersatzweise eine explizite Sportart der verknüpften Einheit. Nicht einordenbare Erfassungen zählen weiterhin im Overall-Gesamt, nicht in einer erfundenen Sportart.

## Ein gemeinsamer BJJ-Gürtel pro Person

Eintrag im Teilnehmerformular:

- Gürtelfarbe: ⚪ Weiss, 🩶 Grau, 🟡 Gelb, 🟠 Orange, 🟢 Grün, 🔵 Blau, 🟣 Violett, 🟤 Braun oder ⚫ Schwarz.
- Datum der letzten Gürtelvergabe, sobald eine Farbe gewählt wird.
- «Ohne Angabe» für Personen ohne erfassten BJJ-Rang.

Ein gemeinsamer Gürtel samt Datum gilt für **Gi, No-Gi und BJJ Kids**. Die Anzeige steht direkt hinter dem Namen. Das Datum muss ein gültiges Datum bis heute sein. Keine Farbe und kein Vergabedatum werden automatisch für bestehende Personen erfunden.

Bei Farb-/Datumsänderung wird der bisherige Gürteleintrag zur Historie ergänzt. Auch eine Korrektur oder das Entfernen einer aktuellen Angabe löscht die frühere Angabe nicht. Die Regeln verhindern das Zurücksetzen dieser Historie und das versehentliche Entfernen durch ältere Clients. Trainingsbesuche werden bei einer Beförderung niemals gelöscht.

## Persönliche Statistik

Namen antippen, um die Teilnehmerstatistik zu öffnen; der Menüpunkt Statistiken bietet zusätzlich Suche und Sportartenfilter.

- **Seit Jahresbeginn:** Anzahl gespeicherter Teilnahmen vom 1. Januar des aktuellen Jahres bis einschliesslich heute. Diese Zahl bleibt unabhängig vom Gürtelwechsel bestehen.
- **Normaler Durchschnitt:** seit Jahresbeginn; bei neu hinzukommenden Personen ab der ersten tatsächlich erfassten Teilnahme, nicht ab dem Zeitpunkt, an dem jemand das Profil angelegt hat.
- **Gi und No-Gi:** Durchschnitt ab dem aktuellen Gürtel-Vergabedatum, bei erst später beginnender Erfassung ab dem ersten erfassten Training. Das kann bei einem älteren Gürtel auch einen Zeitraum vor dem aktuellen Jahr umfassen. Der Jahreszähler bleibt separat sichtbar.
- Zusätzlich gibt es eine gemeinsame **Gi + No-Gi**-Auswertung seit Gürtelvergabe. Kids und andere Sportarten behalten den normalen Jahreszeitraum. Die allgemeine Übersicht «Alle Sportarten» zeigt den Jahreszeitraum, die BJJ-Karte und die Sportarten-Zeilen zeigen ausdrücklich den Gürtelzeitraum.
- Fehlt bei Gi/No-Gi ein Gürtel-Vergabedatum, wird dies gekennzeichnet; vorläufig wird der normale Jahreszeitraum verwendet.
- Gezählt werden Teilnahmen an einzelnen Einheiten, nicht bloss unterschiedliche Kalendertage. Zwei tatsächlich erfasste Trainings an einem Tag ergeben zwei Teilnahmen. Zukünftige Erfassungen zählen noch nicht.
- Wochenmittel = Teilnahmen / (inklusive Kalendertage / 7). Monatsmittel = Teilnahmen / (inklusive Kalendertage / (365,2425 / 12)). Für sehr kurze Erfassungen wird der Nenner auf mindestens eine Woche beziehungsweise einen Monat gesetzt; ein erster Besuch wird also nicht als 30 Besuche pro Monat hochgerechnet. Tage werden ohne Sommerzeit-Verschiebungen berechnet. Die Oberfläche rundet auf eine Dezimalstelle.
- Einträge ohne Training und neue Personen ohne Besuche erzeugen 0-Werte. Es werden keine Beispielstatistiken hinzugefügt und fehlende frühere Trainings nicht rekonstruiert.

## Rangliste für Coaches

Alle autorisierten Coaches können Ranglisten öffnen:

- **Overall:** alle Sportarten gemeinsam.
- **Gi** oder **No-Gi** einzeln.
- Mehrere Sportarten gleichzeitig auswählen, beispielsweise **Gi + No-Gi** oder MMA + Kickboxen/Boxen.
- Unter «Einzelne Trainings kombinieren» bestimmte Einheiten auswählen. Diese Auswahl ersetzt den Sportartenfilter; mehrere Einheiten werden gemeinsam gezählt. Archivierte/gelöschte Einheiten bleiben über ihre gespeicherten IDs auswählbar.
- Zeitraum: dieses Jahr (Standard), dieser Monat, letzte 90 Tage oder frei wählbare Daten.
- Bei einer Namenssuche bleibt der tatsächliche Platz innerhalb der gewählten Rangliste erhalten.

Die Rangliste nutzt bewusst **einen gemeinsamen Zeitraum für alle**. Individuelle Gürtelwechsel verändern die Platzierung nicht. Jede Teilnahme wird auch bei kombinierten Filtern nur einmal gezählt. Gleiche Teilnahmezahlen erhalten denselben Platz; Namen entscheiden nur die Anzeigereihenfolge bei Gleichstand. Plätze werden z.B. 1, 2, 2, 4 vergeben. Personen ohne Teilnahme im gewählten Zeitraum werden nicht als aktive Ranglistenplätze aufgeführt; ihre persönliche Statistik bleibt zugänglich.

## Datenschema und kompatible Einführung

Ergänzungen sind optional, vorhandene Dokumente bleiben lesbar:

```text
members/<id>
  bjjBelt: { color: "blue", since: "2026-05-01" } | null
  beltHistory: [{ color: "white", since: "2025-01-01" }, ...]
trainings/<id>
  discipline: "mma" | "striking" | "nogi" | "gi" | "kids"
attendance/<trainingId>_<date>
  discipline: historischer Sportarten-Stand (bei neuen Einträgen)
```

`users` und `trainers` sowie die serverseitige Einladung bleiben erhalten. Statistiken und Ranglisten werden aus den vorhandenen gemeinsamen Erfassungen berechnet; es gibt keine öffentlichen Statistik-Sammlungen, zusätzlichen Hintergrunddienste oder unnötigen Firestore-Schreibvorgänge.

Einführung zuerst im vorhandenen **Vercel-Preview-/Firebase-Testprojekt**:

1. Vorhandene Konten und Dokumente beibehalten; keinen Reset ausführen. Der Branch baut auf `feature/trainer-email-invitations` auf.
2. Diese Version von `firestore.rules` im Testprojekt veröffentlichen. Sie ergänzt Gürtelfelder und Sportarten und erlaubt Anwesenheitserfassung für alle aktiven Coaches. Trainingsplan und Kontorechte bleiben administrativ geschützt.
3. Preview aus diesem Branch bauen (`npm run build`, Ausgabe `dist`). Bestehende Firebase-/Einladungs-Servervariablen weiterverwenden; keine neuen Geheimnisse oder Dienste nötig.
4. Mit einem Testcoach anmelden, Seite neu laden und die gespeicherte Anmeldung prüfen. Eine nicht persönlich zugewiesene Einheit erfassen, neue Person anlegen, Name korrigieren, Gürtel vergeben, Statistik und Rangliste prüfen.
5. Deaktivierung muss auch bei gespeicherter Anmeldung den Datenzugriff sperren. «Abmelden» muss die Gerätesitzung beenden.
6. Erst nach Abnahme einen gesonderten Produktivumstieg durchführen. Alte Clients ohne neue Gürtelfelder dürfen bereits erweiterte Profile nicht zurücksetzen; entsprechende veraltete Schreibvorgänge werden durch die Regeln abgewiesen. Gemeinsame Konto-/Regeländerungen daher mit der Testversion abstimmen.

Automatische Prüfungen: `npm test`, `npm run test:ui`, `npm run test:rules`, `npm run test:server`, `npm run test:integration`, `npm run build`. Der lokale Firestore-Emulator verwendet Port **8185**, damit der Cloud-Browser-Port 8085 frei bleibt. Integrationstests verwenden ausschliesslich Demo-Konten und den Test-Mailer; keine echten Einladungen oder bestehenden Personendaten werden verändert.
