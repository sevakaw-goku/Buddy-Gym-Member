import { expect, test, type Page } from '@playwright/test';
import { emptyData } from '../../src/model';
async function nav(page: Page, name: string) {
  if (await page.getByRole('button', { name: 'Menü öffnen' }).isVisible())
    await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name, exact: true })
    .click();
}
async function seed(page: Page) {
  const data = emptyData();
  data.members = [
    {
      id: 'release-member',
      name: 'Änne Mit Einem Sehr Langen Teilnehmernamen Für Den Mobilen Alltag',
      email: '',
      joined: '2026-01-01',
      revision: 1,
      bjjBelt: { color: 'purple', since: '2026-01-01' },
      beltHistory: [],
    },
  ];
  data.trainers = [
    {
      id: 'release-trainer',
      name: 'Coach Mit Einem Langen Namen',
      email: 'langes-testcoach-postfach-fuer-den-layouttest@example.com',
      uid: '',
      active: true,
      role: 'trainer',
      revision: 1,
    },
  ];
  data.attendance = [
    {
      id: 'weekly-04_2026-12-29',
      trainingId: 'weekly-04',
      date: '2026-12-29',
      memberIds: ['release-member'],
      trainingName: 'Brazilian Jiu-Jitsu Gi',
      start: '18:15',
      end: '19:30',
      discipline: 'gi',
      revision: 1,
    },
  ];
  await page.goto('/');
  await page.evaluate(
    (data) => localStorage.setItem('buddy-gym-v2-test', JSON.stringify(data)),
    data,
  );
  await page.reload();
  return data;
}
test('all core sections and long names fit phone/tablet layouts; editor remains usable at keyboard height', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  await seed(page);
  for (const name of [
    'Trainingsplan',
    'Trainer',
    'Teilnehmer',
    'Anwesenheit',
    'Statistiken',
    'Rangliste',
    'Vorfälle',
  ]) {
    await nav(page, name);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    ).toBe(true);
    await expect(page.locator('.page-heading h1')).toHaveText(name);
    await expect(
      page.locator('.page-heading .eyebrow, .page-heading p'),
    ).toHaveCount(0);
  }
  await nav(page, 'Teilnehmer');
  await page.setViewportSize({ width: 320, height: 480 });
  await page
    .getByRole('button', { name: 'Teilnehmer hinzufügen', exact: true })
    .click();
  await page.getByLabel('Vollständiger Name').fill('Kleiner Bildschirm');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('button', {
      name: 'Statistik von Kleiner Bildschirm öffnen',
      exact: true,
    }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test('January 1 resets annual statistics without losing previous-year visits or belt statistics', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'));
  const data = await seed(page);
  await nav(page, 'Teilnehmer');
  await page
    .getByRole('button', {
      name: `Statistik von ${data.members[0].name} öffnen`,
      exact: true,
    })
    .click();
  await expect(
    page
      .getByRole('dialog')
      .locator('.personal-metrics')
      .first()
      .locator('strong')
      .first(),
  ).toHaveText('0');
  await expect(
    page
      .getByRole('dialog')
      .locator('.belt-summary .personal-metric strong')
      .first(),
  ).toHaveText('1');
  await page.getByRole('button', { name: 'Dialog schliessen' }).click();
  await nav(page, 'Rangliste');
  await expect(page.locator('.ranking-row')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Eigener Zeitraum', exact: true })
    .click();
  await page.getByLabel('Rangliste von').fill('2026-01-01');
  await page.getByLabel('Rangliste bis').fill('2026-12-31');
  await expect(page.locator('.ranking-count strong')).toHaveText('1');
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('buddy-gym-v2-test')!),
  );
  expect(stored.attendance).toEqual(data.attendance);
});
test('cancelling navigation preserves unsaved attendance selection', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  const data = await seed(page);
  await nav(page, 'Anwesenheit');
  await page.getByLabel('Trainingsdatum').fill('2026-12-29');
  await page
    .getByLabel('Training auswählen', { exact: true })
    .selectOption('weekly-03');
  const checkbox = page.getByLabel(`${data.members[0].name}: anwesend`, {
    exact: true,
  });
  await checkbox.check();
  page.once('dialog', (dialog) => dialog.dismiss());
  await nav(page, 'Teilnehmer');
  await expect(page.locator('.page-heading h1')).toHaveText('Anwesenheit');
  await expect(checkbox).toBeChecked();
  await expect(
    page.getByRole('button', { name: 'Menü schliessen' }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Anwesenheit speichern', exact: true })
    .click();
  await expect(
    page.getByText('Gespeicherte Anwesenheit', { exact: true }),
  ).toBeVisible();
});
