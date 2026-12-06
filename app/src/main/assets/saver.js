/* Dar — screensaver shared by every home-screen style.
   Five families: Nature, IA, Voitures, Moderne, Classique. Drawn on a canvas at reduced size, 30 fps.
   The page gives the text to show through DarSaver.info = () => ({clk, date, sub, pill, hues:[h1,h2,h3]}). */
(function(){
"use strict";
let cx=null,cv=null,root=null,E={},built=false;
const dh=(a,b)=>((b-a+540)%360)-180;
const hsl=(h,s,l,a)=>"hsla("+((h%360)+360)%360+","+s+"%,"+l+"%,"+(a==null?1:a)+")";
const TAU=Math.PI*2,R2=(a,b)=>a+Math.random()*(b-a);
const hash=i=>{const s=Math.sin(i*12.9898)*43758.5453;return s-Math.floor(s)};
const ridge=(x,sd,amp,fr)=>Math.sin(x*fr+sd)*amp+Math.sin(x*fr*2.3+sd*1.7)*amp*.45+Math.sin(x*fr*5.1+sd*.3)*amp*.18;
function vgrad(y0,y1,stops){const g=cx.createLinearGradient(0,y0,0,y1);stops.forEach(s=>g.addColorStop(s[0],s[1]));return g}
function glow(x,y,r,c0,c1){const g=cx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,c0);g.addColorStop(1,c1);cx.fillStyle=g;cx.fillRect(x-r,y-r,r*2,r*2)}
function stars(st,W,H,t,n,maxY){
  if(!st.s){st.s=[];for(let i=0;i<n;i++)st.s.push([Math.random(),Math.random()*maxY,R2(.4,1.4),R2(0,TAU)])}
  for(const s of st.s){cx.fillStyle="rgba(255,255,255,"+(.35+.45*Math.sin(t*1.5+s[3]))+")";cx.fillRect(s[0]*W,s[1]*H,s[2],s[2])}
}

// ---- generic luxury coupe (no brand, no real model): body path in units of its length L ----
function carPath(x,y,L){
  const p=(u,v)=>[x+u*L,y+v*L];cx.beginPath();
  cx.moveTo(...p(.03,-.07));cx.lineTo(...p(.012,-.145));
  cx.quadraticCurveTo(...p(.015,-.185),...p(.07,-.2));cx.lineTo(...p(.1,-.196));
  cx.quadraticCurveTo(...p(.26,-.2),...p(.38,-.255));
  cx.quadraticCurveTo(...p(.48,-.29),...p(.59,-.272));
  cx.quadraticCurveTo(...p(.67,-.245),...p(.75,-.185));
  cx.quadraticCurveTo(...p(.9,-.16),...p(.98,-.115));
  cx.quadraticCurveTo(...p(1.005,-.09),...p(.99,-.058));
  cx.lineTo(...p(.885,-.05));cx.arc(x+.8*L,y-.058*L,.086*L,0,Math.PI,true);
  cx.lineTo(...p(.286,-.05));cx.arc(x+.2*L,y-.058*L,.086*L,0,Math.PI,true);
  cx.closePath();
}
function wheel(x,y,r,rot){
  cx.fillStyle="#08080a";cx.beginPath();cx.arc(x,y,r,0,TAU);cx.fill();
  const g=cx.createRadialGradient(x-r*.2,y-r*.2,0,x,y,r*.72);g.addColorStop(0,"#eceef2");g.addColorStop(1,"#5d616b");
  cx.fillStyle=g;cx.beginPath();cx.arc(x,y,r*.7,0,TAU);cx.fill();
  cx.strokeStyle="#25272c";cx.lineWidth=r*.16;cx.beginPath();
  for(let k=0;k<5;k++){const a=rot+k*TAU/5;cx.moveTo(x+Math.cos(a)*r*.16,y+Math.sin(a)*r*.16);cx.lineTo(x+Math.cos(a)*r*.66,y+Math.sin(a)*r*.66)}cx.stroke();
  cx.strokeStyle="#c9a227";cx.lineWidth=r*.12;cx.beginPath();cx.arc(x,y,r*.52,-2.5,-1.7);cx.stroke();
  cx.fillStyle="#1a1b1f";cx.beginPath();cx.arc(x,y,r*.14,0,TAU);cx.fill();
}
function drawCar(x,y,L,paint,rot,lights,sweep){
  cx.fillStyle="rgba(0,0,0,.55)";cx.beginPath();cx.ellipse(x+.5*L,y+.004*L,.52*L,.028*L,0,0,TAU);cx.fill();
  carPath(x,y,L);const g=cx.createLinearGradient(0,y-.33*L,0,y-.04*L);g.addColorStop(0,paint[1]);g.addColorStop(.45,paint[0]);g.addColorStop(1,"#000");cx.fillStyle=g;cx.fill();
  if(sweep!=null){cx.save();carPath(x,y,L);cx.clip();const sx=x+sweep*L,sg=cx.createLinearGradient(sx-.15*L,0,sx+.15*L,0);sg.addColorStop(0,"rgba(255,255,255,0)");sg.addColorStop(.5,"rgba(255,255,255,.35)");sg.addColorStop(1,"rgba(255,255,255,0)");cx.fillStyle=sg;cx.fillRect(x,y-.4*L,L,.4*L);cx.restore()}
  cx.fillStyle="rgba(10,14,22,.92)";cx.beginPath();cx.moveTo(x+.34*L,y-.214*L);cx.quadraticCurveTo(x+.47*L,y-.279*L,x+.585*L,y-.264*L);cx.quadraticCurveTo(x+.645*L,y-.245*L,x+.705*L,y-.198*L);cx.closePath();cx.fill();
  cx.strokeStyle="rgba(255,255,255,.12)";cx.lineWidth=Math.max(1,.004*L);cx.beginPath();cx.moveTo(x+.54*L,y-.27*L);cx.lineTo(x+.52*L,y-.205*L);cx.stroke();
  cx.strokeStyle="rgba(255,255,255,.38)";cx.lineWidth=Math.max(1,.005*L);cx.beginPath();cx.moveTo(x+.09*L,y-.18*L);cx.quadraticCurveTo(x+.5*L,y-.185*L,x+.95*L,y-.128*L);cx.stroke();
  carPath(x,y,L);cx.strokeStyle="rgba(255,255,255,.16)";cx.lineWidth=Math.max(1,.003*L);cx.stroke();
  cx.strokeStyle="rgba(0,0,0,.35)";cx.beginPath();cx.moveTo(x+.33*L,y-.1*L);cx.lineTo(x+.7*L,y-.095*L);cx.stroke();
  wheel(x+.2*L,y-.058*L,.078*L,rot);wheel(x+.8*L,y-.058*L,.078*L,rot);
  cx.globalCompositeOperation="lighter";
  glow(x+.965*L,y-.122*L,.05*L,"rgba(255,250,235,.95)","rgba(255,250,235,0)");
  glow(x+.02*L,y-.155*L,(lights?.05:.03)*L,"rgba(255,40,40,.9)","rgba(255,40,40,0)");
  if(lights){const bx=x+.97*L,by=y-.12*L,bg=cx.createLinearGradient(bx,0,bx+1.1*L,0);bg.addColorStop(0,"rgba(255,244,214,.32)");bg.addColorStop(1,"rgba(255,244,214,0)");
    cx.fillStyle=bg;cx.beginPath();cx.moveTo(bx,by-.01*L);cx.lineTo(bx+1.1*L,by-.09*L);cx.lineTo(bx+1.1*L,by+.16*L);cx.closePath();cx.fill()}
  cx.globalCompositeOperation="source-over";
}
function road(t,W,H,st,sunset){
  const v=W*.9,top=H*.74;
  cx.fillStyle="#0a0b10";cx.fillRect(0,top,W,H-top);
  cx.fillStyle=sunset?"rgba(255,190,120,.35)":"rgba(255,255,255,.18)";cx.fillRect(0,top,W,Math.max(1,H*.004));
  const P=W*.2,o=(t*v)%P;cx.fillStyle="rgba(255,255,255,.65)";
  for(let x=-o;x<W;x+=P)cx.fillRect(x,H*.9,P*.45,Math.max(1,H*.008));
  cx.strokeStyle="rgba(255,255,255,.08)";cx.lineWidth=1;
  if(!st.streak){st.streak=[];for(let i=0;i<14;i++)st.streak.push([Math.random(),R2(.76,.99),R2(.08,.25)])}
  for(const s of st.streak){const x=W-((s[0]*W*3+t*v*1.6)%(W*3));cx.beginPath();cx.moveTo(x,s[1]*H);cx.lineTo(x+s[2]*W,s[1]*H);cx.stroke()}
}
const PAINTS=[["#111114","#8a8c96"],["#5a0a12","#d42a3a"],["#0a1838","#3b6fd0"],["#6f737c","#eef0f4"],["#0f2a1e","#2f8f62"]];

const SC_NEW=[
 // ---------------- NATURE ----------------
 {n:"Forêt brumeuse",c:"nature",r:.5,pos:"tl",d:(t,W,H,P,st)=>{
   cx.fillStyle=vgrad(0,H*.75,[[0,"#7ea6c4"],[.55,"#f2cfa8"],[1,"#f6e3c4"]]);cx.fillRect(0,0,W,H);
   glow(W*.7,H*.4,H*.4,"rgba(255,244,220,.8)","rgba(255,244,220,0)");cx.fillStyle="#fff7e6";cx.beginPath();cx.arc(W*.7,H*.4,H*.045,0,TAU);cx.fill();
   const C=["#a7b8c2","#8a9fab","#647f8d","#3f5966","#203743"];
   for(let L=0;L<5;L++){const base=H*(.5+.085*L),off=t*W*.006*(L+1),amp=H*(.07-.008*L),fr=(3+L)/W;
     cx.fillStyle=C[L];cx.beginPath();cx.moveTo(0,H);
     for(let x=0;x<=W+6;x+=6)cx.lineTo(x,base+ridge(x+off,L*3.1,amp,fr));cx.lineTo(W,H);cx.closePath();cx.fill();
     if(L>=2){const s=W*(.012+.007*L),o=off%s,i0=Math.floor(off/s);cx.beginPath();
       for(let x=-s-o,i=i0-1;x<W+s;x+=s,i++){const yb=base+ridge(x+off,L*3.1,amp,fr)+2,h=H*(.05+.025*L)*(.6+.4*hash(i+L*97));
         cx.moveTo(x,yb-h);cx.lineTo(x-h*.27,yb);cx.lineTo(x+h*.27,yb);cx.closePath()}cx.fill()}
     if(L>=1&&L<=3){cx.fillStyle=vgrad(base-H*.07,base+H*.09,[[0,"rgba(255,255,255,0)"],[.5,"rgba(255,255,255,"+(.28+.06*Math.sin(t*.3+L))+")"],[1,"rgba(255,255,255,0)"]]);cx.fillRect(0,base-H*.07,W,H*.16)}}
   if(!st.b){st.b=[];for(let i=0;i<6;i++)st.b.push([Math.random(),R2(.15,.35),R2(.006,.012),R2(0,TAU)])}
   cx.strokeStyle="#2b3a44";cx.lineWidth=Math.max(1,W*.0018);cx.beginPath();
   for(const b of st.b){const x=((b[0]+t*.012)%1.1)*W,y=b[1]*H+Math.sin(t*.5+b[3])*H*.01,s=b[2]*W,f=Math.sin(t*7+b[3])*s*.45;
     cx.moveTo(x-s,y-f);cx.quadraticCurveTo(x-s*.4,y-s*.1,x,y);cx.quadraticCurveTo(x+s*.4,y-s*.1,x+s,y-f)}cx.stroke()}},
 {n:"Océan au coucher",c:"nature",r:.5,pos:"tl",d:(t,W,H)=>{
   const y0=H*.6;cx.fillStyle=vgrad(0,y0,[[0,"#1e2a52"],[.55,"#e07a5f"],[1,"#f8c27a"]]);cx.fillRect(0,0,W,y0+1);
   const sx=W*.62,sy=y0-H*(.055+.02*Math.sin(t*.05));glow(sx,sy,H*.45,"rgba(255,210,150,.6)","rgba(255,210,150,0)");cx.fillStyle="#ffe9c2";cx.beginPath();cx.arc(sx,sy,H*.06,0,TAU);cx.fill();
   cx.fillStyle=vgrad(y0,H,[[0,"#c96f52"],[.35,"#4a3f6b"],[1,"#101a33"]]);cx.fillRect(0,y0,W,H-y0);
   for(let k=0;k<70;k++){const f=k/70,y=y0+Math.pow(f,1.6)*(H-y0),w=(H*.03+(y-y0)*.45)*(.35+.65*Math.abs(Math.sin(t*1.8+k*1.37)));
     cx.fillStyle="rgba(255,220,165,"+(.55*(1-f))+")";cx.fillRect(sx-w/2,y,w,Math.max(1,H*.004))}
   cx.lineWidth=1;for(let j=1;j<22;j++){const f=j/22,y=y0+Math.pow(f,1.5)*(H-y0);cx.strokeStyle="rgba(255,255,255,"+(.03+.09*f)+")";cx.beginPath();
     for(let x=0;x<=W+10;x+=10)cx.lineTo(x,y+Math.sin(x*(.02/(f+.2))*W/480+t*(.6+f)+j)*H*.004*(1+f*3));cx.stroke()}
   const bx=((.15+t*.004)%1.2)*W;cx.fillStyle="#1d1a2e";cx.beginPath();cx.moveTo(bx,y0-H*.045);cx.lineTo(bx+W*.012,y0-H*.004);cx.lineTo(bx-W*.01,y0-H*.004);cx.closePath();cx.fill();cx.fillRect(bx-W*.014,y0-H*.004,W*.03,H*.004)}},
 {n:"Aurore boréale",c:"nature",r:.5,pos:"bl",d:(t,W,H,P,st)=>{
   cx.fillStyle=vgrad(0,H,[[0,"#02040c"],[.7,"#0b1a2e"],[1,"#0e2238"]]);cx.fillRect(0,0,W,H);stars(st,W,H,t,160,.7);
   cx.globalCompositeOperation="lighter";const C=[[150,90,55],[172,90,55],[285,70,62]];
   for(let b=0;b<3;b++)for(let x=0;x<W;x+=5){const y=H*(.1+.07*b)+Math.sin(x*.004*480/W+t*.22+b*2)*H*.07+Math.sin(x*.011*480/W-t*.37+b)*H*.03,len=H*(.22+.12*Math.sin(x*.006*480/W+t*.3+b)),a=.3+.14*Math.sin(x*.02*480/W+t*.9+b*3);
     cx.fillStyle=vgrad(y,y+len,[[0,hsl(C[b][0],C[b][1],C[b][2],0)],[.25,hsl(C[b][0],C[b][1],C[b][2],a)],[1,hsl(C[b][0],C[b][1],C[b][2],0)]]);cx.fillRect(x,y,5,len)}
   cx.globalCompositeOperation="source-over";
   [["#0c1626",.66,.09,2.2],["#060b14",.74,.06,4.4]].forEach((m,i)=>{cx.fillStyle=m[0];cx.beginPath();cx.moveTo(0,H);for(let x=0;x<=W+6;x+=6)cx.lineTo(x,H*m[1]+ridge(x,m[3],H*m[2],(4+i*3)/W)-Math.abs(Math.sin(x*(9+i)/W+i))*H*.05);cx.lineTo(W,H);cx.closePath();cx.fill()});
   cx.fillStyle=vgrad(H*.84,H,[[0,"#0b1828"],[1,"#02050a"]]);cx.fillRect(0,H*.84,W,H*.16);
   for(let j=0;j<10;j++){cx.fillStyle="rgba(120,255,200,"+(.05+.04*Math.sin(t+j))+")";cx.fillRect(W*hash(j)*.9,H*(.86+j*.012),W*(.05+.1*hash(j+5)),1)}}},
 // ---------------- AI ----------------
 {n:"Réseau neuronal",c:"ia",r:.6,pos:"bl",d:(t,W,H,P,st,dt)=>{
   const g=cx.createRadialGradient(W*.66,H*.46,0,W*.66,H*.46,W*.7);g.addColorStop(0,"#0d1440");g.addColorStop(1,"#02030a");cx.fillStyle=g;cx.fillRect(0,0,W,H);
   if(!st.p){const N=150;st.p=[];for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.39996;st.p.push([Math.cos(a)*r,y,Math.sin(a)*r])}
     st.e=[];for(let i=0;i<N;i++){const d=st.p.map((q,j)=>[j,(q[0]-st.p[i][0])**2+(q[1]-st.p[i][1])**2+(q[2]-st.p[i][2])**2]).sort((a,b)=>a[1]-b[1]);for(let k=1;k<=3;k++)if(d[k][0]>i)st.e.push([i,d[k][0]])}
     st.pu=[];for(let i=0;i<28;i++)st.pu.push([Math.floor(Math.random()*st.e.length),Math.random(),R2(.4,1)])}
   const ry=t*.15,rx=.35+.12*Math.sin(t*.1),cy=Math.cos(ry),sy=Math.sin(ry),cxr=Math.cos(rx),sxr=Math.sin(rx),R=H*.33,ox=W*.66,oy=H*.46;
   const pr=st.p.map(q=>{let x=q[0]*cy+q[2]*sy,z=-q[0]*sy+q[2]*cy,y=q[1]*cxr-z*sxr;z=q[1]*sxr+z*cxr;const f=1.6/(2.4-z);return[ox+x*R*f,oy+y*R*f,z]});
   const B=[[],[],[]];for(const e of st.e){const z=(pr[e[0]][2]+pr[e[1]][2])/2;B[z<-.3?0:z<.3?1:2].push(e)}
   B.forEach((arr,k)=>{cx.strokeStyle=hsl(195,95,62,[.07,.16,.32][k]);cx.lineWidth=k===2?1.3:1;cx.beginPath();for(const e of arr){cx.moveTo(pr[e[0]][0],pr[e[0]][1]);cx.lineTo(pr[e[1]][0],pr[e[1]][1])}cx.stroke()});
   for(const q of pr){const d=(q[2]+1)/2;cx.fillStyle=hsl(200+60*d,90,70,.3+.6*d);cx.beginPath();cx.arc(q[0],q[1],1+2*d,0,TAU);cx.fill()}
   cx.globalCompositeOperation="lighter";
   for(const u of st.pu){u[1]+=u[2]*dt;if(u[1]>1){u[0]=Math.floor(Math.random()*st.e.length);u[1]=0}const e=st.e[u[0]],a=pr[e[0]],b=pr[e[1]],x=a[0]+(b[0]-a[0])*u[1],y=a[1]+(b[1]-a[1])*u[1];glow(x,y,H*.025,"rgba(190,120,255,.9)","rgba(190,120,255,0)")}
   cx.strokeStyle="rgba(120,200,255,.25)";cx.setLineDash([4,10]);cx.lineDashOffset=-t*20;cx.beginPath();cx.ellipse(ox,oy,R*1.25,R*.35,-.25,0,TAU);cx.stroke();cx.setLineDash([]);
   cx.globalCompositeOperation="source-over"}},
 {n:"Orbe IA",c:"ia",r:.5,pos:"bl",d:(t,W,H,P,st)=>{
   cx.fillStyle="#04030b";cx.fillRect(0,0,W,H);const ox=W*.64,oy=H*.45,R=H*.27;
   glow(ox,oy,R*2.2,"rgba(80,60,200,.25)","rgba(80,60,200,0)");
   cx.globalCompositeOperation="lighter";const C=[[190,95,60],[265,85,66],[320,85,62],[210,95,62]];
   C.forEach((c,k)=>{cx.beginPath();for(let a=0;a<=TAU+.01;a+=.08){const r=R*(.8+.09*Math.sin(3*a+t*(.9+.2*k)+k)+.06*Math.sin(5*a-t*(1.3+.15*k)+k*2)+.04*Math.sin(2*a+t*.5));const x=ox+Math.cos(a)*r,y=oy+Math.sin(a)*r;a?cx.lineTo(x,y):cx.moveTo(x,y)}
     const g=cx.createRadialGradient(ox,oy,R*.1,ox,oy,R*1.1);g.addColorStop(0,hsl(c[0],c[1],c[2],.05));g.addColorStop(.7,hsl(c[0],c[1],c[2],.38));g.addColorStop(1,hsl(c[0],c[1],c[2],0));cx.fillStyle=g;cx.fill()});
   glow(ox,oy,R*.5,"rgba(255,255,255,.55)","rgba(255,255,255,0)");
   if(!st.q){st.q=[];for(let i=0;i<70;i++)st.q.push([R2(0,TAU),R2(.15,.45),R2(1.15,1.6),R2(.6,1.6)])}
   for(const q of st.q){const a=q[0]+t*q[1],rr=R*q[2],x=Math.cos(a)*rr,y=Math.sin(a)*rr*.32,c=Math.cos(.3),s=Math.sin(.3);cx.fillStyle="rgba(180,200,255,"+(.25+.35*Math.sin(a*2))+")";cx.beginPath();cx.arc(ox+x*c-y*s,oy+x*s+y*c,q[3],0,TAU);cx.fill()}
   cx.globalCompositeOperation="source-over"}},
 {n:"Grille du futur",c:"ia",r:.5,pos:"tl",d:(t,W,H,P,st)=>{
   const hz=H*.56;cx.fillStyle=vgrad(0,hz,[[0,"#05010f"],[1,"#2a0b4a"]]);cx.fillRect(0,0,W,hz);stars(st,W,H,t,90,.45);
   const sx=W*.66,sy=hz-H*.02,sr=H*.2,g=cx.createLinearGradient(0,sy-sr,0,sy);g.addColorStop(0,"#ffd36e");g.addColorStop(1,"#ff3d8b");
   cx.save();cx.beginPath();cx.rect(0,0,W,hz);cx.clip();cx.fillStyle=g;cx.beginPath();cx.arc(sx,sy,sr,Math.PI,0);cx.fill();
   cx.fillStyle="#2a0b4a";for(let k=0;k<6;k++){const y=sy-sr*.08-k*sr*.14,h=sr*(.07-.009*k)*(1+.3*Math.sin(t*2+k));cx.fillRect(sx-sr,y,sr*2,h)}cx.restore();
   cx.fillStyle=vgrad(hz,H,[[0,"#14052a"],[1,"#020008"]]);cx.fillRect(0,hz,W,H-hz);
   cx.globalCompositeOperation="lighter";cx.lineWidth=1;
   for(let i=-24;i<=24;i++){cx.strokeStyle="rgba(80,220,255,.35)";cx.beginPath();cx.moveTo(W/2+i*W*.01,hz);cx.lineTo(W/2+i*W*.12,H);cx.stroke()}
   for(let k=0;k<18;k++){const z=((k+t*1.4)%18)/18,y=hz+(H-hz)*Math.pow(z,2.4);cx.strokeStyle="rgba(255,60,180,"+(.1+.55*z)+")";cx.beginPath();cx.moveTo(0,y);cx.lineTo(W,y);cx.stroke()}
   cx.fillStyle="rgba(255,80,200,.5)";cx.fillRect(0,hz-1,W,2);glow(W/2,hz,W*.5,"rgba(255,60,180,.18)","rgba(255,60,180,0)");
   if(!st.d){st.d=[];for(let i=0;i<26;i++)st.d.push([Math.random(),Math.random(),R2(.05,.15),R2(.03,.1)])}
   for(const d of st.d){const y=((d[1]+t*d[3])%1)*hz;cx.fillStyle="rgba(120,230,255,.35)";cx.fillRect(d[0]*W,y,1,d[2]*H*.4)}
   cx.globalCompositeOperation="source-over"}},
 // ---------------- LUXURY CARS ----------------
 {n:"Route de nuit",c:"auto",r:.6,pos:"tl",d:(t,W,H,P,st)=>{
   cx.fillStyle=vgrad(0,H*.74,[[0,"#03050c"],[1,"#141c36"]]);cx.fillRect(0,0,W,H);stars(st,W,H,t,70,.4);
   cx.fillStyle="#f4f1e6";cx.beginPath();cx.arc(W*.82,H*.16,H*.035,0,TAU);cx.fill();glow(W*.82,H*.16,H*.15,"rgba(240,235,210,.18)","rgba(240,235,210,0)");
   if(!st.bd){st.bd=[];let x=0;while(x<1.6){const w=R2(.025,.06),h=R2(.08,.26);st.bd.push([x,w,h]);x+=w+R2(.003,.01)}}
   const off=(t*W*.03)%(W*1.6);cx.fillStyle="#0b1122";
   for(const b of st.bd){for(const rep of [0,W*1.6]){const x=b[0]*W-off+rep;if(x>W||x+b[1]*W<0)continue;cx.fillRect(x,H*.72-b[2]*H,b[1]*W,b[2]*H)}}
   cx.fillStyle="rgba(255,210,130,.55)";
   for(let bi=0;bi<st.bd.length;bi++){const b=st.bd[bi];for(const rep of [0,W*1.6]){const x=b[0]*W-off+rep;if(x>W||x+b[1]*W<0)continue;
     for(let r=0;r<8;r++)for(let c=0;c<3;c++)if(hash(bi*31+r*7+c)>.62&&(r+1)*H*.022<b[2]*H)cx.fillRect(x+(c+.5)*b[1]*W/3.4,H*.72-b[2]*H+(r+1)*H*.022,Math.max(1,W*.003),Math.max(1,H*.006))}}
   road(t,W,H,st,false);
   const LP=W*.6,lo=(t*W*.7)%LP;
   for(let x=W-lo+LP*.2;x>-LP;x-=LP){cx.strokeStyle="#20242e";cx.lineWidth=Math.max(1,W*.003);cx.beginPath();cx.moveTo(x,H*.74);cx.lineTo(x,H*.4);cx.lineTo(x+W*.035,H*.4);cx.stroke();
     cx.globalCompositeOperation="lighter";glow(x+W*.035,H*.41,H*.16,"rgba(255,200,120,.35)","rgba(255,200,120,0)");cx.globalCompositeOperation="source-over"}
   const L=W*.38,x=W*.4,y=H*.87+Math.sin(t*13)*H*.0015;drawCar(x,y,L,PAINTS[st.pc??(st.pc=1+Math.floor(Math.random()*(PAINTS.length-1)))],t*W*.9/(.074*L),true,null)}},
 {n:"Côte au coucher",c:"auto",r:.6,pos:"tl",d:(t,W,H,P,st)=>{
   cx.fillStyle=vgrad(0,H*.6,[[0,"#2a3b6e"],[.6,"#f08a5d"],[1,"#ffd08a"]]);cx.fillRect(0,0,W,H*.6);
   glow(W*.75,H*.52,H*.4,"rgba(255,220,160,.6)","rgba(255,220,160,0)");cx.fillStyle="#fff0cf";cx.beginPath();cx.arc(W*.75,H*.53,H*.06,0,TAU);cx.fill();
   cx.fillStyle=vgrad(H*.58,H*.74,[[0,"#d77a5a"],[1,"#2b2f55"]]);cx.fillRect(0,H*.58,W,H*.16);
   for(let k=0;k<30;k++){const f=k/30,y=H*.58+f*H*.16,w=(H*.02+f*H*.14)*(.4+.6*Math.abs(Math.sin(t*2+k*1.3)));cx.fillStyle="rgba(255,225,170,"+(.5*(1-f))+")";cx.fillRect(W*.75-w/2,y,w,Math.max(1,H*.004))}
   cx.fillStyle="#3b2a3a";cx.beginPath();cx.moveTo(0,H*.6);for(let x=0;x<=W*.35;x+=6)cx.lineTo(x,H*.6-Math.max(0,ridge(x,1.3,H*.06,6/W)+H*.02)*(1-x/(W*.35)));cx.lineTo(W*.35,H*.6);cx.closePath();cx.fill();
   road(t,W,H,st,true);
   const PP=W*.09,po=(t*W*1.1)%PP;cx.fillStyle="#c8ccd4";for(let x=W-po;x>-PP;x-=PP)cx.fillRect(x,H*.725,Math.max(1,W*.004),H*.02);cx.fillRect(0,H*.722,W,Math.max(1,H*.004));
   const TP=W*.75,to=(t*W*.5)%TP;for(let x=W-to+TP*.5;x>-TP;x-=TP){cx.strokeStyle="#1f1a22";cx.lineWidth=Math.max(2,W*.006);cx.beginPath();cx.moveTo(x,H*.74);cx.quadraticCurveTo(x+W*.01,H*.5,x-W*.005,H*.38);cx.stroke();
     cx.fillStyle="#1f1a22";for(let k=0;k<6;k++){const a=-2.6+k*.85;cx.beginPath();cx.ellipse(x-W*.005+Math.cos(a)*W*.035,H*.38+Math.sin(a)*H*.03+H*.02,W*.04,H*.012,a,0,TAU);cx.fill()}}
   const L=W*.38,x=W*.36,y=H*.87+Math.sin(t*13)*H*.0015;drawCar(x,y,L,PAINTS[st.pc??(st.pc=1)],t*W*.9/(.074*L),false,null)}},
 {n:"Vitrine",c:"auto",r:.6,pos:"tl",d:(t,W,H,P,st)=>{
   const g=cx.createRadialGradient(W*.55,H*.15,0,W*.55,H*.15,W*.8);g.addColorStop(0,"#2c2c33");g.addColorStop(1,"#040405");cx.fillStyle=g;cx.fillRect(0,0,W,H);
   const fy=H*.76;cx.fillStyle=vgrad(fy,H,[[0,"#121216"],[1,"#020203"]]);cx.fillRect(0,fy,W,H-fy);
   cx.globalCompositeOperation="lighter";const cg=cx.createLinearGradient(0,0,0,fy);cg.addColorStop(0,"rgba(255,255,255,.2)");cg.addColorStop(1,"rgba(255,255,255,.05)");
   cx.fillStyle=cg;cx.beginPath();cx.moveTo(W*.5,0);cx.lineTo(W*.6,0);cx.lineTo(W*.9,fy);cx.lineTo(W*.2,fy);cx.closePath();cx.fill();
   cx.fillStyle="rgba(255,255,255,.1)";cx.beginPath();cx.ellipse(W*.55,fy+H*.02,W*.36,H*.05,0,0,TAU);cx.fill();cx.globalCompositeOperation="source-over";
   const pc=PAINTS[st.pc??(st.pc=1+Math.floor(Math.random()*(PAINTS.length-1)))],L=W*.52,x=W*.55-L/2,sw=((t*.18)%1.8)-.4;
   cx.save();cx.translate(0,fy*2);cx.scale(1,-1);cx.globalAlpha=.22;drawCar(x,fy,L,pc,0,false,null);cx.restore();
   cx.fillStyle=vgrad(fy,fy+H*.2,[[0,"rgba(4,4,5,.3)"],[1,"rgba(4,4,5,1)"]]);cx.fillRect(0,fy,W,H*.2);
   drawCar(x,fy,L,pc,.4,false,sw);
   cx.globalCompositeOperation="lighter";glow(x+.965*L,fy-.122*L,.09*L,"rgba(200,230,255,"+(.25+.2*Math.sin(t*1.2))+")","rgba(200,230,255,0)");cx.globalCompositeOperation="source-over"}}
];
const SC_MOD=[
 {n:"Fluide",r:.22,d:(t,W,H,P)=>{
   cx.fillStyle=hsl(P[0],45,12);cx.fillRect(0,0,W,H);
   const B=[[P[0],.2,.3],[P[1],.8,.25],[P[2],.6,.8],[P[0]+dh(P[0],P[2])/2,.15,.85],[P[1],.45,.5],[P[2],.95,.6]];
   B.forEach((b,i)=>{const x=W*(b[1]+.2*Math.sin(t*.11+i*1.3)),y=H*(b[2]+.2*Math.cos(t*.09+i*2.1)),r=Math.max(W,H)*(.4+.1*Math.sin(t*.17+i));
     const g=cx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,hsl(b[0],85,58,.85));g.addColorStop(1,hsl(b[0],85,50,0));cx.fillStyle=g;cx.fillRect(0,0,W,H)})}},
 {n:"Verre",r:.7,d:(t,W,H,P,st)=>{
   const bg=cx.createLinearGradient(0,0,W,H);bg.addColorStop(0,hsl(P[2],40,9));bg.addColorStop(1,hsl(P[0],40,15));cx.fillStyle=bg;cx.fillRect(0,0,W,H);
   if(!st.o){st.o=[];for(let i=0;i<12;i++)st.o.push({x:Math.random(),y:.15+Math.random()*.7,z:.25+Math.random()*.75,c:P[i%3]+(Math.random()*20-10),ph:Math.random()*TAU});st.o.sort((a,b)=>a.z-b.z)}
   for(const o of st.o){const r=H*(.05+.17*o.z),x=(((o.x+t*.006*o.z)%1.3)+1.3)%1.3*W-.15*W,y=o.y*H+Math.sin(t*.25*o.z+o.ph)*H*.05,a=.3+.65*o.z;
     const g=cx.createRadialGradient(x-r*.35,y-r*.4,r*.08,x,y,r);g.addColorStop(0,hsl(o.c,90,80,a));g.addColorStop(.55,hsl(o.c,85,55,a));g.addColorStop(1,hsl(o.c,80,25,a));
     cx.fillStyle=g;cx.beginPath();cx.arc(x,y,r,0,TAU);cx.fill();
     cx.strokeStyle="rgba(255,255,255,"+(.2*o.z)+")";cx.lineWidth=Math.max(1,r*.035);cx.stroke();
     const hx=x-r*.38,hy=y-r*.42,hg=cx.createRadialGradient(hx,hy,0,hx,hy,r*.45);hg.addColorStop(0,"rgba(255,255,255,"+(.6*o.z)+")");hg.addColorStop(1,"rgba(255,255,255,0)");
     cx.fillStyle=hg;cx.beginPath();cx.ellipse(hx,hy,r*.42,r*.26,-.6,0,TAU);cx.fill()}}},
 {n:"Vagues",r:.5,d:(t,W,H,P)=>{
   const sky=cx.createLinearGradient(0,0,0,H);sky.addColorStop(0,hsl(P[2],55,20));sky.addColorStop(1,hsl(P[0],70,42));cx.fillStyle=sky;cx.fillRect(0,0,W,H);
   for(let k=0;k<7;k++){const base=H*(.14+.125*k),hue=P[0]+dh(P[0],P[1])*k/6;
     const wave=off=>{cx.beginPath();cx.moveTo(0,H);for(let x=0;x<=W+8;x+=8){const u=x/W*TAU;cx.lineTo(x,base+off+Math.sin(u*(.8+.15*k)+t*.12*(1+k*.15)+k)*H*.05+Math.sin(u*1.7-t*.08+k*1.7)*H*.025)}cx.lineTo(W,H);cx.closePath()};
     wave(-H*.018);cx.fillStyle="rgba(0,0,0,.22)";cx.fill();
     wave(0);const g=cx.createLinearGradient(0,base-H*.08,0,base+H*.25);g.addColorStop(0,hsl(hue,75,62-3*k));g.addColorStop(1,hsl(hue,65,32-2*k));cx.fillStyle=g;cx.fill();
     cx.strokeStyle="rgba(255,255,255,.18)";cx.lineWidth=1;cx.stroke()}}},
 {n:"Constellation",r:.7,d:(t,W,H,P,st,dt)=>{
   const bg=cx.createRadialGradient(W*.6,H*.4,0,W*.6,H*.4,W*.8);bg.addColorStop(0,hsl(P[2],50,13));bg.addColorStop(1,"#04050a");cx.fillStyle=bg;cx.fillRect(0,0,W,H);
   if(!st.p){st.p=[];for(let i=0;i<80;i++)st.p.push({x:Math.random(),y:Math.random(),z:.3+Math.random()*.7,vx:(Math.random()-.5)*.02,vy:(Math.random()-.5)*.015})}
   const ps=st.p,L=W*.12;for(const q of ps){q.x=((q.x+q.vx*dt*q.z)%1+1)%1;q.y=((q.y+q.vy*dt*q.z)%1+1)%1}
   cx.globalCompositeOperation="lighter";cx.lineWidth=1;
   for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){const a=ps[i],b=ps[j],dx=(a.x-b.x)*W,dy=(a.y-b.y)*H,d=Math.sqrt(dx*dx+dy*dy);
     if(d<L){cx.strokeStyle=hsl(P[0]+dh(P[0],P[1])*a.y,90,68,(1-d/L)*.4*Math.min(a.z,b.z));cx.beginPath();cx.moveTo(a.x*W,a.y*H);cx.lineTo(b.x*W,b.y*H);cx.stroke()}}
   for(const q of ps){const r=1+2.6*q.z,x=q.x*W,y=q.y*H;cx.fillStyle=hsl(P[1],90,75,.12);cx.beginPath();cx.arc(x,y,r*3.5,0,TAU);cx.fill();cx.fillStyle=hsl(P[1],80,88,.95);cx.beginPath();cx.arc(x,y,r,0,TAU);cx.fill()}
   cx.globalCompositeOperation="source-over"}},
 {n:"Anneaux",r:.6,d:(t,W,H,P)=>{
   const bg=cx.createRadialGradient(W*.64,H*.46,0,W*.64,H*.46,W*.7);bg.addColorStop(0,hsl(P[0],40,11));bg.addColorStop(1,"#050507");cx.fillStyle=bg;cx.fillRect(0,0,W,H);
   const ox=W*.64,oy=H*.46;cx.lineCap="round";cx.globalCompositeOperation="lighter";
   for(let i=0;i<16;i++){const r=H*(.07+.024*i),len=(.2+.55*(.5+.5*Math.sin(t*.35+i*.7)))*TAU,st0=t*(.12+.035*i)*(i%2?1:-1)+i*.9,hue=P[0]+dh(P[0],P[2])*i/15;
     cx.strokeStyle=hsl(hue,90,60,.13);cx.lineWidth=H*.03;cx.beginPath();cx.arc(ox,oy,r,st0,st0+len);cx.stroke();
     cx.strokeStyle=hsl(hue,90,64,.9);cx.lineWidth=H*.009;cx.beginPath();cx.arc(ox,oy,r,st0,st0+len);cx.stroke()}
   cx.globalCompositeOperation="source-over";cx.lineCap="butt"}},
 {n:"Horizon",r:.5,d:(t,W,H,P)=>{
   const sky=cx.createLinearGradient(0,0,0,H*.7);sky.addColorStop(0,hsl(P[2],55,24));sky.addColorStop(.6,hsl(P[0],75,55));sky.addColorStop(1,hsl(P[1],90,72));cx.fillStyle=sky;cx.fillRect(0,0,W,H);
   const sx=W*.68,sy=H*(.5-.04*Math.sin(t*.05)),gl=cx.createRadialGradient(sx,sy,0,sx,sy,H*.6);gl.addColorStop(0,"rgba(255,236,200,.75)");gl.addColorStop(1,"rgba(255,236,200,0)");cx.fillStyle=gl;cx.fillRect(0,0,W,H);
   cx.fillStyle="#fff3dc";cx.beginPath();cx.arc(sx,sy,H*.07,0,TAU);cx.fill();
   for(let k=0;k<4;k++){const base=H*(.6+.11*k);cx.beginPath();cx.moveTo(0,H);
     for(let x=0;x<=W+8;x+=8)cx.lineTo(x,base+Math.sin(x/W*TAU*(.7+.25*k)+t*.03*(k+1)+k*2)*H*.05+Math.sin(x/W*TAU*2.1-t*.02*(k+1))*H*.012);
     cx.lineTo(W,H);cx.closePath();const g=cx.createLinearGradient(0,base-H*.06,0,H);g.addColorStop(0,hsl(P[1]-8-k*4,70-k*8,58-k*11));g.addColorStop(1,hsl(P[0],55-k*5,26-k*4));cx.fillStyle=g;cx.fill()}}}
];
// ---------------- CLASSIQUE (the first animations) ----------------
function star8(x,y,r,rot){cx.beginPath();for(let k=0;k<16;k++){const a=rot+k*Math.PI/8,rr=k%2?r*.72:r;cx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}cx.closePath()}
const SC_CLA=[
 {n:"Aurore",r:.4,d:(t,W,H,P)=>{cx.fillStyle="#06060c";cx.fillRect(0,0,W,H);cx.globalCompositeOperation="lighter";
   for(let i=0;i<5;i++){const x=W*(.5+.4*Math.sin(t*.07*(i+1)+i*1.7)),y=H*(.5+.38*Math.cos(t*.05*(i+2)+i*2.3)),r=Math.max(W,H)*(.42+.12*Math.sin(t*.13+i));
     const g=cx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,hsl(P[i%3]+i*8,95,58,.55));g.addColorStop(1,hsl(P[i%3],95,40,0));cx.fillStyle=g;cx.fillRect(0,0,W,H)}
   cx.globalCompositeOperation="source-over"}},
 {n:"Mosaïque",r:.6,d:(t,W,H,P)=>{cx.fillStyle="#0b0b14";cx.fillRect(0,0,W,H);const s=H/5.5,mx=W*(.5+.3*Math.sin(t*.1)),my=H*(.5+.3*Math.cos(t*.13)),d1=dh(P[0],P[1]);
   for(let y=-1;y*s<H+s;y++)for(let x=-1;x*s<W+s;x++){const px=x*s+(y%2?s/2:0),py=y*s,d=Math.hypot(px-mx,py-my)/s,v=Math.sin(d*.9-t*1.1);
     cx.fillStyle=hsl(P[0]+d1*(v+1)/2,80,46+v*8,.9);star8(px,py,s*(.3+.08*v),t*.15+v*.4);cx.fill();
     cx.fillStyle=hsl(P[2],90,62,.9);cx.beginPath();cx.arc(px,py,s*.07,0,TAU);cx.fill()}}},
 {n:"Dunes du Sahara",r:.5,d:(t,W,H,P)=>{const g=cx.createLinearGradient(0,0,0,H*.65);g.addColorStop(0,hsl(P[2]+20,60,34));g.addColorStop(.55,hsl(P[0]+10,80,58));g.addColorStop(1,hsl(P[1],95,68));cx.fillStyle=g;cx.fillRect(0,0,W,H);
   cx.fillStyle=hsl(48,100,84,.95);cx.beginPath();cx.arc(W*.72,H*(.4+.02*Math.sin(t*.2)),H*.09,0,TAU);cx.fill();
   for(let k=0;k<5;k++){const base=H*(.52+.1*k);cx.beginPath();cx.moveTo(0,H);
     for(let x=0;x<=W+10;x+=10)cx.lineTo(x,base+Math.sin(x*.005*480/W*(1+k*.35)+t*.06*(k+1)+k*2)*H*.045+Math.sin(x*.013*480/W-t*.04*(k+1))*H*.015);
     cx.lineTo(W,H);cx.closePath();cx.fillStyle=hsl(32-k*5,72-k*6,52-k*8);cx.fill()}}},
 {n:"Soie",r:.6,d:(t,W,H,P)=>{cx.fillStyle="#07070d";cx.fillRect(0,0,W,H);cx.globalCompositeOperation="lighter";cx.lineWidth=1.4;
   for(let j=0;j<34;j++){cx.strokeStyle=hsl(P[0]+dh(P[0],P[2])*j/33,95,58,.28);cx.beginPath();
     for(let x=0;x<=W+12;x+=12){const u=x*480/W,y=H/2+Math.sin(u*.006+t*.5+j*.12)*H*.2*Math.sin(t*.09+j*.06)+Math.sin(u*.012-t*.35+j*.2)*H*.08;x?cx.lineTo(x,y):cx.moveTo(x,y)}cx.stroke()}
   cx.globalCompositeOperation="source-over"}},
 {n:"Formes",r:.6,d:(t,W,H,P,st)=>{const g=cx.createLinearGradient(0,0,W,H);g.addColorStop(0,hsl(P[2],55,18));g.addColorStop(1,hsl(P[0],55,16));cx.fillStyle=g;cx.fillRect(0,0,W,H);
   if(!st.sh){st.sh=[];for(let i=0;i<36;i++)st.sh.push({x:Math.random(),y:Math.random(),s:.03+Math.random()*.07,k:i%4,c:i%3,v:.015+Math.random()*.03,r:Math.random()*6})}
   for(const o of st.sh){const s=o.s*H,x=o.x*W+Math.sin(t*.3+o.r)*s,y=((o.y-t*o.v)%1.2+1.2)%1.2*H-.1*H;
     cx.save();cx.translate(x,y);cx.rotate(o.r+t*.4);cx.fillStyle=hsl(P[o.c],90,62,.9);cx.strokeStyle=cx.fillStyle;cx.lineWidth=s*.18;cx.beginPath();
     if(o.k===0){cx.arc(0,0,s*.5,0,TAU);cx.fill()}else if(o.k===1){cx.arc(0,0,s*.45,0,TAU);cx.stroke()}
     else if(o.k===2){cx.moveTo(0,-s*.55);cx.lineTo(s*.5,s*.4);cx.lineTo(-s*.5,s*.4);cx.closePath();cx.fill()}else{cx.rect(-s*.4,-s*.4,s*.8,s*.8);cx.fill()}
     cx.restore()}}}
];
SC_MOD.forEach(s=>{s.c="moderne";s.pos="bl"});
SC_CLA.forEach(s=>{s.c="classique";s.pos="bl"});
const ALL=SC_NEW.concat(SC_MOD,SC_CLA);
const CATS=[["affiches","Affiches : nouveautés films, séries & YouTube"],["vnature","Vidéos : Nature & ciel"],["tout","Photos : tout"],["pnature","Photos : Nature"],["pfutur","Photos : Espace & villes"],["pauto","Photos : Voitures"],["anim","Animées : tout"],["auto","Animées : Voitures"],["moderne","Animées : Moderne"],["classique","Animées : Classique"],["nature","Animées : Nature"],["ia","Animées : IA"]];
const CATN={nature:"Nature",ia:"IA",auto:"Voitures",moderne:"Moderne",classique:"Classique"};


