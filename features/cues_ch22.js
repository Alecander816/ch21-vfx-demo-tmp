// post-3.199-CH CH22: a small animated "Your turn" banner on the player's phone, behind a device setting
// (off by default).  A gold pill breathes for a few seconds when this seat's turn comes (the table's own
// 'fc156:table-event' {kind:'turn'} signal) and is anchored to the play surface (#map), not the viewport, so
// it sits on the map even when the phone is a framed mock on a review page.  The table already announces the
// turn, so the cue is hidden from screen readers.  First-run drag and dice-tray hints were dropped: the tray
// is already labelled, and the drag hint was too obvious for the layout.
// The art is studio/web/art/cues_ch22/turn_banner.lottie (dotLottie, written by devtools.cues_build_ch22) with a
// still SVG beside it.  The player page runs no WebAssembly, so this file opens the .lottie zip itself and plays
// it with lottie-web's light SVG player (vendor/lottie-web).  With the system's reduce-motion setting (or the
// app's own switch) the still is shown instead and nothing moves.  The words come from the locale, never from
// the art.  Nothing here changes the table.
import {el} from '../core/el.js';
import {on} from './live_hooks3127.js';
import {t} from './t158.js';

export const ENABLED_KEY='fc156.cues_ch22.enabled';
// Resolve from this module so a review page on GitHub Project Pages (a subdirectory) still finds the art,
// CSS and lottie player.  Root-absolute /art and /features URLs 404 there and the still banner vanishes.
const BASE=new URL('../', import.meta.url);
export const ART=new URL('art/cues_ch22/', BASE).href;
export const PLAYER=new URL('vendor/lottie-web/lottie_light.min.js', BASE).href;
export const CSS=new URL('features/cues_ch22.css', BASE).href;
export const CUES=Object.freeze(['turn_banner']);
export const TURN_MS=4000;

const store=()=>{try{return globalThis.localStorage;}catch{return null;}};
/** The device setting (settings156 group cues_ch22).  @param {Storage|null} [s] */
export function enabled(s=store()){try{return JSON.parse(s?.getItem(ENABLED_KEY)||'false')===true;}catch{return false;}}
export const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reducedMotion==='true';
function visible(node){if(!node||!node.isConnected)return false;const r=node.getBoundingClientRect();return r.width>0&&r.height>0;}
/** The map / play surface the turn banner is anchored to (not the viewport). */
export function playSurface(){
 const map=document.getElementById('map');
 if(visible(map))return map;
 for(const sel of ['[data-play-surface]','[data-effects158-map]','#viewport']){
  const n=document.querySelector(sel);
  if(visible(n))return n;
 }
 return map||document.querySelector('[data-play-surface],[data-effects158-map],#viewport')||null;
}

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
(()=>{if(typeof document==='undefined')return;
 if([...document.querySelectorAll('link[rel="stylesheet"]')].some(l=>l.href===CSS||(l.getAttribute('href')||'').endsWith('features/cues_ch22.css')))return;
 const link=document.createElement('link');link.rel='stylesheet';link.href=CSS;document.head.append(link);})();
const live=new Map();   // cue -> {node, anim, anchor}
function still(cue){const img=el('img',null,'ch22-art');img.src=ART+cue+'.svg';img.alt='';img.setAttribute('aria-hidden','true');return img;}
function place(node,anchor){
 if(!anchor||!node)return;
 const r=anchor.getBoundingClientRect(),w=node.offsetWidth,h=node.offsetHeight;
 // top-centre of the play surface, clamped inside it (viewport-fixed coordinates from the surface's box)
 const left=r.left+r.width/2-w/2, top=r.top+8;
 node.style.left=Math.max(r.left+4,Math.min(r.right-w-4,left))+'px';
 node.style.top=Math.max(r.top+4,Math.min(Math.max(r.top+4,r.bottom-h-4),top))+'px';
}
let placeHook=null;
function trackPlace(){
 if(placeHook)return;
 placeHook=()=>{for(const x of live.values())place(x.node,x.anchor);};
 addEventListener('scroll',placeHook,true);
 addEventListener('resize',placeHook);
}
/** Show one cue; resolves with {mode: 'animated'|'still', node}.  `text` is already translated.
 *  The turn banner defaults to the play surface when no anchor is given. */
export async function show(cue,{text='',anchor=null,dismiss=null,loop=true}={}){
 if(!CUES.includes(cue))throw new Error('unknown cue');
 hide(cue);
 const node=el('div',null,'ch22-cue');node.classList.add('ch22-'+cue);node.dataset.cue=cue;node.style.position='fixed';node.style.zIndex='60';
 const art=el('div',null,'ch22-art-box');node.append(art);
 if(text)node.append(el('span',text,'ch22-text'));
 if(cue==='turn_banner')node.setAttribute('aria-hidden','true');
 else{node.setAttribute('role','note');if(dismiss){const b=el('button',t('Got it'),'ch22-dismiss');b.type='button';b.addEventListener('click',dismiss);node.append(b);}}
 document.body.append(node);
 const at=anchor||(cue==='turn_banner'?playSurface():null);
 const entry={node,anim:null,anchor:at};live.set(cue,entry);
 let mode='still';
 if(!reduced()){
  try{
   const [lottie,data]=await Promise.all([lottiePlayer(),animationOf(cue)]);
   if(live.get(cue)!==entry)return {mode:'gone',node};
   entry.anim=lottie.loadAnimation({container:art,renderer:'svg',loop,autoplay:true,animationData:data,rendererSettings:{progressiveLoad:false}});
   mode='animated';
  }catch(e){console.warn('cue ch22',cue,e?.message||e);}
 }
 if(mode==='still'){
  const img=still(cue);art.append(img);
  if(!img.complete)img.addEventListener('load',()=>place(node,at),{once:true});
 }
 node.dataset.mode=mode;
 place(node,at);
 if(at)trackPlace();
 return {mode,node};
}
export function hide(cue){const x=live.get(cue);if(!x)return false;live.delete(cue);try{x.anim?.destroy();}catch{/* already gone */}x.node.remove();return true;}
export function active(){return [...live.keys()];}

// ---- when the banner shows ----------------------------------------------------------------------------------------------
let turnTimer=null;
export function turn(){
 if(!enabled())return null;
 clearTimeout(turnTimer);
 const shown=show('turn_banner',{text:t('Your turn'),loop:true,anchor:playSurface()});
 turnTimer=setTimeout(()=>hide('turn_banner'),TURN_MS);
 return shown;
}
/** Kept as a no-op: first-run drag and dice-tray hints were removed. */
export function hints(s=store()){return [];}

if(typeof window!=='undefined'&&!globalThis.__ES_CUES_CH22_TEST__){
 window.addEventListener('fc156:table-event',e=>{if(e.detail?.kind==='turn')turn();});
 on('render',()=>{try{hints();}catch(e){console.warn('cue ch22 hints',e);}});
 on('clear',()=>{for(const c of active())hide(c);});
}
window.EncounterStudioCuesCh22=Object.freeze({show,hide,turn,hints,enabled,playSurface});
