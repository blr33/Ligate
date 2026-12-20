import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('formatted note round trip, scoped print and standalone HTML', async ({page}) => {
  await page.goto('/');
  await page.getByText('Sequence map',{exact:true}).first().waitFor();
  await page.keyboard.press('Control+Shift+n');
  await page.getByLabel('Entry title').fill('Notebook <A>');
  const text = page.getByLabel('Entry text');
  await text.fill('First line');
  await text.press('Control+a');
  await page.getByRole('button',{name:'Bold',exact:true}).click();
  await expect(text.locator('b,strong')).toHaveText('First line');
  await page.getByRole('button',{name:'Insert',exact:true}).click();
  await page.getByText('Add date',{exact:true}).click();
  await page.getByRole('button',{name:'Insert',exact:true}).click();
  await page.getByText('Add table',{exact:true}).click();
  await page.getByLabel('Table caption').fill('Unselected data');
  await page.getByRole('button',{name:'Insert',exact:true}).click();
  await page.getByLabel('Add image').setInputFiles({
    name:'Figure.png',mimeType:'image/png',
    buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
  });
  await expect(page.getByLabel('Image caption')).toHaveValue('Figure.png');
  await page.getByLabel('Select block 2',{exact:true}).check();
  await page.getByLabel('Note actions').click();
  await page.getByText(/Print selection/).click();
  const preview=page.frameLocator('iframe');
  await expect(preview.locator('h1')).toHaveText('Notebook <A>');
  await expect(preview.locator('time')).not.toBeEmpty();
  await expect(preview.locator('b,strong')).toHaveText('First line');
  await expect(preview.locator('img')).toHaveCount(0);
  await expect(preview.locator('table.grid')).toHaveCount(0);
  await page.getByLabel('Note title').uncheck();
  await expect(preview.locator('h1')).toHaveCount(0);
  await page.getByText('Cancel',{exact:true}).click();
  const save=page.waitForEvent('download');
  await page.getByLabel('Note actions').click();
  await page.getByText('Save note',{exact:true}).click();
  const path=await (await save).path();
  await page.reload();
  await page.locator('input[type=file]').first().setInputFiles({
    name:'Test.ligatenote',mimeType:'application/json',buffer:readFileSync(path),
  });
  await expect(text.locator('b,strong')).toHaveText('First line');
  await text.press('Control+Home');
  await text.press('Shift+End');
  await page.getByLabel('Note actions').click();
  await page.getByText('Print selection',{exact:true}).click();
  await expect(preview.locator('section')).toHaveText('First line');
  await page.getByText('Cancel',{exact:true}).click();
  await page.getByLabel('Note actions').click();
  await page.getByText('Print note',{exact:true}).click();
  await expect(preview.locator('caption')).toHaveText('Unselected data');
  const download=page.waitForEvent('download');
  await page.getByText('Save HTML',{exact:true}).click();
  const html=readFileSync(await (await download).path(),'utf8');
  expect(html).toContain('Notebook &lt;A&gt;');
  expect(html).toContain('Unselected data');
  expect(html).toContain('data:image/png;base64,');
  expect(html).toContain('Figure.png');
});

test('split view follows position jumps and filters annotations', async ({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Split',exact:true}).click();
  await expect(page.getByRole('img',{name:/Circular map/})).toBeVisible();
  await expect(page.locator('.seq-mono').first()).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Search commands').fill('123');
  await page.getByText('Go to base 123',{exact:true}).click();
  await expect(page.locator('[data-seq-editor]')).toHaveValue(/^.$/);
  await page.getByRole('button',{name:'Annotations',exact:true}).click();
  await page.getByLabel('Annotation type filter').selectOption('CDS');
  await expect(page.locator('tbody tr').first()).toContainText('CDS');
});
