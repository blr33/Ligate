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
  await page.getByLabel('Note actions').click();
  await page.getByText(/Print selection/).click();
  await page.getByLabel('Select block 2',{exact:true}).check();
  await page.getByText(/Print selected blocks/).click();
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
  await page.getByLabel('Save as',{exact:true}).selectOption('html');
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

test('new notes have no selection checkbox and support headings, indents and task lists',async({page})=>{
  await page.goto('/');
  await page.getByLabel('Settings',{exact:true}).first().waitFor();
  await page.keyboard.press('Control+Shift+n');
  const text=page.getByLabel('Entry text');
  await expect(page.getByLabel(/Select block/)).toHaveCount(0);
  await text.fill('Heading here');
  await text.press('Control+a');
  await page.getByLabel('Paragraph style').selectOption('h2');
  await expect(text.locator('h2')).toHaveText('Heading here');
  await page.getByLabel('Paragraph style').selectOption('p');
  await text.press('End');
  await text.press('Tab');
  await expect(text.locator('blockquote')).toHaveCount(1);
  await text.press('Meta+[');
  await expect(text.locator('blockquote')).toHaveCount(0);
  await text.press('Meta+]');
  await expect(text.locator('blockquote')).toHaveCount(1);
  await text.press('Shift+Tab');
  await expect(text.locator('blockquote')).toHaveCount(0);
  await text.press('Control+a');
  await page.getByRole('button',{name:'Checklist',exact:true}).click();
  await text.getByRole('checkbox').check();
  await expect(text.getByRole('checkbox')).toBeChecked();
  await page.getByLabel('Note actions').click();
  await page.getByText('Print note',{exact:true}).click();
  await expect(page.frameLocator('iframe').locator('section input[type=checkbox]')).toBeChecked();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.getByText('Saved locally',{exact:true})).toBeVisible();
  await page.reload();
  await expect(text.getByRole('checkbox')).toBeChecked();
});

test('Command X confirms Cut bases before clipboard changes',async({page,context})=>{
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.goto('/');
  await page.getByRole('button',{name:/^AmpR, M1, bases /}).first().click();
  await page.evaluate(()=>navigator.clipboard.writeText('unchanged'));
  await page.keyboard.press('Meta+x');
  const dialog=page.getByRole('dialog',{name:'Cut bases?'});
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('unchanged');
  await dialog.getByText('Cancel',{exact:true}).click();
  await expect(page.locator('[data-seq-editor]')).toBeFocused();
  await page.keyboard.press('Control+x');
  await dialog.getByRole('button',{name:'Cut',exact:true}).click();
  await expect(page.getByText('Copied to clipboard: ATG')).toBeVisible();
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('ATG');
  await expect(page.locator('footer')).toContainText('1,075');
});

test('entry shortcuts, hover hints, print handoff and Word selection',async({page})=>{
  await page.goto('/');
  await page.getByLabel('Settings',{exact:true}).first().waitFor();
  await page.keyboard.press('Control+Shift+n');
  const text=page.getByLabel('Entry text');
  await text.fill('Selected text');
  await text.press('Control+a');
  await text.press('Meta+b');
  await expect(text.locator('b,strong')).toHaveText('Selected text');
  await text.press('Meta+Shift+Period');
  await expect(text.locator('font[size]')).toHaveCount(1);
  await text.press('Meta+Shift+Comma');
  await page.getByRole('button',{name:'Bold',exact:true}).hover();
  await expect(page.getByRole('tooltip')).toHaveText('Bold (⌘B)',{timeout:850});
  const note=page.waitForEvent('download');
  await text.press('Meta+s');
  expect((await note).suggestedFilename()).toMatch(/\.ligatenote$/);
  await text.press('Control+a');
  await text.press('Meta+Shift+p');
  const frame=page.frameLocator('iframe');
  await expect(frame.locator('section')).toHaveText('Selected text');
  await expect(page.getByText('Print…',{exact:true})).toBeEnabled();
  await page.evaluate(()=>{
    const preview=document.querySelector('iframe')!;
    preview.contentWindow!.addEventListener('beforeprint',()=>preview.dataset.printed=(preview.dataset.printed||'')+'!');
  });
  await page.getByText('Print…',{exact:true}).click();
  await expect(page.locator('iframe')).toHaveAttribute('data-printed','!');
  await page.getByText('Save PDF',{exact:true}).click();
  await expect(page.locator('iframe')).toHaveAttribute('data-printed','!!');
  await page.getByLabel('Save as',{exact:true}).selectOption('docx');
  const doc=page.waitForEvent('download');
  await page.getByText('Save Word',{exact:true}).click();
  const download=await doc;
  expect(download.suggestedFilename()).toMatch(/selection\.docx$/);
  expect(readFileSync(await download.path()).toString('latin1')).toContain('word/document.xml');
});
