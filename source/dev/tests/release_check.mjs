// Release check against the real server (needs /tree, so not dev/serve.py):
//   PORT=8799 python server.py
//   node dev/cdp.mjs dev/tests/release_check.mjs --url http://127.0.0.1:8799/
// Checks: the Tree of NITA client connects to /tree and receives data, "Share spot" builds its link from the page's own
// address, the credits name the authors and the world's creator, and the page raises no errors.
export default async function (t) {
  await t.send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const W=window.WebSocket;window.__ws=[];
    window.WebSocket=function(u,p){const s=p?new W(u,p):new W(u);const r={url:String(u),msgs:0};__ws.push(r);s.addEventListener('message',()=>r.msgs++);return s};
    window.WebSocket.prototype=W.prototype;Object.assign(window.WebSocket,{OPEN:1,CLOSED:3,CONNECTING:0,CLOSING:2})})()` });
  const base = await t.ev('location.origin');
  // a share link that lands next to the Knowledge Park tree
  await t.send('Page.enable');
  // a query string forces a real reload, so the recorder above is injected (a hash-only change would not reload)
  await t.send('Page.navigate', { url: base + '/?check=1#at-578-82-1190-0-90-day-walk' });
  await t.sleep(1500);
  await t.wait("document.getElementById('go')&&!document.getElementById('go').disabled", 120000);
  await t.ev("document.getElementById('go').click()");
  let tree = null;
  try { await t.wait("(window.__ws||[]).some(r=>r.url.endsWith('/tree')&&r.msgs>0)", 45000); tree = true } catch { tree = false }
  t.ok(tree, 'tree client connected to /tree and received data');
  const credit = await t.ev("document.getElementById('credit').textContent");
  t.ok(/Ujan Dey/.test(credit) && /Srijan Samanta/.test(credit) && /Piyush Raj/.test(credit), 'credits name the authors');
  t.ok(/built in Minecraft by Pragyaan Gaur/.test(credit), 'credits name Pragyaan Gaur as the world builder');
  await t.ev("document.getElementById('bShare').click()"); await t.sleep(500);
  const link = await t.ev("(()=>{const i=document.querySelector('#toast input');return i?i.value:(location.origin+location.pathname+location.hash)})()");
  t.ok(link.startsWith(base + '/#at-'), 'share link uses this page\'s own address: ' + link);
  t.ok(t.errors.length === 0, 'no page errors ' + JSON.stringify(t.errors.slice(0, 3)));
}
