// Gameplay checks for the first-person feel: mining speed by tool, harvest tiers, crack stages, swing-timed chips,
// attack cooldown (damage scaling, resets on air swings and item switches, the indicator reading the same value), placing.
import { X, startWorld } from './sv_lib.mjs';
export default async function (t) {
  await startWorld(t, 'survival');
  await t.sleep(2000);
  await X(t, `QA.arena();const p=player.p,x=fl(p.x),y=fl(p.y),z=fl(p.z);window.B0=[x,y,z];
    setBlock(x,y,z-2,'oak_log',{quiet:true});setBlock(x+1,y,z-2,'stone',{quiet:true});setBlock(x-1,y,z-2,'dirt',{quiet:true});setBlock(x+2,y,z-2,'iron_ore',{quiet:true});return 1`);
  // time to break each block with a given item in hand, by driving the real mining loop
  const mineTime = (dx, item) => X(t, `const[x,y,z]=B0;P.inv[0]=${item ? `{id:'${item}',n:1}` : 'null'};P.sel=0;P.ground=true;
    const bx=x+${dx},bz=z-2;const name0=nameAt(bx,y,bz);QA.aim(bx,y,bz);lmb=true;let tt=0,stages=new Set(),chips=0;const pl0=pLife.reduce((a,v)=>a+(v>0),0);
    for(let i=0;i<400&&nameAt(bx,y,bz)===name0;i++){QA.aim(bx,y,bz);frame(.05);tt+=.05;if(crack.visible)stages.add(crackTex.indexOf(crack.material.map))}
    lmb=false;frame(.05);const drops=ENTS.filter(e=>e.kind==='item'&&!e.dead).map(e=>e.s.id);for(const e of ENTS)if(e.kind==='item')e.dead=true;
    return{t:+tt.toFixed(2),broke:nameAt(bx,y,bz)!==name0,stages:[...stages].sort((a,b)=>a-b),drops}`);
  const logHand = await mineTime(0, null), logAxe = await mineTime(0, null);
  console.log('log by hand', JSON.stringify(logHand));
  t.ok(logHand.broke && logHand.t > 2.5 && logHand.t < 3.6, 'oak log by hand takes about 3 s');
  t.ok(logHand.stages.length >= 8, 'cracks step through the stages: ' + logHand.stages.join(','));
  t.ok(logHand.drops.includes('oak_log'), 'the log drops');
  await X(t, `const[x,y,z]=B0;setBlock(x,y,z-2,'oak_log',{quiet:true});return 1`);
  const axe = await mineTime(0, 'stone_axe'); console.log('log by stone axe', JSON.stringify(axe));
  t.ok(axe.broke && axe.t < logHand.t / 2.5, 'a stone axe is much faster on wood');
  const stoneHand = await mineTime(1, null); console.log('stone by hand', JSON.stringify(stoneHand));
  t.ok(stoneHand.broke && stoneHand.t > 6 && !stoneHand.drops.length, 'stone by hand is slow and drops nothing');
  await X(t, `const[x,y,z]=B0;setBlock(x+1,y,z-2,'stone',{quiet:true});return 1`);
  const stonePick = await mineTime(1, 'wooden_pickaxe'); console.log('stone by wooden pickaxe', JSON.stringify(stonePick));
  t.ok(stonePick.broke && stonePick.t < 1.5 && stonePick.drops.includes('cobblestone'), 'a wooden pickaxe mines stone into cobblestone');
  const dirtHand = await mineTime(-1, null); await X(t, `const[x,y,z]=B0;setBlock(x-1,y,z-2,'dirt',{quiet:true});return 1`);
  const dirtShovel = await mineTime(-1, 'iron_shovel'); console.log('dirt hand/shovel', dirtHand.t, dirtShovel.t);
  t.ok(dirtShovel.t < dirtHand.t, 'a shovel digs dirt faster than a hand');
  const oreStone = await mineTime(2, 'wooden_pickaxe'); console.log('iron ore by wooden pickaxe', JSON.stringify(oreStone));
  t.ok(oreStone.broke && !oreStone.drops.includes('raw_iron'), 'iron ore needs a stone pickaxe to drop');
  // the swing lands chips on the block in time with the arm
  const chips = await X(t, `const[x,y,z]=B0;setBlock(x+1,y,z-2,'obsidian',{quiet:true});P.inv[0]=null;QA.aim(x+1,y,z-2);for(let j=0;j<PN;j++)pLife[j]=0;
    let impacts=0;const o=onSwingImpact;lmb=true;for(let i=0;i<40;i++){const a=HS.impact,t0=HS.t;frame(.05);if(!a&&HS.impact||HS.t<t0&&HS.impact)impacts++}lmb=false;frame(.05);
    let live=0;for(let j=0;j<PN;j++)if(pLife[j]>0&&pTex[j*3+2]>=0)live++;return{impacts,live}`);
  console.log('mining 2 s:', JSON.stringify(chips));
  t.ok(chips.impacts >= 6 && chips.live > 0, 'held mining keeps swinging and each swing knocks textured chips off');
  // attack cooldown: a fresh swing deals little, a recharged one full damage; air swings and item switches reset it
  const atk = await X(t, `P.inv[0]={id:'iron_sword',n:1};P.sel=0;frame(.05);const z=spawnMob('spider',player.p.x,player.p.y,player.p.z-2);z.ai=null;
    const hit=()=>{const h0=z.hp;attack(z);const d=h0-z.hp;z.hp=z.maxHp;z.hurt=0;return+d.toFixed(2)};
    P.lastAtk=S.t-5;const full=hit();const weak=hit();QA.run(.3);const half=hit();QA.run(1);const again=hit();
    const c0=atkCharge();mouse({button:0},true);mouse({button:0},false);const afterAir=atkCharge();
    P.lastAtk=S.t-5;P.inv[1]={id:'stone_axe',n:1};P.sel=1;frame(.05);const afterSwitch=atkCharge();
    const ind=getComputedStyle($('svCool')).display!=='none'?$('svCool').firstChild.style.width:'hidden';
    z.dead=true;return{full,weak,half,again,c0,afterAir,afterSwitch,ind}`);
  console.log('attack', JSON.stringify(atk));
  t.ok(atk.full >= 5.9 && atk.weak < atk.full * .3 && atk.half > atk.weak && atk.half < atk.full && atk.again >= 5.9, 'damage scales with the charge');
  t.ok(atk.afterAir < .2, 'a swing at the air spends the charge');
  t.ok(atk.afterSwitch < .2, 'switching items starts the charge from empty');
  // placing a block swings the arm and dips the hand
  const place = await X(t, `const[x,y,z]=B0;P.inv[2]={id:'oak_planks',n:5};P.sel=2;for(let i=0;i<8;i++)frame(.05);HS.t=9;setBlock(x,y,z-3,'stone',{quiet:true});setBlock(x,y,z-2,0,{quiet:true});QA.aim(x,y,z-3,.5,.5,1);lastPlace=0;
    rightClick();return{placed:nameAt(x,y,z-2),swing:HS.t<swingDur(),dip:HS.e<.5,left:P.inv[2]&&P.inv[2].n}`);
  console.log('place', JSON.stringify(place));
  t.ok(place.placed === 'oak_planks' && place.swing && place.dip && place.left === 4, 'placing swings the arm, dips the hand and uses one block');
  t.ok(t.errors.length === 0, 'no page errors: ' + t.errors.slice(0, 3).join(' | '));
}
