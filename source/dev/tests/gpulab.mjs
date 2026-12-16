// GPU/CPU split per frame with timer queries. Quality pinned to 'high' (no adaptive resolution).
export const GPUT = `(()=>{const r=nitaDbg.renderer,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const pend=[];let gpu=[],cpu=[],fr=0,frameGpu=0,frameCpu=0,inFrame=[];
 const orig=r.render.bind(r);r.render=(a,b)=>{const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);const t0=performance.now();orig(a,b);frameCpu+=performance.now()-t0;gl.endQuery(ext.TIME_ELAPSED_EXT);inFrame.push(q)};
 (function tick(){if(inFrame.length){pend.push(inFrame);inFrame=[];cpu.push(frameCpu);frameCpu=0}
   while(pend.length){const qs=pend[0];if(!qs.every(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)))break;pend.shift();
     if(gl.getParameter(ext.GPU_DISJOINT_EXT)){qs.forEach(q=>gl.deleteQuery(q));continue}
     let s=0;for(const q of qs){s+=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q)}gpu.push(s)}
   requestAnimationFrame(tick)})();
 window.GT={reset(){gpu=[];cpu=[]},get(){const m=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2):null;return{gpuMs:m(gpu),renderCpuMs:m(cpu),n:gpu.length}}};return 1})()`;
const REC = `(sec)=>new Promise(res=>{const d=[];let last=0;const t0=performance.now();const f=now=>{if(last)d.push(now-last);last=now;if(now-t0<sec*1000)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);res({frameMs:+(d.reduce((a,b)=>a+b,0)/d.length).toFixed(1)})}};requestAnimationFrame(f)})`;
export default async function (t) {
  await t.wait("document.getElementById('go')&&!document.getElementById('go').disabled", 120000);
  await t.ev("document.getElementById('quality').value='high';document.getElementById('quality').onchange()");
  await t.ev("document.getElementById('go').click()");
  await t.ev("nitaDbg.ev('teleport(1116,80,560,true);started=true')").catch(() => { });
  await t.sleep(+(process.env.SETTLE || 60000));
  await t.ev(GPUT); await t.ev(`window.REC=${REC};window.CH=new Set();for(const c of nitaDbg.ev('[...chunks.values()]'))for(const m of[c.o,c.t,c.g])if(m)CH.add(m)`);
  const run = async (name, on, off) => { if (on) await t.ev(on); await t.sleep(on && on.includes('needsUpdate') ? 6000 : 1000); await t.ev('GT.reset()'); const r = await t.ev('REC(4)'); Object.assign(r, await t.ev('GT.get()')); if (off) await t.ev(off); console.log(name.padEnd(24), JSON.stringify(r)); };
  console.log(JSON.stringify(await t.ev(`({pr:nitaDbg.renderer.getPixelRatio(),size:[innerWidth,innerHeight],chunks:nitaDbg.ev('chunks.size'),glow:nitaDbg.ev('useGlow()')})`)));
  await run('normal');
  if (process.env.LAB !== '0') {
  const FS = `nitaDbg.ev('matO').fragmentShader`;
  await run('opaque: no discard', `window.__fs=${FS};nitaDbg.ev('matO').fragmentShader=__fs.replace('if(tex>.5&&tx.a<.5)discard;','');nitaDbg.ev('matO').needsUpdate=true`, `nitaDbg.ev('matO').fragmentShader=__fs;nitaDbg.ev('matO').needsUpdate=true`);
  await run('opaque: flat shader', `nitaDbg.ev('matO').fragmentShader=__fs.replace(/void main\(\)\{[\s\S]*$/,'void main(){gl_FragColor=vec4(vc.rgb,1.);}');nitaDbg.ev('matO').needsUpdate=true`, `nitaDbg.ev('matO').fragmentShader=__fs;nitaDbg.ev('matO').needsUpdate=true`);
  await run('pixelRatio x0.5', `window.__pr=nitaDbg.renderer.getPixelRatio();nitaDbg.renderer.setPixelRatio(__pr*.5)`, `nitaDbg.renderer.setPixelRatio(__pr)`);
  await run('only chunks', `window.HID=[];nitaDbg.ev('scene').children.forEach(o=>{if(!CH.has(o)&&o.visible){o.visible=false;HID.push(o)}})`, `for(const o of HID)o.visible=true`);
  await run('chunks hidden', `for(const m of CH)m.visible=false`, `for(const m of CH)m.visible=true`);
  await run('chunk transparent off', `for(const c of nitaDbg.ev('[...chunks.values()]'))if(c.t)c.t.visible=false`, `for(const c of nitaDbg.ev('[...chunks.values()]'))if(c.t)c.t.visible=true`);
  await run('normal again');
  }
}
