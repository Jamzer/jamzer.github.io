(() => {
  'use strict';
  const W = 800, H = 450, canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const ui = Object.fromEntries(['score','wave','lives','hp','high','start','pause'].map(id => [id, document.getElementById(id)]));
  const keys = Object.create(null), touch = { x: 0, y: 0, moving: false, firing: false };
  const sprite = new Image(); sprite.src = 'Sprite.png'; // Existing repository artwork, used when available.
  let state = 'menu', last = 0, raf = 0, score = 0, high = Number(localStorage.getItem('jetGameHighScore')) || 0;
  let wave = 1, lives = 3, player, enemies = [], bullets = [], enemyBullets = [], particles = [], powerups = [], stars = [], shake = 0, waveKills = 0, waveTarget = 0, bossActive = false, banner, waveTimer = 0;
  const rand = (a,b) => a + Math.random() * (b-a), clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const hit = (a,b) => Math.abs(a.x-b.x) < (a.w+b.w)/2 && Math.abs(a.y-b.y) < (a.h+b.h)/2;
  function reset() {
    score = 0; wave = 1; lives = 3; enemies=[]; bullets=[]; enemyBullets=[]; particles=[]; powerups=[]; shake=0; waveKills=0; bossActive=false; waveTimer=0;
    player = {x:120,y:H/2,w:52,h:31,hp:100,inv:0,fire:0,weapon:'normal',weaponTime:0,flash:0};
    stars = Array.from({length:110}, () => ({x:rand(0,W),y:rand(0,H),z:rand(.25,1.5)}));
    startWave(); state='playing'; ui.start.textContent='Restart'; ui.pause.disabled=false; ui.pause.textContent='Pause'; updateUI();
  }
  function startWave() {
    waveKills=0; waveTarget = 5 + wave * 2; bossActive = wave % 5 === 0; banner={text:bossActive ? `BOSS WAVE ${wave}` : `WAVE ${wave}`,time:2};
    if (bossActive) { enemies.push(makeEnemy('boss')); } else { for(let i=0;i<waveTarget;i++) enemies.push(makeEnemy(i%7===0?'tank':i%3===0?'fighter':'scout', i*0.55)); }
  }
  function makeEnemy(type, delay=0) {
    const spec = {scout:{w:32,h:22,hp:24,speed:100,score:100,fire:1.7,color:'#ff587b'},fighter:{w:44,h:28,hp:55,speed:70,score:220,fire:1.25,color:'#ffad4d'},tank:{w:58,h:39,hp:130,speed:40,score:480,fire:.9,color:'#bc71ff'},boss:{w:150,h:90,hp:1500+wave*180,speed:30,score:3500,fire:.45,color:'#ef3f7c'}}[type];
    return {...spec,type,x:W+rand(45,180)+delay*110,y:rand(60,H-60),maxHp:spec.hp,fire:spec.fire+delay*.08,phase:rand(0,6.28),delay};
  }
  function updateUI() { ui.score.textContent=`Score ${score}`; ui.wave.textContent=`Wave ${wave}`; ui.lives.textContent=`Lives ${lives}`; ui.hp.textContent=`HP ${Math.ceil(player?.hp||0)}`; ui.high.textContent=`High ${high}`; }
  function addParticles(x,y,color,count=14,scale=1) { for(let i=0;i<count;i++) particles.push({x,y,vx:rand(-120,120)*scale,vy:rand(-120,120)*scale,life:rand(.25,.7),max:.7,size:rand(1,4)*scale,color}); }
  function shootPlayer() {
    const p=player, shots = p.weapon==='spread' ? [-.28,0,.28] : [0];
    shots.forEach(a=>bullets.push({x:p.x+p.w/2,y:p.y+a*20,w:14,h:4,vx:460*Math.cos(a),vy:460*Math.sin(a),damage:p.weapon==='normal'?18:14,color:p.weapon==='rapid'?'#ffeb59':'#63efff'}));
    p.fire = p.weapon==='rapid'?.095:.23; addParticles(p.x+25,p.y,'#63efff',2,.4);
  }
  function enemyShoot(e) { const angle=Math.atan2(player.y-e.y,player.x-e.x); enemyBullets.push({x:e.x-e.w/2,y:e.y,w:e.type==='boss'?12:8,h:e.type==='boss'?12:6,vx:Math.cos(angle)*(e.type==='boss'?220:165),vy:Math.sin(angle)*(e.type==='boss'?220:165),damage:e.type==='boss'?12:e.type==='tank'?10:7,color:e.type==='boss'?'#ff5b8e':'#ffb34d'}); }
  function damagePlayer(amount) { if(player.inv>0) return; player.hp-=amount; player.inv=.7; player.flash=.22; shake=Math.max(shake,8); addParticles(player.x,player.y,'#ff587b',15,1); if(player.hp<=0){ lives--; if(lives>0){player.hp=100;player.x=120;player.y=H/2;player.inv=2;banner={text:'JET LOST — RESPAWNING',time:1.6};}else endGame(); } updateUI(); }
  function kill(e) { e.dead=true; score+=e.score; high=Math.max(high,score); localStorage.setItem('jetGameHighScore',high); addParticles(e.x,e.y,e.color,e.type==='boss'?50:20,e.type==='boss'?2:1); shake=Math.max(shake,e.type==='boss'?15:4); if(e.type==='boss'){ powerups.push({x:e.x,y:e.y,type:Math.random()<.5?'spread':'rapid',life:12}); banner={text:'BOSS DESTROYED! UPGRADE AWARDED',time:2.4}; } else { waveKills++; if(Math.random()<.13) powerups.push({x:e.x,y:e.y,type:Math.random()<.5?'health':Math.random()<.5?'rapid':'spread',life:10}); } }
  function nextWave() { wave++; waveTimer=1.6; banner={text:'SECTOR CLEAR',time:1.2}; }
  function update(dt) {
    stars.forEach(s=>{s.x-=35*s.z*dt;if(s.x<0){s.x=W;s.y=rand(0,H);}}); particles=particles.filter(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=25*dt;p.life-=dt;return p.life>0;}); shake=Math.max(0,shake-dt*25);
    if(state!=='playing') return; if(banner) {banner.time-=dt;if(banner.time<=0)banner=null;}
    if(waveTimer>0){waveTimer-=dt;if(waveTimer<=0)startWave();return;}
    const p=player, speed=260; let dx=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyA?1:0), dy=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyW?1:0);
    if(touch.moving){dx=clamp((touch.x-p.x)/90,-1,1);dy=clamp((touch.y-p.y)/80,-1,1);} const n=Math.hypot(dx,dy)||1; p.x=clamp(p.x+dx/n*speed*dt,30,W-30);p.y=clamp(p.y+dy/n*speed*dt,30,H-30);p.inv-=dt;p.flash-=dt;p.weaponTime-=dt;if(p.weaponTime<=0)p.weapon='normal';p.fire-=dt;
    if((keys.Space||keys.Enter||touch.firing)&&p.fire<=0)shootPlayer();
    bullets=bullets.filter(b=>{b.x+=b.vx*dt;b.y+=b.vy*dt; for(const e of enemies)if(!e.dead&&hit(b,e)){e.hp-=b.damage;b.x=W+30;addParticles(b.x,b.y,b.color,3,.5);if(e.hp<=0)kill(e);}return b.x<W+25&&b.y>-25&&b.y<H+25;});
    enemies.forEach(e=>{if(e.delay>0){e.delay-=dt;return;} e.phase+=dt*(e.type==='boss'?1.3:2);e.x-=e.speed*dt;e.y=clamp(e.y+Math.sin(e.phase)*(e.type==='boss'?35:55)*dt,45,H-45);e.fire-=dt;if(e.fire<=0){enemyShoot(e);e.fire=e.type==='boss'?.4:rand(.9,1.8);}if(e.x<-e.w){e.x=W+100;e.y=rand(40,H-40);}if(hit(p,e)){damagePlayer(e.type==='boss'?25:16);e.x+=50;}});
    enemies=enemies.filter(e=>!e.dead); enemyBullets=enemyBullets.filter(b=>{b.x+=b.vx*dt;b.y+=b.vy*dt;if(hit(b,p)){damagePlayer(b.damage);return false;}return b.x>-30&&b.x<W+30&&b.y>-30&&b.y<H+30;});
    powerups=powerups.filter(q=>{q.x-=45*dt;q.life-=dt;if(hit(q,p)){if(q.type==='health')p.hp=clamp(p.hp+35,0,100);else{p.weapon=q.type;p.weaponTime=9;}addParticles(q.x,q.y,'#8dffbf',18);return false;}return q.life>0&&q.x>-25;});
    // Wave ends only when every scheduled enemy is destroyed. Escaped units stay in play and cannot advance it early.
    if(!bossActive && waveKills>=waveTarget && enemies.length===0) nextWave();
    if(bossActive && enemies.length===0) { bossActive=false; nextWave(); } updateUI();
  }
  function drawShip(x,y,w,h,color,flip=false) { ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.fillStyle=color;ctx.shadowBlur=12;ctx.shadowColor=color;ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(-w/2,-h/2);ctx.lineTo(-w*.25,0);ctx.lineTo(-w/2,h/2);ctx.closePath();ctx.fill();ctx.fillStyle='#d8f9ff';ctx.fillRect(-w*.08,-h*.14,w*.3,h*.28);ctx.restore(); }
  function draw() {
    ctx.clearRect(0,0,W,H);ctx.fillStyle='#030815';ctx.fillRect(0,0,W,H);for(const s of stars){ctx.fillStyle=`rgba(150,220,255,${.35+s.z*.4})`;ctx.fillRect(s.x,s.y,s.z*1.7,s.z*1.7);}ctx.save();if(shake)ctx.translate(rand(-shake,shake),rand(-shake,shake));
    // subtle Sprite.png artwork texture; functional even while image is still loading
    if(sprite.complete&&sprite.naturalWidth)ctx.globalAlpha=.09,ctx.drawImage(sprite,0,0,Math.min(sprite.naturalWidth,800),Math.min(sprite.naturalHeight,450),0,0,W,H),ctx.globalAlpha=1;
    powerups.forEach(q=>{ctx.save();ctx.translate(q.x,q.y);ctx.rotate(performance.now()/400);ctx.strokeStyle=q.type==='health'?'#74ffac':q.type==='rapid'?'#ffe76a':'#c486ff';ctx.lineWidth=3;ctx.strokeRect(-10,-10,20,20);ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.fillText(q.type==='health'?'+':q.type==='rapid'?'R':'S',-4,4);ctx.restore();});
    particles.forEach(p=>{ctx.globalAlpha=p.life/p.max;ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);});ctx.globalAlpha=1;
    bullets.forEach(b=>{ctx.fillStyle=b.color;ctx.shadowBlur=10;ctx.shadowColor=b.color;ctx.fillRect(b.x-b.w/2,b.y-b.h/2,b.w,b.h);}); enemyBullets.forEach(b=>{ctx.fillStyle=b.color;ctx.beginPath();ctx.arc(b.x,b.y,b.w/2,0,7);ctx.fill();});ctx.shadowBlur=0;
    enemies.forEach(e=>{if(e.delay>0)return;drawShip(e.x,e.y,e.w,e.h,e.color,true);if(e.type==='tank'||e.type==='boss'){ctx.fillStyle='#0b1022';ctx.fillRect(e.x-e.w/2,e.y-e.h/2-11,e.w,5);ctx.fillStyle=e.color;ctx.fillRect(e.x-e.w/2,e.y-e.h/2-11,e.w*e.hp/e.maxHp,5);}});
    if(player){ctx.strokeStyle='#38dfff';ctx.globalAlpha=.5;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(player.x-23,player.y);ctx.lineTo(player.x-42,player.y+rand(-6,6));ctx.stroke();ctx.globalAlpha=player.inv>0&&Math.floor(player.inv*12)%2?0.35:1;drawShip(player.x,player.y,player.w,player.h,player.flash>0?'#fff':'#47ddff');ctx.globalAlpha=1;}
    ctx.restore();if(bossActive){const b=enemies.find(e=>e.type==='boss');if(b){ctx.fillStyle='#11172a';ctx.fillRect(170,418,460,14);ctx.fillStyle='#ef3f7c';ctx.fillRect(170,418,460*b.hp/b.maxHp,14);ctx.strokeStyle='#ffd1df';ctx.strokeRect(170,418,460,14);ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText('DREADNOUGHT',400,429);}}
    if(state==='menu'||state==='paused'||state==='gameover'){ctx.fillStyle='rgba(1,5,15,.72)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#8ff1ff';ctx.textAlign='center';ctx.shadowBlur=18;ctx.shadowColor='#19c9ee';ctx.font='bold 42px system-ui';ctx.fillText(state==='menu'?'JET GAME':state==='paused'?'PAUSED':'GAME OVER',400,180);ctx.shadowBlur=0;ctx.fillStyle='#e9f8ff';ctx.font='18px system-ui';ctx.fillText(state==='menu'?'Press Start Game to deploy':state==='paused'?'Press Pause or P to resume':`Final score: ${score}  •  Press Restart to fly again`,400,220);}
    if(banner&&state==='playing'){ctx.fillStyle='#e5fbff';ctx.textAlign='center';ctx.font='bold 23px system-ui';ctx.shadowBlur=12;ctx.shadowColor='#16c8ef';ctx.fillText(banner.text,400,70);ctx.shadowBlur=0;}
  }
  function endGame(){state='gameover';ui.pause.disabled=true;ui.pause.textContent='Pause';updateUI();}
  function frame(t){const dt=Math.min(.033,(t-last||0)/1000);last=t;update(dt);draw();raf=requestAnimationFrame(frame);} requestAnimationFrame(frame);
  function start(){reset();}
  function togglePause(){if(state==='playing'){state='paused';ui.pause.textContent='Resume';}else if(state==='paused'){state='playing';ui.pause.textContent='Pause';}}
  ui.start.addEventListener('click',start);ui.pause.addEventListener('click',togglePause);
  addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code))e.preventDefault();keys[e.code]=true;if(e.code==='KeyP')togglePause();});addEventListener('keyup',e=>keys[e.code]=false);
  function pointer(e){const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;return{x,y};}
  canvas.addEventListener('pointerdown',e=>{const p=pointer(e);canvas.setPointerCapture(e.pointerId);if(p.x<W/2){touch.moving=true;touch.x=p.x;touch.y=p.y;}else touch.firing=true;if(state==='menu'||state==='gameover')start();});canvas.addEventListener('pointermove',e=>{const p=pointer(e);if(touch.moving){touch.x=p.x;touch.y=p.y;}});['pointerup','pointercancel'].forEach(n=>canvas.addEventListener(n,()=>{touch.moving=false;touch.firing=false;}));
  updateUI(); draw();
})();
