// post-3.199-CH CH23: the grid layout editor (preview).  With the device setting "Grid layout (preview)" on, a D&D 5e full
// sheet's tool row gains "Grid layout": every block of the sheet stands on a grid for a phone (4 columns), a laptop (12)
// or paper (12), and is dragged by its title bar and resized by its edges (gridstack.js, vendor/gridstack) or, with the
// keyboard, moved with the arrow keys and resized with Shift and the arrow keys.  Each card shows the block's own text,
// sized to fit the card: Pretext (vendor/pretext) measures the text without the page, so a long spell shrinks to the
// card, and when even the smallest size is too long the card ends the text with "…" — never past its edge.
//
// "Save layout" keeps a version-2 BT21 layout file (sheet_grid_ch23_core.js) through BT21's designer
// (window.EncounterStudioSheetLayout.keep), so saving, files and the table's shelf are BT21's.  While a version-2 layout is
// in use and the preview is on, the sheet on this device stands its blocks on the same grid; the print reads the print
// grid's order and widths through BT21.  Nothing here reads, computes or changes a number: the cards show the sheet's own
// text and the layout file holds only places and sizes.
import {el} from '../review/stubs.js';
import {t} from '../review/stubs.js';
import * as G from './sheet_grid_ch23_core.js';
import * as L from './sheet_layout_bt21_core.js';
import {prepare,layout as measureLayout,prepareWithSegments,layoutWithLines} from '../vendor/pretext/layout.js';

export const PREVIEW_KEY='fc156.sheet_grid_ch23.preview';
export const SYSTEMS=Object.freeze(['dnd5e_2014','dnd5e_2024']);
export const CELL=28;           // CSS px a grid row is high in the editor
export const GAP=4;
const GRIDSTACK=new URL('../vendor/gridstack/gridstack-all.js', import.meta.url).href;
const MEASURE=Object.freeze({prepare,layout:measureLayout});
const LABEL=()=>({resources:t('Resources'),abilities:t('Abilities and skills'),defences:t('Defences'),attacks:t('Attacks'),spells:t('Spells'),features:t('Features'),inventory:t('Inventory'),notes:t('Notes and rolls')});
const TARGET=()=>({phone:t('Phone'),laptop:t('Laptop'),print:t('Print')});

for(const href of [new URL('../vendor/gridstack/gridstack.min.css', import.meta.url).href, new URL('./sheet_grid_ch23.css', import.meta.url).href]){
 if(typeof document==='undefined'||document.querySelector(`link[href="${href}"]`))continue;
 const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);
}
/** The device setting (settings156 group sheet_grid_ch23).  @param {Storage|null} [s] */
export function preview(s=(()=>{try{return globalThis.localStorage;}catch{return null;}})()){try{return JSON.parse(s?.getItem(PREVIEW_KEY)||'false')===true;}catch{return false;}}
const hook=()=>globalThis.EncounterStudioSheetLayout;
const systemOf=ctx=>ctx?.view?.sheet171?.sheets?.[ctx.id]?.system||'';

let gsLoad=null;
function gridstack(){
 if(globalThis.GridStack)return Promise.resolve(globalThis.GridStack);
 gsLoad??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=GRIDSTACK;s.onload=()=>globalThis.GridStack?ok(globalThis.GridStack):no(new Error('no gridstack'));
  s.onerror=()=>{gsLoad=null;no(new Error('no gridstack'));};document.head.append(s);});
 return gsLoad;
}

// ---- fitting text into a card ---------------------------------------------------------------------------------------------
/** Fit `text` into `body` (an element with a fixed width and height): the largest size that fits, else the smallest size
 * with the text ended by "…" at the last whole word that fits.  Returns what was done (for tests). */
