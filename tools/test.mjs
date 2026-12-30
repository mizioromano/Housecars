import {generate,insidePoly,W,CLEAR} from '../js/track.js';import {validate,SlotCar,CAR} from '../js/slotcar.js';
const rect=(w,d,x=0,z=0)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
const rooms={piccola:{poly:rect(2,2),obstacles:[]},default:{poly:rect(2.8,2.4),obstacles:[]},
 media:{poly:rect(3.6,3.2),obstacles:[{poly:rect(.9,.55,.3,.2),top:.42}],player:[0,1.2]},
 salotto:{poly:rect(4.8,4),obstacles:[{poly:rect(1.1,.6,0,0),top:.42},{poly:rect(2,.9,0,-1.5),top:.45},{poly:rect(.5,1.2,2.1,0),top:1.9,tall:true}],player:[0,1.4]},
 L:{poly:[[0,0],[5,0],[5,2.4],[2.6,2.4],[2.6,5],[0,5]],obstacles:[]},ruotata:{poly:rect(4,3).map(([x,z])=>[x*.8-z*.6,x*.6+z*.8]),angle:Math.atan2(.6,.8),obstacles:[]}};
let fail=0;
for(const [k,r] of Object.entries(rooms)){const st={n:0,len:[],lap:[],h:[],ms:[],feats:{},full:0};
 for(let s=1;s<=25;s++){const t=performance.now(),tr=generate({ceil:2.5,...r},s*7919,validate);st.ms.push(performance.now()-t);if(!tr){fail++;continue}
  st.n++;st.len.push(tr.len);st.lap.push(tr.refLap[0]);st.h.push(tr.maxH);tr.feats.forEach(f=>{f=f.replace(/^\d /,'');st.feats[f]=(st.feats[f]||0)+1});
  // invarianti: dentro la stanza, sopra il pavimento, nessuna compenetrazione
  for(let i=0;i<tr.n;i++){const a=i*3;if(!insidePoly(tr.pos[a],tr.pos[a+2],r.poly)||tr.pos[a+1]<.008){console.log('FUORI',k,s,i,tr.pos.slice(a,a+3));fail++;break}}
  o:for(let i=0;i<tr.n;i+=2)for(let j=i+30;j<tr.n;j+=2){if(tr.n-j+i<30)continue;const a=i*3,b=j*3,d=Math.hypot(tr.pos[a]-tr.pos[b],tr.pos[a+2]-tr.pos[b+2]),y=Math.abs(tr.pos[a+1]-tr.pos[b+1]);if(d<W*.95&&y<.11&&!(tr.loop[i]||tr.loop[j])){console.log('URTO',k,s,i,j,d.toFixed(2),y.toFixed(2),tr.feats.join());fail++;break o}}
  const c=new SlotCar(tr,0);let e;for(let q=0;q<240*30;q++){e=c.step(1/240,1);if(e=='crash')break}if(e=='crash')st.full++;}
 const av=a=>(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2);
 console.log(k,'ok',st.n+'/25','len',av(st.len),'giro',av(st.lap)+'s','hmax',av(st.h),'ms',av(st.ms),'max',Math.max(...st.ms).toFixed(0),'a fondo esce',st.full,JSON.stringify(st.feats));}
console.log('errori',fail);process.exit(fail?1:0);
