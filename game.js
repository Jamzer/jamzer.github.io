(() => {
  'use strict';
  const W=800,H=450,canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
  const ui=Object.fromEntries(['score','wave','lives','hp','money','high','start','pause'].map(id=>[id,document.getElementById(id)]));
  const sheet=new Image(); sheet.src='game-sprites.svg';
  const keys=Object.create(null),touch={x:0,y:0,move:false,fire:false};
  const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2;
  let screen='menu',last=0,score=0,credits=0,high=Number(localStorage.getItem('jetGameHighScore'))||0,wave=1,lives=3;
  let pilot,jet,enemies=[],shots=[],hostileShots=[],coins=[],fx=[],stars=[],kills=0,targetKills=0,waveDelay=0,shake=0,banner=null,selectedUpgrade=null;
  const upgrades=[
    {name:'RAPID CANNON',cost:100,detail:'Faster shots next wave',id:'rapid'},
    {name:'SPREAD CANNON',cost:150,detail:'Three-shot fan next wave',id:'spread'},
    {name:'ARMOR PLATING',cost:125,detail:'+50 jet HP next wave',id:'armor'}
  ];
  function reset(){
    screen='ground';score=0;credits=0;wave=1;lives=3;enemies=[];shots=[];hostileShots=[];coins=[];fx=[];kills=0;waveDelay=0;selectedUpgrade=null;
    stars=Array.from({length:96},()=>({x:rnd(0,W),y:rnd(0,H),z:rnd(.2,1.4)}));
    makePilot(115,H-84);spawnJet(285,H-88);beginWave();ui.start.textContent='Restart';ui.pause.disabled=false;ui.pause.textContent='Pause';hud();
  }
  function makePilot(x,y){pilot={x,y,w:21,h:36,hp:45,maxHp:45,fire:0,inv:0,onFoot:true,flash:0};}
  function spawnJet(x,y){jet={x,y,w:62,h:34,hp:100,maxHp:100,fire:0,inv:0,weapon:'normal',damage:18,active:false,wreck:false};}
  function beginWave(){
    kills=0;targetKills=5+wave*2;banner={text:screen==='ground'?'BOARD A JET':'WAVE '+wave,time:2};
    const boss=wave%5===0;const count=boss?1:targetKills;
    for(let i=0;i<count;i++)enemies.push(makeEnemy(boss?'boss':i%6===0?'tank':i%3===0?'fighter':'scout',i*.45));
  }
  function makeEnemy(type,delay){
    const s={scout:[28,20,24,88,60,'#ed4e6c'],fighter:[42,27,52,64,110,'#ffad4d'],tank:[55,36,125,35,260,'#a980ff'],boss:[138,78,1200+wave*120,25,2000,'#ed4e6c']}[type];
    return {type,w:s[0],h:s[1],hp:s[2],maxHp:s[2],speed:s[3],value:s[4],color:s[5],x:W+rnd(40,180)+delay*70,y:rnd(55,H-68),fire:rnd(.5,1.7),delay,phase:rnd(0,7),dead:false};
  }
  function hud(){ui.score.textContent='Score '+score;ui.wave.textContent='Wave '+wave;ui.lives.textContent='Lives '+lives;ui.hp.textContent='HP '+Math.ceil(jet&&jet.active?jet.hp:pilot?pilot.hp:0);ui.money.textContent='Credits '+credits;ui.high.textContent='High '+high;}
  function collectMoney(e){const n=e.type==='boss'?8:e.type==='tank'?3:1;for(let i=0;i<n;i++)coins.push({x:e.x+rnd(-12,12),y:e.y+rnd(-12,12),w:18,h:18,value:e.type==='boss'?50:e.type==='tank'?25:10,life:10});}
  function burst(x,y,color,count=18,size=1){for(let i=0;i<count;i++)fx.push({x,y,vx:rnd(-135,135)*size,vy:rnd(-135,135)*size,life:rnd(.25,.75),max:.75,color,size:rnd(1,4)*size});}
  function fire(){
    const a=jet.active?jet:pilot,sp=jet.active?500:390,dam=jet.active?jet.damage:10,angles=jet.active&&jet.weapon==='spread'?[-.24,0,.24]:[0];
    angles.forEach(angle=>shots.push({x:a.x+(jet.active?30:12),y:a.y,w:13,h:4,vx:sp*Math.cos(angle),vy:sp*Math.sin(angle),damage:dam,color:jet.active&&jet.weapon==='rapid'?'#ffe36d':'#71efff'}));
    a.fire=jet.active&&jet.weapon==='rapid'?.09:jet.active?.22:.3;burst(a.x-10,a.y,'#6eeaff',2,.45);
  }
  function enemyFire(e){const a=jet.active?jet:pilot,ang=Math.atan2(a.y-e.y,a.x-e.x);hostileShots.push({x:e.x-e.w/2,y:e.y,w:8,h:8,vx:Math.cos(ang)*(e.type==='boss'?230:155),vy:Math.sin(ang)*(e.type==='boss'?230:155),damage:e.type==='boss'?14:e.type==='tank'?10:7,color:'#ff8a5b'});}
  function destroyEnemy(e){if(e.dead)return;e.dead=true;kills++;score+=e.value;high=Math.max(high,score);localStorage.setItem('jetGameHighScore',high);collectMoney(e);burst(e.x,e.y,e.color,e.type==='boss'?48:18,e.type==='boss'?2:1);shake=Math.max(shake,e.type==='boss'?13:5);}
  function damageTarget(amount){
    const a=jet.active?jet:pilot;if(a.inv>0)return;a.hp-=amount;a.inv=.55;shake=Math.max(shake,7);burst(a.x,a.y,'#ff627d',14);
    if(a.hp>0)return;
    if(jet.active){jet.active=false;jet.wreck=true;jet.weapon='normal';jet.damage=18;selectedUpgrade=null;makePilot(jet.x-40,jet.y+24);banner={text:'JET DESTROYED — FIND A NEW JET',time:2.7};setTimeout(()=>{if(screen==='ground'&&!jet.active)spawnJet(rnd(260,560),H-88);},1100);}
    else {lives--;if(lives<=0)endGame();else{makePilot(95,H-84);spawnJet(280,H-88);banner={text:'PILOT DOWN — RETRY THE WAVE',time:2};}}
    hud();
  }
  function boardJet(){if(!jet||jet.wreck||jet.active)return;if(Math.hypot(pilot.x-jet.x,pilot.y-jet.y)<54){jet.active=true;jet.x=pilot.x;jet.y=pilot.y;jet.hp=jet.maxHp;screen='playing';banner={text:'JET ONLINE — CLEAR THE WAVE',time:1.5};}}
  function chooseUpgrade(index){if(screen!=='hangar')return;const up=upgrades[index];if(!up)return;if(credits<up.cost){banner={text:'NOT ENOUGH CREDITS',time:1.2};return;}credits-=up.cost;selectedUpgrade=up.id;wave++;prepareFlight();}
  function prepareFlight(){
    screen='playing';enemies=[];shots=[];hostileShots=[];coins=[];jet.wreck=false;jet.active=true;jet.x=140;jet.y=H/2;jet.maxHp=selectedUpgrade==='armor'?150:100;jet.hp=jet.maxHp;jet.weapon=selectedUpgrade==='rapid'?'rapid':selectedUpgrade==='spread'?'spread':'normal';jet.damage=selectedUpgrade==='spread'?14:18;banner={text:'LAUNCHING WAVE '+wave,time:1.8};beginWave();hud();
  }
  function landInHangar(){screen='hangar';jet.active=false;enemies=[];shots=[];hostileShots=[];banner=null;hud();}
  function endGame(){screen='gameover';ui.pause.disabled=true;hud();}
  function update(dt){
    stars.forEach(s=>{s.x-=s.z*30*dt;if(s.x<0){s.x=W;s.y=rnd(0,H);}});fx=fx.filter(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=20*dt;p.life-=dt;return p.life>0;});shake=Math.max(0,shake-dt*23);if(banner){banner.time-=dt;if(banner.time<0)banner=null;}
    if(!['ground','playing'].includes(screen))return;
    const a=jet.active?jet:pilot,spd=jet.active?245:185;let dx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),dy=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
    if(touch.move){dx=clamp((touch.x-a.x)/90,-1,1);dy=clamp((touch.y-a.y)/75,-1,1);}const mag=Math.hypot(dx,dy)||1;a.x=clamp(a.x+dx/mag*spd*dt,18,W-18);a.y=clamp(a.y+dy/mag*spd*dt,jet.active?28:H-56,H-24);a.fire-=dt;a.inv-=dt;
    if((keys.Space||keys.Enter||touch.fire)&&a.fire<=0)fire();if(!jet.active)boardJet();
    shots=shots.filter(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;for(const e of enemies)if(!e.dead&&overlaps(s,e)){e.hp-=s.damage;s.x=W+30;burst(s.x,s.y,s.color,3);if(e.hp<=0)destroyEnemy(e);}return s.x<W+30&&s.y>-20&&s.y<H+20;});
    enemies.forEach(e=>{if(e.delay>0){e.delay-=dt;return;}e.phase+=dt*1.7;e.x-=e.speed*dt;e.y=clamp(e.y+Math.sin(e.phase)*38*dt,28,H-52);e.fire-=dt;if(e.fire<0){enemyFire(e);e.fire=e.type==='boss'?.4:rnd(.8,1.6);}if(e.x<-60){e.x=W+100;e.y=rnd(40,H-70);}if(overlaps(e,a)){damageTarget(e.type==='boss'?20:12);e.x+=42;}});
    enemies=enemies.filter(e=>!e.dead);hostileShots=hostileShots.filter(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;if(overlaps(s,a)){damageTarget(s.damage);return false;}return s.x>-20&&s.x<W+20&&s.y>-20&&s.y<H+20;});
    coins=coins.filter(c=>{c.x-=35*dt;c.life-=dt;if(overlaps(c,a)){credits+=c.value;score+=c.value;burst(c.x,c.y,'#ffe076',8);return false;}return c.life>0;});
    if(kills>=targetKills&&enemies.length===0)landInHangar();hud();
  }
  function frame(col){const x=col*128;ctx.drawImage(sheet,x,128,128,128,0,0,128,128);}
  function drawUnit(o,kind){
    if(!sheet.complete)return;let col=kind==='pilot'?0:kind==='jet'?2:kind==='tank'?5:4;ctx.drawImage(sheet,col*128,128,128,128,o.x-o.w/2,o.y-o.h/2,o.w,o.h);
  }
  function draw(){
    ctx.clearRect(0,0,W,H);const bg=screen==='hangar'?3:Math.min(2,(wave-1)%3);ctx.fillStyle='#050815';ctx.fillRect(0,0,W,H);if(sheet.complete)ctx.drawImage(sheet,bg*128,0,128,128,0,0,W,H);for(const s of stars){ctx.fillStyle=`rgba(220,245,255,${.25+s.z*.4})`;ctx.fillRect(s.x,s.y,s.z*2,s.z*2);}ctx.save();if(shake)ctx.translate(rnd(-shake,shake),rnd(-shake,shake));
    if(screen==='ground'){ctx.fillStyle='#1f2732';ctx.fillRect(0,H-48,W,48);ctx.strokeStyle='#506376';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,H-47);ctx.lineTo(W,H-47);ctx.stroke();}if(jet&&!jet.active){drawUnit(jet,'jet');ctx.fillStyle='#d5fbff';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText(jet.wreck?'WRECK':'BOARD JET',jet.x,jet.y-34);}
    coins.forEach(c=>{if(sheet.complete)ctx.drawImage(sheet,512,256,128,128,c.x-12,c.y-12,24,24);});shots.forEach(s=>{ctx.fillStyle=s.color;ctx.shadowBlur=10;ctx.shadowColor=s.color;ctx.fillRect(s.x-7,s.y-2,14,4);});hostileShots.forEach(s=>{ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(s.x,s.y,4,0,7);ctx.fill();});ctx.shadowBlur=0;
    enemies.forEach(e=>{if(e.delay<=0){drawUnit(e,e.type==='tank'?'tank':'enemy');if(e.type==='tank'||e.type==='boss'){ctx.fillStyle='#101529';ctx.fillRect(e.x-e.w/2,e.y-e.h/2-9,e.w,4);ctx.fillStyle=e.color;ctx.fillRect(e.x-e.w/2,e.y-e.h/2-9,e.w*e.hp/e.maxHp,4);}}});
    if(jet&&jet.active){ctx.strokeStyle='#5eeeff';ctx.lineWidth=5;ctx.globalAlpha=.55;ctx.beginPath();ctx.moveTo(jet.x-30,jet.y);ctx.lineTo(jet.x-50,jet.y+rnd(-7,7));ctx.stroke();ctx.globalAlpha=1;drawUnit(jet,'jet');}else if(pilot)drawUnit(pilot,'pilot');
    fx.forEach(p=>{ctx.globalAlpha=p.life/p.max;ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);});ctx.globalAlpha=1;ctx.restore();
    if(screen==='hangar')drawHangar();else if(screen==='menu'||screen==='paused'||screen==='gameover')drawOverlay();if(banner&&['ground','playing'].includes(screen)){ctx.textAlign='center';ctx.font='bold 23px system-ui';ctx.fillStyle='#e7fcff';ctx.shadowBlur=12;ctx.shadowColor='#20cde7';ctx.fillText(banner.text,W/2,68);ctx.shadowBlur=0;}
  }
  function drawOverlay(){ctx.fillStyle='rgba(1,4,12,.76)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#8df4ff';ctx.shadowBlur=16;ctx.shadowColor='#20cde7';ctx.font='bold 40px system-ui';ctx.fillText(screen==='menu'?'JET RUNNER':screen==='paused'?'PAUSED':'MISSION OVER',400,180);ctx.shadowBlur=0;ctx.fillStyle='#fff';ctx.font='18px system-ui';ctx.fillText(screen==='menu'?'Start on foot. Clear the ground, board a jet, and survive.':'Press Start / P to continue',400,220);}
  function drawHangar(){ctx.fillStyle='rgba(2,7,16,.84)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#90f6ff';ctx.font='bold 34px system-ui';ctx.fillText('HANGAR — CHOOSE YOUR NEXT WAVE UPGRADE',400,82);ctx.fillStyle='#ffd56c';ctx.font='bold 19px system-ui';ctx.fillText('CREDITS: '+credits,400,114);upgrades.forEach((u,i)=>{let x=105+i*200;ctx.fillStyle=credits>=u.cost?'#153e5b':'#332937';ctx.strokeStyle=credits>=u.cost?'#68e6ff':'#705661';ctx.lineWidth=3;ctx.fillRect(x,160,170,150);ctx.strokeRect(x,160,170,150);ctx.fillStyle='#fff';ctx.font='bold 19px system-ui';ctx.fillText((i+1)+'. '+u.name,x+85,204);ctx.fillStyle='#c7e8f4';ctx.font='15px system-ui';ctx.fillText(u.detail,x+85,242);ctx.fillStyle='#ffd76e';ctx.font='bold 17px system-ui';ctx.fillText(u.cost+' credits',x+85,280);});ctx.fillStyle='#dceeff';ctx.font='16px system-ui';ctx.fillText('Press 1, 2 or 3 to launch. Upgrades reset if your jet is destroyed.',400,370);}
  function togglePause(){if(screen==='playing'||screen==='ground'){screen='paused';ui.pause.textContent='Resume';}else if(screen==='paused'){screen=jet.active?'playing':'ground';ui.pause.textContent='Pause';}}
  ui.start.addEventListener('click',reset);ui.pause.addEventListener('click',togglePause);
  addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code))e.preventDefault();keys[e.code]=true;if(e.code==='KeyP')togglePause();if(screen==='hangar'&&/^Digit[1-3]$/.test(e.code))chooseUpgrade(Number(e.code.at(-1))-1);});addEventListener('keyup',e=>keys[e.code]=false);
  function pos(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}canvas.addEventListener('pointerdown',e=>{const p=pos(e);canvas.setPointerCapture(e.pointerId);if(screen==='menu'||screen==='gameover')reset();else if(screen==='hangar'){if(p.y>160&&p.y<310)chooseUpgrade(Math.floor((p.x-105)/200));}else if(p.x<W/2){touch.move=true;touch.x=p.x;touch.y=p.y;}else touch.fire=true;});canvas.addEventListener('pointermove',e=>{if(touch.move){Object.assign(touch,pos(e));}});['pointerup','pointercancel'].forEach(n=>canvas.addEventListener(n,()=>{touch.move=false;touch.fire=false;}));
  function loop(t){const dt=Math.min(.034,(t-last||0)/1000);last=t;update(dt);draw();requestAnimationFrame(loop);}hud();requestAnimationFrame(loop);
})();