export function fitInto(body,text,{max=16,min=9}={}){
 const cs=getComputedStyle(body),family=cs.fontFamily,weight=cs.fontWeight;
 const box={width:body.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),height:body.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)};
 const r=G.fitText(MEASURE,text,box,{family,weight,max,min});
 let shown=text;
 if(!r.fits){
  const font=`${weight} ${r.size}px ${family}`,lines=layoutWithLines(prepareWithSegments(text,font),box.width,r.lineHeight).lines;
  let words=lines.slice(0,Math.max(0,r.lines)).map(l=>l.text).join('').trim().split(/\s+/);
  const fits=s=>measureLayout(prepare(s,font),box.width,r.lineHeight).height<=box.height;
  shown=r.lines>0?words.join(' ')+' …':'';
  while(words.length&&!fits(shown)){words.pop();shown=words.length?words.join(' ')+' …':'';}
 }
 body.style.fontSize=r.size+'px';body.style.lineHeight=r.lineHeight+'px';
 body.textContent=shown;
 // Pretext and the page can break a line differently by a pixel; the page has the last word, never an overflow
 let corrected=0,fits=r.fits;
 if(body.scrollHeight>body.clientHeight+0.5){
  let words=shown.replace(/ …$/,'').split(/\s+/);
  while(words.length&&body.scrollHeight>body.clientHeight+0.5){words.pop();body.textContent=words.length?words.join(' ')+' …':'';corrected++;}
  shown=body.textContent;fits=false;
 }
 body.dataset.fit=fits?'all':'cut';
 return {size:r.size,lineHeight:r.lineHeight,fits,shown,box,corrected};
}

