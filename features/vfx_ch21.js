// post-3.199-CH CH21: authored particle effects (Effekseer) for spells, auras and critical hits, behind a device setting
// (off by default).
//
// The effects are timeline projects made in the free Effekseer editor (studio/web/art/vfx_ch21/<effect>.efkproj, written
// by devtools/vfx_build_ch21.py) and compiled to .efkefc files that Effekseer's MIT web runtime plays
// (studio/web/vendor/effekseer, the asm.js build: the player page's policy allows no WebAssembly and no eval).
//
// They play on the same outcomes the table's own map effects use (effects158_cues.js: a seat's projection, already cut by
// fog and line of sight, compared with the one before): a fire bolt travels from caster to target and bursts, a fire area
// bursts where it lands, healing blooms, a critical hit sparkles, a save that held or temporary hit points raise a ward.
// Auras are state, not events: while a creature row carries an aura, its circle turns under it; it stops when the aura goes.
// A seat that joins late therefore sees the auras that are up now and never a replay of what already happened (the cue
// reader shows nothing on its first look).
//
// Drawing: by default one transparent WebGL canvas over the visible map, sized to it, in the map's squares (1 unit = 1
// square).  A map that owns a WebGL context can share it instead (share(gl, requestDraw)): the effects then draw into the
// map's own frame after it renders (the CH21 spike measured both; see docs/trains/post3199-ch/CH_W2_FINDINGS.md).
// Reduced motion (system, the app's switch or the player page's own), a low-end device (2 GB or less, 2 cores or less) or
// a device that falls under the frame budget while effects play keeps the existing still marks; nothing here moves then.
// Nothing here changes the table.
import {on} from './live_hooks3127.js';
import {observe,forget,normalise,centre} from './effects158_cues.js';

// The overlay draws soft additive light, so one canvas pixel per CSS pixel looks the same and costs a quarter of the fill on a 2x phone.
export const OVERLAY_DENSITY=1;
export const ENABLED_KEY='fc156.vfx_ch21.enabled';
export const ART=new URL('../art/vfx_ch21/', import.meta.url).href;
export const RUNTIME=new URL('../vendor/effekseer/effekseer_asmjs.min.js', import.meta.url).href;
export const EFFECTS=Object.freeze(['fireball_travel','fireball_burst','heal_bloom','crit_sparkle','aura_pulse','ward_shield']);
// Conditions that mean "an aura is up around this creature" until BX10's aura rows land (a row's own `aura` wins).
export const AURA_CONDITIONS=Object.freeze(['aura','spirit guardians','spirit_guardians','aura of protection','aura_of_protection','sanctuary','blessed','emanation']);
export const AURA_TINT=Object.freeze({default:[255,214,120,255],protection:[150,200,255,255],guardians:[255,236,170,255],necrotic:[190,130,255,255]});
const KEY='vfx_ch21';
const TRAVEL_S_PER_SQUARE=.07,TRAVEL_MIN=.25,TRAVEL_MAX=.7;
const BUDGET_MS=40;            // a device whose 90th-percentile frame gap stays above this while effects play falls back to still marks

const store=()=>{try{return globalThis.localStorage;}catch{return null;}};
/** The device setting (settings156 group vfx_ch21).  @param {Storage|null} [s] */
export function enabled(s=store()){try{return JSON.parse(s?.getItem(ENABLED_KEY)||'false')===true;}catch{return false;}}
export function reduced(){const root=document.documentElement;
 return !!(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||root.dataset.reducedMotion==='true'||root.classList.contains('es-display-motion3103'));}
/** A phone this runtime should leave alone.  @param {{deviceMemory?:number,hardwareConcurrency?:number}} [nav] */
export function lowEnd(nav=globalThis.navigator||{}){return (Number(nav.deviceMemory)>0&&nav.deviceMemory<=2)||(Number(nav.hardwareConcurrency)>0&&nav.hardwareConcurrency<=2);}