// ---------------- PHOTOS (real pictures from Wikimedia Commons "featured pictures", free licences) ----------------
const PH_F={pnature:["Featured_pictures_of_landscapes","Featured_pictures_of_mountains","Featured_pictures_of_coasts","Featured_pictures_of_volcanoes","Featured_pictures_of_islands"],
  pfutur:["Featured_pictures_of_astronomy","Featured_pictures_of_cityscapes"],
  pauto:["Featured_pictures_of_automobiles"]};
const PH_N={pnature:"Nature",pfutur:"Espace & villes",pauto:"Voitures"};
const PH_FB={pnature:"nature",pfutur:"ia",pauto:"auto",tout:"anim"};
const esc=x=>String(x==null?"":x).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const strip=x=>String(x||"").replace(/<[^>]*>/g,"").replace(/\s+/g," ").trim();
function fetchCat(cat){
  const letters="ABCDEFGHIKLMNOPRSTV",pre=Math.random()<.5?"":letters[Math.floor(Math.random()*letters.length)];
  const url="https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=categorymembers&gcmtype=file&gcmlimit=50&gcmtitle=Category:"+cat+
    (pre?"&gcmsort=sortkey&gcmstartsortkeyprefix="+pre:"")+"&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1920&iiextmetadatafilter=Artist|LicenseShortName";
  return fetch(url).then(r=>r.json()).then(j=>{const out=[];const pg=(j.query&&j.query.pages)||{};
    for(const k in pg){const ii=pg[k].imageinfo&&pg[k].imageinfo[0];if(!ii||!ii.thumburl||ii.width<ii.height*1.25)continue;
      const m=ii.extmetadata||{};out.push({u:ii.thumburl,a:strip(m.Artist&&m.Artist.value).slice(0,60)||"Wikimedia Commons",l:strip(m.LicenseShortName&&m.LicenseShortName.value)||"Licence libre"})}
    return out});
}
const FRESH=3*3600e3; // new photos from the internet every 3 hours
function loadFam(f){
  const key="darph_"+f;
  let c=null;try{c=JSON.parse(localStorage.getItem(key)||"null")}catch(e){}
  const ok=c&&c.items&&c.items.length>8;
  if(ok&&Date.now()-c.at<FRESH)return Promise.resolve(c.items);
  if(ok)try{c.at=Date.now()-FRESH+600e3;localStorage.setItem(key,JSON.stringify(c))}catch(e){}
  const p=Promise.all(PH_F[f].map(c=>fetchCat(c).catch(()=>[]))).then(a=>{const items=[].concat(...a).sort(()=>Math.random()-.5).slice(0,150);
    if(items.length)try{localStorage.setItem(key,JSON.stringify({at:Date.now(),items}))}catch(e){}return items});
  if(ok){p.catch(()=>{});return Promise.resolve(c.items)}return p;
}

