// Performance measurement over fixed, scripted scenarios. Writes dev/perf/<LABEL>.json.
//   python dev/serve.py --debug --port 8790 [--index dev/perf/baseline_index.html]
//   LABEL=after WIN=1920,1080 node dev/cdp.mjs dev/tests/perf.mjs --gpu --url http://127.0.0.1:8790/
// Frame times come from requestAnimationFrame timestamps with the frame-rate cap off (--gpu adds the flags), so they
// show the real cost of a frame, not the display refresh. CPU time is the DevTools TaskDuration / ScriptDuration metric.
// Draw calls and triangles are summed by three.js over every render call of the measured frames (world + hand pass).
import { writeFileSync, mkdirSync } from 'node:fs';
import { X, startWorld } from './sv_lib.mjs';
const LABEL = process.env.LABEL || 'run', ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, PROF = process.env.PROF !== '0';
export default async function (t) {
  await t.send('Performance.enable', { timeDomain: 'timeTicks' });
  await t.send('HeapProfiler.enable');
  const gc = () => t.send('HeapProfiler.collectGarbage');
  const metrics = async () => Object.fromEntries((await t.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const R = { label: LABEL, gpu: await t.ev(`(()=>{const c=document.createElement('canvas').getContext('webgl2');const e=c&&c.getExtension('WEBGL_debug_renderer_info');return e?c.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'})()`), scenes: {} };
  // in-page frame recorder: rAF deltas, and three.js counters summed over the window
  await t.wait("typeof nitaDbg!=='undefined'&&nitaDbg.renderer", 60000);
  await t.ev(`window.PERF={rec(sec){const r=nitaDbg.renderer;r.info.autoReset=false;r.info.reset();const d=[];let last=0,frames=0;
    return new Promise(res=>{const t0=performance.now();const f=now=>{if(last)d.push(now-last);last=now;frames++;
      if(now-t0<sec*1000)requestAnimationFrame(f);else{const calls=r.info.render.calls,tris=r.info.render.triangles,pts=r.info.render.points;r.info.autoReset=true;
        d.sort((a,b)=>a-b);const q=p=>+d[Math.min(d.length-1,Math.floor(d.length*p))].toFixed(2),mean=d.reduce((a,b)=>a+b,0)/d.length;
        res({frames:d.length,meanMs:+mean.toFixed(2),fps:+(1000/mean).toFixed(1),p50:q(.5),p95:q(.95),p99:q(.99),max:+d[d.length-1].toFixed(1),over33:d.filter(x=>x>33.4).length,over50:d.filter(x=>x>50).length,
          callsPerFrame:+(calls/frames).toFixed(1),trisPerFrame:Math.round(tris/frames),pointsPerFrame:Math.round(pts/frames)})}};requestAnimationFrame(f)})},
    state(){const r=nitaDbg.renderer;let meshes=0,vis=0;nitaDbg.ev('scene').traverse(o=>{if(o.isMesh||o.isPoints||o.isLine){meshes++;if(o.visible)vis++}});
      return{heapMB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null,geometries:r.info.memory.geometries,textures:r.info.memory.textures,programs:r.info.programs?r.info.programs.length:null,
        sceneObjects:meshes,visibleObjects:vis,chunks:nitaDbg.ev('chunks.size'),tiles:nitaDbg.ev('tiles.size'),tileMB:+(nitaDbg.ev('[...tiles.values()].reduce((a,b)=>a+b.length,0)')/1048576).toFixed(1)}}}`);
  const scene = async (name, setup, sec, each) => {
    if (ONLY && !ONLY.includes(name)) return;
    if (setup) await setup();
    await t.sleep(1500);
    const m0 = await metrics();
    let prof = null; if (PROF) { await t.send('Profiler.enable'); await t.send('Profiler.setSamplingInterval', { interval: 200 }); await t.send('Profiler.start') }
    const pr = t.ev(`PERF.rec(${sec})`);
    if (each) await each(sec);
    const fr = await pr;
    if (PROF) { const p = (await t.send('Profiler.stop')).profile; prof = topFns(p) }
    const m1 = await metrics();
    const f = fr.frames || 1;
    fr.cpuTaskMsPerFrame = +((m1.TaskDuration - m0.TaskDuration) * 1000 / f).toFixed(2);
    fr.cpuScriptMsPerFrame = +((m1.ScriptDuration - m0.ScriptDuration) * 1000 / f).toFixed(2);
    fr.gcLayoutRecalc = { layouts: m1.LayoutCount - m0.LayoutCount, styleRecalcs: m1.RecalcStyleCount - m0.RecalcStyleCount };
    Object.assign(fr, await t.ev('PERF.state()'));
    if (prof) fr.top = prof;
    R.scenes[name] = fr;
    console.log(name.padEnd(14), JSON.stringify({ fps: fr.fps, mean: fr.meanMs, p95: fr.p95, p99: fr.p99, max: fr.max, cpu: fr.cpuTaskMsPerFrame, js: fr.cpuScriptMsPerFrame, calls: fr.callsPerFrame, tris: fr.trisPerFrame, heap: fr.heapMB, geo: fr.geometries, chunks: fr.chunks }));
    if (prof) console.log('   top:', prof.slice(0, 8).map(x => `${x.fn} ${x.pct}%`).join(' | '));
  };
  // ---------- viewer ----------
  await t.wait("document.getElementById('go')&&!document.getElementById('go').disabled", 120000);
  const t0 = Date.now();
  await t.ev("document.getElementById('go').click()");
  await t.ev("nitaDbg.ev('teleport(1116,80,560,true);started=true')").catch(() => { });
  // time until the view around the player is fully meshed (nothing pending, nothing wanted within range)
  const fill = async (cap) => { const t1 = Date.now(); let st = null;
    while (Date.now() - t1 < cap) { st = await t.ev(`nitaDbg.ev('({c:chunks.size,p:pending.size})')`); if (st.p === 0 && st.c >= 150) { await t.sleep(600); const s2 = await t.ev(`nitaDbg.ev('({c:chunks.size,p:pending.size})')`); if (s2.p === 0 && s2.c === st.c) break } await t.sleep(250) }
    return { sec: +((Date.now() - t1) / 1000).toFixed(1), chunks: st && st.c } };
  R.viewerFill = await fill(90000); console.log('viewer fill', JSON.stringify(R.viewerFill));
  await t.sleep(2000); await gc();
  await scene('viewer_stand', null, 6);
  await scene('viewer_rotate', null, 6, async sec => { for (let i = 0; i < sec * 20; i++) { await t.ev("nitaDbg.player.yaw+=0.09"); await t.sleep(50) } });
  // ---------- survival ----------
  await t.ev("location.hash='';showIntro?.(true)").catch(() => { });
  const tS = Date.now();
  await t.ev("document.getElementById('svSurvival').click()");
  await t.wait('nitaDbg.SV.debug.S.ready', 120000);
  R.survivalReadySec = +((Date.now() - tS) / 1000).toFixed(1);
  R.survivalFill = await fill(120000); R.survivalFill.sinceClickSec = +((Date.now() - tS) / 1000).toFixed(1); console.log('survival ready', R.survivalReadySec, 'fill', JSON.stringify(R.survivalFill));
  await t.ev("nitaDbg.ev('locked=true')");
  const { installHelpers } = await import('./sv_lib.mjs'); await installHelpers(t);
  await X(t, `W2.time=6000;RULES.doDaylightCycle=false;SETTINGS.spawnRate=0;return 1`);
  await t.sleep(8000); await gc();
  R.afterSurvivalStart = await t.ev('PERF.state()');
  await scene('sv_stand', null, 6);
  await scene('sv_rotate', null, 6, async sec => { for (let i = 0; i < sec * 20; i++) { await X(t, 'player.yaw+=0.09;return 1'); await t.sleep(50) } });
  // run: sprint forward through the campus, turning gently
  await scene('sv_run', () => X(t, `player.yaw=-1.2;player.pitch=-.05;P.flying=false;K[SETTINGS.binds.forward]=true;K[SETTINGS.binds.sprint]=true;return 1`), 10,
    async sec => { for (let i = 0; i < sec * 4; i++) { await X(t, 'player.yaw+=0.02;if(P.hcol&&P.ground)player.v.y=9;return 1'); await t.sleep(250) } });
  await X(t, `K[SETTINGS.binds.forward]=false;K[SETTINGS.binds.sprint]=false;return 1`);
  // block edits: 15 edits a second across chunk boundaries, break and place
  await scene('sv_edits', () => X(t, `window.EB=QA.arena();return 1`), 8, async sec => {
    for (let i = 0; i < sec * 4; i++) { await X(t, `const[cx,y,cz]=EB;for(let k=0;k<4;k++){const x=cx-10+((${i}*4+k)*7)%21,z=cz-10+((${i}*4+k)*3)%21;if(getB(x,y+1,z))breakBlock(x,y+1,z,{byPlayer:1});else setBlock(x,y+1,z,'cobblestone')}return 1`); await t.sleep(250) } });
  await X(t, `for(const e of ENTS)if(e.kind==='item')e.dead=true;return 1`);
  // mobs: 40 around the player
  await scene('sv_mobs', () => X(t, `const p=player.p;for(let i=0;i<40;i++){const a=i/40*6.283,r=4+(i%5)*2;const m=spawnMob(['zombie','skeleton','spider','cow','pig','sheep','chicken','creeper'][i%8],p.x+Math.cos(a)*r,p.y+.1,p.z+Math.sin(a)*r);if(m)m.persist=1}P.hp=20;S.mode='creative';return ENTS.length`), 8);
  await X(t, `for(const e of ENTS)if(e.kind==='mob')e.dead=true;S.mode='survival';return 1`);
  // particles: twelve block bursts a second
  await scene('sv_particles', null, 6, async sec => { for (let i = 0; i < sec * 4; i++) { await X(t, `const p=player.p;for(let k=0;k<3;k++)blockBurst(fl(p.x)+2-k,fl(p.y)+1,fl(p.z)-3,rid('stone'));return 1`); await t.sleep(250) } });
  // memory over exploration: visit places across the campus, measure after GC
  if (!ONLY || ONLY.includes('explore')) {
    const places = await X(t, 'return W.places.map(p=>[p[1],p[2],p[3]])');
    const mem = []; await gc(); mem.push({ step: 0, ...(await t.ev('PERF.state()')) });
    const N = +(process.env.LOOPS || 3);
    for (let loop = 0; loop < N; loop++) {
      for (let i = 0; i < places.length; i += 3) { const [x, y, z] = places[i]; await X(t, `S.mode='creative';player.p.set(${x}+.5,${y}+2,${z}+.5);P.flying=true;player.v.set(0,0,0);return 1`); await t.sleep(1200) }
      await gc(); mem.push({ step: loop + 1, ...(await t.ev('PERF.state()')) });
      console.log('explore loop', loop + 1, JSON.stringify(mem[mem.length - 1]));
    }
    R.explore = mem;
  }
  R.errors = t.errors.slice(0, 10);
  mkdirSync('dev/perf', { recursive: true }); writeFileSync(`dev/perf/${LABEL}.json`, JSON.stringify(R, null, 1));
  t.ok(true, 'measured');
}
// self time per function from a sampling profile
function topFns(p) {
  const byId = new Map(p.nodes.map(n => [n.id, n])), self = new Map(); let total = 0;
  const dt = p.timeDeltas; for (let i = 0; i < p.samples.length; i++) { const n = byId.get(p.samples[i]); const k = (n.callFrame.functionName || '(anon)') + (n.callFrame.lineNumber >= 0 ? ':' + n.callFrame.lineNumber + ':' + n.callFrame.columnNumber : '') + (n.callFrame.url ? '@' + n.callFrame.url.split('/').pop().slice(0, 14) : ''); const w = dt[i] || 0; self.set(k, (self.get(k) || 0) + w); total += w }
  return [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([fn, v]) => ({ fn, pct: +(v / total * 100).toFixed(1) }));
}
