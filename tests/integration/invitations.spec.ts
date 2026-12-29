import { test, expect, type Page } from '@playwright/test';
async function nav(page: Page, name: string) {
  if (await page.getByRole('button', { name: 'Menü öffnen' }).isVisible())
    await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name, exact: true })
    .click();
}
test('admin invitation, new password, actual verification action, acceptance and login with scoped trainer rights', async ({
  browser,
  request,
  viewport,
  isMobile,
  hasTouch,
}) => {
  test.setTimeout(180000);
  const suffix = test.info().project.name;
  const invitedEmail = `invited-${suffix}@example.com`;
  const invitedName = `Invited Browser Coach ${suffix}`;
  const cancelledEmail = `cancelled-${suffix}@example.com`;
  const cancelledName = `Cancelled Browser Coach ${suffix}`;
  const memberName = `Coach Added Participant ${suffix}`;
  const correctedName = `Coach Corrected Participant ${suffix}`;
  const testDate = {
    phone: '2026-10-27',
    tablet: '2026-11-03',
    'iphone-webkit': '2026-11-10',
  }[suffix]!;
  const adminContext = await browser.newContext({
    viewport,
    isMobile,
    hasTouch,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
  });
  const admin = await adminContext.newPage();
  await admin.goto('/');
  await admin
    .getByLabel('E-Mail', { exact: true })
    .fill('browser-admin@example.com');
  await admin
    .getByLabel('Passwort', { exact: true })
    .fill('BrowserAdminTest!123');
  await admin.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(
    admin.getByRole('heading', { name: 'Alles im Blick.' }),
  ).toBeVisible();
  await nav(admin, 'Trainer');
  await admin
    .getByRole('button', { name: 'Trainer einladen', exact: true })
    .click();
  await admin.getByLabel('Name des Trainers').fill(invitedName);
  await admin.getByLabel('E-Mail-Adresse').fill(invitedEmail);
  await admin
    .getByRole('button', { name: 'Einladung senden', exact: true })
    .click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(
    admin
      .locator('.trainer-row')
      .filter({ hasText: invitedName })
      .getByText('Eingeladen', { exact: true }),
  ).toBeVisible();
  const inbox = await (await request.get('http://127.0.0.1:4175/inbox')).json();
  const link = inbox.at(-1).link;
  const coachContext = await browser.newContext({
    viewport,
    isMobile,
    hasTouch,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
  });
  const coach = await coachContext.newPage();
  await coach.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  await coach.goto(link);
  await expect(coach.getByText(invitedEmail, { exact: true })).toBeVisible();
  await coach
    .getByLabel('Eigenes Passwort festlegen')
    .fill('NewTrainerPassword!123');
  await coach
    .getByRole('button', {
      name: 'Konto erstellen und E-Mail bestätigen',
      exact: true,
    })
    .click();
  await expect(
    coach.getByRole('button', { name: 'Bestätigung prüfen', exact: true }),
  ).toBeVisible();
  await expect(coach.getByRole('status')).toContainText(
    'Bestätigungs-E-Mail gesendet',
  );
  const codes = await (
    await request.get(
      'http://127.0.0.1:9099/emulator/v1/projects/demo-buddy-gym/oobCodes',
    )
  ).json();
  const code = codes.oobCodes.find(
    (c: { email: string; requestType: string }) =>
      c.email === invitedEmail && c.requestType === 'VERIFY_EMAIL',
  );
  expect(code).toBeTruthy();
  const applied = await request.post(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-key',
    { data: { oobCode: code.oobCode } },
  );
  expect(applied.ok()).toBeTruthy();
  await coach
    .getByRole('button', { name: 'Bestätigung prüfen', exact: true })
    .click();
  await coach
    .getByRole('button', { name: 'Einladung annehmen', exact: true })
    .click();
  await expect(
    coach.getByRole('heading', { name: 'Willkommen im Team.' }),
  ).toBeVisible();
  await coach
    .getByRole('button', { name: 'Zur Trainer-App', exact: true })
    .click();
  await expect(
    coach.getByRole('heading', { name: 'Alles im Blick.' }),
  ).toBeVisible();
  await coach.getByRole('button', { name: 'Menü öffnen' }).click();
  await coach
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Trainer', exact: true })
    .click();
  await expect(
    coach.getByRole('button', { name: 'Trainer einladen', exact: true }),
  ).toHaveCount(0);
  await expect(
    coach.getByRole('button', { name: 'Bearbeiten', exact: true }),
  ).toHaveCount(0);
  // A returning coach remains signed in; assignment is no longer required to capture.
  await coach.reload();
  await expect(
    coach.getByRole('heading', { name: 'Alles im Blick.' }),
  ).toBeVisible();
  await expect(coach.getByLabel('Passwort', { exact: true })).toHaveCount(0);
  await coach
    .getByRole('navigation', { name: 'Schnellnavigation' })
    .getByRole('button', { name: 'Anwesenheit', exact: true })
    .click();
  await coach.getByLabel('Trainingsdatum').fill(testDate);
  await coach
    .getByLabel('Training auswählen', { exact: true })
    .selectOption('weekly-03');
  await coach
    .getByRole('button', { name: 'Teilnehmer hinzufügen', exact: true })
    .click();
  await coach.getByLabel('Vollständiger Name').fill(memberName);
  await coach.getByLabel('BJJ-Gürtel', { exact: true }).selectOption('blue');
  await coach
    .getByLabel('Letzte Gürtelvergabe', { exact: true })
    .fill('2026-01-01');
  await coach
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  await expect(coach.getByRole('dialog')).toHaveCount(0);
  await expect(
    coach.getByLabel(`${memberName}: anwesend`, { exact: true }),
  ).toBeChecked();
  await coach
    .getByRole('button', { name: 'Anwesenheit speichern', exact: true })
    .click();
  await expect(
    coach.getByText('Gespeicherte Anwesenheit', { exact: true }),
  ).toBeVisible();
  await coach
    .getByRole('button', {
      name: `${memberName} bearbeiten`,
      exact: true,
    })
    .click();
  await coach.getByLabel('Vollständiger Name').fill(correctedName);
  await coach.getByLabel('BJJ-Gürtel', { exact: true }).selectOption('purple');
  await coach
    .getByLabel('Letzte Gürtelvergabe', { exact: true })
    .fill('2026-05-01');
  await coach
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  await expect(coach.getByRole('dialog')).toHaveCount(0);
  await expect(
    coach
      .locator('.member-row')
      .filter({ hasText: correctedName })
      .getByLabel('BJJ-Gürtel Violett', { exact: true }),
  ).toBeVisible();
  // The simultaneous Gi session must have independent attendance.
  await coach.locator('summary[aria-label="Training wechseln"]').click();
  await coach
    .getByLabel('Training auswählen', { exact: true })
    .selectOption('weekly-04');
  await expect(coach.locator('.attendance-check input:checked')).toHaveCount(0);
  await coach.getByLabel(`${correctedName}: anwesend`, { exact: true }).check();
  await coach
    .getByRole('button', { name: 'Teilnehmer hinzufügen', exact: true })
    .click();
  const noBeltName = `New No Belt ${suffix}`;
  await coach.getByLabel('Vollständiger Name').fill(noBeltName);
  await expect(
    coach.getByRole('dialog').getByLabel('E-Mail', { exact: true }),
  ).toHaveCount(0);
  await coach
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  await expect(coach.getByRole('dialog')).toHaveCount(0);
  await coach
    .getByRole('button', { name: 'Anwesenheit speichern', exact: true })
    .click();
  await expect(
    coach.getByText('Gespeicherte Anwesenheit', { exact: true }),
  ).toBeVisible();
  await coach
    .getByRole('button', {
      name: `Statistik von ${correctedName} öffnen`,
      exact: true,
    })
    .click();
  await expect(
    coach
      .getByRole('dialog')
      .locator('.personal-metrics')
      .first()
      .locator('strong')
      .first(),
  ).toHaveText('2');
  await coach.getByText('Frühere Gürteleinträge (1)', { exact: true }).click();
  await expect(coach.locator('.belt-history')).toContainText('Blau');
  await coach.getByRole('button', { name: 'Dialog schliessen' }).click();
  await nav(coach, 'Rangliste');
  await coach
    .getByLabel('Rangliste nach Teilnehmer suchen')
    .fill(correctedName);
  await expect(coach.locator('.ranking-count strong')).toHaveText('2');
  const sports = coach.getByRole('group', { name: 'Sportarten der Rangliste' });
  await sports.getByRole('button', { name: 'Gi', exact: true }).click();
  await expect(coach.locator('.ranking-count strong')).toHaveText('1');
  await sports.getByRole('button', { name: 'MMA', exact: true }).click();
  await expect(coach.locator('.ranking-count strong')).toHaveText('2');
  await nav(coach, 'Vorfälle');
  await coach
    .getByRole('button', { name: 'Vorfall melden', exact: true })
    .click();
  await coach
    .getByRole('dialog')
    .getByLabel('Teilnehmer', { exact: true })
    .selectOption({ label: correctedName });
  await coach.getByLabel('Beschreibung').fill(`Fiktiver Testvorfall ${suffix}`);
  await coach
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  const incident = coach
    .locator('.incident')
    .filter({ hasText: `Fiktiver Testvorfall ${suffix}` });
  await incident
    .getByRole('button', { name: 'Als erledigt markieren', exact: true })
    .click();
  await expect(
    incident.getByRole('button', { name: 'Wieder öffnen', exact: true }),
  ).toBeVisible();
  await nav(coach, 'Trainingsplan');
  await expect(
    coach
      .locator('.training-card')
      .getByRole('button', { name: 'Bearbeiten', exact: true }),
  ).toHaveCount(0);
  await expect(
    admin
      .locator('.trainer-row')
      .filter({ hasText: invitedName })
      .getByText('Aktiv', { exact: true }),
  ).toBeVisible();
  // Administrative recurring plan changes, assignments, deactivate/reactivate and delete.
  await nav(admin, 'Trainingsplan');
  await expect(admin.locator('.training-card')).toHaveCount(17);
  await admin
    .getByRole('button', { name: 'Training hinzufügen', exact: true })
    .click();
  await admin
    .getByLabel('Trainingsart', { exact: true })
    .fill(`Release Test Session ${suffix}`);
  await admin
    .getByRole('dialog')
    .getByLabel('Sportart', { exact: true })
    .selectOption('nogi');
  await admin.getByLabel('Browser Test Admin', { exact: true }).check();
  await admin.getByLabel(invitedName, { exact: true }).check();
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  const plan = admin
    .locator('.training-card')
    .filter({ hasText: `Release Test Session ${suffix}` });
  await expect(plan).toContainText(invitedName);
  await plan.getByRole('button', { name: 'Deaktivieren', exact: true }).click();
  await expect(
    plan.getByRole('button', { name: 'Aktivieren', exact: true }),
  ).toBeVisible();
  await plan.getByRole('button', { name: 'Aktivieren', exact: true }).click();
  admin.once('dialog', (dialog) => dialog.accept());
  await plan.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(admin.locator('.training-card')).toHaveCount(17);
  await nav(admin, 'Trainer');
  const reused = await request.post('/api/invitations', {
    headers: { Origin: 'http://127.0.0.1:4174' },
    data: {
      action: 'preview',
      token: new URL(link).hash.slice('#invite='.length),
    },
  });
  expect(reused.status()).toBe(410);
  const row = admin.locator('.trainer-row').filter({ hasText: invitedName });
  await row.getByRole('button', { name: 'Deaktivieren', exact: true }).click();
  await expect(
    coach.getByText(
      /Dein Konto ist noch nicht freigegeben oder wurde deaktiviert/,
    ),
  ).toBeVisible();
  await row.getByRole('button', { name: 'Aktivieren', exact: true }).click();
  await expect(
    coach.getByRole('heading', { name: 'Alles im Blick.' }),
  ).toBeVisible();
  await row.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
  await admin
    .getByRole('dialog')
    .getByLabel('Rolle', { exact: true })
    .selectOption('admin');
  await admin
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(coach.locator('.profile strong')).toHaveText('Administrator');
  await coach.getByRole('button', { name: 'Menü öffnen' }).click();
  await coach
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name: 'Trainer', exact: true })
    .click();
  await expect(
    coach.getByRole('button', { name: 'Trainer einladen', exact: true }),
  ).toBeVisible();
  await admin
    .getByRole('button', { name: 'Trainer einladen', exact: true })
    .click();
  await admin.getByLabel('Name des Trainers').fill(cancelledName);
  await admin.getByLabel('E-Mail-Adresse').fill(cancelledEmail);
  await admin
    .getByRole('button', { name: 'Einladung senden', exact: true })
    .click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  const cancelled = admin
    .locator('.trainer-row')
    .filter({ hasText: cancelledName });
  const before = await (
    await request.get('http://127.0.0.1:4175/inbox')
  ).json();
  await cancelled
    .getByRole('button', { name: 'Erneut senden', exact: true })
    .click();
  await expect(admin.getByRole('status')).toContainText(
    'Einladung erneut versendet',
  );
  const after = await (await request.get('http://127.0.0.1:4175/inbox')).json();
  expect(after.length).toBe(before.length + 1);
  const check = async (link: string) =>
    request.post('/api/invitations', {
      headers: { Origin: 'http://127.0.0.1:4174' },
      data: {
        action: 'preview',
        token: new URL(link).hash.slice('#invite='.length),
      },
    });
  expect((await check(before.at(-1).link)).status()).toBe(410);
  admin.once('dialog', (d) => d.accept());
  await cancelled
    .getByRole('button', { name: 'Widerrufen', exact: true })
    .click();
  await expect(
    cancelled.getByText('Deaktiviert', { exact: true }),
  ).toBeVisible();
  expect((await check(after.at(-1).link)).status()).toBe(410);
  await coach.reload();
  await expect(
    coach.getByRole('heading', { name: 'Alles im Blick.' }),
  ).toBeVisible();
  await coach.getByRole('button', { name: 'Menü öffnen' }).click();
  await coach.getByRole('button', { name: 'Abmelden', exact: true }).click();
  await coach.reload();
  await expect(coach.getByLabel('Passwort', { exact: true })).toBeVisible();
  await coachContext.close();
  await adminContext.close();
});
