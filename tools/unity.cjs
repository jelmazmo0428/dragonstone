// Unity 2022.3 text serialization. GUIDs of the two scripts come from DLSample Remastered.
const beatId='13c8d01ea3b4424292324bdade25aac0',pathId='ee7df18ac72f4e8182ed852ad5127bca',prefabId='7c641c57ecf543d7af0ebf8dd033a614';
const header='%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n';
const base='  m_ObjectHideFlags: 0\n  m_CorrespondingSourceObject: {fileID: 0}\n  m_PrefabInstance: {fileID: 0}\n  m_PrefabAsset: {fileID: 0}\n';
function script(name,guid){
 return header+'--- !u!114 &11400000\nMonoBehaviour:\n'+base+
 '  m_GameObject: {fileID: 0}\n  m_Enabled: 1\n  m_EditorHideFlags: 0\n  m_Script: {fileID: 11500000, guid: '+guid+', type: 3}\n  m_Name: '+name+'\n  m_EditorClassIdentifier: \n';
}
const vec=(x,y,z)=>'{x: '+x+', y: '+y+', z: '+z+'}';
const pos=p=>vec(p.x,0,p.z);
const rot=p=>p.i%2?'{x: 0, y: 0, z: 0, w: 1}':'{x: 0, y: 0.7071068, z: 0, w: 0.7071068}';
const wp=(p,pad)=>['position: '+pos(p),'rotation: '+rot(p),'time: '+p.t,'beatIndex: '+(p.i||-1)].join('\n'+pad)+'\n';
function pack(points,boxes,speed){
 const files={};
 function put(name,id,data,prefab=false){
   files[name]=data;
   files[name+'.meta']='fileFormatVersion: 2\nguid: '+id+'\n'+(prefab?'PrefabImporter':'NativeFormatImporter')+':\n  externalObjects: {}\n'+(prefab?'':'  mainObjectFileID: 11400000\n')+'  userData: \n  assetBundleName: \n  assetBundleVariant: \n';
 }
 const bname='BeatmapData_Smoke',pname='PathGrapherAsset_Smoke';
 // DLSample treats every nonzero beat as an input. The last straight is prefab-only.
 const beats=points.slice(0,-1);
 put(bname+'.asset',beatId,script(bname,'02c3e7862b37e544d97847d110ddb0b9')+'  beats:\n'+beats.map(p=>'  - timeSecond: '+p.t+'\n').join(''));
 let path=script(pname,'efa1bcba87423ee4586a9ef80218563e')+
 '  beatMapData: {fileID: 11400000, guid: '+beatId+', type: 2}\n  startPosition: '+pos(beats[0])+'\n  initialSpeed: '+speed+
 '\n  initialGravity: {x: 0, y: -9.81, z: 0}\n  initialDirections:\n    upwards: {x: 0, y: 1, z: 0}\n    directionsSequence:\n    - {x: 0, y: 0, z: 1}\n    - {x: 1, y: 0, z: 0}\n    _currentIndex: 1\n  pathData:\n    globalEvents: []\n    generatedWaypoints:\n';
 for(const p of beats)path+='    - '+wp(p,'      ');
 path+='    generatedSegments:\n';
 for(let i=1;i<beats.length;i++){
   const a=beats[i-1],b=beats[i];
   path+='    - startWaypoint:\n        '+wp(a,'        ')+'      endWaypoint:\n        '+wp(b,'        ')+
   '      containedEvents: []\n      sections:\n      - startTime: '+a.t+'\n        endTime: '+b.t+'\n        points:\n        - '+pos(a)+'\n        - '+pos(b)+'\n        upDir: {x: 0, y: 1, z: 0}\n        isJump: 0\n        isTeleport: 0\n';
 }
 put(pname+'.asset',pathId,path+'  references:\n    version: 2\n    RefIds: []\n');
 // Each rectangle overlaps its neighbour at the corner. The top surface is y=-0.5.
 // Stable road numbers are indexed by the start time of each leg (milliseconds).
 const map=new Map(require('../Data/roadIds.json').map((ms,j)=>[ms,j+1]));
 let firstFree=map.size+1;
 const ids=[0,...boxes.map((_,j)=>map.get(Math.round(points[j].t*1000))??firstFree++)];
 let prefab=header;
 function node(i,b){
   const id=100000+ids[i]*10;
   function part(tag,n,name){
     prefab+='--- !u!'+tag+' &'+(id+n)+'\n'+name+':\n'+base+(n?'  m_GameObject: {fileID: '+id+'}\n':'');
   }
   part(1,0,'GameObject');
   prefab+='  serializedVersion: 6\n  m_Component:\n'+(b?[1,2,3,4]:[1]).map(j=>'  - component: {fileID: '+(id+j)+'}\n').join('')+
    '  m_Layer: 0\n  m_Name: '+(b?(i===boxes.length?'Runout':('Road_'+String(ids[i]).padStart(3,'0'))):'SmokeRoute')+'\n  m_TagString: Untagged\n  m_Icon: {fileID: 0}\n  m_NavMeshLayer: 0\n  m_StaticEditorFlags: 0\n  m_IsActive: 1\n';
   part(4,1,'Transform');
   prefab+='  serializedVersion: 2\n  m_LocalRotation: {x: 0, y: 0, z: 0, w: 1}\n  m_LocalPosition: '+(b?vec(b.x,-1,b.z):vec(0,0,0))+'\n  m_LocalScale: '+(b?vec(b.w,1,b.l):vec(1,1,1))+
    '\n  m_ConstrainProportionsScale: 0\n  m_Children:'+(b?' []\n':'\n'+boxes.map((_,k)=>'  - {fileID: '+(100001+10*ids[k+1])+'}\n').join(''))+
    '  m_Father: {fileID: '+(b?100001:0)+'}\n  m_LocalEulerAnglesHint: {x: 0, y: 0, z: 0}\n';
   if(!b)return;
   part(33,2,'MeshFilter');
   prefab+='  m_Mesh: {fileID: 10202, guid: 0000000000000000e000000000000000, type: 0}\n';
   part(23,3,'MeshRenderer');
   prefab+='  m_Enabled: 1\n  m_CastShadows: 0\n  m_ReceiveShadows: 1\n  m_RenderingLayerMask: 1\n  m_Materials:\n  - {fileID: 10303, guid: 0000000000000000f000000000000000, type: 0}\n  m_StaticBatchInfo: {firstSubMesh: 0, subMeshCount: 0}\n  m_SortingLayerID: 0\n  m_SortingOrder: 0\n';
   part(65,4,'BoxCollider');
   prefab+='  m_Material: {fileID: 0}\n  m_IncludeLayers: {serializedVersion: 2, m_Bits: 0}\n  m_ExcludeLayers: {serializedVersion: 2, m_Bits: 0}\n  m_LayerOverridePriority: 0\n  m_IsTrigger: 0\n  m_ProvidesContacts: 0\n  m_Enabled: 1\n  serializedVersion: 3\n  m_Size: {x: 1, y: 1, z: 1}\n  m_Center: {x: 0, y: 0, z: 0}\n';
 }
 node(0,null); boxes.forEach((b,i)=>node(i+1,b));
 put('SmokeRoute.prefab',prefabId,prefab,true);
 return files;
}
module.exports=pack;