/** What to play for one cue of effects158_cues.js, or null (the table's own effects still draw everything else). */
export function planFor(cue,rows){
 const at=rows.get(cue?.at),where=cue?.area?[cue.area.cx,cue.area.cy]:centre(at);
 if(!where)return null;
 switch(cue.family){
  case 'bolt':{
   if(cue.type!=='fire')return null;
   const from=centre(rows.get(cue.from));
   if(!from)return {effect:'fireball_burst',at:where,scale:1};
   const d=Math.hypot(where[0]-from[0],where[1]-from[1]);
   return {effect:'fireball_travel',from,at:where,seconds:Math.min(TRAVEL_MAX,Math.max(TRAVEL_MIN,d*TRAVEL_S_PER_SQUARE)),then:{effect:'fireball_burst',at:where,scale:1}};
  }
  case 'area':return cue.type==='fire'?{effect:'fireball_burst',at:where,scale:Math.min(2.5,Math.max(.8,(cue.area?.r||1.5)/1.5))}:null;
  case 'heal':return {effect:'heal_bloom',at:where,scale:1};
  case 'critical':return {effect:'crit_sparkle',at:where,scale:1};
  case 'ward':return {effect:'ward_shield',at:where,scale:1};
  default:return null;
 }
}
/** The creatures that have an aura up now: id -> tint name.  Reads the same rows the cue reader reads. */
export function auras(actors){
 const out=new Map();
 for(const a of actors||[]){
  const r=normalise(a);if(!r.id||!r.pos||r.down||r.dead)continue;
  const own=typeof a?.aura==='string'?a.aura:a?.aura?.kind||(a?.aura?'default':null);
  const cond=[...r.conds].find(c=>AURA_CONDITIONS.includes(c));
  if(own||cond)out.set(r.id,{tint:own&&AURA_TINT[own]?own:/protection/.test(cond||'')?'protection':/guardian/.test(cond||'')?'guardians':'default',at:centre(r),size:r.size});
 }
 return out;
}

// ---- the runtime ------------------------------------------------------------------------------------------------------
let runtimeLoad=null;
function runtime(){
 if(globalThis.effekseer)return Promise.resolve(globalThis.effekseer);
 runtimeLoad??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=RUNTIME;s.onload=()=>globalThis.effekseer?ok(globalThis.effekseer):no(new Error('no-runtime'));
  s.onerror=()=>{runtimeLoad=null;no(new Error('no-runtime'));};document.head.append(s);});
 return runtimeLoad;
}
(()=>{if(typeof document==='undefined'||document.querySelector('link[data-ch21-css]'))return;
 const link=document.createElement('link');link.rel='stylesheet';link.dataset.ch21Css='1';link.href=new URL('./vfx_ch21.css', import.meta.url).href;document.head.append(link);})();

const stats={played:[],frames:[],mode:null,fallback:null,loaded:0,update_ms:0,draw_ms:0,ticks:0};
let ctx=null,canvas=null,gl=null,shared=null,raf=0,last=0,overBudget=0,disabled=false;
const effects=new Map(),running=new Set(),auraHandles=new Map(),timers=new Set();
const CAMERA=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,-10,1];

