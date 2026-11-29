// post-3.184-BT BT21: the sheet layout file and its rules, with no page and no storage (the designer is sheet_layout_bt21.js;
// the same rules in Python are studio/sheet_layout_bt21.py, and studio/test_sheet_layout_bt21.py runs both on the same cases).
//
// A layout says, for each of three targets (phone, laptop, print), in which order the full sheet's blocks stand, how wide
// each is where there are two columns (laptop and print: "full" spans both, "half" is one column) and which start folded
// on a screen (phone and laptop; paper never folds).  The print may follow the laptop ("same_as": "laptop", the default),
// so what prints is what the laptop shows.  The header (name, hit points, defences at a glance, conditions) always stands
// first and is not in the file.
//
// Blocks are named by a stable id, never by position: "resources", "abilities", "defences", "attacks", "spells",
// "features", "inventory", "notes".  A block may be hidden (it stays listed; the player's notes stay) and may name a
// header colour as #rrggbb.  A layout made for an older or newer sheet still opens: a block this sheet does not
// have is skipped with a note, and a block the file does not name lands where the standard sheet has it (after the block
// that precedes it there).  A file from another table is checked strictly first: one small JSON object of known keys
// and types, or a refusal that says what is wrong.
//
// Notes and refusals are codes ({code, id}); the page words them, so this file holds no interface text.
//
// post-3.199-CH CH23: version 2 of the same file places the blocks on a grid (sheet_grid_ch23_core.js has its rules).
// Each function below hands a version-2 layout to that file; a version-1 file is read exactly as before.
import * as G from './sheet_grid_ch23_core.js';

export const SCHEMA='encounterstudio-sheet-layout/1';
export const SCHEMA_V2=G.SCHEMA;
const v2=layout=>layout?.schema===G.SCHEMA;
export const MAX_BYTES=16384;
export const MAX_BLOCKS=32;
export const MAX_NAME=60;
export const TARGETS=Object.freeze(['phone','laptop','print']);
/** The full sheet's blocks in the standard order, with the standard width where there are two columns. */
export const BLOCKS=Object.freeze([
 Object.freeze({id:'resources',size:'full'}),Object.freeze({id:'abilities',size:'half'}),Object.freeze({id:'defences',size:'half'}),
 Object.freeze({id:'attacks',size:'half'}),Object.freeze({id:'spells',size:'half'}),Object.freeze({id:'features',size:'half'}),
 Object.freeze({id:'inventory',size:'half'}),Object.freeze({id:'notes',size:'half'})]);
const KNOWN=BLOCKS.map(b=>b.id);
const ID=/^[a-z][a-z0-9_]{0,31}$/;
const TOP_KEYS=['schema','name','phone','laptop','print'];
const SCREEN_BLOCK_KEYS=['id','size','folded','hidden','colour'];
const PRINT_BLOCK_KEYS=['id','size','hidden','colour'];
const SIZES=['full','half'];
const HEX=/^#[0-9a-f]{6}$/;

