import {test,expect} from '@playwright/test';

test.beforeEach(async ({page})=>{
  await page.goto('/');
  await page.locator('[data-base-ruler]').first().waitFor();
});

test('numbered ticks stay on every twentieth base at different scales',async({page})=>{
  for(const scale of [1,1.5,.8]){
    await page.getByLabel('Sequence scale').fill(String(scale));
    await expect.poll(()=>page.locator('[data-base-position]').evaluateAll(ticks=>ticks.every((tick,i)=>{
      const line=tick.closest<HTMLElement>('[data-line]')!;
      const bases=line.querySelector<HTMLElement>('[data-bases]')!;
      const box=bases.getBoundingClientRect();
      const position=Number(tick.getAttribute('data-base-position'));
      return position===(i+1)*20 && Math.abs(tick.getBoundingClientRect().x-box.left-
        (position-Number(line.dataset.line)-.5)*box.width/Number(bases.dataset.bases))<1;
    }))).toBe(true);
    await expect(page.locator('[data-base-position]')).toHaveCount(53);
  }
});

test('undo and redo toggle residue positions, keep selection and branch cleanly',async({page})=>{
  const btn=(name:string)=>page.getByRole('button',{name,exact:true});
  await expect(btn('Undo')).toBeDisabled();
  const residue=page.getByRole('button',{name:/^AmpR, S2,/}).first();
  const number=btn('Select amino acid 2 of AmpR');
  await residue.click({button:'right'});
  await page.getByRole('menuitem',{name:'Hide amino acid positions'}).click();
  await expect(number).toHaveCount(0);
  await btn('Undo').click();
  await expect(number).toBeVisible();
  await expect(page.locator('[data-seq-editor]')).toHaveValue('AGT');
  await btn('Redo').click();
  await expect(number).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(number).toBeVisible();
  await btn('Split').click();
  await expect(btn('Redo')).toBeDisabled();
  await btn('Undo').click();
  await expect(page.locator('.split-view')).toHaveCount(0);
});

test('translation line selects full feature, and primer card hovers and pins',async({page})=>{
  await page.locator('[data-translation-line]').first().click();
  await expect(page.locator('[data-seq-editor]')).toHaveValue(/^.{420}$/);
  await expect(page.locator("[data-selection-edge]")).toHaveCount(2);
  const primer=page.locator('[data-primer-id]').first();
  const card=page.getByRole('tooltip',{name:'Primer details'});
  await primer.hover();
  await expect(card).toContainText('MCS forward');
  await page.mouse.move(10,10);
  await expect(card).toHaveCount(0);
  await primer.click();
  await page.mouse.move(10,10);
  await expect(card).toContainText('DNA oligo');
  await card.getByRole('button').click();
  await expect(page.getByRole('button',{name:'MCS forward',exact:true})).toBeFocused();
});

test('radial selection follows rotation and pinch zoom is independent by pane',async({page})=>{
  await page.getByRole('button',{name:'Split',exact:true}).click();
  const map=page.getByRole('img',{name:/Circular map/});
  await map.getByText('AmpR',{exact:true}).click();
  const sector=map.locator('[data-radial-selection]');
  await expect(sector.locator('line')).toHaveCount(2);
  const rotation=()=>sector.evaluate(s=>s.parentElement!.getAttribute('transform'));
  const initial=await rotation();
  await map.hover();
  await page.mouse.wheel(0,100);
  await expect.poll(rotation).not.toBe(initial);
  await page.getByRole('button',{name:'Undo'}).click();
  await expect.poll(rotation).toBe(initial);
  await map.dispatchEvent('wheel',{deltaY:-30,ctrlKey:true});
  await expect(page.getByLabel('Plasmid scale')).not.toHaveValue('1');
  await expect(page.getByLabel('Sequence scale')).toHaveValue('1');
  await page.getByRole('button',{name:'Linear map',exact:true}).click();
  await page.getByLabel('Zoom in linear map').click();
  await expect(page.getByLabel('Linear map scale')).toHaveValue('1.25');
});
