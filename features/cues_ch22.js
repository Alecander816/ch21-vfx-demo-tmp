// post-3.199-CH CH22: three small animated cues on the player's phone, behind a device setting (off by default).
//  - "Your turn": a gold pill that breathes for a few seconds when this seat's turn comes (the table's own
//    'fc156:table-event' {kind:'turn'} signal).  The table already announces the turn, so the cue is hidden from screen readers.
//  - "Drag your token": once per device, a fingertip carries a token across the map until the player touches the map or
//    taps "Got it".
//  - "Roll here": once per device, a die hops above the dice tray until the player opens it or taps "Got it".
// The art is studio/web/art/cues_ch22/<cue>.lottie (dotLottie, written by devtools.cues_build_ch22) with a still SVG
// beside it.  The player page runs no WebAssembly, so this file opens the .lottie zip itself and plays it with lottie-web's
// light SVG player (vendor/lottie-web).  With the system's reduce-motion setting (or the app's own switch) the still is
// shown instead and nothing moves.  The words come from the locale, never from the art.  Nothing here changes the table.
import {el} from '../review/stubs.js';
import {on} from '../review/stubs.js';
import {t} from '../review/stubs.js';

export const ENABLED_KEY='fc156.cues_ch22.enabled';
export const SEEN_KEY='fc156.cues_ch22.seen';
export const ART=new URL('../art/cues_ch22/', import.meta.url).href;
export const PLAYER=new URL('../vendor/lottie-web/lottie_light.min.js', import.meta.url).href;
export const CUES=Object.freeze(['turn_banner','drag_hint','dice_hint']);
export const TURN_MS=4000;
// Where the dice tray stands on the player page (first visible one wins); the map is #map.
export const DICE_TARGETS=Object.freeze(['[data-dice-tray]','#by18-tray','.dice3111','button[aria-label^="Roll"]']);

const store=()=>{try{return globalThis.localStorage;}catch{return null;}};
/** The device setting (settings156 group cues_ch22).  @param {Storage|null} [s] */
export function enabled(s=store()){try{return JSON.parse(s?.getItem(ENABLED_KEY)||'false')===true;}catch{return false;}}
/** @param {Storage|null} [s] @returns {Record<string, boolean>} */
export function seen(s=store()){try{const v=JSON.parse(s?.getItem(SEEN_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}}
function markSeen(cue,s=store()){const v=seen(s);v[cue]=true;try{s?.setItem(SEEN_KEY,JSON.stringify(v));}catch{/* private mode: shows again next time */}}
export const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reducedMotion==='true';

// ---- dotLottie: a zip with manifest.json and animations/<id>.json (stored or deflated) ------------------------------------
async function inflate(bytes){
 if(typeof DecompressionStream!=='function')throw new Error('no-deflate');
 const out=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
 return new Uint8Array(await new Response(out).arrayBuffer());
}
/** The files of a zip by name (central directory; methods 0 and 8 only).  @param {ArrayBuffer} buf */
export async function unzip(buf){
 const v=new DataView(buf),u8=new Uint8Array(buf);let end=-1;
 for(let i=u8.length-22;i>=Math.max(0,u8.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){end=i;break;}
 if(end<0)throw new Error('not-zip');
 const count=v.getUint16(end+10,true);let at=v.getUint32(end+16,true);const files={};
 for(let n=0;n<count;n++){
  if(v.getUint32(at,true)!==0x02014b50)throw new Error('bad-zip');
  const method=v.getUint16(at+10,true),size=v.getUint32(at+20,true),nameLen=v.getUint16(at+28,true),extra=v.getUint16(at+30,true),
   comment=v.getUint16(at+32,true),local=v.getUint32(at+42,true);
  const name=new TextDecoder().decode(u8.subarray(at+46,at+46+nameLen));
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true),raw=u8.subarray(start,start+size);
  if(method!==0&&method!==8)throw new Error('bad-method');
  files[name]=method===0?raw.slice():await inflate(raw);
  at+=46+nameLen+extra+comment;
 }
 return files;
}
/** The first animation of a .lottie file.  @param {ArrayBuffer} buf */
export async function readDotLottie(buf){
 const files=await unzip(buf),dec=new TextDecoder();
 const manifest=JSON.parse(dec.decode(files['manifest.json']));
 const id=manifest?.animations?.[0]?.id;
 if(typeof id!=='string'||!/^[a-z_]{1,32}$/.test(id)||!files[`animations/${id}.json`])throw new Error('bad-manifest');
 return JSON.parse(dec.decode(files[`animations/${id}.json`]));
}
let playerLoad=null;
function lottiePlayer(){
 if(globalThis.lottie)return Promise.resolve(globalThis.lottie);
 playerLoad??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=PLAYER;s.onload=()=>globalThis.lottie?ok(globalThis.lottie):no(new Error('no-player'));
  s.onerror=()=>{playerLoad=null;no(new Error('no-player'));};document.head.append(s);});
 return playerLoad;
}
const cache=new Map();
function animationOf(cue){
 if(!cache.has(cue))cache.set(cue,fetch(ART+cue+'.lottie').then(r=>{if(!r.ok)throw new Error('no-art');return r.arrayBuffer();}).then(readDotLottie)
  .catch(e=>{cache.delete(cue);throw e;}));
 return cache.get(cue);
}

