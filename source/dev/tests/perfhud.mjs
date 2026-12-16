import { startWorld } from './sv_lib.mjs';
export default async function (t) {
  await startWorld(t, 'survival');
  await t.ev(`dispatchEvent(new KeyboardEvent('keydown',{code:'F7'}))`); await t.sleep(3000);
  const txt = await t.ev(`document.getElementById('perfHud')&&document.getElementById('perfHud').innerText`);
  console.log(txt);
  t.ok(/FPS \d+/.test(txt) && /draw calls \d+/.test(txt) && /entities \d+/.test(txt), 'overlay shows live stats');
  await t.shot('dev/tests/out/overlay.png');
  await t.ev(`dispatchEvent(new KeyboardEvent('keydown',{code:'F7'}))`); await t.sleep(300);
  t.ok(await t.ev(`document.getElementById('perfHud').style.display==='none'`), 'F7 hides it');
  t.ok(t.errors.length === 0, 'no page errors ' + JSON.stringify(t.errors.slice(0, 3)));
}
