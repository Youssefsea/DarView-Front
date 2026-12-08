import { launch, WEB } from './helpers.mjs';
const T = {
 A: { name:'midnight-gold', bg:'#0F1115', bone:'#181B22', ink:'#F2EBDD', gr:'#C9C2B3', st:'#8E8A80', clay:'#D4A94F', cd:'#B8903A', line:'rgba(242,235,221,.16)', btnTxt:'#0F1115', head:'"C059","Century Schoolbook L",serif', body:'"Carlito","DejaVu Sans",sans-serif', radius:'0', extra:'.btn-ink{background:#D4A94F!important;color:#0F1115!important}' },
 B: { name:'sky-blue', bg:'#F4F8FC', bone:'#E3EDF7', ink:'#10233B', gr:'#3E5470', st:'#7A8CA3', clay:'#1F6FEB', cd:'#1553B8', line:'rgba(16,35,59,.13)', btnTxt:'#fff', head:'"Carlito","DejaVu Sans",sans-serif', body:'"Carlito","DejaVu Sans",sans-serif', radius:'14px', extra:'.h-display{font-weight:700!important;letter-spacing:-.02em!important}' },
 C: { name:'sage-garden', bg:'#EEF1E6', bone:'#DFE5D0', ink:'#223020', gr:'#4B5B47', st:'#8A9684', clay:'#C2693A', cd:'#9C4F27', line:'rgba(34,48,32,.15)', btnTxt:'#EEF1E6', head:'"Gentium","Bitstream Charter",serif', body:'"Gentium Basic","Carlito",serif', radius:'22px', extra:'' },
 D: { name:'bold-brutalist', bg:'#FFFFFF', bone:'#FFE600', ink:'#000', gr:'#222', st:'#555', clay:'#FF3D00', cd:'#C42E00', line:'#000', btnTxt:'#fff', head:'"DejaVu Sans Mono","Courier 10 Pitch",monospace', body:'"DejaVu Sans Mono",monospace', radius:'0', extra:'.h-display{font-weight:700!important;text-transform:uppercase;letter-spacing:-.04em!important}*{border-color:#000!important}.btn,.field,article,.chip{border:2px solid #000!important}article{box-shadow:6px 6px 0 #000}' },
};
const css = (t) => `
body,.bg-paper{background:${t.bg}!important;color:${t.ink}!important;font-family:${t.body}!important}
.bg-bone{background:${t.bone}!important}.bg-ink{background:${t.ink}!important;color:${t.bg}!important}
.text-ink{color:${t.ink}!important}.text-graphite{color:${t.gr}!important}.text-stone{color:${t.st}!important}
.text-clay,.kicker{color:${t.clay}!important}.bg-clay{background:${t.clay}!important}.hover\\:bg-claydark:hover,.btn-clay:hover{background:${t.cd}!important}
.btn-ink{background:${t.ink}!important;color:${t.btnTxt}!important}.btn-ink:hover{background:${t.clay}!important}
.btn-clay{background:${t.clay}!important}.border-ink,.border-line,.border-b,.border-t{border-color:${t.line}!important}
header{background:${t.bg}!important}
.h-display,h1,h2,h3,.font-display{font-family:${t.head}!important}
.btn,.field,article,.chip,img,.btn-line,.btn-ink,[data-testid=property-card]{border-radius:${t.radius}!important}
article,[data-testid=property-card]{overflow:hidden}
${t.extra}`;
const { browser, ctx } = await launch(); 
for (const [k, t] of Object.entries(T)) {
  const page = await ctx.newPage(); await page.setViewportSize({ width: 1440, height: 900 });
  for (const [n, url, wait] of [['home', '/', '[data-testid=property-card]'], ['search', '/properties', '[data-testid=property-card]'], ['detail', null, 'h1']]) {
    if (url) await page.goto(WEB + url); else { await page.click('[data-testid=property-card] a'); }
    await page.waitForSelector(wait); await page.waitForTimeout(500); await page.addStyleTag({ content: css(t) }); await page.waitForTimeout(700);
    await page.screenshot({ path: `/downloads/mock/${k}-${n}.png` });
  }
  await page.close();
}
await browser.close();
