// Headless transport tests. The audio clock is mocked and controls are event stubs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
process.chdir(require('node:path').join(__dirname,'..'));
const html=fs.readFileSync('index.html','utf8'),js=html.split('<script>')[1].split('</script>')[0];
const media=html.match(/src="(data:audio\/mpeg;base64,[^"]+)"/)[1];
assert.ok(Buffer.from(media.split(',')[1],'base64').equals(fs.readFileSync('Media/preview.mp3')));
const elements=new Map();
class Element{
 constructor(){this.dataset={};this.value='.82';this.children=[];this.classList={toggle(){}};this.events={};}
 appendChild(b){this.children.push(b)}
 querySelectorAll(){return this.children}
 getAttribute(){return media}
 setAttribute(k,v){this[k]=v}
 addEventListener(k,v){this.events[k]=v}
 getBoundingClientRect(){return {width:720,height:400,left:0}}
 getContext(){return context}
}
const context=new Proxy({createLinearGradient(){return {addColorStop(){}}}},{get:(o,k)=>o[k]||(()=>{})});
const document=new Element();document.createElement=()=>new Element();
document.getElementById=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
const window=new Element();
window.AudioContext=class {
 constructor(){this.currentTime=0}
 createGain(){return {connect(){},gain:{}}}
 createBufferSource(){return {connect(){},disconnect(){},playbackRate:{},start(){},stop(){}}}
 resume(){return Promise.resolve()}
 decodeAudioData(){return Promise.resolve({duration:200})}
};
const obj=vm.createContext({document,window,performance,atob,console,requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},assert});
const run=s=>vm.runInContext(s,obj);run(js);
// Timing regressions for the main accents, softer response, solo and ending.
run(`{
 const between=(start,end)=>TAPS.filter(t=>t>=start&&t<end);
 assert.equal(between(0,60).length,107);
 assert.deepEqual(between(25,28),[25.338,25.817,26.300,26.544,27.498,27.981]);
 // Compare corresponding phrases while allowing the recording's small timing variations.
 function checkPhrases(starts,n,duration=3.84) {
   const offsets=starts.map(s=>between(s-.04,s+duration-.04).map(t=>t-s));
   for(const seq of offsets){
     assert.equal(seq.length,n);
     assert.ok(seq.every((offset,i)=>Math.abs(offset-offsets[0][i])<.035));
   }
 }
 checkPhrases([.614,8.294,15.974,23.654,73.574,81.254,131.174,138.854,173.414,181.094,188.774],7);
 checkPhrases([77.414,135.014],9);
 checkPhrases([85.094,142.694],10);
 checkPhrases([169.574,177.254,184.934],10);
 checkPhrases([58.214,92.774,115.814],5,1.92);
 assert.deepEqual(between(93.7,94.6),[93.734,94.232,94.460]);
 assert.deepEqual(between(183.9,185),[183.975,184.931]);
 assert.equal(between(0,165).length,393);
 // The weak pickup at 2:43.090 belongs to one uninterrupted straight.
 assert.deepEqual(between(162.6,163.6),[162.612,162.856,163.349,163.583]);
 const from=P[386],to=P[387];
 assert.equal(from.t,162.856);assert.equal(to.t,163.349);
 assert.equal(from.z,to.z);assert.ok(Math.abs(to.x-from.x-5.916)<1e-6);
 for(const t of [163.09,163.10,163.19,163.3489]){
   step(t);assert.equal(next,387);assert.equal(head.z,from.z);
   assert.ok(Math.abs(head.x-from.x-(t-from.t)*SPEED)<1e-6);
 }
 step(163.349);assert.equal(next,388);reset(0);
 assert.equal(between(165,200).length,64);
 // The slide takes one straight. The soft reattack is a playable bend.
 assert.deepEqual(between(164.7,166.75),[164.780,165.741,165.989,166.217,166.699]);
 assert.deepEqual(between(165.7,169.56),[165.741,165.989,166.217,166.699,167.422,167.902,168.383,168.623]);
 const slide=P[393],chord=P[394],pickup=P[395],accent=P[396];
 assert.equal(slide.x,chord.x);
 assert.ok(Math.abs(chord.z-slide.z-11.532)<1e-6);
 assert.ok(Math.abs(pickup.x-chord.x-2.976)<1e-6);
 assert.ok(Math.abs(accent.z-pickup.z-2.736)<1e-6);
 assert.equal(B[393].width,CHART.widthAfter60);
 for(const t of [165.238,165.375,165.601,165.7409]){
   step(t);assert.equal(next,394);assert.equal(head.x,slide.x);
   assert.ok(Math.abs(head.z-slide.z-(t-slide.t)*SPEED)<1e-6);
 }
 step(165.89);assert.equal(next,395);
 step(165.989);assert.equal(next,396);assert.equal(head.x,pickup.x);assert.equal(head.z,pickup.z);
 reset(0);
 assert.deepEqual(between(171.8,173.5),[172.218,172.461,172.697,172.948,173.190,173.415]);
 assert.deepEqual(between(179.5,181.2),[179.900,180.140,180.373,180.628,180.868,181.089]);
 assert.deepEqual(between(187.2,188.9),[187.581,187.817,188.055,188.299,188.537,188.754]);
 assert.equal(linkedRuns.size,15);
 // The chord is a separate vertex after all five short notes. Check the
 // actual distance from the last accent into the phrase and out to the chord.
 for(const [first,entry,chord,legs] of [
   [407,172.218,173.415,[5.784,2.916,2.832,3.012,2.904,2.700]],
   [424,179.900,181.089,[5.844,2.880,2.796,3.060,2.880,2.652]],
   [441,187.581,188.754,[5.796,2.832,2.856,2.928,2.856,2.604]]
 ]){
   const last=first+4;
   assert.equal(P[first].t,entry);
   assert.equal(P[last+1].t,chord);
   for(let j=0;j<legs.length;j++){
     const a=P[first+j-1],b=P[first+j];
     assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-legs[j])<1e-6);
     assert.ok(Math.abs(SPEED*(b.t-a.t)-legs[j])<1e-6);
   }
   const tip=pointAt(P,chord);
   assert.deepEqual([tip.i,tip.x,tip.z],[last+1,P[last+1].x,P[last+1].z]);
   assert.ok(P[last+2].t-chord>.44);
   for(let k=first;k<=last;k++){
     assert.deepEqual(linkedRuns.get(k),{first,last});
     assert.equal(cuePairs[k],0);
     if(k>first)assert.ok(Math.abs(P[k].t-P[k-1].t-.24)<.025);
   }
   assert.ok(!linkedRuns.has(first-1)&&!linkedRuns.has(last+1));
 }
 assert.deepEqual(between(192.5,200),[192.604,193.084,193.570,194.290,194.775]);
 // Check the actual route distances and cue grouping around the short double.
 assert.deepEqual(between(167.8,169.7),[167.902,168.383,168.623,169.575]);
 const j=TAPS.indexOf(168.383)+1;
 assert.equal(cuePairs[j-1],0);
 assert.equal(cuePairs[j],j+1);
 assert.equal(cuePairs[j+1],j);
 assert.ok(Math.abs(Math.hypot(P[j+1].x-P[j].x,P[j+1].z-P[j].z)-2.880)<1e-6);
 assert.equal(cuePairs.filter(Boolean).length,56);
 for(let i=1;i<=TAPS.length;i++){
   const stamp=P[i].t;
   step(stamp-.0001);assert.equal(next,i);
   step(stamp);assert.equal(next,i+1);
   assert.equal(head.x,P[i].x);assert.equal(head.z,P[i].z);
   const axis=i%2?'z':'x';
   step(stamp+.001);assert.ok(head[axis]>P[i][axis]);
 }
 reset(0);
 // Preserve the main accents and sustained notes around both dense runs.
 assert.equal(TAPS.length,457);
 assert.deepEqual(between(60,75),[60.861, 61.097, 61.337, 61.58, 61.82, 62.067, 63.497, 63.748, 63.976, 64.702, 65.904, 66.15, 66.383, 66.6, 66.855, 67.094, 67.338, 67.589, 67.825, 68.059, 68.296, 68.55, 68.775, 69.015, 69.266, 69.509, 69.741, 71.175, 71.418, 71.658, 72.384, 73.586, 74.057, 74.541]);
 assert.deepEqual(between(117.6,132.6),[117.983, 118.7, 118.94, 119.179, 119.419, 119.659, 121.096, 121.34, 121.571, 122.302, 123.504, 123.747, 123.975, 124.202, 124.454, 124.682, 124.937, 125.177, 125.42, 125.652, 125.891, 126.141, 126.374, 126.618, 126.861, 127.109, 127.337, 128.774, 129.017, 129.253, 129.98, 131.182, 131.653, 132.136]);
 checkPhrases([61.097,118.700],33,13.91);
 for(const start of [65.904,123.504]){
   const pulse=between(start-.01,start+3.9);
   assert.equal(pulse.length,17);
   for(let i=1;i<pulse.length;i++)assert.ok(Math.abs(pulse[i]-pulse[i-1]-.24)<.026);
   for(const t of pulse)assert.equal(cuePairs[TAPS.indexOf(t)+1],0);
 }
 assert.equal(between(66,70).length,16);
 assert.equal(between(123.6,127.6).length,16);
 assert.equal(between(125,127).length,8);
 // Both exits must rejoin the original straight with its heading intact.
 for(const [end,x,z,odd] of [[69.741,408.276,428.616,0],[127.337,785.352,742.692,1]]){
   const p=P[TAPS.indexOf(end)+1];
   assert.deepEqual([p.x,p.z,p.i%2],[x,z,odd]);
 }
 for(const s of [27,60,66,72,79,80,94,118,123.6,129,160,165,169,172,179.9,184,187.5,193])assert.ok(CHART.drills.some(d=>d.start===s));
 assert.deepEqual(between(78.3,81.25),[78.374,79.100,79.575,80.299,80.542,80.785,81.024]);
 assert.equal(between(159.9,161.95).length,17);
 assert.equal(between(180,181.2).length,5);
}`);
(async()=>{
 // Check that every presentation uses just one projected position, whether
 // the next repaint is expected shortly before or just after a turn.
 run(`{
   const original=render;let shown;
   render=(cv,t,tip,trail,j,miss,cue)=>{shown={t,tip,j,cue};};
   for(const hz of [60,90,120,144]){
     refreshMs=1000/60;previousFrame=null;
     for(let k=0;k<=50;k++)displayTime(k*1000/hz,k*1000/hz+2);
     assert.ok(Math.abs(refreshMs-1000/hz)<.001);
     for(const t of TAPS.filter(t=>t>=162)){
       for(const d of [-.001,.001]){
         const stamp=52000,wall=stamp+2;
         previousFrame=stamp-1000/hz;
         startAt=161;step(t+d-(1000/hz-2)/1000);
         const cursor=current;
         draw(displayTime(stamp,wall));
         assert.equal(current,cursor);
         assert.ok(Math.abs(shown.t-(t+d))<.00001);
         const j=TAPS.indexOf(t)+1;
         assert.equal(shown.j,d<0?j:j+1);
         assert.equal(shown.cue.t,P[shown.j-1].t);
         assert.ok(Math.abs(Math.hypot(shown.tip.x-P[j].x,shown.tip.z-P[j].z)-SPEED*.001)<.0001);
       }
     }
   }
   rate=.5;current=176;startAt=165;
   $('syncTrim').oninput({target:{value:'70'}});
   assert.ok(Math.abs(displayTime(0,80)-176.035)<1e-6);
   manual=true;assert.equal(displayTime(0,80),176);
   manual=false;adjustPreview(-100);
   assert.ok(Math.abs(displayTime(0,80)-175.95)<1e-6);
   $('syncReset').onclick();assert.equal(trimMs,0);
   rate=1;refreshMs=1000/60;startAt=0;render=original;seek(0);
 }`);
 await run('start()');
 run(`assert.equal(state,'playing');ctx.currentTime=origin+50;frame();pause();assert.equal(current,50);assert.equal(state,'paused');`);
 await run('start()');
 run(`ctx.currentTime=origin+150;frame();assert.equal(state,'done');assert.equal(next-1,TAPS.length);mode(true);seek(0);`);
 // Verify that an accepted early press instantly turns the rendered tip,
 // and that the same frame draws its contact cue at the actual press position.
 run(`{
   const original=render;let snapshot;
   render=(cv,time,tip,trail,following,miss,contact,heading)=>{
    snapshot={time,tip,trail,following,contact,heading};original(cv,time,tip,trail,following,miss,contact,heading);
   };
   for(const stamp of TAPS){
    for(const bias of [-.040,0,.040]){
     reset(stamp-.065);state='playing';startAt=current;origin=ctx.currentTime;
     const i=next;assert.equal(P[i].t,stamp);
     ctx.currentTime=origin+stamp+bias-startAt;turn();
     const {time,tip,following,contact}=snapshot;
     assert.equal(following,i+1);assert.equal(snapshot.heading,i%2===0);
     assert.equal(time,contact.t);assert.equal(tip.x,contact.x);assert.equal(tip.z,contact.z);
     const axis=i%2?'z':'x',fixed=i%2?'x':'z';
     // No correction to the centre, even after passing the beat or zooming.
     for(const fraction of [.01,.5,.95]){
       const dt=(P[i+1].t-stamp)*fraction;
       step(time+dt);
       assert.equal(state,'playing');
       assert.equal(head[fixed],tip[fixed]);
       assert.ok(Math.abs(head[axis]-tip[axis]-SPEED*dt)<1e-8);
     }
     draw();
     assert.equal(snapshot.tip,head);
     assert.ok(snapshot.trail.every((p,j,arr)=>!j||p.x===arr[j-1].x||p.z===arr[j-1].z));
     assert.ok(snapshot.trail.filter(p=>p.t>=time).every(p=>p[fixed]===tip[fixed]));
    }
   }
   render=original;seek(0);
 }`);
 // At the frame in the reported clip, the tip and the active marker
 // must be on the new chord vertex, with the whole incoming leg traversed.
 run(`{
   mode(false);seek(171.04);
   const real=render;let sample;
   render=(cv,t,tip,trail,next,lost,contact)=>sample={t,tip,trail,next,contact};
   for(const [i,t] of [[412,171.04+142.5/60],[429,181.089],[446,188.754]]){
     step(t-.001);draw();assert.equal(sample.next,i);
     step(t);draw();
     assert.equal(sample.next,i+1);assert.equal(sample.contact.t,P[i].t);
     assert.deepEqual([sample.tip.x,sample.tip.z],[P[i].x,P[i].z]);
     assert.deepEqual(sample.trail.at(-1),sample.tip);
   }
   render=real;mode(true);seek(0);
 }`);
 // A tap far from a target changes the drawn arrow and trail, but does not
 // count as reaching the target. A second tap can recover on the same road.
 await run('start()');
 run(`{
   const original=render;let snapshot;
   render=(...args)=>{snapshot=args;original(...args)};
   ctx.currentTime=origin+.10;tap();
   assert.equal(state,'playing');assert.equal(next,1);
   assert.equal(snapshot[7],false);assert.equal(snapshot[6],null);
   ctx.currentTime=origin+.16;tap();
   assert.equal(snapshot[7],true);assert.equal(next,1);
   step(.5);draw();
   const trail=snapshot[3];
   assert.ok(trail.some(p=>Math.abs(p.t-.1)<1e-8&&p.z===0));
   assert.ok(trail.some(p=>Math.abs(p.t-.16)<1e-8&&p.z>0));
   assert.ok(head.z>0);assert.equal(state,'playing');
   ctx.currentTime=origin+P[1].t;tap();step(.94);
   assert.equal(next,2);assert.equal(state,'playing');
   render=original;seek(0);
 }`);
 // A frame spanning separate platforms must not skip an uncovered gap.
 run(`{
   const a={x:0,z:0,t:.1},b={x:4,z:0,t:.4};
   const boxes=[{x:0,z:0,w:2,l:1},{x:4,z:0,w:2,l:1}];
   assert.ok(fits(boxes,a,tipRadius(a.t))&&fits(boxes,b,tipRadius(b.t)));
   const gap=firstOffRoad(boxes,a,b);
   assert.ok(gap&&!fits(boxes,gap,tipRadius(gap.t)));
   boxes.push({x:2,z:0,w:2,l:1});
   assert.equal(firstOffRoad(boxes,a,b),null);
 }`);
 // Do not spend test time drawing 48k screen frames. Player and collision functions stay live.
 run('draw=()=>{};');
 for(const offset of [0,-.040,.040,-.048,.048,'variable']){
  run('seek(0)');await run('start()');
  obj.err=offset;
  run(`letTest: {
   let n=0;
   // Vary both directions while keeping the actual lateral offsets bounded.
   const actual=TAPS.map((t,i)=>t+(err==='variable'?[-.048,0,.048,0][i%4]:err));
   for(let j=0;j<=LEN*240;j++){
    const t=j/240;
    while(n<TAPS.length&&actual[n]<=t){ctx.currentTime=origin+actual[n];
    document.events.keydown({target:stage,code:n%2?'KeyF':'KeyJ',preventDefault(){}});assert.equal(state,'playing',feedback);n++}
    step(t);assert.notEqual(state,'lost',feedback+' on '+t);
   }
   assert.equal(next-1,TAPS.length);assert.equal(state,'done');
  }`);
 }
 // With no centring assist, alternating very early and very late presses
 // overshoot the next corner. Keep the offset until the tip is fully clear.
 run('seek(0)');await run('start()');
 run(`{
   const early=.9*B[1].width/(2*SPEED);
   ctx.currentTime=origin+P[1].t-early;tap();
   const x=head.x;
   assert.ok(Math.abs(x-P[1].x+early*SPEED)<1e-8);
   const edge=P[2].t-early+(B[1].width/2+tipRadius(P[2].t))/SPEED;
   step(edge);assert.equal(head.x,x);assert.equal(state,'playing');
   assert.ok(fits(B,head,tipRadius(current)));
   step(edge+.0001);assert.equal(head.x,x);assert.equal(state,'lost');
   assert.ok(!fits(B,head,tipRadius(current)));
 }`);
 // Miss each turn from the centreline. Compare with the drawn road edges,
 // including changes of road width and the smaller square in zoomed sections.
 run(`{
   const supported=(p)=>B.some(box=>{
     const r=tipRadius(p.t);
     return p.x+r>=box.x-box.w/2-1e-8&&p.x-r<=box.x+box.w/2+1e-8&&
            p.z+r>=box.z-box.l/2-1e-8&&p.z-r<=box.z+box.l/2+1e-8;
   });
   for(let i=1;i<=TAPS.length;i++){
     const t=P[i].t;
     reset(t-.035);state='playing';
     // Travel past the centre, stopping just short of complete departure.
     const half=Math.max(B[i-1].width,B[i].width)/2;
     step(t+(half+tipRadius(t)-.025)/SPEED);
     assert.equal(state,'playing','premature loss at turn '+i);
     assert.ok(supported(head));
     step(t+.4);
     assert.equal(state,'lost','missed departure at turn '+i);
     assert.ok(!supported(head),'square still on white at turn '+i);
   }
 }`);
 run('seek(0)');await run('start()');
 // No input at the first turn. The centre goes over the edge before the
 // square stops touching. Both partial support and exact tangency are safe.
 run(`{
   const edge=P[1].t+(B[0].width/2+tipRadius(P[1].t))/SPEED;
   step(edge-.01);assert.ok(!fits(B,head));assert.equal(state,'playing');
   step(edge);assert.equal(state,'playing');assert.ok(fits(B,head,tipRadius(current)));
   step(edge+.0001);assert.equal(state,'lost');assert.equal(feedback,'离开路面');
   assert.ok(!fits(B,head,tipRadius(current)));
 }`);
 await run('start()');
 run(`{
   assert.equal(current,0);ctx.currentTime=origin+.1;tap();
   assert.equal(state,'playing');assert.equal(next,1);
   step(.23);assert.equal(state,'playing');assert.ok(fits(B,head,tipRadius(current)));
   step(.25);assert.equal(state,'lost');assert.ok(!fits(B,head,tipRadius(current)));
 }`);
 // Turns outside the former timing limit are legal on both sides of the bend.
 for(const bias of [-.13,.13]){
   run('seek(0)');await run('start()');obj.bias=bias;
   run(`{ctx.currentTime=origin+P[1].t+bias;turn();
     assert.equal(state,'playing');assert.equal(next,2);
     const x=head.x;
     step(.93);assert.equal(state,'playing');assert.equal(head.x,x);
     assert.ok(!fits(B,head));assert.ok(fits(B,head,tipRadius(current)));
     ctx.currentTime=origin+P[2].t+bias;turn();
     const z=head.z;
     step(1.37);assert.equal(state,'playing');assert.equal(head.z,z);
     assert.equal(next,3);
   }`);
 }
 // Resuming at reduced speed must use the same actual position and direction.
 run('rate=.75;seek(0)');await run('start()');
 run('ctx.currentTime=origin+.10/rate;tap();ctx.currentTime=origin+.15/rate;pause();assert.equal(state,"paused");assert.equal(alongX,false)');
 await run('start()');
 run('ctx.currentTime=origin+.01/rate;tap();step(.5);assert.equal(state,"playing");assert.equal(alongX,true);assert.ok(Math.abs(head.z-.72)<1e-6);rate=1;');
 // The final stretch is playable too. An extra press turns instead of being ignored.
 run('seek(195.5)');await run('start()');
 run(`{
   assert.equal(next,TAPS.length+1);ctx.currentTime=origin+.01;tap();
   step(195.57);assert.equal(state,'playing');
   step(195.70);assert.equal(state,'lost');assert.ok(!fits(B,head,tipRadius(current)));
 }`);
 for(let i=1;i<9;i++){
  run('seek(approach('+i+'))');await run('start()');
  run('assert.equal(P[next].t,SECTIONS['+i+'].start);ctx.currentTime=origin+P[next].t-current;turn();assert.equal(state,"playing");');
 }
 for(let i=0;i<run('CHART.drills.length');i++){
  run('$("drills").children['+i+'].onclick()');
  await new Promise(r=>setImmediate(r));
  run('assert.equal(state,"playing");assert.ok(Math.abs(current-CHART.drills['+i+'].start+2)<.8);');
 }
 run("seek(159.9)");await run("start()");
 run('{const i=next;ctx.currentTime=origin+P[next].t-startAt+.06;turn();assert.equal(state,"playing");assert.equal(next,i+1);step(P[next].t-.03);assert.equal(state,"playing");}');
 run("seek(135);rate=.5");await run('start()');
 run('ctx.currentTime=origin+.2;assert.ok(Math.abs(now()-135.1)<1e-6)');
 run(`{
   ctx.outputLatency=.08;assert.ok(Math.abs(now()-135.06)<1e-6);
   ctx.getOutputTimestamp=()=>({contextTime:ctx.currentTime-.02,performanceTime:performance.now()});
   assert.ok(Math.abs(now()-135.09)<.002);
   ctx.getOutputTimestamp=()=>({contextTime:0,performanceTime:0});
   assert.ok(Math.abs(now()-135.06)<1e-6);
   delete ctx.outputLatency;delete ctx.getOutputTimestamp;
 }`);
 console.log(run("TAPS.length")+" turns checked for straight motion, automatic contacts and missed-turn departures, "+run("cuePairs.filter(Boolean).length/2")+" paired cues, "+run("CHART.drills.length")+' drills, manual response, transport, 9 practice sections, edge contact, gaps, recovery, retries, 0.75x, half speed, full runs with on-time, ±40/48 ms and varying offsets passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
