import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.getByRole('img', { name: /map of pDemo/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test('opens the example plasmid and draws its map', async ({ page }) => {
  await expect(page.getByText('1,078 bp', { exact: true })).toBeVisible();
  await expect(page.getByText('AmpR', { exact: true })).toBeVisible();
});

test('switches between the views along the bottom', async ({ page }) => {
  await page.getByRole('button', { name: 'Enzymes', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'EcoRI' })).toBeVisible();

  await page.getByRole('button', { name: 'Features', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'lac promoter' })).toBeVisible();

  await page.getByRole('button', { name: 'Primers', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'M13 forward' })).toBeVisible();

  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page.getByText(/Example plasmid generated/)).toBeVisible();
});

test('shows every menu, with unbuilt commands greyed out', async ({ page }) => {
  await page.getByRole('menuitem', { name: 'Actions' }).click();
  await expect(page.getByRole('menuitem', { name: 'Restriction Cloning…' })).toBeEnabled();
  await expect(page.getByRole('menuitem', { name: 'Gibson Assembly…' })).toBeDisabled();
});

test('finds a command in the palette and runs it', async ({ page }) => {
  await page.getByRole('button', { name: 'Search commands' }).click();
  await page.getByPlaceholder('Search commands').fill('sequence');
  await page.getByRole('button', { name: /View › Sequence/ }).click();
  await expect(page.getByText('AmpR promoter').first()).toBeVisible();
  await expect(page.locator('.seq-mono').first()).toContainText('CGCGGAACCCC');
});

test('selecting a feature updates the status bar', async ({ page }) => {
  await page.getByRole('button', { name: 'Features', exact: true }).click();
  await page.getByRole('cell', { name: 'lac promoter' }).click();
  await expect(page.getByText(/bp ·.*GC · Tm/)).toBeVisible();
});

test('makes the plasmid linear and back again', async ({ page }) => {
  await page.getByRole('menuitem', { name: 'Sequence' }).click();
  await page.getByRole('menuitem', { name: 'Make Linear' }).click();
  await expect(page.getByRole('img', { name: /Linear map of pDemo/i })).toBeVisible();

  await page.getByRole('menuitem', { name: 'Sequence' }).click();
  await page.getByRole('menuitem', { name: 'Make Circular' }).click();
  await expect(page.getByRole('img', { name: /Circular map of pDemo/i })).toBeVisible();
});
