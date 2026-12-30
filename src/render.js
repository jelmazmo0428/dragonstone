const cuePairs=pairedCorners(route(TAPS));
// Link the five pickups only. The resolving chord has its own unlinked turn.
const linkedRuns=new Map();
for(const {start,end} of CHART.linkedRuns??[]){
 const first=TAPS.indexOf(start)+1,last=TAPS.indexOf(end)+1;
 if(first<1||last<=first)continue;
 for(let i=first;i<=last;i++)linkedRuns.set(i,{first,last});
}
function surface(cv){
 const s=cv.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);
 const w=Math.max(1,s.width),h=Math.max(1,s.height);
 if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
 const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
 return {c,w,h};
}
function render(cv,clock,head,trail,next,miss,contact=P[next-1],headingX=next%2===1){
 const {c,w,h}=surface(cv);
 const zoom=zoomAt(clock);
 const scale=Math.min(h/22.5,w/20)*(1+.48*zoom),cx=w/2,cy=h*.713;
 const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#eef0f4');bg.addColorStop(1,'#cfd5df');
 c.fillStyle=bg;c.fillRect(0,0,w,h);
 // Orthogonal movement on X/Z. Project both axes through one pitched camera.
 const k=Math.SQRT1_2;
 const mid=pointAt(P,clock);let cam=0;
 for(let n=-6;n<=6;n++){
  const p=pointAt(P,clamp(clock+n*.085+.15,0,LEN));cam+=(p.x-p.z)*k/13;
 }
 const v0=(mid.x+mid.z)*k;
 function project(x,z,y=0){
  const u=(x-z)*k-cam,v=(x+z)*k-v0,p=scale*49/(49+v*.58-y*.815);
  return [cx+u*p,cy-(v*.815+y*.58)*p];
 }
 function poly(arr,col){
  c.fillStyle=col;c.beginPath();arr.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
 }
 function corners(b,y,dx=0,dz=0){
  const x=b.x+dx,z=b.z+dz,a=b.w/2,d=b.l/2;
  return [project(x-a,z-d,y),project(x+a,z-d,y),project(x+a,z+d,y),project(x-a,z+d,y)];
 }
 function sides(b,bottom,top,left,right){
  const a=corners(b,bottom),d=corners(b,top);
  poly([a[3],a[0],d[0],d[3]],left);poly([a[0],a[1],d[1],d[0]],right);
 }
 function rect(x,z,w,l,y,color){poly(corners({x,z,w,l},y),color)}
 const from=Math.max(0,indexAt(P,Math.max(0,clock-2.25))),to=Math.min(B.length-1,indexAt(P,Math.min(LEN,clock+7)));
 // Draw the silhouette first to avoid seams where path pieces share a corner.
 c.save();c.globalAlpha=.13;
 c.fillStyle='#485875';c.beginPath();
 for(let i=to;i>=from;i--){const a=corners(B[i],-2.65,.45,0);a.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
 c.fill();c.restore();
 for(let i=to;i>=from;i--)sides(B[i],-1,0,'#8b98ab','#aab5c5');
 for(let i=to;i>=from;i--)poly(corners(B[i],0),'#fcfcfa');
 // The targets, the top of the moving line and its turn indicator share one projection.
 const plane=.18;
 const isRapid=i=>Math.min(B[i-1].width,B[i].width)===CHART.widthFast;
 function outline(x,z,side,line,color){
   const pts=corners({x,z,w:side,l:side},plane);
   c.strokeStyle=color;c.lineWidth=line;c.lineJoin='round';c.beginPath();
   pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.stroke();
 }
 for(let i=from;i<=to;i++){
   const a=P[i],b=P[i+1],n=Math.floor((b.t-a.t)*SPEED/.83);
   // Leave a dotted approach and exit. Link only the interior of the phrase.
   const run=linkedRuns.get(i),inRun=run&&i<run.last;
   if((cuePairs[i]===i+1||inRun)&&i+1>=next){
     const dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z);
     const gap=.70;
     rect((a.x+b.x)/2,(a.z+b.z)/2,dx?dx-gap:.15,dz?dz-gap:.15,plane,
          '#96aabd');
   }else for(let j=1;j<n;j++){
    const f=j/n;rect(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,.115,.115,.006,'#acb5c1');
   }
   if(i===B.length-1){
     const side=B[i].width/6;
     for(let m=0;m<6;m++)for(let row=0;row<2;row++){
       const off=(m-2.5)*side,v=(row-.5)*side;
       rect(b.x+(i%2?off:v),b.z+(i%2?v:off),side+.01,side+.01,.02,(row+m)%2?'#384151':'#fcfcfa');
     }
   }else if(i+1>=next){
     // All future guides stay hollow. Never light the following node when
     // the player hits the current one. Only the contact below receives a flash.
     const rapid=isRapid(i+1),paired=cuePairs[i+1]!==0||linkedRuns.has(i+1);
     const size=rapid ? .64 : .88;
     const edge=rapid ? .14 : .20;
     rect(b.x,b.z,size,size,plane,paired?'#728da7':'#78889b');
     rect(b.x,b.z,size-edge,size-edge,plane,paired?'#e5f0fa':'#fcfcfa');
   }
 }
 const ribbon=[];
 const width=.59-.15*zoom;
 for(let i=1;i<trail.length;i++){
   const a=trail[i-1],b=trail[i];
   // Each pair of consecutive turns spans one straight strip.
   ribbon.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,w:Math.abs(b.x-a.x)+width,l:Math.abs(b.z-a.z)+width});
 }
 for(let i=ribbon.length-1;i>=0;i--)sides(ribbon[i],.016,plane,'#b3391b','#ce4520');
 for(const b of ribbon)poly(corners(b,plane),'#fa693a');
 const age=contact?clock-contact.t:Infinity;
 const span=next>1&&next<P.length ? Math.min(.144,(P[next].t-P[next-1].t)*.76) : 0;
 if(!miss&&next>1&&age>=0&&age<span){
   const fast=isRapid(next-1),u=age/span;
   const size=(fast?1.02:1.31)*(1+.30*u);
   c.save();c.globalAlpha=(1-u)*(1-u);
   outline(contact.x,contact.z,size,Math.max(1.6,scale*(fast ? .073:.096)),'#eb4b19');
   c.restore();
 }
 // A short, flat tip exposes the outgoing segment immediately. The arrow changes
 // direction in the contact frame, even before a new segment is one pixel long.
 const size=tipRadius(clock)*2;
 const body={x:head.x,z:head.z,w:size,l:size};
 sides(body,.01,plane,miss?'#5d2131':'#b33012',miss?'#842b41':'#d34118');
 poly(corners(body,plane),miss?'#c13e55':'#e84919');
 const arrow=(along,across)=>project(head.x+(headingX?along:across)*size,head.z+(headingX?across:along)*size,plane);
 poly([arrow(.34,0),arrow(-.19,.32),arrow(-.09,0),arrow(-.19,-.32)],'#fffdf7');
 const fog=c.createLinearGradient(0,0,0,h*.33);fog.addColorStop(0,'rgba(238,240,244,.94)');fog.addColorStop(1,'rgba(238,240,244,0)');
 c.fillStyle=fog;c.fillRect(0,0,w,h*.33);
}
function waveform(cv,t){
 const {c,w,h}=surface(cv),y=h*.59,hh=h*.37;
 c.fillStyle='#e2e6eb';c.fillRect(0,y,w,1);
 const fraction=t/LEN;
 for(let i=0;i<w;i+=3){
   const a=Math.floor(i/w*ENVELOPE.length),b=Math.ceil((i+3)/w*ENVELOPE.length);
   let v=0;for(let j=a;j<b&&j<ENVELOPE.length;j++)v=Math.max(v,ENVELOPE[j]/255);
   const d=Math.max(1,v*hh);
   c.fillStyle=i<=w*fraction?'#f56240':'#a7b1bf';c.fillRect(i,y-d,2,2*d);
 }
 for(const s of SECTIONS){
   const x=w*s.start/LEN;
   c.fillStyle='#fff';c.fillRect(x-1,0,3,h);
   c.fillStyle='#536071';c.fillRect(x,2,1,h-2);c.fillRect(x,2,5,3);
 }
 const x=clamp(fraction*w,1,w-1);
 c.fillStyle='#ec4e26';c.fillRect(x-1,1,2,h);
 c.beginPath();c.arc(x,4,4,0,Math.PI*2);c.fill();
}
