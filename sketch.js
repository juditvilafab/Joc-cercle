// ====== Canvas & Estat ======
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const scoreLbl = document.getElementById('scoreLbl');
const modeLbl  = document.getElementById('modeLbl');
const timeBar  = document.getElementById('timeBar');

const btnPause = document.getElementById('btnPause');
const btnReset = document.getElementById('btnReset');
const btnHard  = document.getElementById('btnHard');

let W=0,H=0,dpr=1;

let cx=200, cy=150, r=28;
let score=0, combo=0, lastHit=0;
let startTime=0, paused=false, gameOver=false, hard=false;

let autoJumpEvery = 1400; // ms
let lastJump = 0;

const particles = [];
const ripples = [];

const COLORS = {
  circle: '#ffffff',
  halo: 'rgba(0,0,0,.10)',
  text: '#0f172a',
  bonus: '#ffd54a',
};

// ====== Helpers ======
function resizeCanvas(){
  const rect = canvas.getBoundingClientRect();
  W = Math.floor(rect.width); H = Math.floor(rect.height);
  dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  cx = clamp(cx, r, W-r);
  cy = clamp(cy, r, H-r);
}
function clamp(v, a, b){ return Math.min(Math.max(v,a), b); }
function rand(a,b){ return Math.random()*(b-a)+a; }
function moveCircle(){ cx = rand(r, W-r); cy = rand(r, H-r); }
function now(){ return performance.now(); }

function totalTime(){ return hard ? 20 : 30; }
function timeLeft(){
  const t = Math.max(0, totalTime() - Math.floor((now() - startTime)/1000));
  return t;
}

function reset(){
  score=0; combo=0; r=28; gameOver=false; paused=false;
  startTime = now(); lastJump = now();
  moveCircle();
  updateHUD();
}

function updateHUD(){
  scoreLbl.textContent = `Puntos: ${score}  ${combo>1 ? `• Combo x${combo}`:''}`;
  modeLbl.textContent  = `Modo: ${hard ? 'DIFÍCIL' : 'NORMAL'}`;
  const t = timeLeft();
  const pct = (t / totalTime()) * 100;
  timeBar.style.width = `${pct}%`;
}

// ====== Interacció ======
canvas.addEventListener('mousedown', e => pointer(e));
canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  pointer(e.changedTouches[0]);
},{passive:false});

function pointer(e){
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  // ripple visual sempre
  ripples.push({x:mx,y:my,r:0,alpha:0.28});

  if (paused || gameOver) return;

  const d = Math.hypot(mx-cx, my-cy);
  if (d < r){ // HIT
    const isBonus = bonusActive;
    const base = isBonus ? 3 : (hard ? 2 : 1);
    const quick = (now() - lastHit) < 1000;
    combo = quick ? Math.min(combo+1, 8) : 1;
    lastHit = now();
    score += base * combo;

    // efectes
    spawnParticles(mx,my, isBonus ? 28 : 18, isBonus ? COLORS.bonus : '#ffffff');
    pulse = 1; // per fer un “pop”
    r = Math.max(10, r - (hard ? 2.5 : 1.8));
    moveCircle();
  }else{
    combo = 0; // fallida trenca combo
  }
  updateHUD();
}

window.addEventListener('keydown', e=>{
  const k = e.key.toLowerCase();
  if (k==='p'){ paused=!paused; btnPause.textContent = paused?'Continuar':'Pausa'; }
  else if (k==='r'){ reset(); btnPause.textContent='Pausa'; }
  else if (k==='d'){ hard=!hard; startTime=now(); updateHUD(); }
});

btnPause.onclick = ()=>{ paused=!paused; btnPause.textContent = paused?'Continuar':'Pausa'; };
btnReset.onclick = ()=>{ reset(); btnPause.textContent='Pausa'; };
btnHard.onclick  = ()=>{ hard=!hard; startTime=now(); updateHUD(); };

// ====== Partícules & Ripple ======
function spawnParticles(x,y,n,color){
  for(let i=0;i<n;i++){
    const a = rand(0,Math.PI*2);
    const sp = rand(1.2,3.8) * (hard?1.15:1);
    particles.push({
      x,y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp,
      life: rand(450,850), born: now(), size: rand(1.5,3.5),
      color
    });
  }
}

// ====== Bonus ======
let bonusActive = false, bonusUntil = 0;
function maybeSpawnBonus(){
  if (bonusActive || paused || gameOver) return;
  // ~ cada 6-9s de mitjana
  if (Math.random() < 0.015){
    bonusActive = true;
    bonusUntil = now() + 2400; // 2.4s vist
  }
}

