// 3.158, post-3.157-AZ AZ20: what to show on the map when a table outcome reaches this device (pure; no DOM, no PixiJS).
//
// The input is only what the device was already sent: the GM's view of the automated table, or a seat's projection,
// whose log and creature list are cut by fog and line of sight (table_host156.Host.project).  This module never adds a
// creature or a fact: an outcome about a creature that is not in the device's own creature list has no place on its map
// and produces no cue.  It reads two things and compares them with the previous update of the same table:
//
//   the new log entries   attack rolls (degree in data), saves (degree in data), "X takes N damage (7 fire)",
//                         "X regains N Hit Points", "X gains N Temporary Hit Points", "X casts Y", deaths;
//   the creature rows     hit points (GM) or the health word/number (seat), conditions, dead.
//
// A cue is {family, at, from?, type?, area?, condition?, delay, step}; `family` is one of FAMILIES, `at` and `from` are
// creature ids, `type` is a damage-type palette (DAMAGE_TYPES), `area` is {cx, cy, r} in squares.  The runtime
// (effects158.js) draws it.
export const FAMILIES=Object.freeze(['hit','miss','critical','area','bolt','heal','condition_on','condition_off','ward','down']);
export const DAMAGE_TYPES=Object.freeze(['physical','fire','cold','lightning','acid','thunder','radiant','necrotic','poison','force','psychic']);
// Engine damage words (5e 2024 and PF2e Remaster) to the palette that draws them.
const TYPE_WORDS={slashing:'physical',piercing:'physical',bludgeoning:'physical',bleed:'physical',precision:'physical',fire:'fire',cold:'cold',lightning:'lightning',
 electricity:'lightning',acid:'acid',thunder:'thunder',sonic:'thunder',radiant:'radiant',vitality:'radiant',positive:'radiant',necrotic:'necrotic',void:'necrotic',
 negative:'necrotic',poison:'poison',force:'force',psychic:'psychic',mental:'psychic',spirit:'force'};
const TYPE_RE=new RegExp('\\b('+Object.keys(TYPE_WORDS).join('|')+')\\b','gi');
const BANDS=['unhurt','wounded','bloodied','down'];
// Conditions that "down" already tells: shown once, as the fall, not as two more marks.
const FALL=new Set(['unconscious','prone','dying','dead']);
// Fallback only: used when this device cannot wait for dice_show3111.js's settle event (whenSettled).
// A d20's median settle with our own physics is about 1.7 s, so 750 ms was too early.
export const DICE_SETTLE_MS=1800;

/** The palette of the first damage word in `text` ("7 fire + 3 cold" -> "fire"), or null. */
export function damageType(text){
 TYPE_RE.lastIndex=0;const found=[...String(text||'').matchAll(TYPE_RE)].map(m=>TYPE_WORDS[m[1].toLowerCase()]);
 return found.find(t=>t!=='physical')||found[0]||null;
}
const nameOf=c=>typeof c==='string'?c:String(c?.name||'');
/** One creature row of either view, reduced to what the comparison needs. */
export function normalise(a){
 const conds=new Set();
 if(Array.isArray(a?.conditions))for(const c of a.conditions)conds.add(nameOf(c).toLowerCase());
 else if(a?.conditions&&typeof a.conditions==='object')for(const k of Object.keys(a.conditions))conds.add(k.toLowerCase());
 let hp=Number.isFinite(a?.hp)?a.hp:null,band=null;
 if(hp==null&&typeof a?.health==='string'){const m=/^(-?\d+)\s*\/\s*(\d+)$/.exec(a.health);if(m)hp=+m[1];else if(BANDS.includes(a.health))band=a.health;}
 const pos=Array.isArray(a?.position)&&a.position.length===2&&a.position.every(Number.isFinite)?a.position:null;
 return {id:String(a?.id||''),name:String(a?.name||''),pos,size:Math.max(1,Number(a?.footprint)||1),hp,band,conds,
  dead:!!(a?.dead||a?.defeated),down:hp!=null?hp<=0:band==='down'};
}
/** The centre of a creature in squares ([x+0.5, y+0.5] for one square), or null when it has no place on the map. */
export function centre(row){return row?.pos?[row.pos[0]+row.size/2,row.pos[1]+row.size/2]:null;}
const dist=(a,b)=>{const p=centre(a),q=centre(b);return p&&q?Math.hypot(p[0]-q[0],p[1]-q[1]):0;};

