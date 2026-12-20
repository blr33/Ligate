import { expect, test } from '@playwright/test';

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await expect(page.locator('[data-seq-editor]')).toBeAttached();
});

test('click, copy, right-click, double-click and full translation label', async ({page,context}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const box = page.locator('[data-seq-editor]');
  const first = page.getByRole('button',{name:/^AmpR, M1, bases /}).first();
  await first.click();
  await expect(box).toHaveValue('ATG');
  await expect(box).toBeFocused();
  await page.keyboard.press('ControlOrMeta+C');
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('ATG');
  await page.getByRole('button',{name:/^AmpR, S2, bases /}).first().click({button:'right'});
  await expect(box).toHaveValue('AGT');
  await page.getByRole('menuitem',{name:/^Copy (Ctrl|⌘)/}).click();
  await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe('AGT');
  await first.dblclick();
  await expect(box).toHaveValue(/^.{420}$/);
  await first.click();
  await page.getByRole('button',{name:'Select full translation of AmpR',exact:true}).first().click();
  await expect(box).toHaveValue(/^.{420}$/);
});

test('both pieces of a wrapped residue select the same complete codon', async ({page}) => {
  const residues = page.locator('button[aria-label^="AmpR, "]');
  const labels = await residues.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
  const i = labels.findIndex((name,index)=>index>0 && name===labels[index-1]);
  expect(i).toBeGreaterThan(0);
  const editor = page.locator('[data-seq-editor]');
  await residues.nth(i-1).click();
  const bases = await editor.inputValue();
  expect(bases).toHaveLength(3);
  await residues.nth(0).click();
  await residues.nth(i).click();
  await expect(editor).toHaveValue(bases);
});

test('forward and reverse frame letters select three underlying bases', async ({page})=>{
  await page.getByRole('menuitem',{name:'View'}).click();
  await page.getByRole('menuitem',{name:'Show All Reading Frames'}).click();
  for (const frame of ['+1','+2','+3','-1','-2','-3']) {
    const aa=page.locator(`button[aria-label^="Frame ${frame},"]`).first();
    await aa.click();
    await expect(page.locator('[data-seq-editor]')).toHaveValue(/^.{3}$/);
  }
});

test('map labels reveal a feature in split view and footer brings it back', async ({page})=>{
  await page.getByRole('button',{name:'Split',exact:true}).click();
  const map=page.getByRole('img',{name:/Circular map/});
  await map.getByText('lacZ-alpha',{exact:true}).click();
  const seq=page.locator('.seq-mono').first();
  await expect.poll(()=>seq.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await seq.evaluate(el=>el.scrollTop=0);
  await page.locator('footer button').first().click();
  await expect.poll(()=>seq.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  const ring=map.locator('circle').first();
  const rect=(await ring.boundingBox())!;
  await page.mouse.move(rect.x+rect.width,rect.y+rect.height/2);
  await page.mouse.down();
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height,{steps:8});
  await page.mouse.up();
  expect((await page.locator('[data-seq-editor]').inputValue()).length).toBeCloseTo(270,-1);
});

test('linear and circular map enzyme labels select the same interval', async ({page})=>{
  await page.getByRole('button',{name:'Plasmid',exact:true}).click();
  const label=page.locator('svg text').filter({hasText:/\(\d[\d,]*\)/}).first();
  const name=await label.textContent();
  await label.click();
  const coords=page.locator('footer button');
  await expect(coords).toHaveCount(2);
  const expected=await coords.allTextContents();
  await page.getByRole('button',{name:'Linear map',exact:true}).click();
  await page.getByRole('img',{name:/Linear map/}).getByText(name!,{exact:true}).first().click();
  await expect(coords).toHaveText(expected);
});
