import { test, expect, type Page } from '@playwright/test';
import { emptyData, type Attendance, type Member } from '../../src/model';
async function nav(page: Page, name: string) {
  const primary = page
    .getByRole('navigation', { name: 'Schnellnavigation' })
    .getByRole('button', {
      name: name === 'Übersicht' ? 'Heute' : name,
      exact: true,
    });
  if (await primary.isVisible()) {
    await primary.click();
    return;
  }
  if (await page.getByRole('button', { name: 'Menü öffnen' }).isVisible())
    await page.getByRole('button', { name: 'Menü öffnen' }).click();
  await page
    .getByRole('navigation', { name: 'Hauptnavigation' })
    .getByRole('button', { name, exact: true })
    .click();
}
async function choose(page: Page, id: string) {
  if (
    !(await page.getByLabel('Training auswählen', { exact: true }).isVisible())
  )
    await page.locator('summary[aria-label="Training wechseln"]').click();
  await page.getByLabel('Training auswählen', { exact: true }).selectOption(id);
}
async function seed(page: Page) {
  await page.clock.setFixedTime(new Date('2026-06-30T12:00:00Z'));
  const data = emptyData();
  data.members = [
    {
      id: 'anna',
      name: 'Anna Meier',
      email: '',
      joined: '2025-01-01',
      revision: 1,
      bjjBelt: { color: 'blue', since: '2026-05-01' },
      beltHistory: [],
    },
    {
      id: 'berta',
      name: 'Berta Test',
      email: '',
      joined: '2026-06-01',
      revision: 1,
    },
    {
      id: 'zoe',
      name: 'Zoe Test',
      email: '',
      joined: '2026-06-01',
      revision: 1,
    },
  ];
  data.attendance = [
    '2026-01-06',
    '2026-05-05',
    '2026-05-12',
    '2026-06-16',
  ].map(
    (date, i) =>
      ({
        id: `weekly-04_${date}`,
        trainingId: 'weekly-04',
        date,
        memberIds: i === 3 ? ['anna', 'berta'] : ['anna'],
        trainingName: 'Brazilian Jiu-Jitsu Gi',
        start: '18:15',
        end: '19:30',
        discipline: 'gi',
        revision: 1,
      }) as Attendance,
  );
  await page.goto('/');
  await page.evaluate(
    (data) => localStorage.setItem('buddy-gym-v2-test', JSON.stringify(data)),
    data,
  );
  await page.reload();
  return data;
}
test('phone directory pins recent regulars once, alphabetic mode and search reach everyone; first-timer selected immediately', async ({
  page,
}) => {
  await seed(page);
  await nav(page, 'Anwesenheit');
  await page.getByLabel('Trainingsdatum').fill('2026-06-30');
  await choose(page, 'weekly-04');
  await expect(
    page
      .getByRole('region', { name: 'Häufige Teilnehmer' })
      .locator('.member-row'),
  ).toHaveCount(2);
  await expect(page.locator('.member-row').first()).toContainText('Anna Meier');
  await expect(page.locator('[data-member-id=anna]')).toHaveCount(1);
  await expect(page.locator('[data-member-id=anna]')).toContainText('🔵');
  await page.getByRole('button', { name: 'Alle A–Z', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'Häufige Teilnehmer' }),
  ).toHaveCount(0);
  await expect(page.locator('.member-row')).toHaveCount(3);
  await page.getByLabel('Teilnehmer suchen').fill('zoe');
  await expect(page.locator('.member-row')).toHaveCount(1);
  await page.getByLabel('Zoe Test: anwesend', { exact: true }).check();
  await page
    .getByRole('button', { name: 'Teilnehmer hinzufügen', exact: true })
    .click();
  await page.getByLabel('Vollständiger Name').fill('First Timer');
  await page.getByLabel('BJJ-Gürtel', { exact: true }).selectOption('white');
  await page
    .getByLabel('Letzte Gürtelvergabe', { exact: true })
    .fill('2026-06-30');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByLabel('First Timer: anwesend', { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel('Zoe Test: anwesend', { exact: true }),
  ).toBeChecked();
  await page
    .getByRole('button', { name: 'Anwesenheit speichern', exact: true })
    .click();
  await expect(
    page.getByText('Gespeicherte Anwesenheit', { exact: true }),
  ).toBeVisible();
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('buddy-gym-v2-test')!),
  );
  expect(
    stored.attendance.find((a: Attendance) => a.date === '2026-06-30').memberIds
      .length,
  ).toBe(2);
  await page.screenshot({
    path: `work/roster-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test('shared belt badge and promotion preserve visits, stable ID and annual count; every contact has statistics', async ({
  page,
}) => {
  const original = await seed(page);
  await nav(page, 'Teilnehmer');
  await page
    .getByRole('button', {
      name: 'Statistik von Anna Meier öffnen',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('dialog').locator('.personal-metric').first(),
  ).toContainText('4');
  await expect(page.getByRole('dialog').locator('.belt-summary')).toContainText(
    '3',
  );
  await page
    .getByRole('button', { name: 'Name / Gürtel bearbeiten', exact: true })
    .click();
  await page.getByLabel('Vollständiger Name').fill('Anna Newname');
  await page.getByLabel('BJJ-Gürtel', { exact: true }).selectOption('purple');
  await page
    .getByLabel('Letzte Gürtelvergabe', { exact: true })
    .fill('2026-06-20');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Speichern', exact: true })
    .click();
  await page
    .getByRole('button', {
      name: 'Statistik von Anna Newname öffnen',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('dialog').locator('.personal-metric').first(),
  ).toContainText('4');
  await expect(
    page
      .getByRole('dialog')
      .locator('.belt-summary')
      .locator('.personal-metric')
      .first(),
  ).toContainText('0');
  await expect(
    page.getByRole('dialog').getByLabel('BJJ-Gürtel Violett', { exact: true }),
  ).toBeVisible();
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('buddy-gym-v2-test')!),
  );
  expect(stored.attendance).toEqual(original.attendance);
  expect(
    stored.members.find((m: Member) => m.id === 'anna').beltHistory,
  ).toEqual([{ color: 'blue', since: '2026-05-01' }]);
  await page.screenshot({
    path: `work/belt-statistics-${test.info().project.name}.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Dialog schliessen' }).click();
  await nav(page, 'Statistiken');
  await page.getByLabel('Statistik nach Teilnehmer suchen').fill('Zoe');
  await expect(page.locator('.statistics-person')).toHaveCount(1);
  await expect(page.locator('.statistics-person')).toContainText(
    '0 seit Jahresbeginn',
  );
});
test('five sports include Kids and parallel MMA/Gi sessions remain distinct; navy layout fits small screens', async ({
  page,
}) => {
  await seed(page);
  await nav(page, 'Trainingsplan');
  await page
    .getByRole('group', { name: 'Sportart filtern' })
    .getByRole('button', { name: 'Kids', exact: true })
    .click();
  await expect(page.locator('.training-card')).toHaveCount(3);
  await expect(
    page.getByText('BJJ Kleinkinder', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('group', { name: 'Sportart filtern' })
    .getByRole('button', { name: 'Alle', exact: true })
    .click();
  await expect(page.locator('.training-card')).toHaveCount(17);
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    ),
  ).toBe('rgb(7, 17, 31)');
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
test('coach ranking supports Gi, No-Gi, their combination, selected units and a common date range', async ({
  page,
}) => {
  const data = await seed(page);
  data.attendance.push({
    id: 'weekly-02_2026-06-15',
    trainingId: 'weekly-02',
    date: '2026-06-15',
    memberIds: ['anna', 'berta'],
    trainingName: 'Grappling No-Gi',
    start: '19:40',
    end: '20:40',
    discipline: 'nogi',
    revision: 1,
  });
  await page.evaluate(
    (data) => localStorage.setItem('buddy-gym-v2-test', JSON.stringify(data)),
    data,
  );
  await page.reload();
  await nav(page, 'Rangliste');
  await expect(page.locator('.ranking-row')).toHaveCount(2);
  await expect(
    page.locator('.ranking-row').first().locator('.ranking-count strong'),
  ).toHaveText('5');
  const filters = page.getByRole('group', { name: 'Sportarten der Rangliste' });
  await filters.getByRole('button', { name: 'No-Gi', exact: true }).click();
  await expect(page.locator('.ranking-count strong')).toHaveText(['1', '1']);
  await expect(page.locator('.ranking-place')).toHaveText(['1', '1']);
  await filters.getByRole('button', { name: 'Gi', exact: true }).click();
  await expect(page.locator('.ranking-count strong')).toHaveText(['5', '2']);
  await page
    .getByText('Einzelne Trainings kombinieren', { exact: true })
    .click();
  await page
    .getByLabel('Dienstag 18:15 · Brazilian Jiu-Jitsu Gi', { exact: true })
    .check();
  await expect(page.locator('.ranking-count strong')).toHaveText(['4', '1']);
  await page
    .getByLabel('Montag 19:40 · Grappling No-Gi', { exact: true })
    .check();
  await expect(page.locator('.ranking-count strong')).toHaveText(['5', '2']);
  await filters.getByRole('button', { name: 'Overall', exact: true }).click();
  await page
    .getByRole('button', { name: 'Eigener Zeitraum', exact: true })
    .click();
  await page.getByLabel('Rangliste von').fill('2026-06-01');
  await page.getByLabel('Rangliste bis').fill('2026-06-30');
  await expect(page.locator('.ranking-count strong')).toHaveText(['2', '2']);
  await page.getByLabel('Rangliste nach Teilnehmer suchen').fill('Berta');
  await expect(page.locator('.ranking-row')).toHaveCount(1);
  await expect(page.locator('.ranking-place')).toHaveText('1');
  await page.screenshot({
    path: `work/ranking-${test.info().project.name}.png`,
    fullPage: true,
  });
});