// A creature named in a log text, among the rows this device was sent (the longest name first, so "Goblin 2" wins over "Goblin").
function finder(rows){
 const byName=new Map(),list=[...rows.values()].filter(r=>r.name).sort((a,b)=>b.name.length-a.name.length);
 for(const r of list)if(!byName.has(r.name))byName.set(r.name,r);
 return text=>{const t=String(text||'').trim();if(byName.has(t))return byName.get(t);for(const r of list)if(t.startsWith(r.name))return r;return null;};
}

// The outcome lines of one batch of new log entries, in the order the engine wrote them.
export function readLog(entries,rows){
 const find=finder(rows),out=[];
 for(const e of entries||[]){
  if(!e||typeof e!=='object'||e.kind==='reminder'||e.kind==='gm_note'||e.kind==='secret')continue;   // a reminder was not applied
  const text=String(e.text||''),data=e.data||{},actor=data.actor?rows.get(String(data.actor))||null:null;let m;
  if(e.kind==='roll'&&data.degree&&(m=/^(.+?) (?:attacks|Strikes|makes a Reactive Strike against) (.+?) with (.+?): /.exec(text))){
   out.push({what:'attack',from:actor||find(m[1]),at:find(m[2]),degree:data.degree,label:m[3]});continue;}
  if(e.kind==='roll'&&data.degree&&actor&&(m=/ makes an? .+? (?:save|saving throw) against (.+?)(?: \(|: )/.exec(text))){
   out.push({what:'save',at:actor,degree:data.degree,label:m[1]});continue;}
  if(e.kind==='roll'&&(m=/^(.+?) damage: .*?= \d+ ([a-z, ]+?)(?: \[| \(|$|\.)/i.exec(text))){out.push({what:'roll_damage',from:actor,label:m[1],type:damageType(m[2])});continue;}
  // the engine's area line (table156 kit.area_targets): "Acid Breath: a 15-foot line covers 3 square(s) (...) and catches Ash, Birch."
  if((m=/^(.+?): an? (\d+)-foot ([a-z]+) covers \d+ square\(s\) .*? and catches (.+?)(?:; left out: .*)?\.$/.exec(text))){
   out.push({what:'area',label:m[1],size:+m[2],shape:m[3],caught:m[4]==='no one'?[]:m[4].split(', ').map(find).filter(Boolean)});continue;}
  if((m=/^(.+?) takes (\d+) damage(?: \(([^)]*)\))?(?: from (.+?))?\.?$/.exec(text))&&e.kind!=='gm'){
   out.push({what:'damage',at:find(m[1]),amount:+m[2],type:damageType(m[3]||''),label:m[4]||''});continue;}
  if((m=/^(.+?) regains (\d+) Hit Points(?: from (.+?))?\.?$/.exec(text))&&e.kind!=='gm'){out.push({what:'heal',at:find(m[1]),amount:+m[2],label:m[3]||''});continue;}
  if((m=/^(.+?) gains (\d+) Temporary Hit Points/.exec(text))&&e.kind!=='gm'){out.push({what:'temp',at:find(m[1])});continue;}
  if((m=/^(.+?) casts (.+?)(?: with its Spellcasting|, save DC| \(|\.|$)/.exec(text))){out.push({what:'cast',from:actor||find(m[1]),label:m[2]});continue;}
  if((m=/^(.+?) (?:dies|drops to 0 Hit Points|is dying|is knocked out)/.exec(text))){out.push({what:'fall',at:actor||find(m[1])});continue;}
 }
 return out;
}

const key=(c)=>c.family+'|'+c.at+'|'+(c.condition||'');
const ROUND=new Set(['sphere','cylinder','burst','emanation','circle','radius']);
/**
 * Where to draw an area, in squares: a cone or line starts at the caster's edge and points at the creatures it caught;
 * anything else is a circle round them, at least the spell's own radius.  Without the caster on this device's map, a
 * cone or line is drawn as a circle round what it caught.
 */
export function areaShape(line,targets,caster){
 const pts=targets.map(centre),cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cy=pts.reduce((s,p)=>s+p[1],0)/pts.length;
 const spread=Math.max(...pts.map(p=>Math.hypot(p[0]-cx,p[1]-cy)))+.75,reach=(Number(line.size)||0)/5;
 const from=caster?centre(caster):null;
 if((line.shape==='cone'||line.shape==='line')&&from&&Math.hypot(cx-from[0],cy-from[1])>.4){
  const angle=Math.atan2(cy-from[1],cx-from[0]),edge=caster.size/2*.9,length=Math.max(1,reach||Math.hypot(cx-from[0],cy-from[1])+1);
  return {shape:line.shape,ox:from[0]+Math.cos(angle)*edge,oy:from[1]+Math.sin(angle)*edge,angle,length,width:line.shape==='line'?1:length};
 }
 const r=ROUND.has(line.shape)?reach:line.shape==='cube'||line.shape==='square'?reach*.6:0;
 return {shape:'circle',cx,cy,r:Math.max(1.2,Math.min(14,Math.max(r,spread)))};
}
/**
 * The cues for one update: `before` and `after` are Maps id -> normalised row, `fresh` the new log entries.
 * `opts.dice` is true when this device shows the 3D dice and the cue delay should include a settle wait;
 * `opts.settleEvent` is true when the runtime will wait for the actual settle event, so the delay is only the stagger;
 * `opts.areas` the GM's knowledge of area activities by name ({name: radiusInSquares}).
 */
export function cuesFor(before,after,fresh,opts={}){
 const lines=readLog(fresh,after),cues=[],seen=new Set(),told=new Set();
 const rolled=(fresh||[]).some(e=>e?.kind==='roll'&&/\bd20 \d+|\bface\b/.test(String(e.text||''))||Number.isInteger(e?.data?.face));
 const base=opts.settleEvent?0:(opts.dice&&rolled?DICE_SETTLE_MS:0);let step=0;
 const add=(c)=>{if(!c.at||!after.has(c.at)||!centre(after.get(c.at)))return null;const k=key(c);if(seen.has(k))return null;seen.add(k);
  if(c.from&&(!after.has(c.from)||!centre(after.get(c.from))))delete c.from;c.step=step++;c.delay=c.delay??base;cues.push(c);return c;};
 // typed damage per target, from the applied-damage lines (the roll line names the type when the applied line cannot)
 const typeOf=new Map();let lastRolled=null;
 for(const l of lines){if(l.what==='roll_damage')lastRolled=l.type;if(l.what==='damage'&&l.at)typeOf.set(l.at.id,l.type||lastRolled||typeOf.get(l.at.id)||null);}
 const caster=lines.find(l=>l.what==='cast')?.from||lines.find(l=>l.what==='roll_damage'&&l.from)?.from||null;
 const saves=new Map();for(const l of lines)if(l.what==='save'&&l.at){if(!saves.has(l.label))saves.set(l.label,[]);saves.get(l.label).push(l);}
 let at=0;
 // the engine's own area lines: the shape it covered and the creatures it caught (only those this device can see)
 for(const l of lines){
  if(l.what!=='area')continue;
  const targets=l.caught.filter(r=>centre(r)),group=saves.get(l.label)||[];saves.delete(l.label);
  if(!targets.length)continue;                              // nothing this device can see was caught: nothing to place
  const type=targets.map(t=>typeOf.get(t.id)).find(Boolean)||lines.find(x=>x.what==='roll_damage'&&x.label===l.label)?.type||null;
  const c={family:'area',at:targets[0].id,type:type||'force',area:areaShape(l,targets,caster),label:l.label,delay:base+at*280};at++;
  if(add(c))for(const t of targets)told.add(t.id);
  for(const s of group)if(s.degree!=='failure'&&s.degree!=='critical_failure'&&!typeOf.has(s.at.id))add({family:'ward',at:s.at.id,delay:c.delay+380});
 }
 // saves against one effect name with no area line: two or more creatures (or an effect the GM knows is an area) make an area
 for(const l of lines){
  if(l.what==='attack'&&l.at){
   const type=typeOf.get(l.at.id)||null,ranged=l.from&&dist(l.from,l.at)>1.6;
   let delay=base+at*280;at++;
   if(ranged){add({family:'bolt',at:l.at.id,from:l.from.id,type:type||'physical',delay});delay+=320;}
   const family=l.degree==='critical_success'?'critical':l.degree==='success'?'hit':'miss';
   add({family,at:l.at.id,from:l.from?.id,type:family==='miss'?null:(type||'physical'),delay});told.add(l.at.id);
  }
 }
 for(const [label,group] of saves){
  const targets=group.map(l=>l.at).filter(r=>centre(r)),known=opts.areas?.[label];
  if(!targets.length)continue;
  if(targets.length>=2||known){
   const type=targets.map(t=>typeOf.get(t.id)).find(Boolean)||null;
   const c={family:'area',at:targets[0].id,type:type||'force',area:areaShape({shape:'circle',size:(known||0)*5},targets,null),label,delay:base+at*280};at++;
   if(add(c))for(const t of targets)told.add(t.id);
   for(const l of group)if(l.degree!=='failure'&&l.degree!=='critical_failure'&&!typeOf.has(l.at.id))add({family:'ward',at:l.at.id,delay:c.delay+380});
  }else{
   const l=group[0],type=typeOf.get(l.at.id)||null,from=caster&&caster.id!==l.at.id?caster:null;let delay=base+at*280;at++;
   if(from&&dist(from,l.at)>1.6){add({family:'bolt',at:l.at.id,from:from.id,type:type||'force',delay});delay+=320;}
   if(typeOf.has(l.at.id))add({family:'hit',at:l.at.id,type:type||'physical',delay});
   else if(l.degree!=='failure'&&l.degree!=='critical_failure')add({family:'ward',at:l.at.id,delay});
   told.add(l.at.id);
  }
 }
 // damage with no attack or save in this batch (an ongoing effect, a hazard, the GM's damage)
 for(const l of lines)if(l.what==='damage'&&l.at&&!told.has(l.at.id)&&l.amount>0){add({family:'hit',at:l.at.id,type:l.type||'physical',delay:base+at*120});told.add(l.at.id);}
 const late=base+Math.max(0,at)*280+260;
 for(const l of lines){
  if(l.what==='heal'&&l.at)add({family:'heal',at:l.at.id,delay:l.label&&caster?base:late-200});
  if(l.what==='temp'&&l.at)add({family:'ward',at:l.at.id,type:'force',delay:late-200});
 }
 // the creature rows: what changed since the last update of this table on this device
 for(const [id,now] of after){
  const was=before.get(id);if(!was)continue;
  const fell=(!was.dead&&now.dead)||(!was.down&&now.down);
  if(fell){add({family:'down',at:id,delay:late+120});}
  if(now.hp!=null&&was.hp!=null&&now.hp>was.hp&&!fell)add({family:'heal',at:id,delay:late-200});
  else if(now.hp!=null&&was.hp!=null&&now.hp<was.hp&&!told.has(id)&&!fell)add({family:'hit',at:id,type:'physical',delay:base});
  else if(now.band&&was.band&&BANDS.indexOf(now.band)<BANDS.indexOf(was.band)&&!fell)add({family:'heal',at:id,delay:late-200});
  else if(now.band&&was.band&&BANDS.indexOf(now.band)>BANDS.indexOf(was.band)&&!told.has(id)&&!fell)add({family:'hit',at:id,type:'physical',delay:base});
  for(const c of now.conds)if(!was.conds.has(c)&&!(fell&&FALL.has(c)))add({family:'condition_on',at:id,condition:c,delay:late});
  for(const c of was.conds)if(!now.conds.has(c)&&!FALL.has(c))add({family:'condition_off',at:id,condition:c,delay:late});
 }
 for(const l of lines)if(l.what==='fall'&&l.at)add({family:'down',at:l.at.id,delay:late+120});
 const out=cues.slice(0,opts.limit||10);
 out.waitForDice=!!(opts.settleEvent&&rolled);
 return out;
}

// The newest log number and the rows seen per table key, so each update is compared with the one before it.
const memory=new Map();
/**
 * Fold one update of table `key` into its memory and return its cues.  The first update of a key only remembers
 * where the table is (nothing that happened before the page opened is replayed).
 */
export function observe(key,log,actors,opts={}){
 const rows=new Map((actors||[]).map(a=>{const r=normalise(a);return [r.id,r];}));
 const list=Array.isArray(log)?log:[],newest=list.length?list[list.length-1].n:-1,was=memory.get(key);
 memory.set(key,{n:newest,rows});
 if(!was||newest<was.n)return [];                // a first look, or the log went back (an undo): remember, show nothing
 return cuesFor(was.rows,rows,list.filter(e=>Number.isInteger(e?.n)&&e.n>was.n),opts);
}
export function forget(key){if(key==null)memory.clear();else memory.delete(key);}
