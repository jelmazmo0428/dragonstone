const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
process.chdir(path.join(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8'),write=(p,s)=>fs.writeFileSync(p,s);
const CHART=JSON.parse(read('Data/chart.json')),envelope=JSON.parse(read('Data/envelope.json'));
const core=read('src/route.js');
const {P,B,pointAt,fits}=vm.runInNewContext(core+'\nconst P=route(TAPS),B=roadBoxes(P);({P,B,pointAt,fits})',{CHART});
const {turns,sections,duration,speed}=CHART;
let length=0;
for(let i=1;i<P.length;i++){
 const p=P[i],a=P[i-1],d=Math.hypot(p.x-a.x,p.z-a.z);
 assert.ok(p.t-a.t>=.10&&d>B[i-1].width&&Math.abs(d-(p.t-a.t)*speed)<1e-5);
 assert.ok((i%2===1&&p.z===a.z&&p.x>a.x)||(i%2===0&&p.x===a.x&&p.z>a.z));length+=d;
}
for(let k=0;k<=duration*240;k++){const t=k/240,p=pointAt(P,t);assert.ok(fits(B,p));}
assert.ok(Math.abs(length-duration*speed)<1e-5);
assert.ok(sections.every((s,i)=>i===0||turns.includes(s.start)));
for(let i=1;i<B.length-1;i++){
 const d=(turns[i]-turns[i-1])*speed;
 assert.ok(d>(B[i+1].width+B[i-1].width)/2,'Adjacent roads join across bend '+i);
}
let section=0;
write('Data/path.csv','index,type,section,time_s,source_s,x,y,z,outgoing_axis,next_length,width,hit_window_ms\n'+P.map((p,i)=>{
 if(section+1<sections.length&&sections[section+1].start<=p.t)section++;
 return [i,p.kind,section+1,p.t.toFixed(3),(p.t+CHART.sourceStart).toFixed(3),p.x.toFixed(3),0,p.z.toFixed(3),i===P.length-1?'':i%2?'+Z':'+X',P[i+1]?((P[i+1].t-p.t)*speed).toFixed(3):0,B[i]?.width??'',i>0&&B[i]?Math.round(500*Math.min(B[i-1].width,B[i].width)/speed):''].join(',');
}).join('\n')+'\n');
const files=require('./unity.cjs')(P,B,speed);
for(const [name,content] of Object.entries(files))write('Assets/SmokeRoute/'+name,content);
console.log(turns.length+' turns / '+B.length+' segments / '+length.toFixed(2)+' units / 240 Hz centerline passed');
console.log(sections.map((s,i)=>[s.name,turns.filter(t=>t>=s.start&&t<(sections[i+1]?.start??duration)).length]));
if(fs.existsSync('src/page.html')){
 const audio=fs.readFileSync('Media/preview.mp3').toString('base64');
 const code=['const CHART='+JSON.stringify(CHART)+';', 'const ENVELOPE='+JSON.stringify(envelope)+';',core,read('src/render.js'),read('src/player.js')].join('\n');
 new vm.Script(code);
 write('index.html',read('src/page.html').replace('/*CODE*/',()=>code).replace('/*AUDIO*/',()=>audio));
}