// ---- showing a cue ------------------------------------------------------------------------------------------------------
(()=>{if(typeof document==='undefined'||document.querySelector('link[data-ch22-css]'))return;
 const link=document.createElement('link');link.rel='stylesheet';link.dataset.ch22Css='1';link.href=new URL('./cues_ch22.css', import.meta.url).href;document.head.append(link);})();
const live=new Map();   // cue -> {node, anim, done()}
function still(cue){const img=el('img',null,'ch22-art');img.src=ART+cue+'.svg';img.alt='';img.setAttribute('aria-hidden','true');return img;}
function place(node,anchor){
 if(!anchor)return;
 const r=anchor.getBoundingClientRect(),vw=globalThis.innerWidth||360;
 node.style.left=Math.max(8,Math.min(vw-node.offsetWidth-8,r.left+r.width/2-node.offsetWidth/2))+'px';
 // a large anchor (the map) gets the hint in its middle; a small one (the dice tray) gets it just above
 const top=r.height>(globalThis.innerHeight||640)/2?r.top+r.height/2-node.offsetHeight/2:r.top-node.offsetHeight-8;
 node.style.top=Math.max(8,top)+'px';
}
/** Show one cue; resolves with {mode: 'animated'|'still', node}.  `text` is already translated. */
export async function show(cue,{text='',anchor=null,dismiss=null,loop=true}={}){
 if(!CUES.includes(cue))throw new Error('unknown cue');
 hide(cue);
 const node=el('div',null,'ch22-cue');node.classList.add('ch22-'+cue);node.dataset.cue=cue;
 const art=el('div',null,'ch22-art-box');node.append(art);
 if(text)node.append(el('span',text,'ch22-text'));
 if(cue==='turn_banner')node.setAttribute('aria-hidden','true');
 else{node.setAttribute('role','note');if(dismiss){const b=el('button',t('Got it'),'ch22-dismiss');b.type='button';b.addEventListener('click',dismiss);node.append(b);}}
 document.body.append(node);
 const entry={node,anim:null};live.set(cue,entry);
 let mode='still';
 if(!reduced()){
  try{
   const [lottie,data]=await Promise.all([lottiePlayer(),animationOf(cue)]);
   if(live.get(cue)!==entry)return {mode:'gone',node};
   entry.anim=lottie.loadAnimation({container:art,renderer:'svg',loop,autoplay:true,animationData:data,rendererSettings:{progressiveLoad:false}});
   mode='animated';
  }catch(e){console.warn('cue ch22',cue,e?.message||e);}
 }
 if(mode==='still')art.append(still(cue));
 node.dataset.mode=mode;
 place(node,anchor);
 return {mode,node};
}
export function hide(cue){const x=live.get(cue);if(!x)return false;live.delete(cue);try{x.anim?.destroy();}catch{/* already gone */}x.node.remove();return true;}
export function active(){return [...live.keys()];}

// ---- when each cue shows ------------------------------------------------------------------------------------------------
let turnTimer=null;
export function turn(){
 if(!enabled())return null;
 clearTimeout(turnTimer);
 const shown=show('turn_banner',{text:t('Your turn'),loop:true});
 turnTimer=setTimeout(()=>hide('turn_banner'),TURN_MS);
 return shown;
}
function visible(node){if(!node||!node.isConnected)return false;const r=node.getBoundingClientRect();return r.width>0&&r.height>0;}
export function diceTarget(){for(const sel of DICE_TARGETS){for(const n of document.querySelectorAll(sel))if(visible(n))return n;}return null;}
function once(cue,anchor,text,s=store()){
 if(live.has(cue)||seen(s)[cue])return null;
 const done=()=>{markSeen(cue,s);hide(cue);anchor.removeEventListener('pointerdown',done);anchor.removeEventListener('click',done);};
 anchor.addEventListener('pointerdown',done,{once:true});anchor.addEventListener('click',done,{once:true});
 return show(cue,{text,anchor,dismiss:done});
}
/** Look for the map and the dice tray and show the first-run hints that are due.  Returns the cues started. */
export function hints(s=store()){
 if(!enabled(s))return [];
 const started=[];
 const map=document.getElementById('map');
 if(visible(map)&&once('drag_hint',map,t('Drag your token to move'),s))started.push('drag_hint');
 else{const dice=diceTarget();if(dice&&once('dice_hint',dice,t('Roll your dice here'),s))started.push('dice_hint');}
 return started;
}

if(typeof window!=='undefined'&&!globalThis.__ES_CUES_CH22_TEST__){
 window.addEventListener('fc156:table-event',e=>{if(e.detail?.kind==='turn')turn();});
 on('render',()=>{try{hints();}catch(e){console.warn('cue ch22 hints',e);}});
 on('clear',()=>{for(const c of active())hide(c);});
}
window.EncounterStudioCuesCh22=Object.freeze({show,hide,turn,hints,enabled});