// themed photos for one app (search on Commons, "Quality images" first so they stay beautiful)
function fetchSearch(q){
  const url="https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30&gsrsort=random&gsrsearch="+encodeURIComponent(q+" filetype:bitmap")+
    "&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1280&iiextmetadatafilter=Artist|LicenseShortName";
  return fetch(url).then(r=>r.json()).then(j=>{const out=[];const pg=(j.query&&j.query.pages)||{};
    for(const k in pg){const ii=pg[k].imageinfo&&pg[k].imageinfo[0];if(!ii||!ii.thumburl||ii.width<ii.height*1.25||ii.width<1200)continue;
      const m=ii.extmetadata||{};out.push({u:ii.thumburl,a:strip(m.Artist&&m.Artist.value).slice(0,60)||"Wikimedia Commons",l:strip(m.LicenseShortName&&m.LicenseShortName.value)||"Licence libre"})}
    return out});
}
function loadTheme(key,terms){
  const ck="darth_"+key;
  let c=null;try{c=JSON.parse(localStorage.getItem(ck)||"null")}catch(e){}
  const ok=c&&c.items&&c.items.length>5;
  if(ok&&Date.now()-c.at<FRESH)return Promise.resolve(c.items.sort(()=>Math.random()-.5));
  const run=suf=>Promise.all(terms.map(t=>fetchSearch(t+suf).catch(()=>[]))).then(a=>{const seen={},out=[];[].concat(...a).forEach(x=>{if(!seen[x.u]){seen[x.u]=1;out.push(x)}});return out});
  const fresh=()=>run(" incategory:Quality_images").then(it=>it.length>=8?it:run("").then(b=>it.concat(b.filter(x=>!it.some(y=>y.u===x.u)))))
    .then(items=>{items=items.sort(()=>Math.random()-.5).slice(0,80);if(items.length)try{localStorage.setItem(ck,JSON.stringify({at:Date.now(),items}))}catch(e){}return items});
  // old photos show at once, new ones are fetched in the background for next time
  if(ok)try{c.at=Date.now()-FRESH+600e3;localStorage.setItem(ck,JSON.stringify(c))}catch(e){} // one refresh at a time
  const p=fresh();if(ok){p.catch(()=>{});return Promise.resolve(c.items.sort(()=>Math.random()-.5))}return p;
}

