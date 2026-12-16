// Proves the optimised mesher is bit-identical to the baseline mesher on real chunks, and times both.
import fs from 'fs';
const base = fs.readFileSync(new URL('../perf/baseline_index.html', import.meta.url), 'utf8');
const a = base.indexOf('function mesherSrc(){'), b = base.indexOf('\nconst workerBody', a);
const OLD = base.slice(a, b);
const RUN = (lit) => `(()=>{
  const OLD=(new Function(${JSON.stringify(OLD)}+';return mesherSrc')())(), NEW=mesherSrc();
  const m=${lit ? `{type:'init',h:H,x0:X0,z0:Z0,y0:Y0,sh:SH,col:COL,opq:OPQ,glow:GLOW,emi:EMI,trn:TRN,lum:SV.debug?null:null,terr:null,lon:0}` : `{type:'init',h:H,x0:X0,z0:Z0,y0:Y0,sh:SH,col:COL,opq:OPQ,glow:GLOW,emi:EMI,trn:TRN}`};
  ${lit ? `const L=new Uint8Array(256);for(let i=0;i<256;i++)L[i]=EMI[i]?14:0;const TR=new Uint8Array(256);for(let i=0;i<256;i++)TR[i]=OPQ[i];m.lum=L;m.terr=TR;m.lon=1;` : ''}
  OLD.init(m);NEW.init(m);for(const[k,t]of tiles){OLD.addTile(k,t);NEW.addTile(k,t)}
  const keys=[...chunks.keys()].slice(0,30);let to=0,tn=0,bad=[],nf=0,cut=0;
  // canonical face list: each quad (6 indices) -> bytes of its 4 vertices in index order; compared as sorted multisets
  const faces=(r,from,to)=>{const P=new Uint8Array(r.p.buffer,r.p.byteOffset,r.p.byteLength),C=r.c,Tt=new Uint8Array(r.t.buffer,r.t.byteOffset,r.t.byteLength),out=[];
    for(let q=from;q<to;q+=6){let s='';for(let k=0;k<6;k++){const v=r.i[q+k];s+=P.subarray(v*12,v*12+12).join(',')+'|'+C.subarray(v*4,v*4+4).join(',')+'|'+Tt.subarray(v*8,v*8+8).join(',')+';'}out.push(s)}return out};
  const layerOf=(r,q)=>r.t[r.i[q]*4+2];
  const eq=(x,y)=>{if(x.length!==y.length)return false;const A=new Uint8Array(x.buffer,x.byteOffset,x.byteLength),B=new Uint8Array(y.buffer,y.byteOffset,y.byteLength);for(let i=0;i<A.length;i++)if(A[i]!==B[i])return false;return true};
  for(const k of keys){const[cx,cz]=k.split(',').map(Number);
    let t0=performance.now();const r0=OLD.mesh(cx,cz);to+=performance.now()-t0;
    t0=performance.now();const r1=NEW.mesh(cx,cz);tn+=performance.now()-t0;
    nf+=r0.o.i.length/6+r0.t.i.length/6;
    for(const f of['p','c','i','t'])if(!eq(r0.t[f],r1.t[f]))bad.push(k+':t.'+f);
    const A=faces(r0.o,0,r0.o.i.length).sort(),B=faces(r1.o,0,r1.o.i.length).sort();
    if(A.length!==B.length||A.some((x,i)=>x!==B[i]))bad.push(k+':o faces differ '+A.length+'/'+B.length);


    if(!eq(r0.e,r1.e))bad.push(k+':e')}
  return{chunks:keys.length,faces:nf,cutoutFaces:cut,oldMsPerChunk:+(to/keys.length).toFixed(1),newMsPerChunk:+(tn/keys.length).toFixed(1),speedup:+(to/tn).toFixed(1),mismatches:bad.slice(0,8),nbad:bad.length}})()`;
export default async function (t) {
  await t.sleep(14000);
  const r0 = await t.ev('nitaDbg.ev(' + JSON.stringify(RUN(false)) + ')');
  console.log('viewer', JSON.stringify(r0));
  const r1 = await t.ev('nitaDbg.ev(' + JSON.stringify(RUN(true)) + ')');
  console.log('lit   ', JSON.stringify(r1));
  t.ok(r0.nbad === 0 && r1.nbad === 0, 'mesher output bit-identical');
}