// ====== Animació ======
let lastW=0,lastH=0,pulse=0;

function draw(){
  requestAnimationFrame(draw);

  // resize si canvia
  const rect = canvas.getBoundingClientRect();
  if (rect.width !== lastW || rect.height !== lastH || dpr !== (window.devicePixelRatio||1)){
    lastW = rect.width; lastH = rect.height; resizeCanvas();
  }

  // estat temps
  const t = timeLeft();
  if (t===0) gameOver = true;
  updateHUD();

  // fons
  ctx.fillStyle = '#cfefff';
  ctx.fillRect(0,0,W,H);

  // auto salt
  const jumpEvery = hard ? 900 : autoJumpEvery;
  if (!paused && !gameOver && now()-lastJump>jumpEvery){
    moveCircle();
    lastJump = now();
  }

  // BONUS
  maybeSpawnBonus();
  if (bonusActive && now()>bonusUntil){
    bonusActive = false;
  }

  // cercle / estat
  if (!gameOver){
    const haloR = r + 12 + Math.sin(now()/220)*2;
    ctx.beginPath(); ctx.arc(cx,cy, haloR, 0, Math.PI*2);
    ctx.fillStyle = COLORS.halo; ctx.fill();

    // “pop” al donar-li
    if (pulse>0){ pulse *= 0.85; } // decau
    const drawR = r * (1 + pulse*0.25);

    // cercle principal
    ctx.beginPath(); ctx.arc(cx, cy, drawR, 0, Math.PI*2);
    ctx.fillStyle = bonusActive ? COLORS.bonus : COLORS.circle;
    ctx.shadowColor = bonusActive ? 'rgba(255,213,74,.65)' : 'rgba(255,255,255,.65)';
    ctx.shadowBlur = bonusActive ? 18 : 12;
    ctx.fill();
    ctx.shadowBlur = 0;

    // label combo suau
    if (combo>1){
      ctx.font = '700 16px ui-sans-serif, system-ui';
      ctx.fillStyle = 'rgba(15,23,42,.85)';
      ctx.textAlign='center'; ctx.textBaseline='bottom';
      ctx.fillText(`x${combo}`, cx, cy - drawR - 8);
      ctx.textAlign='left'; ctx.textBaseline='alphabetic';
    }
  }else{
    // Game over pane
    drawOverlay(`¡FIN!  Puntos: ${score}\nPulsa R para reiniciar`);
  }

  // partícules
  for (let i=particles.length-1;i>=0;i--){
    const p = particles[i];
    const age = now() - p.born;
    if (age>p.life){ particles.splice(i,1); continue; }
    p.x += p.vx; p.y += p.vy;
    p.vy += 0.02; // gravetat subtle
    const alpha = 1 - age/p.life;
    ctx.fillStyle = withAlpha(p.color, alpha);
    ctx.beginPath(); ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill();
  }

  // ripples
  for (let i=ripples.length-1;i>=0;i--){
    const rp = ripples[i];
    rp.r += 6;
    rp.alpha *= 0.94;
    if (rp.alpha < 0.02){ ripples.splice(i,1); continue; }
    ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI*2);
    ctx.strokeStyle = `rgba(255,255,255,${rp.alpha})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawOverlay(text){
  // vidre suau
  const w = Math.min(420, W-60), h=140, x=(W-w)/2, y=(H-h)/2;
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fillRect(x,y,w,h);
  ctx.strokeStyle='rgba(255,255,255,.9)';
  ctx.strokeRect(x+0.5,y+0.5,w-1,h-1);
  ctx.font='700 22px ui-sans-serif, system-ui';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  const lines = text.split('\n');
  lines.forEach((ln,i)=> ctx.fillText(ln, W/2, y+40 + i*30));
  ctx.textAlign='left'; ctx.textBaseline='alphabetic';
}

function withAlpha(rgbOrHex, a){
  // si és #rrggbb
  if (rgbOrHex.startsWith('#')){
    const r = parseInt(rgbOrHex.slice(1,3),16);
    const g = parseInt(rgbOrHex.slice(3,5),16);
    const b = parseInt(rgbOrHex.slice(5,7),16);
    return `rgba(${r},${g},${b},${a})`;
  }
  return rgbOrHex;
}

// ====== Init ======
window.addEventListener('resize', resizeCanvas);
resizeCanvas(); reset(); requestAnimationFrame(draw);