// ---------------- VIDEOS (Wikimedia Commons, played from the 720p transcode so it stays light) ----------------
const VD_F=["Featured_media_of_time-lapse_videos","Featured_media_of_nature","Time-lapse_videos_of_sunsets","Time-lapse_videos_of_clouds","Time-lapse_videos_of_sky"];
function fetchVidCat(cat){
  const url="https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=categorymembers&gcmtype=file&gcmlimit=40&gcmtitle=Category:"+cat+
    "&prop=videoinfo&viprop=url|size|derivatives|extmetadata&viextmetadatafilter=Artist|LicenseShortName";
  return fetch(url).then(r=>r.json()).then(j=>{const out=[];const pg=(j.query&&j.query.pages)||{};
    for(const k in pg){const v=pg[k].videoinfo&&pg[k].videoinfo[0];if(!v||!v.derivatives||!v.width||v.width<v.height*1.3)continue;
      if(v.duration&&v.duration<6)continue;
      const d=v.derivatives.filter(x=>/webm/.test(x.type||"")&&x.height&&x.height<=720).sort((a,b)=>(b.height-a.height)||((/vp9/.test(b.type)?1:0)-(/vp9/.test(a.type)?1:0)))[0];
      if(!d)continue;const m=v.extmetadata||{};
      out.push({u:d.src,a:strip(m.Artist&&m.Artist.value).slice(0,60)||"Wikimedia Commons",l:strip(m.LicenseShortName&&m.LicenseShortName.value)||"Licence libre",dur:v.duration||30})}
    return out});
}
function loadVids(){
  const key="darvd";
  try{const c=JSON.parse(localStorage.getItem(key)||"null");if(c&&c.items&&c.items.length>4&&Date.now()-c.at<24*3600e3)return Promise.resolve(c.items)}catch(e){}
  return Promise.all(VD_F.map(c=>fetchVidCat(c).catch(()=>[]))).then(a=>{const seen={},items=[];for(const it of [].concat(...a))if(!seen[it.u]){seen[it.u]=1;items.push(it)}
    if(items.length)try{localStorage.setItem(key,JSON.stringify({at:Date.now(),items:items.slice(0,120)}))}catch(e){}return items});
}
// ---------------- engine ----------------
const CSS=`#darSaver{position:fixed;inset:0;z-index:50;background:#000;display:none;direction:ltr;font-family:Roboto,"Helvetica Neue",Arial,sans-serif;color:#fff}
#darSaver.on{display:block}
#darSaver canvas{position:absolute;inset:0;width:100%;height:100%;transition:opacity 1.2s ease}
#darSaver video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.4s ease}
#darSaver .ph{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transform-origin:center;will-change:transform,opacity}
#darSaver .pt{position:absolute;z-index:1;left:3.2rem;top:2.6rem;max-width:56%;color:#fff;text-shadow:0 .2rem 1.4rem #000a;opacity:0;transition:opacity .8s}#darSaver .pt.on{opacity:1}#darSaver .pt span{font-size:1.2rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#ffffffc8}#darSaver .pt b{display:block;font-size:3.4rem;font-weight:800;line-height:1.08;margin:.4rem 0 .6rem}#darSaver .pt p{margin:0;font-size:1.3rem;line-height:1.4;color:#ffffffd8;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}#darSaver .pt::before{content:"";position:absolute;z-index:-1;left:-3.2rem;top:-2.6rem;width:150%;height:180%;background:radial-gradient(ellipse at top left,#000b,transparent 70%)}
#darSaver .cr{position:absolute;z-index:1;right:2.6rem;bottom:.6rem;max-width:60rem;font-size:.95rem;color:#ffffff8c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#darSaver::after{content:"";position:absolute;inset:0;background:radial-gradient(70rem 40rem at 0% 100%,#0000008c,transparent 70%);pointer-events:none}
#darSaver.tl::after{background:radial-gradient(70rem 40rem at 0% 0%,#0000008c,transparent 70%)}
#darSaver .ov{position:absolute;z-index:1;left:4.6rem;bottom:4.4rem;text-shadow:0 .2rem 2.4rem #0007;animation:dsDrift 180s ease-in-out infinite alternate}
#darSaver.tl .ov{top:4rem;bottom:auto}
@keyframes dsDrift{0%{transform:translate(0,0)}50%{transform:translate(5rem,-2rem)}100%{transform:translate(1.5rem,-4.5rem)}}
#darSaver .d{font-size:2.2rem;font-weight:500;opacity:.95}
#darSaver .c{font-size:13rem;font-weight:200;line-height:.95;letter-spacing:-.045em;font-variant-numeric:tabular-nums;margin-left:-.5rem}
#darSaver .h{font-size:1.5rem;opacity:.85;margin-top:.2rem}
#darSaver .p{display:inline-flex;margin-top:1rem;padding:.7rem 1.5rem;border-radius:99rem;background:#ffffff1f;border:.1rem solid #ffffff2b;font-size:1.4rem;font-weight:500;text-shadow:none}
#darSaver .p:empty{display:none}
#darSaver .n{position:absolute;z-index:1;right:2.6rem;bottom:2rem;font-size:1.15rem;font-weight:500;color:#ffffffa0}
#darSaver .dots{position:absolute;z-index:1;right:2.6rem;bottom:4rem;display:flex;gap:.5rem}
#darSaver .dots i{width:.6rem;height:.6rem;border-radius:50%;background:#ffffff55;transition:width .4s}
#darSaver .dots i.on{width:1.8rem;border-radius:99rem;background:#fff}
@media (prefers-reduced-motion:reduce){#darSaver .ov{animation:none}}`;
const V={i:0,list:[],k:0,t0:0,raf:0,last:0,since:0,w:0,h:0,st:{},started:0,dt:0,timer:0,released:false};
function build(){
  if(built)return;built=true;
  const s=document.createElement("style");s.textContent=CSS;document.head.appendChild(s);
  root=document.createElement("div");root.id="darSaver";root.setAttribute("aria-hidden","true");
  root.innerHTML='<canvas></canvas><img class="ph" alt=""><img class="ph" alt=""><video muted playsinline preload="none"></video><video muted playsinline preload="none"></video><div class="cr"></div><div class="pt"></div><div class="ov"><div class="d"></div><div class="c"></div><div class="h"></div><div class="p"></div></div><div class="dots"></div><div class="n"></div>';
  document.body.appendChild(root);
  cv=root.querySelector("canvas");cx=cv.getContext("2d");
  E={d:root.querySelector(".d"),c:root.querySelector(".c"),h:root.querySelector(".h"),p:root.querySelector(".p"),n:root.querySelector(".n"),dots:root.querySelector(".dots"),cr:root.querySelector(".cr"),pt:root.querySelector(".pt"),ph:root.querySelectorAll(".ph"),vd:root.querySelectorAll("video")};
  root.addEventListener("click",()=>{if(!API.dream)API.stop()});
  addEventListener("resize",()=>{if(API.on)size()});
}
const info=()=>{try{return API.info?API.info()||{}:{}}catch(e){return{}}};
function getCat(){try{if(!localStorage.getItem("darsvaff")){localStorage.setItem("darsvaff","1");localStorage.setItem("darsvcat","affiches")}return localStorage.getItem("darsvcat")||"affiches"}catch(e){return"affiches"}}
function pick(c){let l=ALL.map((s,i)=>i).filter(i=>c==="anim"||ALL[i].c===c);if(!l.length)l=ALL.map((s,i)=>i);
  for(let i=l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l}
function size(){const r=ALL[V.i].r;V.w=cv.width=Math.max(64,Math.round(innerWidth*r));V.h=cv.height=Math.max(36,Math.round(innerHeight*r))}
function dots(){const s=ALL[V.i];E.dots.innerHTML=V.list.length>12?"":V.list.map((x,k)=>'<i class="'+(k===V.k?"on":"")+'"></i>').join("");E.n.textContent=CATN[s.c]+" · "+s.n;root.className="on "+s.pos}
function frame(ts){
  if(!API.on||V.mode!=="cv")return;V.raf=requestAnimationFrame(frame);
  if(ts-V.last<33)return;V.dt=Math.min(.1,(ts-(V.last||ts))/1000);V.last=ts;
  const t=(ts-V.t0)/1000;
  if(t-V.since>60){V.since=t;cv.style.opacity=0;setTimeout(()=>{if(!API.on)return;V.k=(V.k+1)%V.list.length;V.i=V.list[V.k];V.st[V.i]={};size();dots();cv.style.opacity=1},1200)}
  const P=info().hues||[210,190,250];V.st[V.i]=V.st[V.i]||{};
  try{ALL[V.i].d(t,V.w,V.h,P,V.st[V.i],V.dt)}catch(e){}
}
function text(){
  const i=info();E.c.textContent=i.clk||"";E.d.textContent=i.date||"";E.h.textContent=i.sub||"";E.p.textContent=i.pill||"";
  if(!API.dream&&!V.released&&Date.now()-V.started>2*3600e3){V.released=true;keep(false)} // after 2 h, let the TV sleep
}
function keep(on){const tv=window.DarTV;if(tv&&tv.keepOn){try{tv.keepOn(on)}catch(e){}}}
function stopVids(){if(!E.vd)return;E.vd.forEach(v=>{try{v.pause()}catch(e){}v.style.opacity=0;v.removeAttribute("src");try{v.load()}catch(e){}})}
function startPosters(){
  clearTimeout(V.phT);stopVids();V.mode="ph";V.fb="anim";cv.style.display="none";V.errs=0;V.flip=0;
  E.dots.innerHTML="";E.n.textContent="Affiches · Nouveautés";E.cr.textContent="Chargement des affiches…";root.className="on bl";
  const src=window.DarX&&DarX.allNews?DarX.allNews():Promise.resolve([]);
  src.then(list=>{if(!API.on||V.mode!=="ph")return;
    const it=list.filter(x=>x.a).map(x=>({u:x.a,f:x.f,t:x.t,d:x.d,app:x.app,s:x.s}));
    if(!it.length){startPhotos("tout");return}
    for(let i=it.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[it[i],it[j]]=[it[j],it[i]]}
    V.ph=it;V.pi=0;showNext()}).catch(()=>{if(API.on)startPhotos("tout")});
}
function startVideos(){if(E.pt)E.pt.classList.remove("on");
  clearTimeout(V.phT);V.mode="vd";V.errs=0;V.flip=0;cv.style.display="none";E.ph.forEach(x=>{x.style.opacity=0});
  E.dots.innerHTML="";E.n.textContent="Vidéos · Nature & ciel";E.cr.textContent="Chargement des vidéos…";root.className="on bl";
  loadVids().then(it=>{if(!API.on||V.mode!=="vd")return;if(!it.length){startPhotos("pnature");return}
    for(let i=it.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[it[i],it[j]]=[it[j],it[i]]}
    V.vds=it;V.pi=0;nextVid()}).catch(()=>{if(API.on)startPhotos("pnature")});
}
function nextVid(){
  if(!API.on||V.mode!=="vd")return;clearTimeout(V.phT);
  const it=V.vds[V.pi++%V.vds.length],a=E.vd[V.flip],b=E.vd[1-V.flip];let shown=false;
  const fail=()=>{if(shown||!API.on||V.mode!=="vd")return;shown=true;if(++V.errs>3)startPhotos("pnature");else V.phT=setTimeout(nextVid,300)};
  a.onerror=fail;a.onended=()=>{if(V.mode==="vd")nextVid()};
  a.oncanplay=()=>{if(shown)return;shown=true;V.errs=0;const p=a.play();if(p&&p.catch)p.catch(fail);
    V.flip=1-V.flip;a.style.opacity=1;b.style.opacity=0;setTimeout(()=>{try{b.pause()}catch(e){}b.removeAttribute("src")},1500);
    E.cr.textContent="Vidéo : "+it.a+" · "+it.l+" · Wikimedia Commons";
    V.phT=setTimeout(nextVid,Math.min(45,Math.max(10,it.dur||30))*1000)};
  a.muted=true;a.preload="auto";a.src=it.u;try{a.load()}catch(e){}
  V.phT=setTimeout(fail,15000);
}
function startCanvas(c){if(E.pt)E.pt.classList.remove("on");
  clearTimeout(V.phT);stopVids();V.mode="cv";E.ph.forEach(x=>{x.style.opacity=0});E.cr.textContent="";cv.style.display="block";
  V.list=pick(c);V.k=0;V.i=V.list[0];V.since=0;V.last=0;V.t0=performance.now();V.st={};
  size();dots();cv.style.opacity=1;root.classList.add("on");cancelAnimationFrame(V.raf);V.raf=requestAnimationFrame(frame);
}
function startPhotos(c){
  if(E.pt)E.pt.classList.remove("on");clearTimeout(V.phT);stopVids();V.mode="ph";V.fb=PH_FB[c]||"anim";cv.style.display="none";V.errs=0;V.flip=0;
  E.dots.innerHTML="";E.n.textContent="Photos · "+(c==="tout"?"Nature, espace et voitures":PH_N[c]);E.cr.textContent="Chargement des photos…";root.className="on bl";
  const fams=c==="tout"?["pnature","pfutur","pauto"]:[c];
  Promise.all(fams.map(loadFam)).then(arrs=>{if(!API.on||V.mode!=="ph")return;const it=[].concat(...arrs);
    if(!it.length){startCanvas(V.fb);return}
    for(let i=it.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[it[i],it[j]]=[it[j],it[i]]}
    V.ph=it;V.pi=0;showNext()}).catch(()=>{if(API.on)startCanvas(V.fb)});
}
function showNext(){
  if(!API.on||V.mode!=="ph")return;
  const it=V.ph[V.pi++%V.ph.length],im=new Image();
  im.onload=()=>{if(!API.on||V.mode!=="ph")return;
    const a=E.ph[V.flip],b=E.ph[1-V.flip];V.flip=1-V.flip;
    const dx=((Math.random()-.5)*4).toFixed(2),dy=((Math.random()-.5)*3).toFixed(2);
    a.style.transition="none";a.src=it.u;a.style.opacity=0;a.style.transform="scale(1.14) translate("+dx+"%,"+dy+"%)";void a.offsetWidth;
    a.style.transition="transform 24s linear, opacity 1.6s ease";a.style.transform="scale(1.02) translate("+(-dx)+"%,"+(-dy)+"%)";a.style.opacity=1;b.style.opacity=0;
    if(it.t){E.cr.textContent=it.s||"";E.pt.innerHTML="<span>"+(it.app==="YouTube"?"Tendances sur YouTube":"Nouveauté sur "+esc(it.app||""))+"</span><b>"+esc(it.t)+"</b><p>"+esc((it.d||"").slice(0,170))+"</p>";E.pt.classList.add("on")}
    else{E.pt.classList.remove("on");E.cr.textContent="Photo : "+it.a+" · "+it.l+" · Wikimedia Commons"}
    V.errs=0;V.phT=setTimeout(showNext,it.t?12000:20000)};
  im.onerror=()=>{if(!API.on||V.mode!=="ph")return;if(it.f&&!it.ff){it.ff=1;it.u=it.f;V.pi--;V.phT=setTimeout(showNext,50);return}if(++V.errs>4)startCanvas(V.fb);else V.phT=setTimeout(showNext,300)};
  im.src=it.u;
}
const API={
  on:false,dream:false,info:null,onStop:null,cats:CATS,
  getCat,
  photos(f){return PH_F[f]?loadFam(f):Promise.resolve([])},
  theme(key,terms){return loadTheme(key,terms)}, // used by the big card of the Cinéma style
  setCat(v){try{localStorage.setItem("darsvcat",v)}catch(e){}},
  catName(){const c=getCat();return(CATS.find(x=>x[0]===c)||CATS[0])[1]},
  start(){
    if(API.on)return;build();API.on=true;V.started=Date.now();V.released=false;keep(true);
    const c=getCat();if(c==="affiches")startPosters();else if(c==="vnature")startVideos();else if(c==="tout"||c[0]==="p")startPhotos(c);else startCanvas(c);
    text();V.timer=setInterval(text,1000);
  },
  stop(){
    if(!API.on)return;API.on=false;cancelAnimationFrame(V.raf);clearInterval(V.timer);clearTimeout(V.phT);root.classList.remove("on");keep(false);
    E.ph.forEach(x=>{x.style.opacity=0;x.removeAttribute("src")});stopVids();
    if(API.onStop)try{API.onStop()}catch(e){}
  }
};
window.DarSaver=API;
})();
