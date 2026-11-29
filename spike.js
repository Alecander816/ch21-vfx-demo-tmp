
import * as V from './features/vfx_ch21.js';
const q=new URLSearchParams(location.search),mode=q.get('mode')||'overlay',TOKENS=200,N=30;
const view=document.getElementById('viewport'),W=view.clientWidth,H=view.clientHeight,S=W/10;
const app=new PIXI.Application();
await app.init({canvas:document.getElementById('map'),width:N*S,height:N*S,preference:'webgl',background:'#26302a',antialias:false,autoDensity:true,resolution:Math.min(2,devicePixelRatio)});
const floor=new PIXI.Graphics();for(let i=0;i<N;i++)for(let j=0;j<N;j++)floor.rect(i*S,j*S,S-1,S-1).fill((i*7+j*13)%5?0x3a4236:0x323a2f);app.stage.addChild(floor);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const tokens=new PIXI.Container();app.stage.addChild(tokens);
for(let k=0;k<TOKENS;k++){const g=new PIXI.Graphics();g.circle(0,0,S*.42).fill(0x7a5030+((k*2654435761)>>>8&0x3f3f3f)).stroke({width:3,color:0xf0d080});g.position.set((Math.floor(rnd()*N)+.5)*S,(Math.floor(rnd()*N)+.5)*S);tokens.addChild(g);}
app.canvas.style.width=N*S+'px';app.canvas.style.height=N*S+'px';
if(mode==='shared'){V.share(app.renderer.gl,()=>{});app.renderer.runners.postrender.add({postrender(){V.draw();app.renderer.resetState();}});}
// keep PixiJS drawing every frame, like a map being panned
let t0=performance.now();app.ticker.add(()=>{tokens.rotation=0;tokens.children[0].x+=Math.sin((performance.now()-t0)/400)*.5;});
async function gaps(ms){const out=[];let last=0;await new Promise(done=>{const end=performance.now()+ms;const f=now=>{if(last)out.push(now-last);last=now;now<end?requestAnimationFrame(f):done();};requestAnimationFrame(f);});return out;}
const sum=a=>{const s=[...a].sort((x,y)=>x-y);return {frames:s.length,mean:+(s.reduce((x,y)=>x+y,0)/s.length).toFixed(2),p50:+s[Math.floor(s.length*.5)].toFixed(2),p90:+s[Math.floor(s.length*.9)].toFixed(2),p99:+s[Math.floor(s.length*.99)].toFixed(2)};};
const centre=[5,8];let looping=true;
async function loop(){
 const cues=[{effect:'fireball_travel',from:[2,5],at:[7,10],seconds:.5,then:{effect:'fireball_burst',at:[7,10],scale:1}},{effect:'heal_bloom',at:[3,11],scale:1},{effect:'crit_sparkle',at:[7,6],scale:1},{effect:'ward_shield',at:[4,7],scale:1}];
 while(looping){await Promise.all(cues.map(c=>V.run(c)));await new Promise(r=>setTimeout(r,250));}
}
window.measure=async(seconds)=>{
 await gaps(800);const base=await gaps(seconds*1000);
 const aura=await V.play('aura_pulse',centre,{loop:true,scale:1.2,tint:[255,214,120,255]});
 loop();await gaps(800);const fx=await gaps(seconds*1000);looping=false;V.stopAll();
 const r=V.report();const out={update_ms:r.update_ms,draw_ms:r.draw_ms,mode:r.mode,fallback:r.fallback,loaded:r.loaded,baseline:sum(base),effects:sum(fx),ratio_mean:+(sum(fx).mean/sum(base).mean).toFixed(3),ratio_p90:+(sum(fx).p90/sum(base).p90).toFixed(3),aura:!!aura};
 document.getElementById('out').textContent=JSON.stringify(out,null,1);return out;
};
window.ready=true;
if(q.get('auto'))window.measure(+q.get('auto'));