/** A refusal: `code` names what is wrong, `at` where (for the page's message). */
export class LayoutError extends Error{
 /** @param {string} code @param {string} [at] */
 constructor(code,at=''){super(at?`${code}: ${at}`:code);this.code=code;this.at=at;}
}
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
function keysOnly(o,allowed,at){for(const k of Object.keys(o))if(!allowed.includes(k))throw new LayoutError('unknown_key',at?`${at}.${k}`:k);}
/** The bytes a text takes in UTF-8 (the limit is on the file, not on its characters). */
export function byteLength(text){let n=0;for(const ch of String(text)){const c=ch.codePointAt(0)||0;n+=c<0x80?1:c<0x800?2:c<0x10000?3:4;}return n;}
// Letters, digits, spaces and ordinary punctuation; no control or invisible formatting characters (a name is shown on
// another player's screen, so nothing that could reorder or hide text).
const BAD_NAME=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/u;
/** @param {unknown} name */
function checkColour(value,at){
 if(typeof value!=='string')throw new LayoutError('bad_colour',at);
 let text=value.trim().toLowerCase();
 if(!text.startsWith('#'))text='#'+text;
 if(!HEX.test(text))throw new LayoutError('bad_colour',at);
 return text;
}
function checkName(name){
 if(typeof name!=='string'||BAD_NAME.test(name))throw new LayoutError('bad_name');
 const clean=name.trim();
 if(!clean||[...clean].length>MAX_NAME)throw new LayoutError('bad_name');
 return clean;
}
function checkBlocks(list,target){
 if(!Array.isArray(list))throw new LayoutError('bad_blocks',target);
 if(list.length>MAX_BLOCKS)throw new LayoutError('too_many_blocks',target);
 const seen=new Set(),out=[];
 list.forEach((b,i)=>{
  const at=`${target}.blocks[${i}]`;
  if(!plain(b))throw new LayoutError('bad_block',at);
  keysOnly(b,target==='print'?PRINT_BLOCK_KEYS:SCREEN_BLOCK_KEYS,at);
  if(typeof b.id!=='string'||!ID.test(b.id))throw new LayoutError('bad_id',at);
  if(seen.has(b.id))throw new LayoutError('duplicate_id',`${target}.${b.id}`);
  seen.add(b.id);
  if(own(b,'size')&&!SIZES.includes(b.size))throw new LayoutError('bad_size',at);
  if(own(b,'folded')&&typeof b.folded!=='boolean')throw new LayoutError('bad_folded',at);
  if(own(b,'hidden')&&typeof b.hidden!=='boolean')throw new LayoutError('bad_hidden',at);
  const colour=own(b,'colour')?checkColour(b.colour,at):null;
  const kept={id:b.id};if(own(b,'size'))kept.size=b.size;if(b.folded===true)kept.folded=true;
  if(b.hidden===true)kept.hidden=true;if(colour)kept.colour=colour;
  out.push(kept);
 });
 return out;
}
function checkTarget(v,target){
 if(!plain(v))throw new LayoutError('bad_target',target);
 if(target==='print'&&own(v,'same_as')){
  keysOnly(v,['same_as'],target);
  if(v.same_as!=='laptop')throw new LayoutError('bad_same_as',target);
  return {same_as:'laptop'};
 }
 keysOnly(v,['blocks'],target);
 if(!own(v,'blocks'))throw new LayoutError('bad_blocks',target);
 return {blocks:checkBlocks(v.blocks,target)};
}

/** Check a layout (its text, as read from a file, or an object) strictly.  Returns the clean layout (only known keys,
 * in a fixed shape); throws LayoutError.  Block ids this sheet does not know are kept here (see `fit`). */
export function check(input){
 let value=input;
 if(typeof input==='string'){
  if(byteLength(input)>MAX_BYTES)throw new LayoutError('too_large');
  try{value=JSON.parse(input);}catch{throw new LayoutError('not_json');}
 }else{
  let text;try{text=JSON.stringify(input);}catch{throw new LayoutError('not_json');}
  if(text===undefined)throw new LayoutError('not_json');
  if(byteLength(text)>MAX_BYTES)throw new LayoutError('too_large');
 }
 if(!plain(value))throw new LayoutError('not_layout');
 if(v2(value)){try{return G.check(value,{name:checkName,colour:checkColour});}catch(e){if(e instanceof G.GridError)throw new LayoutError(e.code,e.at);throw e;}}
 if(value.schema!==SCHEMA)throw new LayoutError('wrong_schema');
 keysOnly(value,TOP_KEYS,'');
 const out={schema:SCHEMA,name:checkName(value.name)};
 for(const target of TARGETS)if(own(value,target))out[target]=checkTarget(value[target],target);
 if(!out.phone&&!out.laptop&&!out.print)throw new LayoutError('empty');
 return out;
}

/** The blocks of one target fitted to the blocks this sheet has: unknown ids are skipped and missing ones placed where the
 * standard sheet has them.  Returns {blocks, notes}; notes are {code:'skipped'|'added', id}. */
export function fitBlocks(list,known=KNOWN){
 const notes=[],std=BLOCKS.filter(b=>known.includes(b.id));
 const blocks=[];
 for(const b of list||[]){if(known.includes(b.id))blocks.push({...b});else notes.push({code:'skipped',id:b.id});}
 for(const [i,b] of std.entries()){
  if(blocks.some(x=>x.id===b.id))continue;
  // after the nearest block that comes before it in the standard order, else first
  let at=0;for(let j=i-1;j>=0;j--){const k=blocks.findIndex(x=>x.id===std[j].id);if(k>=0){at=k+1;break;}}
  blocks.splice(at,0,{id:b.id});notes.push({code:'added',id:b.id});
 }
 return {blocks,notes};
}

/** A whole layout fitted to this sheet: every target present and complete.  Returns {layout, notes}; a note names its
 * target.  A target the file leaves out takes the standard one (print: the laptop's). */
export function fit(layout,known=KNOWN){
 if(v2(layout))return G.fit(layout,known);
 const out={schema:SCHEMA,name:layout.name},notes=[];
 for(const target of TARGETS){
  const v=layout[target];
  if(target==='print'&&(!v||v.same_as)){out.print={same_as:'laptop'};continue;}
  if(!v){out[target]={blocks:standardBlocks(known)};continue;}
  const fitted=fitBlocks(v.blocks,known);
  out[target]={blocks:fitted.blocks};
  for(const n of fitted.notes)if(!notes.some(x=>x.code===n.code&&x.id===n.id))notes.push({...n,target});
 }
 return {layout:out,notes};
}

