const $=id=>document.getElementById(id),P=route(TAPS),B=roadBoxes(P);
const stage=$('stage'),wave=$('wave'),menu=$('menu');
const playIcon='<svg viewBox="0 0 24 24"><path d="M6 4 20 12 6 20Z" fill="currentColor" stroke="none"/></svg>';
const pauseIcon='<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="4"/></svg>';
let ctx,gain,buffer,loading,node,origin=0,startAt=0,rate=1,current=0,state='ready',manual=false;
let next=1,attempt=0,flash=0,feedback='',prevWave=-1,activeSection=-1,head,anchor,raf=0;
let carry=null,track=[],alongX=true;
const pad=n=>String(n).padStart(2,'0');
const fmt=(t,dec=true)=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))+(dec?'.'+Math.floor(t*10+1e-6)%10:'');
function section(t){let i=0;while(i+1<SECTIONS.length&&t>=SECTIONS[i+1].start)i++;return i}
function now(){
 if(state!=='playing')return current;
 // Keep the transport and graphics on the same audio clock, including slower practice rates.
 const clock=ctx.currentTime;
 // Use reported device latency only as a fallback. A valid output timestamp
 // already includes the delay, so the two corrections must never be added.
 const delay=ctx.outputLatency;
 let audible=clock-(Number.isFinite(delay)&&delay>0&&delay<1?delay:0);
 if(ctx.getOutputTimestamp){
  const s=ctx.getOutputTimestamp(),d=performance.now()-s.performanceTime;
  if(s.contextTime>0&&Math.abs(d)<200)audible=Math.min(clock,s.contextTime+d/1000);
 }
 return clamp(Math.max(current,startAt+(audible-origin)*rate),0,LEN);
}
function halt(){
 previousFrame=null;
 if(node){node.onended=null;try{node.stop()}catch{}node.disconnect();node=null}
 if(raf){cancelAnimationFrame(raf);raf=0}
}
function reset(t){
 current=clamp(t,0,LEN);next=indexAt(P,current)+1;
 head=pointAt(P,current);alongX=next%2===1;
 anchor=head;carry=null;flash=0;
 const tail=Math.max(0,current-2);
 track=[pointAt(P,tail),...P.slice(indexAt(P,tail)+1,next),head];
}
function position(t){
 // Only a turn or reset changes the anchor. Lock the other axis to it.
 const d=(t-anchor.t)*SPEED;
 return {x:alongX?anchor.x+d:anchor.x,z:alongX?anchor.z:anchor.z+d,t};
}
function remember(p){
 if(track.length&&track.at(-1).t===p.t)track.pop();
 track.push(p);
}
function manualTrail(t){
 const start=Math.max(0,t-2);
 while(track.length>1&&track[1].t<=start)track.shift();
 const a=track[0],b=track[1]||head;
 const first=b.t>a.t?betweenPoints(a,b,clamp((start-a.t)/(b.t-a.t),0,1)):a;
 return [first,...track.slice(1),head];
}
// A turn may miss a marker and still be legal. Keep physics separate from
// the chart cursor. Only a real departure from every road can end a run.
function advanceManual(t){
 while(current<t){
   const until=Math.min(t,current+1/60);
   const dest=position(until);
   const off=firstOffRoad(B,head,dest);
   if(off){head=off;current=off.t;fail('离开路面');return}
   head=dest;current=until;
   // If a player crosses a short bend by riding the edge, keep the hint
   // cursor with the road, never with the raw number of button presses.
   while(next<=TAPS.length&&current>=P[next].t&&
         !touches(B[next-1],head,tipRadius(current)))next++;
 }
}
function seek(t,run=false){
 halt();reset(t);attempt=current;state=current>=LEN?'done':'ready';
 draw();if(run&&state!=='done')start();
}
function approach(i){
 if(!i)return 0;
 const t=SECTIONS[i].start;
 return t-Math.min(.84,(t-P[indexAt(P,t)-1].t)*.90);
}
function fail(message){
 const i=section(current);
 if(i>0&&current>SECTIONS[i].start+.15)attempt=Math.max(attempt,approach(i));
 halt();state='lost';feedback=message;flash=0;draw();
}
function step(t){
 if(manual){
   advanceManual(t);if(state==='lost')return;
 }else{
   current=t;head=pointAt(P,t);next=head.i+1;
 }
 if(current>=LEN){halt();state='done';draw()}
}
// Audio time remains authoritative for input, seek, retry and pause. In auto
// mode draw where the tip will be at presentation, instead of one frame late.
let previousFrame=null,refreshMs=1000/60,trimMs=0;
function displayTime(stamp,wall){
 if(manual||!Number.isFinite(stamp))return current;
 const dt=stamp-previousFrame;
 if(previousFrame!==null&&dt>=4&&dt<=24){
   refreshMs+=.25*(dt-refreshMs);
 }
 previousFrame=stamp;
 const lead=clamp(stamp+refreshMs-wall,0,refreshMs);
 if(current<=startAt)return current;
 return clamp(current+(lead+trimMs)*rate/1000,startAt,LEN);
}
function frame(stamp){
 raf=0;if(state!=='playing')return;
 step(now());if(state!=='playing')return;
 draw(displayTime(stamp,performance.now()));raf=requestAnimationFrame(frame);
}
function pause(){
 if(state!=='playing')return;
 step(now());if(state!=='playing')return;
 halt();state='paused';draw();
}
async function start(){
 if(state==='loading'||state==='playing')return;
 if(state==='lost')reset(attempt);
 if(state==='done'){attempt=0;reset(0)}
 state='loading';draw();
 try{
   if(!ctx){
     ctx=new (window.AudioContext||window.webkitAudioContext)();
     gain=ctx.createGain();gain.connect(ctx.destination);gain.gain.value=Number($('volume').value);
   }
   const res=ctx.resume();
   if(!loading){
    const raw=atob($('audio').getAttribute('src').split(',')[1]),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    loading=ctx.decodeAudioData(bytes.buffer);
   }
   await res;buffer=await loading;
   if(state!=='loading')return;
   node=ctx.createBufferSource();node.buffer=buffer;node.playbackRate.value=rate;node.connect(gain);
   origin=ctx.currentTime+(manual&&Math.abs(current-attempt)<.01 ? .5 : .045);startAt=current;
   // The audio graph can end before the listener hears the tail. The frame clock finishes it.
   node.start(origin,startAt);
   state='playing';frame();
 }catch(e){
   halt();loading=null;state='paused';draw();$('hint').textContent='音频未能启动，请用 Chrome 或 Safari 打开本地 HTML';console.error(e);
 }
}
function turn(){
 const t=now();step(t);if(state!=='playing')return;
 // Every press turns from the actual location, including a second press
 // to recover on the same straight. Do not snap an early press to a bend.
 alongX=!alongX;
 anchor=head;carry=null;flash=0;remember(head);
 if(next<=TAPS.length&&alongX===(next%2===0)&&touches(B[next],head,tipRadius(t))){
   const corner=P[next++],error=t-corner.t;
   carry={x:head.x,z:head.z,t};
   feedback=Math.abs(error)<.035?'正拍':(error<0?'早 ':'晚 ')+Math.round(Math.abs(error)*1000)+' ms';
   flash=performance.now()+400;
 }
 draw();
}
function tap(){
 if(state!=='playing'){start();return}
 if(manual&&ctx.currentTime<origin)return;
 if(manual)turn();else pause();
}
function draw(time=current){
 // Project the trail, guide, hit flash and counters from one snapshot. Never
 // advance the underlying transport to show the upcoming screen refresh.
 if(manual)time=current;
 const tip=time===current ? head : pointAt(P,time);
 const following=time===current ? next : tip.i+1;
 const idx=section(time),cur=SECTIONS[idx];
 const tail=Math.max(0,time-2);
 const trail=manual?manualTrail(time):[pointAt(P,tail),...P.slice(indexAt(P,tail)+1,following),tip];
 render(stage,time,tip,trail,following,state==='lost',manual?carry:P[following-1],
        manual?alongX:following%2===1);
 if(prevWave!==Math.floor(time*30)){waveform(wave,time);prevWave=Math.floor(time*30)}
 wave.setAttribute('aria-valuenow',time.toFixed(1));$('time').textContent=fmt(time);
 if(activeSection!==idx){
   $('secNo').textContent='乐段 '+pad(idx+1)+' / '+pad(SECTIONS.length);$('sec').textContent=cur.name;
   Array.from(menu.querySelectorAll('.sectionJump')).forEach((e,i)=>e.classList.toggle('active',idx===i));activeSection=idx;
 }
 $('hits').textContent=(following-1)+' / '+TAPS.length;
 $('hit').textContent=flash>performance.now()?feedback:'';
 const hints={ready:manual?'空格起跑 · 点击或交替按 F / J 转弯':'点击画面或按空格，跟随音乐看路线',paused:'已暂停 · 空格继续',lost:feedback+' · 点击重试',loading:'正在载入音频…',done:'已到终点 · 点击再来一次',playing:''};
 const txt=state==='playing'&&manual&&ctx.currentTime<origin?'准备转弯…':hints[state];if($('hint').textContent!==txt)$('hint').textContent=txt;
 const label=({ready:'开始',paused:'继续',playing:'暂停',done:'重播',lost:'重试',loading:'载入中'})[state];
 if($('play').dataset.label!==label){$('play').innerHTML=(state==='playing'?pauseIcon:playIcon)+label;$('play').dataset.label=label}
}
function adjustPreview(ms){
 trimMs=clamp(Math.round(ms),-200,200);
 $('syncTrim').value=String(trimMs);
 $('syncValue').textContent=trimMs===0?'0 ms':(trimMs>0?'提前 ':'延后 ')+Math.abs(trimMs)+' ms';
}
$('syncTrim').oninput=e=>adjustPreview(+e.target.value);
$('syncReset').onclick=()=>adjustPreview(0);
function mode(value){
 if(value===manual)return;
 const t=now();manual=value;
 $('syncPanel').hidden=manual;
 $('auto').setAttribute('aria-pressed',!manual);$('manual').setAttribute('aria-pressed',manual);
 // Give practice a short approach instead of resuming exactly on a required tap.
 seek(t>=LEN?0:Math.max(0,t-(manual ? .55 : 0)));
}
$('auto').onclick=()=>mode(false);$('manual').onclick=()=>mode(true);
$('play').onclick=()=>state==='playing'?pause():start();
$('again').onclick=()=>seek(0,state==='playing');
$('rate').onchange=e=>{const run=state==='playing';if(run)pause();rate=+e.target.value;if(run&&state==='paused')start();e.target.blur()};
let lastVolume=.82;
function volume(){const v=+$('volume').value;if(v)lastVolume=v;if(gain)gain.gain.value=v;$('mute').classList.toggle('muted',v===0);$('mute').setAttribute('aria-label',v?'静音':'取消静音')}
$('volume').oninput=volume;$('mute').onclick=()=>{$('volume').value=+$('volume').value?0:lastVolume;volume()};
function showMenu(open){menu.hidden=!open;$('chapters').setAttribute('aria-expanded',open)}
$('chapters').onclick=()=>showMenu(menu.hidden);
SECTIONS.forEach((s,i)=>{
 const b=document.createElement('button');b.className='sectionJump';b.innerHTML='<span>'+pad(i+1)+'　'+s.name+'</span><span class="time">'+fmt(s.start,false)+'</span>';
 b.onclick=()=>{
   showMenu(false);
   const target=manual?approach(i):s.start;
   seek(target,true);
 };menu.appendChild(b);
});
CHART.drills.forEach(s=>{
 const b=document.createElement('button');
 b.innerHTML='<span>'+fmt(s.start,!Number.isInteger(s.start))+'　'+s.name+'</span><span class="time">重点练习</span>';
 b.onclick=()=>{
   showMenu(false);
   // Start on the previous leg for a brief lead-in and preserve a retry point.
   const j=indexAt(P,s.start-2);
   seek(manual?P[j].t+.02:s.start-2,true);
 };
 $('drills').appendChild(b);
});
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!$('chapters').contains(e.target))showMenu(false)});
stage.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();tap()}});
let drag=false,wasRunning=false;
function scrub(e){const r=wave.getBoundingClientRect();seek(clamp((e.clientX-r.left)/r.width,0,1)*LEN)}
wave.onpointerdown=e=>{wasRunning=state==='playing';drag=true;wave.setPointerCapture(e.pointerId);scrub(e)};
wave.onpointermove=e=>{if(drag)scrub(e)};
wave.onpointerup=e=>{if(drag){scrub(e);drag=false;if(wasRunning&&current<LEN)start()}};
wave.onpointercancel=()=>{drag=false};
document.addEventListener('keydown',e=>{
 if(e.code!=='Escape'&&(e.target===$('syncTrim')||e.target===$('syncReset')||e.target.tagName==='SUMMARY'))return;
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT')return;
 if(e.code==='Space'||(manual&&['KeyF','KeyJ'].includes(e.code))){e.preventDefault();if(!e.repeat)tap()}
 else if(e.code==='Escape'||e.code==='KeyP'){showMenu(false);if(state==='playing')pause();else if(e.code==='KeyP')start()}
 else if(e.code==='KeyR')seek(0,state==='playing');
 else if((e.code==='ArrowLeft'||e.code==='ArrowRight')&&e.target!==$('volume')){
   e.preventDefault();seek(current+(e.code==='ArrowRight'?5:-5),state==='playing');
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('resize',()=>{prevWave=-1;draw()});
reset(0);draw();
