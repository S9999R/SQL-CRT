// Lays out one design page per entity from the pictures that entities.py made. Run: node art/entities_sheet.mjs DIR PAGE_DIR   (needs Playwright)
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright'), [, , DIR, OUT] = process.argv, here = path.dirname(fileURLToPath(import.meta.url)), b64 = f => fs.readFileSync(f).toString('base64');
const SHEETS = {
  screen: { n: 1, name: 'Screen Head', line: 'A broken monitor on a tall thin body. A face is stuck in the static.', detail: 'Cables from the back', notes: ['Head: old CRT, cracked glass, one corner gone', 'Neck: only cables, some hang loose', 'Clothes: dirty suit, dark red tie', 'Hands: thin, grey, a bit too long'],
    colors: [['Case', '958a68'], ['Suit', '4a463c'], ['Shirt', '8d8465'], ['Tie', '4a1a17'], ['Skin', '7d7a66'], ['Screen', '53d98a']] },
  crack: { n: 2, name: 'Cracked Face', line: 'Smooth porcelain, no eyes, no mouth. Something red glows inside.', detail: 'Hands', notes: ['Head: stained porcelain, one long crack', 'A piece is missing where an eye would be', 'Clothes: long torn coat, high collar', 'Hands: fingers 3x normal length'],
    colors: [['Porcelain', 'aa9d7e'], ['Coat', '3f2a28'], ['Trim', '2a1a19'], ['Buttons', '9a7a3c'], ['Fingertips', '4a2a26'], ['Crack', 'd41a08']] },
  operator: { n: 3, name: 'The Operator', line: 'Nobody has seen the face. Something long moves behind the glass.', detail: 'Tanks and hoses', notes: ['Head: welded metal mask, one round window', 'Behind the glass: an eye and thin dark arms', 'Clothes: heavy coat, straps, thick gloves', 'Gear: gauge box in front, two tanks behind'],
    colors: [['Metal', '5f5b50'], ['Coat', '3f3d2c'], ['Rust', '5f3822'], ['Brass', '7d6330'], ['Rubber', '26251f'], ['Window', 'c98f3a']] },
};
const css = `@font-face{font-family:V;src:url(data:font/woff2;base64,${b64(path.join(here, '../prototype/vendor/vt323.woff2'))})}
*{box-sizing:border-box;margin:0}body{width:2400px;background:#17191a;color:#d6cfb4;font:38px/1.1 V;padding:56px 60px 60px}h1{font:112px/.9 V;color:#ece4c6}header p{font-size:44px;color:#a39c80;margin-top:14px}
.row{display:flex;gap:20px;margin-top:36px}figure{background:#34373a;position:relative}figure.dark{background:#060809}canvas{display:block;image-rendering:pixelated}figcaption{position:absolute;left:0;top:0;padding:10px 16px;background:#17191acc;line-height:1;font-size:36px;color:#c9c2a6}
.row:nth-of-type(1) figcaption{top:auto;bottom:0}.info{flex:1;font-size:35px;display:flex;flex-direction:column;justify-content:space-between}ul{list-style:none;padding:0}li{padding:9px 0;border-bottom:2px solid #34373a;line-height:1}.pal{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.pal i{display:block;height:84px}.pal span{font-size:32px}.pal small{display:block;font-size:26px;color:#8b8468}`;
// 15-bit colour with an ordered dither, as an early console would show it
const draw = `for (const c of document.querySelectorAll('canvas')) { const im = new Image(); im.src = c.dataset.src; await im.decode(); const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data, B = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  for (let i = 0; i < p.length; i += 4) { const x = i / 4 % c.width, y = i / 4 / c.width | 0, t = (B[(y % 4) * 4 + x % 4] / 16 - .47) * 9; if (p[i + 3] < 128) { p[i + 3] = 0; continue; } p[i + 3] = 255; for (let k = 0; k < 3; k++) p[i + k] = Math.round(Math.max(0, Math.min(255, p[i + k] + t)) / 8.226) * 8.226; } g.putImageData(d, 0, 0); }`;
const browser = await chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
await Promise.all(Object.entries(SHEETS).map(async ([id, s]) => {
  const info = JSON.parse(fs.readFileSync(path.join(DIR, id, 'info.json'))), pic = (f, w, h, k, label, cls = '') => `<figure class="${cls}"><canvas width="${w}" height="${h}" style="width:${w * k}px;height:${h * k}px" data-src="data:image/png;base64,${b64(path.join(DIR, id, f + '.png'))}"></canvas><figcaption>${label}</figcaption></figure>`;
  const p = await browser.newPage({ viewport: { width: 2400, height: 1000 } });
  await p.setContent(`<style>${css}</style><header><h1>${s.n}. ${s.name}</h1><p>${s.line}</p></header><div class="row">${pic('front', 240, 480, 1.875, 'Front')}${pic('side', 240, 480, 1.875, 'Side')}${pic('back', 240, 480, 1.875, 'Back')}${pic('arms', 460, 480, 1.875, 'Arms raised')}</div>
    <div class="row">${pic('mood', 330, 400, 2, 'In the dark', 'dark')}${pic('face', 290, 400, 2, 'Face')}<div class="info" style="flex:1"><ul>${[...s.notes, `Height ${info.height.toFixed(1)} m, ${info.tris.toLocaleString('en')} triangles`].map(n => `<li>${n}</li>`).join('')}</ul><div class="pal">${s.colors.map(([n, c]) => `<div><i style="background:#${c}"></i><span>${n}</span><small>#${c}</small></div>`).join('')}</div></div>${pic('detail', 230, 400, 2, s.detail)}</div>`);
  await p.evaluate(`(async () => { ${draw} await document.fonts.ready; })()`); await p.screenshot({ path: path.join(OUT, id + '.png'), fullPage: true });
}));
await browser.close();