// ---- the editor ---------------------------------------------------------------------------------------------------------
const state={open:null,root:null,panel:null,grid:null,draft:null,target:'phone',dirty:false,message:'',texts:{},redraw:null};
const wide=globalThis.matchMedia?.('(min-width: 900px)');
function startDraft(){
 const cur=hook()?.layout?.();
 if(cur?.schema===G.SCHEMA)return G.fit(cur).layout;
 if(cur)return G.fromList(L.fit(cur).layout);                      // an old BT21 file: the same reading order on the grid
 return G.standard(t('My grid layout'));
}
function textsOf(root){
 const out={};
 for(const id of Object.keys(G.STANDARD)){const n=root?.querySelector(`.bl1-body>[data-block="${id}"]`);out[id]=(n?.innerText||n?.textContent||'').replace(/\s+/g,' ').trim().slice(0,6000);}
 return out;
}
function say(message){state.message=message;const s=state.panel?.querySelector('.ch23-status');if(s)s.textContent=message;}
function itemsOf(target){const v=state.draft[target];return v&&!v.same_as?v.items:null;}
function cellText(it){return t('{block}: column {x}, row {y}, {w} wide and {h} high',{block:LABEL()[it.id]||it.id,x:it.x+1,y:it.y+1,w:it.w,h:it.h});}
function card(it,readonly){
 const item=el('div',null,'grid-stack-item ch23-item');
 for(const k of ['x','y','w','h'])item.setAttribute('gs-'+k,String(it[k]));
 item.setAttribute('gs-id',it.id);item.dataset.block=it.id;
 const content=el('div',null,'grid-stack-item-content ch23-card');
 const head=el('div',LABEL()[it.id]||it.id,'ch23-handle');
 if(it.colour)head.style.borderTopColor=it.colour;
 const body=el('div',null,'ch23-body');body.dataset.text=it.id;
 content.append(head,body);item.append(content);
 if(!readonly){item.tabIndex=0;item.setAttribute('role','group');item.setAttribute('aria-roledescription',t('movable block'));item.setAttribute('aria-label',cellText(it));
  item.addEventListener('keydown',ev=>keyMove(ev,it.id));}
 return item;
}
function fitAll(){for(const body of state.panel?.querySelectorAll('.ch23-body')||[])fitInto(body,state.texts[body.dataset.text]||'');}
function fromGrid(){
 const target=state.target,old=itemsOf(target)||[],byId=Object.fromEntries(old.map(i=>[i.id,i]));
 const shown=state.grid.save(false).map(n=>({...byId[n.id],id:n.id,x:n.x,y:n.y,w:n.w,h:n.h}));
 const hidden=old.filter(i=>i.hidden);
 state.draft=G.setItems(state.draft,target,[...shown,...hidden]);state.dirty=true;
 for(const it of shown){const n=state.panel.querySelector(`.ch23-item[data-block="${it.id}"]`);n?.setAttribute('aria-label',cellText(it));}
 fitAll();
}
function keyMove(ev,id){
 const k=ev.key,dx=k==='ArrowLeft'?-1:k==='ArrowRight'?1:0,dy=k==='ArrowUp'?-1:k==='ArrowDown'?1:0;
 if(!dx&&!dy)return;
 ev.preventDefault();
 const it=itemsOf(state.target).find(i=>i.id===id);
 const cell=ev.shiftKey?{w:it.w+dx,h:it.h+dy}:{x:it.x+dx,y:it.y+dy};
 state.draft=G.place(state.draft,state.target,id,cell);state.dirty=true;
 state.grid.batchUpdate();
 for(const i of itemsOf(state.target)){const n=state.panel.querySelector(`.ch23-item[data-block="${i.id}"]`);if(n){state.grid.update(n,{x:i.x,y:i.y,w:i.w,h:i.h});n.setAttribute('aria-label',cellText(i));}}
 state.grid.batchUpdate(false);
 fitAll();
 const now=itemsOf(state.target).find(i=>i.id===id);say(cellText(now));
 state.panel.querySelector(`.ch23-item[data-block="${id}"]`)?.focus();
}
async function drawGrid(){
 const GS=await gridstack();
 const host=state.panel.querySelector('.ch23-grid-host');
 state.grid?.destroy(true);state.grid=null;host.replaceChildren();
 const follows=state.target==='print'&&!itemsOf('print');
 const target=follows?'laptop':state.target,items=itemsOf(target),cols=G.COLUMNS[target];
 const gridEl=el('div',null,'grid-stack ch23-grid');gridEl.dataset.target=state.target;gridEl.dataset.columns=String(cols);
 host.append(gridEl);
 for(const it of items)if(!it.hidden)gridEl.append(card(it,follows));
 state.grid=GS.init({column:cols,cellHeight:CELL,margin:GAP/2,float:false,animate:false,staticGrid:follows,
  draggable:{handle:'.ch23-handle'},resizable:{handles:'e,s,se'},columnOpts:{breakpoints:[]},minRow:1},gridEl);
 state.grid.on('change',()=>fromGrid());
 const hidden=items.filter(i=>i.hidden).map(i=>LABEL()[i.id]||i.id);
 const note=state.panel.querySelector('.ch23-hidden');note.textContent=hidden.length?t('Hidden here: {blocks}',{blocks:hidden.join(', ')}):'';
 requestAnimationFrame(fitAll);
}
function panel(){
 const box=el('section',null,'ch23-editor');box.dataset.layoutPanel='ch23';box.setAttribute('aria-labelledby','ch23-title');
 const h=el('h3',t('Grid layout (preview)'),'ch23-title');h.id='ch23-title';h.tabIndex=-1;box.append(h);
 box.append(el('p',t('Drag a block by its title to move it and by its edge to resize it. With the keyboard, the arrow keys move the block in focus and Shift with the arrow keys resizes it. The text in each block shrinks to fit.'),'ch23-help'));
 const set=el('fieldset',null,'ch23-targets');set.append(el('legend',t('Arrange for')));
 for(const [k,label] of Object.entries(TARGET())){
  const lab=el('label');const r=document.createElement('input');r.type='radio';r.name='ch23-target';r.value=k;r.checked=k===state.target;
  r.addEventListener('change',()=>{if(r.checked){state.target=k;syncFollow();drawGrid();say(t('Arranging for {target}.',{target:label}));}});
  lab.append(r,el('span',label));set.append(lab);
 }
 box.append(set);
 const fl=el('label',null,'ch23-follow');const c=document.createElement('input');c.type='checkbox';c.dataset.fk='ch23:follows';
 c.addEventListener('change',()=>{state.draft=G.setPrintFollows(state.draft,c.checked);state.dirty=true;drawGrid();
  say(c.checked?t('The print follows the laptop.'):t('The print has its own arrangement now, starting from the laptop’s.'));});
 fl.append(c,el('span',t('The print follows the laptop')));box.append(fl);
 box.append(el('div',null,'ch23-grid-host'),el('p',null,'ch23-hidden'));
 const status=el('p',state.message,'ch23-status');status.setAttribute('role','status');box.append(status);
 const acts=el('div',null,'ch23-actions');
 const save=el('button',t('Save layout'),'t156-primary');save.type='button';save.dataset.fk='ch23:save';save.addEventListener('click',keep);
 const close=el('button',t('Close'),'bl1-quiet-button');close.type='button';close.dataset.fk='ch23:close';close.addEventListener('click',closeEditor);
 acts.append(save,close);box.append(acts);
 return box;
}
function syncFollow(){const c=state.panel?.querySelector('[data-fk="ch23:follows"]');if(c){c.checked=!itemsOf('print');c.closest('label').hidden=state.target!=='print';}}
function keep(){
 let clean;
 try{clean=L.check(G.serialise(state.draft));}catch(e){say(t('This layout could not be kept ({where}).',{where:e.at||e.code||'?'}));return {ok:false};}
 const done=hook()?.keep?.(clean,{replace:hook()?.layout?.()?.schema===G.SCHEMA});
 if(!done?.ok){say(t('This device could not keep the layout.'));return done||{ok:false};}
 state.dirty=false;say(t('Saved. This device uses the grid layout now.'));applyLive();
 return done;
}
export async function openEditor(now){
 const ctx=now();if(!SYSTEMS.includes(systemOf(ctx)))return false;
 state.open=ctx.id;state.root=ctx.root;state.redraw=ctx.redraw;state.target=wide?.matches?'laptop':'phone';
 state.draft=startDraft();state.dirty=false;state.message='';state.texts=textsOf(ctx.root);
 state.panel?.remove();state.panel=panel();
 ctx.root.insertBefore(state.panel,ctx.root.querySelector('.bl1-body'));
 syncFollow();await drawGrid();
 state.root.querySelector('[data-fk="ch23:grid"]')?.setAttribute('aria-expanded','true');
 state.panel.querySelector('#ch23-title')?.focus();
 return true;
}
export function closeEditor(){
 state.grid?.destroy(true);state.grid=null;state.panel?.remove();state.panel=null;state.open=null;
 const b=state.root?.querySelector('[data-fk="ch23:grid"]');b?.setAttribute('aria-expanded','false');b?.focus();
}