function standardBlocks(known=KNOWN){return BLOCKS.filter(b=>known.includes(b.id)).map(b=>({id:b.id}));}
/** The standard sheet as a layout (the starting point of a new one). */
export function standard(name){
 return {schema:SCHEMA,name,phone:{blocks:standardBlocks()},laptop:{blocks:standardBlocks()},print:{same_as:'laptop'}};
}
/** A layout starting from a section order (BL1's "Arrange sections" order on this device). */
export function fromOrder(name,order){
 const start=standard(name);
 const blocks=[{id:'resources'},...(order||[]).filter(id=>KNOWN.includes(id)&&id!=='resources').map(id=>({id}))];
 const fitted=fitBlocks(blocks).blocks;
 start.phone={blocks:fitted.map(b=>({...b}))};start.laptop={blocks:fitted.map(b=>({...b}))};
 return start;
}

/** What one target shows: {order: [ids], blocks: {id: {size, folded, hidden}}}.  Sizes default to the standard ones; nothing folds
 * on paper.  `colour` is set only when that block's header has one.  A hidden block stays in the order. */
export function arrangement(layout,target){
 if(v2(layout))return G.arrangement(layout,target);
 const t=target==='print'&&(!layout.print||layout.print.same_as)?'laptop':target;
 const list=layout[t]?.blocks||standardBlocks();
 const sizes=Object.fromEntries(BLOCKS.map(b=>[b.id,b.size]));
 const blocks={};
 for(const b of list){
  const view={size:b.size||sizes[b.id]||'half',folded:target==='print'?false:!!b.folded,hidden:!!b.hidden};
  if(b.colour)view.colour=b.colour;
  blocks[b.id]=view;
 }
 return {target,order:list.map(b=>b.id),blocks};
}

/** The file a table shares: the layout with only its own keys, sizes written out, in a stable order. */
export function serialise(layout){
 if(v2(layout))return G.serialise(layout);
 const out={schema:SCHEMA,name:layout.name};
 for(const target of TARGETS){
  const v=layout[target];if(!v)continue;
  if(target==='print'&&v.same_as){out.print={same_as:'laptop'};continue;}
  out[target]={blocks:v.blocks.map(b=>{const x={id:b.id};if(b.size)x.size=b.size;if(target!=='print'&&b.folded)x.folded=true;if(b.hidden)x.hidden=true;if(b.colour)x.colour=b.colour;return x;})};
 }
 return JSON.stringify(out,null,1)+'\n';
}

// ---- edits (the designer's buttons); each returns a new layout -----------------------------------------------------------
function copy(layout){return JSON.parse(JSON.stringify(layout));}
function ownBlocks(out,target){
 if(target==='print'&&(!out.print||out.print.same_as))out.print={blocks:out.laptop.blocks.map(b=>({id:b.id,...(b.size?{size:b.size}:{}),...(b.hidden?{hidden:true}:{}),...(b.colour?{colour:b.colour}:{})}))};
 return out[target].blocks;
}
/** Move a block one place up (step -1) or down (+1) in one target. */
export function move(layout,target,id,step){
 if(v2(layout))return G.move(layout,target,id,step);
 const out=copy(layout),list=ownBlocks(out,target),at=list.findIndex(b=>b.id===id),to=at+step;
 if(at<0||to<0||to>=list.length)return out;
 [list[at],list[to]]=[list[to],list[at]];return out;
}
/** Set a block's width ('full' or 'half') in laptop or print. */
export function setSize(layout,target,id,size){
 if(v2(layout))return G.setSize(layout,target,id,size);
 if(!SIZES.includes(size)||target==='phone')return copy(layout);
 const out=copy(layout),b=ownBlocks(out,target).find(x=>x.id===id);if(b)b.size=size;return out;
}
/** Fold a block on a screen (phone or laptop) or open it. */
export function setFolded(layout,target,id,folded){
 if(v2(layout))return G.setFolded(layout,target,id,folded);
 if(target==='print')return copy(layout);
 const out=copy(layout),b=ownBlocks(out,target).find(x=>x.id===id);if(b){if(folded)b.folded=true;else delete b.folded;}return out;
}
/** Let the print follow the laptop, or give it its own arrangement (a copy of the laptop's to start from). */
export function setPrintFollows(layout,follows){
 if(v2(layout))return G.setPrintFollows(layout,follows);
 const out=copy(layout);
 if(follows)out.print={same_as:'laptop'};else ownBlocks(out,'print');
 return out;
}
