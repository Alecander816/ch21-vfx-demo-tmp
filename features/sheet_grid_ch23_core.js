// post-3.199-CH CH23: the sheet layout file, version 2 — every block of the full sheet has a place and a size on a grid,
// with its own arrangement for a phone (4 columns), a laptop (12) and paper (12).  No page and no storage here: the editor
// is sheet_grid_ch23.js; the same rules in Python are studio/sheet_grid_ch23.py, and studio/test_sheet_grid_ch23.py runs
// both on the cases in studio/sheet_grid_ch23_cases.json.
//
// A version-2 file is BT21's file (sheet_layout_bt21_core.js) with `blocks` lists replaced by grids:
//   {"schema": "encounterstudio-sheet-layout/2", "name": "...",
//    "phone":  {"columns": 4,  "items": [{"id": "spells", "x": 0, "y": 9, "w": 4, "h": 8, "folded"?: true, "hidden"?: true, "colour"?: "#rrggbb"}]},
//    "laptop": {"columns": 12, "items": [...]},
//    "print":  {"same_as": "laptop"} | {"columns": 12, "items": [...]}}   (paper never folds)
// x, y, w and h are whole grid cells; a block stays inside its columns, and two shown blocks never overlap.  BT21's
// version-1 file still opens unchanged (BT21 reads it); `fromList` turns one into version 2 with the same reading order
// when the person first edits on the grid.  The strict check of a file from another table refuses with the codes BT21's
// page already words, plus grid codes (bad_columns, bad_cell, outside, overlap).
//
// A layout only places blocks: it holds no value, and nothing here reads or changes a number on the sheet.
// The block ids, the name rule and the colour rule are BT21's: sheet_layout_bt21_core.js hands its own helpers to `check`.

export const SCHEMA='encounterstudio-sheet-layout/2';
export const V1='encounterstudio-sheet-layout/1';
export const TARGETS=Object.freeze(['phone','laptop','print']);
export const COLUMNS=Object.freeze({phone:4,laptop:12,print:12});
export const MAX_Y=400;
export const MAX_H=48;
export const MAX_ITEMS=32;
/** The standard height (grid rows) of each block, and its BT21 width where there are two columns. */
export const STANDARD=Object.freeze({resources:{h:3,size:'full'},abilities:{h:6,size:'half'},defences:{h:4,size:'half'},attacks:{h:5,size:'half'},
 spells:{h:8,size:'half'},features:{h:6,size:'half'},inventory:{h:5,size:'half'},notes:{h:4,size:'half'}});
const ORDER=Object.keys(STANDARD);
const ID=/^[a-z][a-z0-9_]{0,31}$/;
const TOP_KEYS=['schema','name','phone','laptop','print'];
const SCREEN_KEYS=['id','x','y','w','h','folded','hidden','colour'];
const PRINT_KEYS=['id','x','y','w','h','hidden','colour'];

