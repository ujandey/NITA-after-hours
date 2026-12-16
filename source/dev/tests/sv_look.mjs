// Visual probe for the first-person feel: hand poses, swing frames, cracks, chips and the HUD.
// Saves screenshots in dev/tests/out/look_*.png for a person to inspect. Checks only that nothing throws.
import { X, startWorld } from './sv_lib.mjs';
export default async function (t) {
  await startWorld(t, 'survival');
  await t.sleep(3000);
  // a quiet test bench: a stone platform in the sky, a tree, a few blocks, midday
  await X(t, `W2.time=6000;const a=QA.arena();const[cx,y,cz]=a;
    for(let i=1;i<=5;i++)setBlock(cx,y+i,cz-4,'oak_log',{quiet:true});
    for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(let dy=4;dy<=5;dy++)if(!(dx===0&&dz===0)&&!(Math.abs(dx)===2&&Math.abs(dz)===2&&rand()<.5))setBlock(cx+dx,y+dy,cz-4+dz,'oak_leaves',{quiet:true});
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)setBlock(cx+dx,y+6,cz-4+dz,'oak_leaves',{quiet:true});setBlock(cx,y+7,cz-4,'oak_leaves',{quiet:true});
    setBlock(cx+3,y+1,cz-3,'stone',{quiet:true});setBlock(cx-3,y+1,cz-3,'dirt',{quiet:true});setBlock(cx-3,y+1,cz-2,'grass_block',{quiet:true});setBlock(cx+3,y+1,cz-2,'cobblestone',{quiet:true});
    setBlock(cx+2,y+1,cz-5,'oak_planks',{quiet:true});setBlock(cx-2,y+1,cz-5,'sand',{quiet:true});setBlock(cx+4,y+1,cz-5,'gravel',{quiet:true});setBlock(cx-4,y+1,cz-5,'bricks',{quiet:true});setBlock(cx+1,y+1,cz-6,'glass',{quiet:true});
    player.p.set(cx+.5,y+1.02,cz+.5);player.yaw=0;player.pitch=-.12;P.inv[0]=null;P.inv[1]={id:'diamond_pickaxe',n:1};P.inv[2]={id:'oak_planks',n:32};P.inv[3]={id:'iron_sword',n:1};
    P.inv[4]={id:'apple',n:5};P.inv[5]={id:'stone_shovel',n:1};P.inv[6]={id:'wooden_axe',n:1};P.inv[7]={id:'torch',n:12};P.inv[8]={id:'netherite_pickaxe',n:1,ench:{efficiency:3}};P.hp=13;P.food=15;P.xpL=7;P.xpP=.45;P.arm=[{id:'iron_helmet',n:1},null,null,{id:'iron_boots',n:1}];hudDirty=true;return a`);
  await t.sleep(2500);
  const freeze = (v) => X(t, `Object.defineProperty(HS,'t',{configurable:true,get:()=>${v},set(){}});return 1`);
  const thaw = () => X(t, `const v=HS.t;delete HS.t;HS.t=9;return 1`);
  for (const [i, name] of [[0, 'hand'], [1, 'pickaxe'], [2, 'block'], [3, 'sword'], [4, 'apple'], [5, 'shovel'], [6, 'axe'], [7, 'torch'], [8, 'netherite']]) {
    await X(t, `P.sel=${i};hudDirty=true;return 1`); await t.sleep(3000);
    await t.shot(`dev/tests/out/look_${name}_rest.png`);
    if (['hand', 'pickaxe', 'sword', 'axe', 'block'].includes(name)) {
      for (const f of [.12, .3, .55]) { await freeze(`swingDur()*${f}`); await t.sleep(250); await t.shot(`dev/tests/out/look_${name}_sw${Math.round(f * 100)}.png`) }
      await thaw();
    }
  }
  // cracks on stone at three stages, then the burst when it breaks
  await X(t, `P.sel=1;const a=QA.arena;return 1`);
  const st = await X(t, `const p=player.p;const x=fl(p.x)+3,y=fl(p.y),z=fl(p.z)-3;QA.aim(x,y,z);return[x,y,z,tgt&&tgt.x]`);
  console.log('target', JSON.stringify(st));
  for (const k of [2, 5, 9]) { await X(t, `crack.material.map=crackTex[${k}];placeBox(crack,${st[0]},${st[1]},${st[2]},[0,0,0,1,1,1],.006);crack.visible=true;return 1`); await t.sleep(300); await t.shot(`dev/tests/out/look_crack${k}.png`) }
  await X(t, `crack.visible=false;for(let i=0;i<4;i++)hitChips(tgt,3);return 1`); await t.sleep(60); await t.shot('dev/tests/out/look_chips.png');
  await X(t, `breakBlock(${st[0]},${st[1]},${st[2]},{byPlayer:1});return 1`); await t.sleep(120); await t.shot('dev/tests/out/look_burst.png');
  await X(t, `P.sel=0;return 1`); await t.sleep(3000); await t.shot('dev/tests/out/look_hand_rest2.png');
  await X(t, `P.inv[0]={id:'oak_planks',n:1};spawnItem({id:'oak_log',n:1},player.p.x-.6,player.p.y+.3,player.p.z-1.6,[0,0,0]);spawnItem({id:'diamond',n:1},player.p.x+.6,player.p.y+.3,player.p.z-1.6,[0,0,0]);spawnItem({id:'iron_pickaxe',n:1},player.p.x,player.p.y+.3,player.p.z-2,[0,0,0]);player.pitch=-.5;return 1`); await t.sleep(2500); await t.shot('dev/tests/out/look_drops.png');
  await X(t, `player.pitch=-.12;P.inv[0]=null;return 1`);
  // the HUD close up, and the attack indicator part-way
  await X(t, `P.sel=3;P.lastAtk=S.t;return 1`); await t.sleep(250); await t.shot('dev/tests/out/look_hud.png');
  // landscape: textures on campus
  await X(t, `player.p.set(W2.spawn[0]+.5,W2.spawn[1]+.05,W2.spawn[2]+.5);player.pitch=-.05;return 1`); await t.sleep(5000); await t.shot('dev/tests/out/look_campus.png');
  await X(t, `player.pitch=-1.2;return 1`); await t.sleep(800); await t.shot('dev/tests/out/look_ground.png');
  t.ok(t.errors.length === 0, 'no page errors: ' + t.errors.slice(0, 3).join(' | '));
}