// ---- the sheet on this device: a version-2 layout stands its blocks on the grid ------------------------------------------
export function applyLive(doc=document){
 const h=hook();let arr=null;
 try{arr=preview()&&h?.arrangement?h.arrangement(h.target()):null;}catch{arr=null;}
 for(const body of doc.querySelectorAll('.bl1-body')){
  if(!arr?.grid){if(body.classList.contains('ch23-live')){body.classList.remove('ch23-live');for(const n of body.children){n.style.gridColumn='';n.style.gridRow='';}}continue;}
  body.classList.add('ch23-live');body.style.setProperty('--ch23-cols',String(arr.columns));
  let row=1;const kids=[...body.children];
  for(const n of kids){const id=n.dataset.block;if(id&&arr.blocks[id])break;n.style.gridColumn='1 / -1';n.style.gridRow=String(row++);}
  for(const n of kids){
   const b=arr.blocks[n.dataset.block];if(!b?.grid)continue;
   n.style.gridColumn=`${b.grid.x+1} / span ${b.grid.w}`;n.style.gridRow=`${row+b.grid.y} / span ${b.grid.h}`;
  }
 }
}
let pending=false;
const observer=typeof MutationObserver==='function'?new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;applyLive();});}):null;
if(typeof document!=='undefined'&&document.body)observer?.observe(document.body,{childList:true,subtree:true});

// ---- wiring --------------------------------------------------------------------------------------------------------------
function tool(now){
 const ctx=now();
 if(!preview()||!SYSTEMS.includes(systemOf(ctx))||ctx.readonly)return null;
 if(state.open&&state.open===ctx.id&&ctx.root&&ctx.root!==state.root&&state.panel){state.root=ctx.root;ctx.root.insertBefore(state.panel,ctx.root.querySelector('.bl1-body'));}
 const b=el('button',t('Grid layout'),'bl1-quiet-button');b.type='button';b.dataset.fk='ch23:grid';
 b.title=t('Drag and resize the blocks of this sheet on a grid (preview)');b.setAttribute('aria-expanded',String(!!state.open));
 b.addEventListener('click',()=>{if(state.open)closeEditor();else openEditor(now);});
 return b;
}
const list=Array.isArray(globalThis.EncounterStudioSheetTools)?globalThis.EncounterStudioSheetTools:(globalThis.EncounterStudioSheetTools=[]);
if(!list.some(f=>f.ch23))list.push(Object.assign(tool,{ch23:true}));
globalThis.EncounterStudioSheetGridCh23=Object.freeze({openEditor,closeEditor,applyLive,fitInto,preview,
 /** For tests: the draft being edited and the grid. */ draft:()=>state.draft,grid:()=>state.grid,target:()=>state.target,keep});