/** A refusal with a code (the page words it) and where. */
export class GridError extends Error{constructor(code,at=''){super(at?`${code}: ${at}`:code);this.code=code;this.at=at;}}
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const int=v=>typeof v==='number'&&Number.isInteger(v);
function keysOnly(o,allowed,at){for(const k of Object.keys(o))if(!allowed.includes(k))throw new GridError('unknown_key',at?`${at}.${k}`:k);}
/** Shown items that share a cell: [[a, b], ...] (hidden items keep their place but take no room). */
export function overlaps(items){
 const out=[],shown=items.filter(i=>!i.hidden);
 for(let a=0;a<shown.length;a++)for(let b=a+1;b<shown.length;b++){
  const p=shown[a],q=shown[b];
  if(p.x<q.x+q.w&&q.x<p.x+p.w&&p.y<q.y+q.h&&q.y<p.y+p.h)out.push([p.id,q.id]);
 }
 return out;
}
function checkItems(v,target,H){
 if(v.columns!==COLUMNS[target])throw new GridError('bad_columns',target);
 if(!Array.isArray(v.items))throw new GridError('bad_blocks',target);
 if(v.items.length>MAX_ITEMS)throw new GridError('too_many_blocks',target);
 const seen=new Set(),out=[];
 v.items.forEach((b,i)=>{
  const at=`${target}.items[${i}]`;
  if(!plain(b))throw new GridError('bad_block',at);
  keysOnly(b,target==='print'?PRINT_KEYS:SCREEN_KEYS,at);
  if(typeof b.id!=='string'||!ID.test(b.id))throw new GridError('bad_id',at);
  if(seen.has(b.id))throw new GridError('duplicate_id',`${target}.${b.id}`);
  seen.add(b.id);
  for(const k of ['x','y','w','h'])if(!int(b[k]))throw new GridError('bad_cell',`${at}.${k}`);
  if(b.x<0||b.w<1||b.y<0||b.y>MAX_Y||b.h<1||b.h>MAX_H)throw new GridError('bad_cell',at);
  if(b.x+b.w>v.columns)throw new GridError('outside',at);
  if(own(b,'folded')&&typeof b.folded!=='boolean')throw new GridError('bad_folded',at);
  if(own(b,'hidden')&&typeof b.hidden!=='boolean')throw new GridError('bad_hidden',at);
  const kept={id:b.id,x:b.x,y:b.y,w:b.w,h:b.h};
  if(b.folded===true)kept.folded=true;if(b.hidden===true)kept.hidden=true;
  if(own(b,'colour'))kept.colour=H.colour(b.colour,at);
  out.push(kept);
 });
 const clash=overlaps(out);
 if(clash.length)throw new GridError('overlap',`${target}.${clash[0].join('+')}`);
 return out;
}
function checkTarget(v,target,H){
 if(!plain(v))throw new GridError('bad_target',target);
 if(target==='print'&&own(v,'same_as')){keysOnly(v,['same_as'],target);if(v.same_as!=='laptop')throw new GridError('bad_same_as',target);return {same_as:'laptop'};}
 keysOnly(v,['columns','items'],target);
 return {columns:v.columns,items:checkItems(v,target,H)};
}
const PLAIN_HELPERS={name(n){if(typeof n!=='string'||!n.trim()||[...n.trim()].length>60)throw new GridError('bad_name');return n.trim();},
 colour(c,at){const s=typeof c==='string'?c.trim().toLowerCase():'';const x=s.startsWith('#')?s:'#'+s;if(!/^#[0-9a-f]{6}$/.test(x))throw new GridError('bad_colour',at);return x;}};
/** Check a parsed version-2 layout strictly; `H` is BT21's {name, colour} so both versions follow one rule.  Throws GridError. */
export function check(value,H=PLAIN_HELPERS){
 if(!plain(value))throw new GridError('not_layout');
 if(value.schema!==SCHEMA)throw new GridError('wrong_schema');
 keysOnly(value,TOP_KEYS,'');
 const out={schema:SCHEMA,name:H.name(value.name)};
 for(const target of TARGETS)if(own(value,target))out[target]=checkTarget(value[target],target,H);
 if(!out.phone&&!out.laptop&&!out.print)throw new GridError('empty');
 return out;
}

// ---- placing ----------------------------------------------------------------------------------------------------------
const byReading=(a,b)=>a.y-b.y||a.x-b.x;
/** Lift every shown block as high as it goes without overlapping one above it (reading order kept; x and size kept). */
export function pack(items){
 const placed=[],out=[];
 for(const it of [...items].sort(byReading)){
  const b={...it};
  if(!b.hidden){
   let y=0;for(const p of placed)if(p.x<b.x+b.w&&b.x<p.x+p.w)y=Math.max(y,p.y+p.h);
   b.y=Math.min(y,MAX_Y);placed.push(b);
  }
  out.push(b);
 }
 return out.sort(byReading);
}
function defaultW(id,target){const c=COLUMNS[target];return target==='phone'||STANDARD[id]?.size==='full'?c:c/2;}
/** A BT21 list (one target's blocks, in order, with sizes) laid out on the grid in the same reading order: two columns
 * where BT21 has two ("half" fills the left, then the right; "full" starts a new row), one on a phone. */
export function listToItems(blocks,target){
 const cols=COLUMNS[target],out=[];let rowY=0,rowH=0,x=0;
 for(const b of blocks){
  const h=STANDARD[b.id]?.h||4,size=target==='phone'?'full':(b.size||STANDARD[b.id]?.size||'half'),w=size==='full'?cols:cols/2;
  if(x+w>cols||(size==='full'&&x>0)){rowY+=rowH;rowH=0;x=0;}
  const item={id:b.id,x,y:rowY,w,h};
  if(b.folded&&target!=='print')item.folded=true;if(b.hidden)item.hidden=true;if(b.colour)item.colour=b.colour;
  out.push(item);x+=w;rowH=Math.max(rowH,h);if(x>=cols){rowY+=rowH;rowH=0;x=0;}
 }
 return out;
}
/** A version-1 layout (already checked and fitted by BT21) as version 2, keeping each target's reading order. */
export function fromList(v1){
 const out={schema:SCHEMA,name:v1.name};
 for(const target of TARGETS){
  const v=v1[target];
  if(target==='print'&&(!v||v.same_as)){out.print={same_as:'laptop'};continue;}
  const blocks=v?.blocks||ORDER.map(id=>({id}));
  out[target]={columns:COLUMNS[target],items:listToItems(blocks,target)};
 }
 return out;
}
/** The standard sheet on the grid. */
export function standard(name){return fromList({schema:V1,name,phone:{blocks:ORDER.map(id=>({id}))},laptop:{blocks:ORDER.map(id=>({id}))},print:{same_as:'laptop'}});}

/** A layout fitted to the blocks this sheet has: unknown ids skipped, missing ones added under the others. */
export function fit(layout,known=ORDER){
 const out={schema:SCHEMA,name:layout.name},notes=[];
 for(const target of TARGETS){
  const v=layout[target];
  if(target==='print'&&(!v||v.same_as)){out.print={same_as:'laptop'};continue;}
  if(!v){out[target]={columns:COLUMNS[target],items:listToItems(ORDER.filter(id=>known.includes(id)).map(id=>({id})),target)};continue;}
  const items=[];
  for(const it of v.items){if(known.includes(it.id))items.push({...it});else note(notes,{code:'skipped',id:it.id,target});}
  let bottom=Math.max(0,...items.filter(i=>!i.hidden).map(i=>i.y+i.h));
  for(const id of ORDER.filter(id=>known.includes(id))){
   if(items.some(i=>i.id===id))continue;
   const w=defaultW(id,target),h=STANDARD[id]?.h||4;
   items.push({id,x:0,y:Math.min(bottom,MAX_Y),w,h});bottom+=h;note(notes,{code:'added',id,target});
  }
  out[target]={columns:COLUMNS[target],items:items.sort(byReading)};
 }
 return {layout:out,notes};
}
function note(list,n){if(!list.some(x=>x.code===n.code&&x.id===n.id))list.push(n);}

/** What one target shows, in BT21's shape ({target, order, blocks}) plus each block's `grid` cell and the column count. */
export function arrangement(layout,target){
 const t=target==='print'&&(!layout.print||layout.print.same_as)?'laptop':target;
 const v=layout[t]||{columns:COLUMNS[t],items:listToItems(ORDER.map(id=>({id})),t)};
 const items=[...v.items].sort(byReading),cols=v.columns,blocks={};
 for(const it of items){
  const view={size:t==='phone'||it.w*2>cols?'full':'half',folded:target==='print'?false:!!it.folded,hidden:!!it.hidden,
   grid:{x:it.x,y:it.y,w:it.w,h:it.h}};
  if(it.colour)view.colour=it.colour;
  blocks[it.id]=view;
 }
 return {target,order:items.map(i=>i.id),blocks,columns:cols,grid:true};
}

/** The file a table shares: only its own keys, in a stable order. */
export function serialise(layout){
 const out={schema:SCHEMA,name:layout.name};
 for(const target of TARGETS){
  const v=layout[target];if(!v)continue;
  if(target==='print'&&v.same_as){out.print={same_as:'laptop'};continue;}
  out[target]={columns:v.columns,items:[...v.items].sort(byReading).map(b=>{const x={id:b.id,x:b.x,y:b.y,w:b.w,h:b.h};
   if(target!=='print'&&b.folded)x.folded=true;if(b.hidden)x.hidden=true;if(b.colour)x.colour=b.colour;return x;})};
 }
 return JSON.stringify(out,null,1)+'\n';
}

// ---- edits (the editor's drags and resizes, and BT21's buttons on a version-2 file); each returns a new layout -----------
const copy=l=>JSON.parse(JSON.stringify(l));
function ownItems(out,target){
 if(target==='print'&&(!out.print||out.print.same_as))out.print={columns:COLUMNS.print,items:out.laptop.items.map(({folded,...b})=>({...b}))};
 return out[target].items;
}
/** Put one block at a cell with a size (a drag or a resize); the others make room by moving down, then all lift up. */
export function place(layout,target,id,cell){
 const out=copy(layout),items=ownItems(out,target),cols=COLUMNS[target],b=items.find(x=>x.id===id);
 if(!b)return out;
 const w=Math.max(1,Math.min(cols,cell.w??b.w)),h=Math.max(1,Math.min(MAX_H,cell.h??b.h));
 const x=Math.max(0,Math.min(cols-w,cell.x??b.x)),y=Math.max(0,Math.min(MAX_Y,cell.y??b.y));
 Object.assign(b,{x,y,w,h});
 out[target].items=pack(resolve(items,id));
 return out;
}
/** Replace one target's items with what the grid shows (the editor's save); checked by `check` before it is kept. */
export function setItems(layout,target,items){
 const out=copy(layout);ownItems(out,target);
 out[target]={columns:COLUMNS[target],items:items.map(i=>({...i}))};
 return out;
}
/** BT21's "Move up" / "Move down" on a version-2 file: the block trades places with its neighbour in reading order and
 * the blocks stand row by row in the new order, each keeping its size. */
export function move(layout,target,id,step){
 const out=copy(layout),items=ownItems(out,target).sort(byReading),shown=items.filter(i=>!i.hidden),at=shown.findIndex(b=>b.id===id),to=at+step;
 if(at<0||to<0||to>=shown.length)return out;
 [shown[at],shown[to]]=[shown[to],shown[at]];
 flow(shown,COLUMNS[target]);
 out[target].items=items.sort(byReading);
 return out;
}
/** The block just moved (`first`) keeps its cell; every other shown block, in reading order, keeps its cell or moves down
 * just below what it would cover.  Hidden blocks keep their cells. */
function resolve(items,first){
 const mover=items.find(i=>i.id===first),placed=mover&&!mover.hidden?[mover]:[];
 for(const b of items.filter(i=>i!==mover&&!i.hidden).sort(byReading)){
  for(let guard=0;guard<MAX_Y;guard++){
   const hit=placed.filter(p=>p.x<b.x+b.w&&b.x<p.x+p.w&&p.y<b.y+b.h&&b.y<p.y+p.h);
   if(!hit.length)break;
   b.y=Math.max(...hit.map(p=>p.y+p.h));
  }
  placed.push(b);
 }
 return items;
}
/** Blocks in a given order laid row by row (each keeps its width and height), as BT21's list would stand. */
function flow(items,cols){
 let rowY=0,rowH=0,x=0;
 for(const b of items){
  if(b.hidden)continue;
  if(x+b.w>cols){rowY+=rowH;rowH=0;x=0;}
  b.x=x;b.y=rowY;x+=b.w;rowH=Math.max(rowH,b.h);
  if(x>=cols){rowY+=rowH;rowH=0;x=0;}
 }
 return items;
}
/** BT21's width choice on a version-2 file: "full" spans the columns, "half" takes half. */
export function setSize(layout,target,id,size){
 if(target==='phone'||!['full','half'].includes(size))return copy(layout);
 const cols=COLUMNS[target];
 return place(layout,target,id,{w:size==='full'?cols:cols/2,x:size==='full'?0:undefined});
}
export function setFolded(layout,target,id,folded){
 if(target==='print')return copy(layout);
 const out=copy(layout),b=ownItems(out,target).find(x=>x.id===id);if(b){if(folded)b.folded=true;else delete b.folded;}return out;
}
export function setHidden(layout,target,id,hidden){
 const out=copy(layout),b=ownItems(out,target).find(x=>x.id===id);if(b){if(hidden)b.hidden=true;else delete b.hidden;}
 if(!hidden)out[target].items=pack(resolve(out[target].items,id));
 return out;
}
export function setPrintFollows(layout,follows){
 const out=copy(layout);
 if(follows)out.print={same_as:'laptop'};else ownItems(out,'print');
 return out;
}

// ---- auto-fit text (Pretext measures without the page; the caller hands in prepare and layout) ---------------------------
/** The largest whole font size from `max` down to `min` at which `text` fits `box` ({width, height} in CSS pixels).
 * When even `min` does not fit, `lines` says how many lines fit and `fits` is false (the card ends the text there).
 * `measure` is {prepare(text, font), layout(prepared, width, lineHeight)} from vendor/pretext. */
export function fitText(measure,text,box,{family='system-ui, sans-serif',weight='400',max=16,min=9,lineHeight=1.3}={}){
 const width=Math.max(1,Math.floor(box.width)),height=Math.max(0,Math.floor(box.height));
 let lo=min,hi=max,best=null;
 const at=size=>{const lh=Math.ceil(size*lineHeight);const r=measure.layout(measure.prepare(text,`${weight} ${size}px ${family}`),width,lh);return {size,lineHeight:lh,height:r.height,lineCount:r.lineCount};};
 while(lo<=hi){const mid=(lo+hi)>>1,r=at(mid);if(r.height<=height){best=r;lo=mid+1;}else hi=mid-1;}
 if(best)return {...best,fits:true,lines:best.lineCount};
 const r=at(min);
 return {...r,fits:false,lines:Math.max(0,Math.floor(height/r.lineHeight))};
}