/** Use a map's own WebGL context (shared drawing).  `requestDraw()` asks the map for a frame; the map calls draw() after it renders. */
export function share(context,requestDraw){shared={gl:context,requestDraw};}
async function ready(){
 if(ctx)return ctx;
 const E=await runtime();
 if(shared){gl=shared.gl;stats.mode='shared';}
 else{
  canvas=document.createElement('canvas');canvas.className='ch21-vfx';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;document.body.append(canvas);
  gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false})||canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
  if(!gl)throw new Error('no-webgl');stats.mode='overlay';
 }
 ctx=E.createContext();ctx.init(gl,{instanceMaxCount:600,squareMaxCount:4000});ctx.setRestorationOfStatesFlag(!!shared);
 return ctx;
}
function effect(name){
 if(!effects.has(name))effects.set(name,new Promise((ok,no)=>{const e=ctx.loadEffect(ART+name+'.efkefc',1,()=>{stats.loaded++;ok(e);},(why,path)=>{effects.delete(name);no(new Error(why+' '+path));});}));
 return effects.get(name);
}
// The map's squares on the screen: {left, top, size} in CSS pixels (as effects158_player.js reads them) and the clip box.
function cells(){
 const pixi=/** @type {any} */(document.querySelector('#viewport [data-effects158-map]'));
 if(pixi&&typeof pixi.effects158Cells==='function'&&!pixi.hidden)return pixi.effects158Cells();
 const map=document.getElementById('map'),w=Number(map?.dataset.squares||lastMapWidth);if(!map||!w)return null;
 const r=map.getBoundingClientRect();return r.width?{left:r.left,top:r.top,size:r.width/w}:null;
}
let lastMapWidth=0;
function clipBox(){const el=document.getElementById('viewport')||document.getElementById('map')?.parentElement;const r=el?.getBoundingClientRect();
 return r&&r.width?r:{left:0,top:0,width:globalThis.innerWidth,height:globalThis.innerHeight};}
/** Column-major orthographic projection: world (squares) -> clip space of a box of w x h CSS pixels at (bx, by). */
export function projection(c,box){
 const w=box.width,h=box.height;
 return [2*c.size/w,0,0,0, 0,-2*c.size/h,0,0, 0,0,-.01,0, 2*(c.left-box.left)/w-1,1-2*(c.top-box.top)/h,0,1];
}
function frame(now){
 raf=0;
 const dt=last?Math.min(100,now-last):16.7;last=now;
 if(running.size||auraHandles.size){stats.frames.push(dt);if(stats.frames.length>240)stats.frames.shift();guard();}
 const c=cells();
 if(ctx&&c){
  const box=shared?gl.canvas.getBoundingClientRect():clipBox();
  if(!shared){
   const dpr=OVERLAY_DENSITY,W=Math.round(box.width*dpr),H=Math.round(box.height*dpr);
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
   Object.assign(canvas.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});canvas.hidden=false;
   gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  }
  ctx.setProjectionMatrix(projection(c,box));ctx.setCameraMatrix(CAMERA);
  const t0=performance.now();ctx.update(dt*60/1000);const t1=performance.now();stats.update_ms+=t1-t0;stats.ticks++;
  if(shared)shared.requestDraw?.();else{ctx.draw();stats.draw_ms+=performance.now()-t1;}
 }
 for(const h of running)if(!h.exists)running.delete(h);
 if(running.size||auraHandles.size){raf=requestAnimationFrame(frame);return;}
 last=0;if(canvas)canvas.hidden=true;
}
/** Shared mode: the map calls this after it has drawn its own frame. */
export function draw(){if(ctx&&shared){const t=performance.now();ctx.draw();stats.draw_ms+=performance.now()-t;}}
function wake(){if(!raf)raf=requestAnimationFrame(frame);}
function guard(){
 if(stats.frames.length<60)return;
 const sorted=[...stats.frames].sort((a,b)=>a-b),p90=sorted[Math.floor(sorted.length*.9)];
 overBudget=p90>BUDGET_MS?overBudget+1:0;
 if(overBudget>120){disabled=true;stats.fallback='frame-budget';stopAll();}
}
export function usable(){return !disabled&&!reduced()&&!lowEnd();}

