/* JET GAME 2.0 - upgraded arcade version */
(() => {
  'use strict';
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const sprite = new Image(); sprite.src = 'Sprite.png';
  const state = { screen:'menu', score:0, highScore:Number(localStorage.getItem('jetHighScore')||0), wave:1, kills:0, time:0, shake:0, flash:0, spawnTimer:0, powerTimer:5, boss:null, waveMessage:0, nextWaveKills:15 };
  const keys = Object.create(null), bullets=[], enemyBullets=[], enemies=[], particles=[], powerups=[], stars=[];
  for(let i=0;i<90;i++) stars.push({x:Math.random()*W,y:Math.random()*H,s:.4+Math.random()*2.4,z:1+Math.floor(Math.random()*2)});
  const player={x:100,y:H/2-15,w:100,h:30,speed:4.5,health:100,lives:3,cooldown:0,weapon:1,weaponTimer:0,invincible:0};
  const TYPES={scout:{w:80,h:24,hp:40,s:2.5,reward:10},fighter:{w:100,h:30,hp:100,s:1.7,reward:20},tank:{w:115,h:38,hp:220,s:1.05,reward:40}};

  function reset(){
    state.screen='playing'; state.score=0; state.wave=1; state.kills=0; state.time=0; state.shake=0; state.flash=0; state.spawnTimer=0; state.powerTimer=5; state.boss=null; state.waveMessage=2.5;
    bullets.length=enemyBullets.length=enemies.length=particles.length=powerups.length=0;
    Object.assign(player,{x:100,y:H/2-15,health:100,lives:3,cooldown:0,weapon:1,weaponTimer:0,invincible:1.5});
    for(let i=0;i<5;i++) spawnEnemy(true); updateUI();
  }
  function endGame(){state.screen='gameover';state.highScore=Math.max(state.highScore,state.score);localStorage.setItem('jetHighScore',state.highScore);updateUI();}
  function score(n){state.score+=n;state.highScore=Math.max(state.highScore,state.score);}
  function spawnEnemy(initial=false){
    if(state.boss)return;
    const r=Math.random(), type=r<.55?'scout':r<.88?'fighter':'tank', t=TYPES[type];
    const hp=t.hp+Math.max(0,state.wave-3)*8;
    enemies.push({type,x:W+20+Math.random()*160,y:35+Math.random()*(H-90),w:t.w,h:t.h,hp,maxHp:hp,s:t.s+state.wave*.08,reward:t.reward,fire:40+Math.random()*100,phase:Math.random()*6.28,age:initial?Math.random()*100:0});
  }
  function spawnBoss(){state.boss={x:W+80,y:H/2-70,w:170,h:140,hp:1200+state.wave*160,maxHp:1200+state.wave*160,fire:50,phase:0};enemies.length=0;state.waveMessage=3;}
  function spawnPower(){powerups.push({type:['health','rapid','spread'][Math.floor(Math.random()*3)],x:W+30,y:45+Math.random()*(H-90),r:12,s:2.2});}
  function shoot(){
    if(player.cooldown>0||state.screen!=='playing')return;
    const x=player.x+player.w-2,y=player.y+player.h/2; const add=dy=>bullets.push({x,y,dx:9,dy,r:4,damage:player.weapon>=3?28:player.weapon>=2?24:20});
    if(player.weapon===1)add(0); else if(player.weapon===2){add(-.6);add(.6)} else {add(-1.2);add(0);add(1.2)}
    player.cooldown=player.weaponTimer>0?6:11; burst(x,y,3,'#ffd76a');
  }
  function enemyShoot(e){enemyBullets.push({x:e.x,y:e.y+e.h/2,dx:-(3.4+state.wave*.08),dy:(player.y+player.h/2-e.y-e.h/2)*.008,r:5,damage:e.type==='tank'?15:10});}
  function bossShoot(){for(const dy of [-1.4,-.7,0,.7,1.4])enemyBullets.push({x:state.boss.x,y:state.boss.y+70,dx:-4.2,dy,r:6,damage:12});}
  function update(dt){
    if(state.screen!=='playing')return; state.time+=dt;state.shake*=.9;state.flash=Math.max(0,state.flash-dt);state.waveMessage=Math.max(0,state.waveMessage-dt);
    updatePlayer(dt);updateBullets(dt);updateEnemyBullets(dt);updateEnemies(dt);updatePowerups(dt);updateParticles(dt);
    if(player.weaponTimer>0){player.weaponTimer-=dt;if(player.weaponTimer<=0)player.weapon=1}
    state.spawnTimer-=dt;if(!state.boss&&state.spawnTimer<=0){const n=Math.min(2,1+Math.floor(state.wave/4));for(let i=0;i<n;i++)spawnEnemy();state.spawnTimer=Math.max(.35,1.35-state.wave*.045)}
    state.powerTimer-=dt;if(state.powerTimer<=0&&powerups.length<2){spawnPower();state.powerTimer=10+Math.random()*8}
    if(!state.boss&&state.kills>=state.nextWaveKills&&enemies.length===0){state.wave++;state.nextWaveKills+=15;if(state.wave%5===0)spawnBoss();else state.waveMessage=2}
    updateUI();
  }
  function updatePlayer(dt){
    let dx=0,dy=0;if(keys.ArrowUp||keys.w||keys.W)dy--;if(keys.ArrowDown||keys.s||keys.S)dy++;if(keys.ArrowLeft||keys.a||keys.A)dx--;if(keys.ArrowRight||keys.d||keys.D)dx++;
    const len=Math.hypot(dx,dy)||1;player.x+=dx/len*player.speed*60*dt;player.y+=dy/len*player.speed*60*dt;player.x=Math.max(5,Math.min(W-player.w-5,player.x));player.y=Math.max(5,Math.min(H-player.h-5,player.y));player.cooldown=Math.max(0,player.cooldown-dt*60);player.invincible=Math.max(0,player.invincible-dt);if(keys[' ']||keys.Enter)shoot();
  }
  function updateBullets(dt){
    for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.x+=b.dx*60*dt;b.y+=b.dy*60*dt;if(b.x>W+20||b.y<-20||b.y>H+20){bullets.splice(i,1);continue}let hit=false;
      for(let j=enemies.length-1;j>=0;j--){const e=enemies[j];if(circleRect(b.x,b.y,b.r,e)){e.hp-=b.damage;burst(b.x,b.y,5,'#ffe18a');bullets.splice(i,1);hit=true;if(e.hp<=0)destroyEnemy(j);break}}
      if(!hit&&state.boss&&circleRect(b.x,b.y,b.r,state.boss)){state.boss.hp-=b.damage;burst(b.x,b.y,5,'#ffb0b0');bullets.splice(i,1);if(state.boss.hp<=0)destroyBoss()}
    }
  }
  function updateEnemyBullets(dt){for(let i=enemyBullets.length-1;i>=0;i--){const b=enemyBullets[i];b.x+=b.dx*60*dt;b.y+=b.dy*60*dt;if(b.x<-20||b.y<-30||b.y>H+30){enemyBullets.splice(i,1);continue}if(circleRect(b.x,b.y,b.r,player)){enemyBullets.splice(i,1);damage(b.damage)}}}
  function updateEnemies(dt){
    for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];e.age+=dt*60;e.x-=e.s*60*dt;if(e.type==='scout')e.y+=Math.sin(e.age*.045+e.phase)*1.15;else if(e.type==='fighter')e.y+=Math.sin(e.age*.025+e.phase)*.7;e.fire-=dt*60;if(e.fire<=0&&e.x<W-40){enemyShoot(e);e.fire=Math.max(35,120-state.wave*5)+Math.random()*60}if(rects(e,player)){damage(e.type==='tank'?30:20);burst(e.x+e.w/2,e.y+e.h/2,16,'#ff8b6b');e.hp=0}if(e.hp<=0)destroyEnemy(i);else if(e.x+e.w<-30){enemies.splice(i,1);damage(8)}}
    if(state.boss)updateBoss(dt);
  }
  function updateBoss(dt){const b=state.boss;b.phase+=dt;if(b.x>W-210)b.x-=1.1*60*dt;b.y=H/2-70+Math.sin(b.phase*1.4)*90;b.fire-=dt*60;if(b.fire<=0){bossShoot();b.fire=Math.max(35,75-state.wave*2)}if(rects(b,player))damage(35)}
  function updatePowerups(dt){for(let i=powerups.length-1;i>=0;i--){const p=powerups[i];p.x-=p.s*60*dt;if(circleRect(p.x,p.y,p.r,player)){collect(p.type);powerups.splice(i,1)}else if(p.x<-30)powerups.splice(i,1)}}
  function updateParticles(dt){for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*60*dt;p.y+=p.vy*60*dt;p.vy+=.02;p.life-=dt;if(p.life<=0)particles.splice(i,1)}}
  function destroyEnemy(i){const e=enemies[i];if(!e)return;score(e.reward);state.kills++;burst(e.x+e.w/2,e.y+e.h/2,e.type==='tank'?28:16,e.type==='tank'?'#ff9a55':'#ffd36b');state.shake=Math.max(state.shake,e.type==='tank'?8:4);enemies.splice(i,1)}
  function destroyBoss(){const b=state.boss;score(500+state.wave*50);burst(b.x+b.w/2,b.y+b.h/2,90,'#ffb45c');state.shake=18;state.boss=null;state.wave++;state.nextWaveKills+=15;state.waveMessage=3;powerups.push({type:'spread',x:W-100,y:H/2,r:14,s:0})}
  function damage(n){if(player.invincible>0||state.screen!=='playing')return;player.health-=n;player.invincible=1;state.shake=Math.max(state.shake,8);state.flash=.08;burst(player.x+player.w/2,player.y+player.h/2,12,'#ff6f61');if(player.health<=0){player.lives--;if(player.lives<=0)endGame();else{player.health=100;player.x=70;player.y=H/2;player.invincible=2;state.waveMessage=1.5}}}
  function collect(t){if(t==='health')player.health=Math.min(100,player.health+35);else if(t==='rapid'){player.weaponTimer=8;player.weapon=Math.max(player.weapon,2)}else{player.weaponTimer=12;player.weapon=3}score(25);burst(player.x+50,player.y+15,20,'#b7ffcf')}
  function burst(x,y,n,c){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=.8+Math.random()*3.5;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.25+Math.random()*.65,size:1+Math.random()*3,color:c})}}
  function circleRect(cx,cy,r,q){const x=Math.max(q.x,Math.min(cx,q.x+q.w)),y=Math.max(q.y,Math.min(cy,q.y+q.h));return Math.hypot(cx-x,cy-y)<=r}
  function rects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}

  function draw(){ctx.clearRect(0,0,W,H);ctx.save();if(state.shake>0)ctx.translate((Math.random()-.5)*state.shake,(Math.random()-.5)*state.shake);drawBG();drawPowerups();drawEnemies();drawBoss();drawBullets();drawEnemyBullets();drawPlayer();drawParticles();drawHUD();ctx.restore();if(state.flash>0){ctx.fillStyle='rgba(255,255,255,.35)';ctx.fillRect(0,0,W,H)}if(state.screen==='menu')menu();if(state.screen==='paused')overlay('PAUSED','Press P or tap Resume');if(state.screen==='gameover')gameover()}
  function drawBG(){ctx.fillStyle='#07101e';ctx.fillRect(0,0,W,H);for(const s of stars){s.x-=s.s;if(s.x<0){s.x=W;s.y=Math.random()*H}ctx.globalAlpha=.35+s.s/4;ctx.fillStyle='#fff';ctx.fillRect(s.x,s.y,s.z,s.z)}ctx.globalAlpha=1;if(sprite.complete&&sprite.naturalWidth>=800){ctx.globalAlpha=.38;ctx.drawImage(sprite,800,0,Math.min(512,sprite.naturalWidth-800),450,288,0,512,450);ctx.globalAlpha=1}ctx.fillStyle='rgba(20,70,35,.3)';ctx.fillRect(0,H-62,W,62)}
  function drawPlayer(){if(player.invincible>0&&Math.floor(state.time*18)%2===0)return;if(sprite.complete)ctx.drawImage(sprite,0,500,100,30,player.x,player.y,100,30);else{ctx.fillStyle='#4cff8b';ctx.fillRect(player.x,player.y,100,30)}ctx.fillStyle='rgba(255,190,70,.8)';ctx.beginPath();ctx.moveTo(player.x,player.y+10);ctx.lineTo(player.x-25-Math.random()*10,player.y+15);ctx.lineTo(player.x,player.y+20);ctx.fill()}
  function drawEnemies(){for(const e of enemies){if(sprite.complete)ctx.drawImage(sprite,0,539,100,30,e.x,e.y,e.w,e.h);else{ctx.fillStyle='#f88';ctx.fillRect(e.x,e.y,e.w,e.h)}bar(e.x,e.y-7,e.w,4,e.hp/e.maxHp)}}
  function drawBoss(){const b=state.boss;if(!b)return;ctx.save();ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.fillStyle='#6d1d2b';ctx.fillRect(-b.w/2,-b.h/2,b.w,b.h);ctx.strokeStyle='#ff8d72';ctx.lineWidth=4;ctx.strokeRect(-b.w/2,-b.h/2,b.w,b.h);ctx.fillStyle='#ffd76a';ctx.fillRect(-b.w/2+20,-12,b.w-40,24);ctx.fillStyle='#fff';ctx.fillRect(-b.w/2+30,-7,18,8);ctx.fillRect(b.w/2-48,-7,18,8);ctx.restore();bar(160,48,W-320,12,b.hp/b.maxHp);ctx.fillStyle='#fff';ctx.font='bold 13px Arial';ctx.textAlign='center';ctx.fillText('BOSS',W/2,42);ctx.textAlign='left'}
  function drawBullets(){for(const b of bullets){ctx.fillStyle='#fff2a6';ctx.shadowBlur=10;ctx.shadowColor='#ffd84d';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,6.28);ctx.fill();ctx.shadowBlur=0}}
  function drawEnemyBullets(){for(const b of enemyBullets){ctx.fillStyle='#ff6d78';ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,6.28);ctx.fill()}}
  function drawPowerups(){const icon={health:'+',rapid:'R',spread:'S'};for(const p of powerups){ctx.fillStyle=p.type==='health'?'#63e6be':p.type==='rapid'?'#ffe066':'#74c0fc';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.28);ctx.fill();ctx.fillStyle='#07101e';ctx.font='bold 15px Arial';ctx.textAlign='center';ctx.fillText(icon[p.type],p.x,p.y+5)}ctx.textAlign='left'}
  function drawParticles(){for(const p of particles){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size)}ctx.globalAlpha=1}
  function bar(x,y,w,h,r){ctx.fillStyle='rgba(0,0,0,.65)';ctx.fillRect(x,y,w,h);ctx.fillStyle=r>.45?'#56e39f':r>.2?'#ffd166':'#ff6b6b';ctx.fillRect(x,y,w*Math.max(0,Math.min(1,r)),h)}
  function drawHUD(){if(state.screen==='menu')return;ctx.fillStyle='rgba(0,0,0,.48)';ctx.fillRect(0,0,W,34);ctx.fillStyle='#fff';ctx.font='bold 14px Arial';ctx.fillText(`SCORE ${state.score}`,14,22);ctx.fillText(`WAVE ${state.wave}`,150,22);ctx.fillText(`LIVES ${'♥'.repeat(player.lives)}`,245,22);ctx.fillText('HP',390,22);bar(420,13,120,10,player.health/100);ctx.fillText(`HIGH ${state.highScore}`,565,22);if(player.weapon>1){ctx.fillStyle='#ffe066';ctx.fillText(player.weapon===3?'SPREAD FIRE':'RAPID FIRE',14,H-14)}if(state.waveMessage>0){ctx.save();ctx.textAlign='center';ctx.font='bold 34px Arial';ctx.fillStyle=state.boss?'#ff7777':'#fff';ctx.fillText(state.boss?'⚠ BOSS INCOMING ⚠':`WAVE ${state.wave}`,W/2,H/2-100);ctx.restore()}}
  function menu(){ctx.fillStyle='rgba(3,8,18,.78)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 52px monospace';ctx.fillText('JET GAME',W/2,120);ctx.font='bold 20px Arial';ctx.fillStyle='#ffd166';ctx.fillText('2.0',W/2,150);ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(W/2-150,190,300,70);ctx.fillStyle='#56e39f';ctx.font='bold 28px Arial';ctx.fillText('START GAME',W/2,235);ctx.fillStyle='#fff';ctx.font='15px Arial';ctx.fillText('WASD / ARROWS = MOVE',W/2,305);ctx.fillText('SPACE / ENTER = FIRE',W/2,330);ctx.fillText('P = PAUSE',W/2,355);ctx.fillText('Destroy enemies • collect power-ups • defeat bosses',W/2,395);ctx.fillText(`HIGH SCORE: ${state.highScore}`,W/2,430);ctx.textAlign='left'}
  function overlay(title,sub){ctx.fillStyle='rgba(0,0,0,.68)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 48px Arial';ctx.fillText(title,W/2,H/2-30);ctx.font='18px Arial';ctx.fillText(sub,W/2,H/2+15);ctx.textAlign='left'}
  function gameover(){overlay('GAME OVER',`Score: ${state.score} • High Score: ${state.highScore}`);ctx.textAlign='center';ctx.fillStyle='#56e39f';ctx.font='bold 22px Arial';ctx.fillText('Tap / click or press ENTER to play again',W/2,H/2+70);ctx.textAlign='left'}
  function updateUI(){const s=document.getElementById('score'),w=document.getElementById('wave'),h=document.getElementById('health'),l=document.getElementById('lives');if(s)s.textContent=state.score;if(w)w.textContent=state.wave;if(h)h.style.width=Math.max(0,player.health)+'%';if(l)l.textContent='♥'.repeat(player.lives)}

  let pointer=null;function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
  canvas.addEventListener('pointerdown',e=>{e.preventDefault();const p=point(e);if(state.screen==='menu'||state.screen==='gameover'){reset();return}if(state.screen==='paused'){state.screen='playing';return}pointer=p;if(p.x>W*.55)shoot()});canvas.addEventListener('pointermove',e=>{if(pointer&&state.screen==='playing')pointer=point(e)});canvas.addEventListener('pointerup',()=>pointer=null);canvas.addEventListener('pointercancel',()=>pointer=null);
  function updatePointer(){if(!pointer||state.screen!=='playing')return;const ty=pointer.y-player.h/2;player.y+=Math.sign(ty-player.y)*Math.min(5,Math.abs(ty-player.y));if(pointer.x<W*.55){const tx=pointer.x-player.w/2;player.x+=Math.sign(tx-player.x)*Math.min(5,Math.abs(tx-player.x))}else shoot()}
  addEventListener('keydown',e=>{keys[e.key]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Enter'].includes(e.key))e.preventDefault();if(e.key.toLowerCase()==='p'){if(state.screen==='playing')state.screen='paused';else if(state.screen==='paused')state.screen='playing'}if(e.key==='Enter'&&(state.screen==='menu'||state.screen==='gameover'))reset()});addEventListener('keyup',e=>keys[e.key]=false);
  document.getElementById('startButton')?.addEventListener('click',reset);document.getElementById('pauseButton')?.addEventListener('click',()=>{if(state.screen==='playing')state.screen='paused';else if(state.screen==='paused')state.screen='playing'});
  let last=performance.now();function frame(now){const dt=Math.min(.033,(now-last)/1000);last=now;updatePointer();update(dt);draw();requestAnimationFrame(frame)}requestAnimationFrame(frame);
})();
