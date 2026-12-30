// The browser and DLSample exporter consume the exact same chart and geometry.
const {duration:LEN,speed:SPEED,width:WIDTH,sections:SECTIONS,turns:TAPS}=CHART;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), fix=n=>+n.toFixed(6);
function route(taps){
 let x=0,z=0,last=0;
 return [0,...taps,LEN].map((t,i)=>{
  const d=SPEED*(t-last);
  if(i%2)x+=d;else z+=d;
  last=t;
  return {i,t,x:fix(x),z:fix(z),kind:i===0?'start':i<=taps.length?'turn':'finish'};
 });
}
function indexAt(points,t){
 let lo=0,hi=points.length-1;
 while(lo+1<hi){let m=(lo+hi)>>1;if(points[m].t<=t)lo=m;else hi=m}
 return lo;
}
function pointAt(points,t){
 const i=indexAt(points,t),p=points[i],d=(t-p.t)*SPEED;
 return {x:p.x+(i%2?0:d),z:p.z+(i%2?d:0),t,i};
}
// Also narrow the legs immediately before and after fast runs so the corners
// stay separate. Compute the widths once for rendering, practice and Unity.
function legWidth(points,i){
 const regular=points[i].t<60?WIDTH:CHART.widthAfter60;
 for(let j=Math.max(0,i-1);j<=Math.min(points.length-2,i+1);j++){
   if(points[j+1].t-points[j].t<CHART.rushThreshold)return CHART.widthFast;
 }
 return regular;
}
function roadBoxes(points){
 return points.slice(1).map((b,i)=>{
   const a=points[i],dx=b.x-a.x,dz=b.z-a.z,width=legWidth(points,i);
   return {x:fix((a.x+b.x)/2),z:fix((a.z+b.z)/2),w:fix(dx+width),l:fix(dz+width),width};
 });
}
// Share the visible tip's footprint between rendering and collision checks.
function zoomAt(t){
 const ramp=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 let zoom=0;
 for(const [a,b] of [[107.6,112.1],[155.45,163.55]]){
   zoom=Math.max(zoom,ramp((t-a+1.5)/1.5)*ramp((b+1.6-t)/1.6));
 }
 return zoom;
}
function tipRadius(t){return .425-.10*zoomAt(t)}
const ROAD_EPS=1e-8;
function touches(box,p,r){
 return Math.abs(p.x-box.x)<=box.w/2+r+ROAD_EPS&&
        Math.abs(p.z-box.z)<=box.l/2+r+ROAD_EPS;
}
function fits(boxes,p,r=0){
 return boxes.some(b=>touches(b,p,r));
}
function betweenPoints(a,b,u){
 return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,t:a.t+(b.t-a.t)*u};
}

// Clip the swept square against each white rectangle. A continuous union
// of contact intervals is safe, even when the tip bridges a seam or edge.
// Check the whole movement so a slow frame can't jump a gap between roads.
function firstOffRoad(boxes,a,b){
 const r0=tipRadius(a.t),r1=tipRadius(b.t),r=Math.max(r0,r1)+ROAD_EPS;
 const left=Math.min(a.x,b.x)-r,right=Math.max(a.x,b.x)+r;
 const low=Math.min(a.z,b.z)-r,high=Math.max(a.z,b.z)+r;
 const spans=[];
 for(const box of boxes){
   const x0=box.x-box.w/2,x1=box.x+box.w/2;
   if(x1<left||x0>right)continue;
   const z0=box.z-box.l/2,z1=box.z+box.l/2;
   if(z1<low||z0>high)continue;
   let enter=0,exit=1;
   // Each inequality is linear between successive motion samples.
   const clip=(start,end)=>{
     if(start<0&&end<0)return false;
     if(start<0)enter=Math.max(enter,start/(start-end));
     if(end<0)exit=Math.min(exit,start/(start-end));
     return enter<=exit;
   };
   if(!clip(a.x+r0-x0+ROAD_EPS,b.x+r1-x0+ROAD_EPS)||
      !clip(x1+r0-a.x+ROAD_EPS,x1+r1-b.x+ROAD_EPS)||
      !clip(a.z+r0-z0+ROAD_EPS,b.z+r1-z0+ROAD_EPS)||
      !clip(z1+r0-a.z+ROAD_EPS,z1+r1-b.z+ROAD_EPS))continue;
   if(enter===0&&exit===1)return null;
   spans.push([enter,exit]);
 }
 spans.sort((m,n)=>m[0]-n[0]);
 let covered=0;
 for(const [start,end] of spans){
   if(start>covered+1e-10){
     const gap=betweenPoints(a,b,(covered+start)/2);
     if(!fits(boxes,gap,tipRadius(gap.t)))return gap;
   }
   covered=Math.max(covered,end);
   if(covered>=1)return null;
 }
 return fits(boxes,b,r1)?null:b;
}

// Only link two adjacent quick taps when there is space on both sides.
// A short run of three or more should not inherit a two-tap cue.
function pairedCorners(points){
 const peers=new Int32Array(points.length);
 for(let i=1;i<points.length-2;i++){
  const gap=points[i+1].t-points[i].t;
  if(gap<.20||gap>.28)continue;
  if(points[i].t-points[i-1].t<.36||points[i+2].t-points[i+1].t<.36)continue;
  peers[i]=i+1;peers[i+1]=i;
 }
 return peers;
}
