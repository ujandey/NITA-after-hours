// Interleaved A/B in one session (ABABAB...) so GPU clock/thermal drift and background load cancel out.
// EXP selects the experiment. Reports the median GPU ms (timer queries), render CPU ms and frame ms per arm.
import { GPUT } from './gpulab.mjs';
const REC = `(sec)=>new Promise(res=>{const d=[];let last=0;const t0=performance.now();const f=now=>{if(last)d.push(now-last);last=now;if(now-t0<sec*1000)requestAnimationFrame(f);else res(+(d.reduce((a,b)=>a+b,0)/d.length).toFixed(1))};requestAnimationFrame(f)})`;
const CHK = `window.CH=window.CH||(()=>{const s=new Set();for(const c of nitaDbg.ev('[...chunks.values()]'))for(const m of[c.o,c.t,c.g])if(m)s.add(m);return s})()`;
const ARMS = {
  base: ['', ''],
  flatFS: [`window.__fs=window.__fs||nitaDbg.ev('matO').fragmentShader;nitaDbg.ev('matO').fragmentShader=__fs.replace(/void main\\(\\)\\{[\\s\\S]*$/,'void main(){gl_FragColor=vec4(vc.rgb,1.);}');nitaDbg.ev('matO').needsUpdate=true`, `nitaDbg.ev('matO').fragmentShader=__fs;nitaDbg.ev('matO').needsUpdate=true`],
  noBloom: [`nitaDbg.ev('window.__cmp=composer;composer=null')`, `nitaDbg.ev('composer=window.__cmp')`],
  noChunks: [`${CHK};for(const m of CH)m.visible=false`, `for(const m of CH)m.visible=true`],
  tinyView: [`window.__pr=nitaDbg.renderer.getPixelRatio();nitaDbg.renderer.setPixelRatio(.02)`, `nitaDbg.renderer.setPixelRatio(__pr)`],
};
const EXPS = {
  // A = old single opaque pass with discard everywhere, B = solid pass without discard + cutout pass
  discard: [`nitaDbg.ev('matO').fragmentShader=nitaDbg.ev('fsHead+fsO');nitaDbg.ev('matO').needsUpdate=true`, `nitaDbg.ev('matO').fragmentShader=nitaDbg.ev("fsHead+fsO.replace('if(tex>.5&&tx.a<.5)discard;','')");nitaDbg.ev('matO').needsUpdate=true`],
};
export default async function (t) {
  const rounds = +(process.env.ROUNDS || 5);
  const arms = process.env.ARMS ? process.env.ARMS.split(',') : null;
  const exp = arms ? null : EXPS[process.env.EXP || 'discard'];
  await t.wait("document.getElementById('go')&&!document.getElementById('go').disabled", 120000);
  await t.ev("document.getElementById('quality').value='high';document.getElementById('quality').onchange()");
  await t.ev("document.getElementById('go').click()");
  await t.ev("nitaDbg.ev('teleport(1116,80,560,true);started=true')").catch(() => { });
  await t.sleep(+(process.env.SETTLE || 60000));
  await t.ev(GPUT); await t.ev(`window.REC=${REC}`);
  const names = arms || ['A', 'B'];
  const res = Object.fromEntries(names.map(n => [n, []]));
  for (let r = 0; r < rounds; r++) for (const arm of names) {
    const [on, off] = arms ? ARMS[arm] : [exp[arm === 'A' ? 0 : 1], ''];
    if (on) await t.ev(on); await t.sleep(on.includes('needsUpdate') ? 3000 : 1500); await t.ev('GT.reset()');
    const f = await t.ev('REC(3)'); const g = await t.ev('GT.get()'); res[arm].push({ f, ...g });
    if (off) await t.ev(off);
  }
  const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] };
  console.log('festive', await t.ev("nitaDbg.ev('festive')"), 'composer', await t.ev("nitaDbg.ev('!!composer')"));
  for (const arm of names) console.log(arm.padEnd(9), JSON.stringify({ gpuMs: med(res[arm].map(x => x.gpuMs)), renderCpuMs: med(res[arm].map(x => x.renderCpuMs)), frameMs: med(res[arm].map(x => x.f)), all: res[arm].map(x => x.gpuMs) }));
}