/** Play one effect at a map position (squares).  Resolves with the handle, or null when this device keeps still marks. */
export async function play(name,at,{scale=1,tint=null,loop=false}={}){
 if(!EFFECTS.includes(name))throw new Error('unknown effect');
 if(!usable()){stats.fallback??=disabled?'frame-budget':reduced()?'reduced-motion':'low-end';return null;}
 await ready();const e=await effect(name);
 const h=ctx.play(e,at[0],at[1],0);if(scale!==1)h.setScale(scale,scale,scale);if(tint)h.setAllColor(...tint);
 if(!loop)running.add(h);stats.played.push(name);if(stats.played.length>60)stats.played.shift();wake();return h;
}
/** Run one plan of planFor(): a travel moves from caster to target, then its burst plays. */
export async function run(plan){
 if(!plan)return null;
 if(plan.effect!=='fireball_travel')return play(plan.effect,plan.at,{scale:plan.scale});
 const h=await play('fireball_travel',plan.from);if(!h)return null;
 const start=performance.now(),ms=plan.seconds*1000,[x0,y0]=plan.from,[x1,y1]=plan.at;
 await new Promise(done=>{const step=()=>{const t=Math.min(1,(performance.now()-start)/ms),e=t*t*(3-2*t);h.setLocation(x0+(x1-x0)*e,y0+(y1-y0)*e,0);
  if(t<1)requestAnimationFrame(step);else done();};requestAnimationFrame(step);});
 h.stopRoot();
 return play(plan.then.effect,plan.then.at,{scale:plan.then.scale});
}
function syncAuras(now){
 for(const [id,h] of auraHandles)if(!now.has(id)){h.stopRoot();auraHandles.delete(id);running.add(h);}
 for(const [id,a] of now){
  const h=auraHandles.get(id);
  if(h){h.setLocation(a.at[0],a.at[1],0);continue;}
  auraHandles.set(id,null);
  play('aura_pulse',a.at,{loop:true,scale:Math.max(1,a.size*.8),tint:AURA_TINT[a.tint]}).then(handle=>{
   if(!handle){auraHandles.delete(id);return;}
   if(auraHandles.has(id)&&auraHandles.get(id)===null)auraHandles.set(id,handle);else{handle.stopRoot();running.add(handle);}
  }).catch(()=>auraHandles.delete(id));
 }
}
export function stopAll(){for(const id of timers)clearTimeout(id);timers.clear();ctx?.stopAll();running.clear();auraHandles.clear();wake();}
export function report(){const f=[...stats.frames].sort((a,b)=>a-b);
 return {mode:stats.mode,fallback:stats.fallback,loaded:stats.loaded,played:[...stats.played],running:running.size,auras:auraHandles.size,
  p50:f.length?f[Math.floor(f.length*.5)]:null,update_ms:stats.ticks?+(stats.update_ms/stats.ticks).toFixed(2):null,draw_ms:stats.ticks?+(stats.draw_ms/stats.ticks).toFixed(2):null,p90:f.length?f[Math.floor(f.length*.9)]:null,frames:f.length};}

/** One applied state: new outcomes play once, auras follow the rows.  Returns the plans started. */
export function onState(state){
 const t=state?.table156;
 if(!t||!enabled()||!usable()){if(auraHandles.size||running.size)stopAll();return [];}
 lastMapWidth=Number(state?.map?.width)||lastMapWidth;
 const rows=new Map((t.actors||[]).map(a=>{const r=normalise(a);return [r.id,r];}));
 const plans=observe(KEY,t.log,t.actors,{}).map(c=>[c,planFor(c,rows)]).filter(([,p])=>p);
 for(const [cue,plan] of plans){const id=setTimeout(()=>{timers.delete(id);run(plan).catch(e=>console.warn('vfx ch21',e?.message||e));},cue.delay||0);timers.add(id);}
 syncAuras(auras(t.actors));
 return plans.map(([,p])=>p);
}

if(typeof window!=='undefined'&&!globalThis.__ES_VFX_CH21_TEST__){
 on('render',state=>{try{onState(state);}catch(e){console.warn('vfx ch21',e);}});
 on('clear',()=>{forget(KEY);stopAll();});
}
window.EncounterStudioVfxCh21=Object.freeze({play,run,share,draw,stopAll,enabled,usable,stats:report});
