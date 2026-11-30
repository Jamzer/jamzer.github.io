(() => {
  'use strict';
  const W=800,H=450,canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
  const ui=Object.fromEntries(['score','wave','lives','hp','money','high','start','pause'].map(id=>[id,document.getElementById(id)]));
  const hangarControls=document.getElementById('hangar-controls'),continueButton=document.getElementById('continue-wave');
  const sheet=new Image(); sheet.src='game-sprites.svg';
  const keys=Object.create(null),touch={x:0,y:0,move:false,fire:false};
  const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2;
  let screen='menu',last=0,score=0,credits=0,high=Number(localStorage.getItem('jetGameHighScore'))||0,wave=1,lives=3;
  let pilot,jet,enemies=[],shots=[],hostileShots=[],coins=[],fx=[],stars=[],terrain=[],kills=0,targetKills=0,waveDelay=0,shake=0,banner=null,owned=[];
  const upgrades=[
    {name:'RAPID CANNON',cost:100,detail:'Faster shots next wave',id:'rapid'},
    {name:'SPREAD CANNON',cost:150,detail:'Three-shot fan next wave',id:'spread'},
    {name:'ARMOR PLATING',cost:125,detail:'+50 hull HP • stacks',id:'armor'},
    {name:'VECTOR THRUSTERS',cost:90,detail:'+20% handling • stacks',id:'thrust'},
    {name:'CRIMSON LIVERY',cost:80,detail:'Custom paint and contrails',id:'paint'},
    {name:'SHIELD MATRIX',cost:175,detail:'Absorb a hit • stacks',id:'shield'}
  ];
  function reset(){
    screen='ground';score=0;credits=0;wave=1;lives=3;enemies=[];shots=[];hostileShots=[];coins=[];fx=[];kills=0;waveDelay=0;owned=[];
    stars=Array.from({length:96},()=>({x:rnd(0,W),y:rnd(0,H),z:rnd(.2,1.4)}));
    terrain=makeTerrain(18,90);
    makePilot(115,H-84);spawnJet(285,H-88);beginWave();ui.start.textContent='Restart';ui.pause.disabled=false;ui.pause.textContent='Pause';hideHangarControls();hud();
  }
  function makePilot(x,y){pilot={x,y,w:21,h:36,hp:45,maxHp:45,fire:0,inv:0,onFoot:true,flash:0};}
  function count(id){return owned.filter(x=>x===id).length;}
  function makeTerrain(n,amp){let a=Array(n).fill(0).map(()=>rnd(-amp,amp));for(let pass=0;pass<3;pass++)a=a.map((v,i)=>(v+(a[Math.max(0,i-1)]||0)+(a[Math.min(a.length-1,i+1)]||0))/3);return a;}
  function spawnJet(x,y){jet={x,y,w:62,h:34,hp:100,maxHp:100,fire:0,inv:0,weapon:'normal',damage:18,active:false,wreck:false,shields:0};applyBuild();}
  function applyBuild(){if(!jet)return;jet.maxHp=100+50*count('armor');jet.hp=Math.min(jet.hp||jet.maxHp,jet.maxHp);jet.weapon=count('spread')?'spread':count('rapid')?'rapid':'normal';jet.damage=18+2*count('rapid');jet.shields=count('shield');}
  function beginWave(){
    kills=0;targetKills=5+wave*2;banner={text:screen==='ground'?'BOARD A JET':'WAVE '+wave,time:2};
    const boss=wave%5===0;const count=boss?1:targetKills;
    for(let i=0;i<count;i++)enemies.push(makeEnemy(screen==='ground'?(i%3===0?'gunner':'ground'):boss?'boss':i%6===0?'tank':i%3===0?'fighter':'scout',i*.45));
  }
  function makeEnemy(type,delay){
    const s={scout:[28,20,24,88,60,'#ed4e6c'],fighter:[42,27,52,64,110,'#ffad4d'],tank:[55,36,125,35,260,'#a980ff'],boss:[138,78,1200+wave*120,25,2000,'#ed4e6c'],ground:[26,36,22,42,55,'#e6a678'],gunner:[38,30,65,25,130,'#d5836a']}[type];
    return {type,w:s[0],h:s[1],hp:s[2],maxHp:s[2],speed:s[3],value:s[4],color:s[5],x:W+rnd(40,180)+delay*70,y:(type==='ground'||type==='gunner')?H-68:rnd(55,H-68),fire:rnd(.5,1.7),delay,phase:rnd(0,7),dead:false};
  }
  function hud(){ui.score.textContent='Score '+score;ui.wave.textContent='Wave '+wave;ui.lives.textContent='Lives '+lives;ui.hp.textContent='HP '+Math.ceil(jet&&jet.active?jet.hp:pilot?pilot.hp:0);ui.money.textContent='Credits '+credits;ui.high.textContent='High '+high;}
  function collectMoney(e){const n=e.type==='boss'?8:e.type==='tank'?3:1;for(let i=0;i<n;i++)coins.push({x:e.x+rnd(-12,12),y:e.y+rnd(-12,12),w:18,h:18,value:e.type==='boss'?50:e.type==='tank'?25:10,life:10});}
  function burst(x,y,color,count=18,size=1){for(let i=0;i<count;i++)fx.push({x,y,vx:rnd(-135,135)*size,vy:rnd(-135,135)*size,life:rnd(.25,.75),max:.75,color,size:rnd(1,4)*size});}
  function fire(){
    const a=jet.active?jet:pilot,sp=jet.active?500:390,dam=jet.active?jet.damage:10,spread=count('spread'),angles=jet.active&&spread?Array.from({length:1+spread*2},(_,i)=>(i-spread)*.18):[0];
    angles.forEach(angle=>shots.push({x:a.x+(jet.active?30:12),y:a.y,w:13,h:4,vx:sp*Math.cos(angle),vy:sp*Math.sin(angle),damage:dam,color:jet.active&&jet.weapon==='rapid'?'#ffe36d':'#71efff'}));
    a.fire=jet.active?Math.max(.055,.22-count('rapid')*.035):.3;burst(a.x-10,a.y,count('paint')?'#ff6d85':'#6eeaff',2,.45);
  }
  function enemyFire(e){const a=jet.active?jet:pilot,ang=Math.atan2(a.y-e.y,a.x-e.x);hostileShots.push({x:e.x-e.w/2,y:e.y,w:8,h:8,vx:Math.cos(ang)*(e.type==='boss'?230:155),vy:Math.sin(ang)*(e.type==='boss'?230:155),damage:e.type==='boss'?14:e.type==='tank'?10:7,color:'#ff8a5b'});}
  function destroyEnemy(e){if(e.dead)return;e.dead=true;kills++;score+=e.value;high=Math.max(high,score);localStorage.setItem('jetGameHighScore',high);collectMoney(e);burst(e.x,e.y,e.color,e.type==='boss'?48:18,e.type==='boss'?2:1);shake=Math.max(shake,e.type==='boss'?13:5);}
  function damageTarget(amount){
    const a=jet.active?jet:pilot;if(a.inv>0)return;if(jet.active&&jet.shields>0){jet.shields--;a.inv=.4;banner={text:'SHIELD MATRIX ABSORBED HIT',time:.8};burst(a.x,a.y,'#85cfff',18);return;}a.hp-=amount;a.inv=.55;shake=Math.max(shake,7);burst(a.x,a.y,'#ff627d',14);
    if(a.hp>0)return;
    if(jet.active){jet.active=false;jet.wreck=true;owned=[];makePilot(jet.x-40,jet.y+24);banner={text:'JET DESTROYED — UPGRADES LOST. FIND A NEW JET',time:2.7};setTimeout(()=>{if(!jet.active)spawnJet(rnd(260,560),H-88);},1100);}
    else {lives--;if(lives<=0)endGame();else{makePilot(95,H-84);spawnJet(280,H-88);banner={text:'PILOT DOWN — RETRY THE WAVE',time:2};}}
    hud();
  }
  function boardJet(){if(!jet||jet.wreck||jet.active)return;if(Math.hypot(pilot.x-jet.x,pilot.y-jet.y)<54){jet.active=true;jet.x=pilot.x;jet.y=pilot.y;jet.hp=jet.maxHp;screen='playing';banner={text:'JET ONLINE — CLEAR THE WAVE',time:1.5};}}
  function upgradePrice(up){return up.cost*(1+count(up.id));}
  function refreshHangarControls(){[...hangarControls.querySelectorAll('[data-upgrade]')].forEach(button=>{const up=upgrades[Number(button.dataset.upgrade)],price=upgradePrice(up);button.textContent=`Buy ${up.name} — ${price}cr`;button.disabled=credits<price;});}
  function showHangarControls(){hangarControls.classList.add('visible');refreshHangarControls();}
  function hideHangarControls(){hangarControls.classList.remove('visible');}
  function chooseUpgrade(index){if(screen!=='hangar')return;const up=upgrades[index];if(!up)return;const price=upgradePrice(up);if(credits<price){banner={text:'NOT ENOUGH CREDITS',time:1.2};return;}credits-=price;owned.push(up.id);applyBuild();refreshHangarControls();hud();}
  function continueWave(){if(screen!=='hangar')return;wave++;prepareFlight();}
  function prepareFlight(){
    screen='playing';hideHangarControls();enemies=[];shots=[];hostileShots=[];coins=[];jet.wreck=false;jet.active=true;jet.x=140;jet.y=H/2;applyBuild();jet.hp=jet.maxHp;banner={text:'LAUNCHING WAVE '+wave,time:1.8};beginWave();hud();
  }
  function landInHangar(){screen='hangar';jet.active=false;enemies=[];shots=[];hostileShots=[];banner=null;showHangarControls();hud();}
  function endGame(){screen='gameover';hideHangarControls();ui.pause.disabled=true;hud();}
  function update(dt){
    stars.forEach(s=>{s.x-=s.z*30*dt;if(s.x<0){s.x=W;s.y=rnd(0,H);}});fx=fx.filter(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=20*dt;p.life-=dt;return p.life>0;});shake=Math.max(0,shake-dt*23);if(banner){banner.time-=dt;if(banner.time<0)banner=null;}
    if(!['ground','playing'].includes(screen))return;
    const a=jet.active?jet:pilot,spd=jet.active?245*(1+.2*count('thrust')):185;let dx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),dy=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
    if(touch.move){dx=clamp((touch.x-a.x)/90,-1,1);dy=clamp((touch.y-a.y)/75,-1,1);}const mag=Math.hypot(dx,dy)||1;a.x=clamp(a.x+dx/mag*spd*dt,18,W-18);a.y=clamp(a.y+dy/mag*spd*dt,jet.active?28:H-56,H-24);a.fire-=dt;a.inv-=dt;
    if((keys.Space||keys.Enter||touch.fire)&&a.fire<=0)fire();if(!jet.active)boardJet();
    shots=shots.filter(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;for(const e of enemies)if(!e.dead&&overlaps(s,e)){e.hp-=s.damage;s.x=W+30;burst(s.x,s.y,s.color,3);if(e.hp<=0)destroyEnemy(e);}return s.x<W+30&&s.y>-20&&s.y<H+20;});
    enemies.forEach(e=>{if(e.delay>0){e.delay-=dt;return;}e.phase+=dt*1.7;e.x-=e.speed*dt;if(e.type!=='ground'&&e.type!=='gunner')e.y=clamp(e.y+Math.sin(e.phase)*38*dt,28,H-52);e.fire-=dt;if(e.fire<0){enemyFire(e);e.fire=e.type==='boss'?.4:e.type==='gunner'?.75:rnd(.8,1.6);}if(e.x<-60){e.x=W+100;e.y=e.type==='ground'||e.type==='gunner'?H-68:rnd(40,H-70);}if(overlaps(e,a)){damageTarget(e.type==='boss'?20:12);e.x+=42;}});
    enemies=enemies.filter(e=>!e.dead);hostileShots=hostileShots.filter(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;if(overlaps(s,a)){damageTarget(s.damage);return false;}return s.x>-20&&s.x<W+20&&s.y>-20&&s.y<H+20;});
    coins=coins.filter(c=>{c.x-=35*dt;c.life-=dt;if(overlaps(c,a)){credits+=c.value;score+=c.value;burst(c.x,c.y,'#ffe076',8);return false;}return c.life>0;});
    if(kills>=targetKills&&enemies.length===0)landInHangar();hud();
  }
  function frame(col){const x=col*128;ctx.drawImage(sheet,x,128,128,128,0,0,128,128);}
  function drawUnit(o,kind){
    if(kind==='ground'||kind==='gunner'){ctx.save();ctx.translate(o.x,o.y);ctx.fillStyle=kind==='gunner'?'#9a5b63':'#576a6e';ctx.fillRect(-o.w/2,-o.h/2,o.w,o.h*.7);ctx.fillStyle='#e9b28b';ctx.beginPath();ctx.arc(0,-o.h*.34,6,0,7);ctx.fill();ctx.strokeStyle='#272c39';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(4,-o.h*.05);ctx.lineTo(21,-o.h*.17);ctx.stroke();if(kind==='gunner'){ctx.fillStyle='#37475c';ctx.fillRect(-o.w/2-5,o.h*.22,o.w+10,7);}ctx.restore();return;}
    if(!sheet.complete)return;let col=kind==='pilot'?0:kind==='jet'?2:kind==='tank'?5:4;ctx.drawImage(sheet,col*128,128,128,128,o.x-o.w/2,o.y-o.h/2,o.w,o.h);
    if(kind==='jet'){if(count('paint')){ctx.strokeStyle='#ff5477';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(o.x-20,o.y-7);ctx.lineTo(o.x+17,o.y-7);ctx.stroke();}if(count('thrust')){ctx.strokeStyle='#ffe06a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(o.x-29,o.y+7);ctx.lineTo(o.x-48,o.y+7);ctx.stroke();}if(jet&&jet.shields){ctx.strokeStyle='rgba(122,207,255,.72)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(o.x,o.y,36,0,7);ctx.stroke();}}
  }
  function draw(){
    ctx.clearRect(0,0,W,H);const bg=screen==='hangar'?3:Math.min(2,(wave-1)%3);ctx.fillStyle='#050815';ctx.fillRect(0,0,W,H);if(sheet.complete)ctx.drawImage(sheet,bg*128,0,128,128,0,0,W,H);drawFractal();for(const s of stars){ctx.fillStyle=`rgba(220,245,255,${.25+s.z*.4})`;ctx.fillRect(s.x,s.y,s.z*2,s.z*2);}ctx.save();if(shake)ctx.translate(rnd(-shake,shake),rnd(-shake,shake));
    if(screen==='ground'){ctx.fillStyle='#1f2732';ctx.fillRect(0,H-48,W,48);ctx.strokeStyle='#506376';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,H-47);ctx.lineTo(W,H-47);ctx.stroke();}if(jet&&!jet.active){drawUnit(jet,'jet');ctx.fillStyle='#d5fbff';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText(jet.wreck?'WRECK':'BOARD JET',jet.x,jet.y-34);}
    coins.forEach(c=>{if(sheet.complete)ctx.drawImage(sheet,512,256,128,128,c.x-12,c.y-12,24,24);});shots.forEach(s=>{ctx.fillStyle=s.color;ctx.shadowBlur=10;ctx.shadowColor=s.color;ctx.fillRect(s.x-7,s.y-2,14,4);});hostileShots.forEach(s=>{ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(s.x,s.y,4,0,7);ctx.fill();});ctx.shadowBlur=0;
    enemies.forEach(e=>{if(e.delay<=0){drawUnit(e,e.type==='tank'?'tank':e.type==='ground'||e.type==='gunner'?e.type:'enemy');if(e.type==='tank'||e.type==='boss'||e.type==='gunner'){ctx.fillStyle='#101529';ctx.fillRect(e.x-e.w/2,e.y-e.h/2-9,e.w,4);ctx.fillStyle=e.color;ctx.fillRect(e.x-e.w/2,e.y-e.h/2-9,e.w*e.hp/e.maxHp,4);}}});
    if(jet&&jet.active){ctx.strokeStyle='#5eeeff';ctx.lineWidth=5;ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(jet.x-30,jet.y);ctx.lineTo(jet.x-50,jet.y+rnd(-7,7));ctx.stroke();ctx.globalAlpha=1;drawUnit(jet,'jet');}else if(pilot)drawUnit(pilot,'pilot');
    fx.forEach(p=>{ctx.globalAlpha=p.life/p.max;ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);});ctx.globalAlpha=1;ctx.restore();
    if(screen==='hangar')drawHangar();else if(screen==='menu'||screen==='paused'||screen==='gameover')drawOverlay();if(banner&&['ground','playing'].includes(screen)){ctx.textAlign='center';ctx.font='bold 23px system-ui';ctx.fillStyle='#e7fcff';ctx.shadowBlur=12;ctx.shadowColor='#20cde7';ctx.fillText(banner.text,W/2,68);ctx.shadowBlur=0;}
  }
  function drawFractal(){if(screen==='hangar')return;ctx.save();ctx.globalAlpha=.48;ctx.fillStyle='#0a1223';ctx.beginPath();ctx.moveTo(0,H);terrain.forEach((n,i)=>ctx.lineTo(i*W/(terrain.length-1),H-88+n));ctx.lineTo(W,H);ctx.closePath();ctx.fill();ctx.globalAlpha=.2;ctx.strokeStyle='#7ccfe4';ctx.lineWidth=1;for(let layer=0;layer<4;layer++){ctx.beginPath();for(let x=0;x<=W;x+=35){const y=H-115-layer*14+Math.sin(x*.035+wave*2+layer)*9+Math.cos(x*.011+layer)*12;x?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}ctx.restore();}
  function drawOverlay(){ctx.fillStyle='rgba(1,4,12,.76)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#8df4ff';ctx.shadowBlur=16;ctx.shadowColor='#20cde7';ctx.font='bold 40px system-ui';ctx.fillText(screen==='menu'?'JET RUNNER':screen==='paused'?'PAUSED':'MISSION OVER',400,180);ctx.shadowBlur=0;ctx.fillStyle='#fff';ctx.font='18px system-ui';ctx.fillText(screen==='menu'?'Start on foot. Clear the ground, board a jet, and survive.':'Press Start / P to continue',400,220);}
  function drawHangar(){ctx.fillStyle='rgba(2,7,16,.9)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#90f6ff';ctx.font='bold 27px system-ui';ctx.fillText('HANGAR — STACK UPGRADES & CUSTOMIZE YOUR JET',400,42);ctx.fillStyle='#ffd56c';ctx.font='bold 17px system-ui';ctx.fillText('CREDITS: '+credits+'  •  OWNED: '+(owned.length?owned.join(', ').toUpperCase():'BASE LOADOUT'),400,68);
    ctx.fillStyle='#081628';ctx.fillRect(18,90,220,330);ctx.strokeStyle='#4bcfe9';ctx.strokeRect(18,90,220,330);ctx.fillStyle='#c6f7ff';ctx.font='bold 16px system-ui';ctx.fillText('LIVE VEHICLE PREVIEW',128,120);drawVehiclePreview();ctx.fillStyle='#b8d3e4';ctx.font='13px system-ui';ctx.fillText('Hull '+(100+50*count('armor'))+'  •  Shields '+count('shield'),128,300);ctx.fillText('Rapid x'+count('rapid')+'  Spread x'+count('spread'),128,326);ctx.fillText('Thrust x'+count('thrust')+'  Paint '+(count('paint')?'CRIMSON':'STANDARD'),128,352);
    upgrades.forEach((u,i)=>{const col=i%2,row=Math.floor(i/2),x=268+col*265,y=90+row*112,price=upgradePrice(u),ok=credits>=price;ctx.fillStyle=ok?'#153e5b':'#332937';ctx.strokeStyle=ok?'#68e6ff':'#705661';ctx.lineWidth=2;ctx.fillRect(x,y,240,96);ctx.strokeRect(x,y,240,96);ctx.fillStyle='#fff';ctx.font='bold 15px system-ui';ctx.fillText((i+1)+'. '+u.name,x+120,y+27);ctx.fillStyle='#c7e8f4';ctx.font='13px system-ui';ctx.fillText(u.detail,x+120,y+52);ctx.fillStyle='#ffd76e';ctx.font='15px system-ui';ctx.fillText(price+' credits  •  owned x'+count(u.id),x+120,y+78);});ctx.fillStyle='#dceeff';ctx.font='14px system-ui';ctx.fillText('Use the purchase buttons below, then launch even if you cannot afford an upgrade.',515,432);}
  function drawVehiclePreview(){const x=128,y=210,paint=count('paint')?'#e34d6d':'#238bc4';ctx.save();ctx.translate(x,y);ctx.fillStyle=paint;ctx.shadowBlur=16;ctx.shadowColor=paint;ctx.beginPath();ctx.moveTo(86,0);ctx.lineTo(-63,-38);ctx.lineTo(-25,0);ctx.lineTo(-63,38);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#e6fbff';ctx.beginPath();ctx.moveTo(2,-19);ctx.lineTo(42,0);ctx.lineTo(2,19);ctx.closePath();ctx.fill();if(count('armor')){ctx.strokeStyle='#a8c9d8';ctx.lineWidth=7;ctx.stroke();}if(count('thrust')){ctx.strokeStyle='#ffd76c';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-55,0);ctx.lineTo(-88,0);ctx.stroke();}if(count('shield')){ctx.strokeStyle='rgba(126,218,255,.8)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,77,0,7);ctx.stroke();}ctx.restore();}
  function togglePause(){if(screen==='playing'||screen==='ground'){screen='paused';ui.pause.textContent='Resume';}else if(screen==='paused'){screen=jet.active?'playing':'ground';ui.pause.textContent='Pause';}}
  ui.start.addEventListener('click',reset);ui.pause.addEventListener('click',togglePause);
  hangarControls.querySelectorAll('[data-upgrade]').forEach(button=>button.addEventListener('click',()=>chooseUpgrade(Number(button.dataset.upgrade))));
  continueButton.addEventListener('click',continueWave);
  addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code))e.preventDefault();keys[e.code]=true;if(e.code==='KeyP')togglePause();if(screen==='hangar'&&/^Digit[1-6]$/.test(e.code))chooseUpgrade(Number(e.code.at(-1))-1);if(screen==='hangar'&&e.code==='Enter')continueWave();});addEventListener('keyup',e=>keys[e.code]=false);
  function pos(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}canvas.addEventListener('pointerdown',e=>{const p=pos(e);canvas.setPointerCapture(e.pointerId);if(screen==='menu'||screen==='gameover')reset();else if(screen==='hangar'){if(p.x>268&&p.x<773&&p.y>90&&p.y<426){const col=Math.floor((p.x-268)/265),row=Math.floor((p.y-90)/112);chooseUpgrade(row*2+col);}}else if(p.x<W/2){touch.move=true;touch.x=p.x;touch.y=p.y;}else touch.fire=true;});canvas.addEventListener('pointermove',e=>{if(touch.move){Object.assign(touch,pos(e));}});['pointerup','pointercancel'].forEach(n=>canvas.addEventListener(n,()=>{touch.move=false;touch.fire=false;}));
  function loop(t){const dt=Math.min(.034,(t-last||0)/1000);last=t;update(dt);draw();requestAnimationFrame(loop);}hud();requestAnimationFrame(loop);
})();
