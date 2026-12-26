/* 3D flowers, built from Bezier midribs and Bishop (parallel-transport) tube frames.
   The same geometry runs the lilies on the start screen and the rose bouquet at the end. */
(() => {
const { clamp } = window.App;
/* 3D flowers: Bezier midribs, Bishop (parallel-transport) frames, GPU depth buffer, fake subsurface + specular */
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1)), mix3=(a,b,t)=>add(mul(a,1-t),mul(b,t)), sm=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const bez=(p,t)=>{const m=1-t;return [0,1,2].map(i=>m*m*m*p[0][i]+3*m*m*t*p[1][i]+3*m*t*t*p[2][i]+t*t*t*p[3][i])};
/* Bishop frames: carry one normal along the curve so tubes never twist */
function bishop(p,n){const P=[],T=[];for(let i=0;i<=n;i++)P.push(bez(p,i/n));
  for(let i=0;i<=n;i++)T.push(norm(sub(P[Math.min(n,i+1)],P[Math.max(0,i-1)])));
  let N=norm(cross(T[0],Math.abs(T[0][2])<.9?[0,0,1]:[1,0,0]));
  return P.map((P0,i)=>{N=norm(sub(N,mul(T[i],dot(N,T[i]))));return {P:P0,T:T[i],N,B:cross(T[i],N)}})}

function builder(){
  const v=[],tri=[],line=[],pts=[];let seedB=11;const r=()=>(seedB=(seedB*16807)%2147483647)/2147483647;
  /* fn(u,w,open) gives a point; open=0 is the bud, open=1 is the bloom */
  function surface(nu,nw,fn,color,o){
    const base=v.length/17, grid=[];
    for(const open of [1,0]){const g=[];for(let i=0;i<=nu;i++){g.push([]);for(let j=0;j<=nw;j++)g[i].push(fn(i/nu,j/nw*2-1,open))}grid.push(g)}
    const normal=(g,i,j)=>{const a=sub(g[Math.min(nu,i+1)][j],g[Math.max(0,i-1)][j]),b=sub(g[i][Math.min(nw,j+1)],g[i][Math.max(0,j-1)]);
      let n=cross(a,b);if(Math.hypot(...n)<1e-4){const k=i<nu/2?i+1:i-1;n=cross(a,sub(g[k][nw],g[k][0]))}return norm(n)};
    for(let i=0;i<=nu;i++)for(let j=0;j<=nw;j++){const u=i/nu,w=j/nw*2-1;
      v.push(...grid[0][i][j],...grid[1][i][j],...normal(grid[0],i,j),...color(u,w),u,w,o.kind,o.delay,r())}
    const id=(i,j)=>base+i*(nw+1)+j;
    for(let i=0;i<nu;i++)for(let j=0;j<nw;j++)tri.push(id(i,j),id(i+1,j),id(i+1,j+1),id(i,j),id(i+1,j+1),id(i,j+1));
    const si=o.lineU||2,sj=o.lineW||2;
    for(let i=0;i<=nu;i++)for(let j=0;j<=nw;j++){
      if(j%sj===0&&i<nu)line.push(id(i,j),id(i+1,j)); if(i%si===0&&j<nw)line.push(id(i,j),id(i,j+1));
      if(r()<(o.dots??.45))pts.push(id(i,j))}
  }
  function tube(curve,r0,r1,color,delay,sides=8,segs=22){const f=bishop(curve,segs);
    surface(segs,sides,(u,w)=>{const F=f[Math.round(u*segs)],a=w*Math.PI,R=r0+(r1-r0)*u;return add(F.P,add(mul(F.N,Math.cos(a)*R),mul(F.B,Math.sin(a)*R)))},color,{kind:0,delay,lineU:3,lineW:4,dots:.2})}
  return {surface,tube,v,tri,line,pts,r};
}
/* a flower's own axes: X,Y across the face, Z out of it */
function frameAt(c,axis){const Z=norm(axis),X=norm(cross([0,1,0],Z)),Y=cross(Z,X);return (x,y,z)=>add(c,add(mul(X,x),add(mul(Y,y),mul(Z,z))))}

function leaf(b,from,mid,tip,width,delay){
  const curve=[from,mix3(from,mid,.7),mix3(mid,tip,.3),tip], f=bishop(curve,14);
  const side=norm(cross(sub(tip,from),[0,0,1])), up=norm(cross(side,sub(tip,from)));
  b.surface(14,6,(u,w,open)=>{const F=f[Math.round(u*14)],W=width*Math.pow(Math.sin(Math.PI*Math.min(.999,u*.94+.03)),.8)*(.45+.55*open);
    return add(F.P,add(mul(side,w*W),mul(up,(Math.abs(w)*.38-.12)*W)))},
    (u,w)=>mix3(mix3(rgb('#14552f'),rgb('#4fb86c'),u),rgb('#9fe0a0'),Math.abs(w)<.05?.5:0),{kind:0,delay,lineU:2,lineW:3,dots:.25});
}

function lily(b,c,axis,R,spin,delay){
  const at=frameAt(c,axis);
  for(let i=0;i<6;i++){
    const outer=i%2, a=spin+i*Math.PI/3, ca=Math.cos(a), sa=Math.sin(a);
    const shape=[[[0,0],[.12,.34],[.62,.52],[1.02,.2]],[[0,0],[.2,.3],[.34,.82],[.06,1.08]]];
    const curves=shape.map(s=>bishop(s.map(([rad,h])=>[rad*R,0,(h-outer*.05)*R]),14));
    b.surface(14,8,(u,w,open)=>{const k=Math.round(u*14), A=curves[1][k].P, B=curves[0][k].P, P=mix3(A,B,open);
      const W=R*(outer?.27:.34)*Math.pow(Math.sin(Math.PI*Math.min(.985,u*.93+.04)),.85)*(.55+.45*open);
      const x=P[0], y=w*W, z=P[2]+(w*w*.42-(Math.abs(w)<.1?.07:0))*W+Math.sin(u*16+w*3)*.012*R*Math.abs(w)*open;
      return at(x*ca-y*sa, x*sa+y*ca, z)},
      (u,w)=>{let col=mix3(rgb('#c9dc86'),rgb('#c4245f'),sm(.04,.22,u));col=mix3(col,rgb('#f59ac0'),sm(.25,.55,u));
        col=mix3(col,rgb('#fff6f8'),Math.max(sm(.55,.9,u),sm(.45,1,Math.abs(w))));return mix3(col,rgb('#b81e58'),(1-sm(.05,.22,Math.abs(w)))*(1-sm(.4,.75,u))*.6)},
      {kind:1,delay,lineU:2,lineW:2});
  }
  for(let i=0;i<6;i++){const a=spin+.5+i*1.047, d=[Math.cos(a),Math.sin(a)], end=at(d[0]*R*.34,d[1]*R*.34-R*.08,R*.82);
    b.tube([at(0,0,.05*R),at(d[0]*R*.03,d[1]*R*.03,R*.35),at(d[0]*R*.14,d[1]*R*.14,R*.66),end],R*.014,R*.01,()=>rgb('#eee7a8'),delay+.5,5,10);
    b.surface(6,6,(u,w)=>{const t=u*Math.PI,p=w*Math.PI;return add(end,[Math.sin(t)*Math.cos(p)*R*.065,Math.cos(t)*R*.026,Math.sin(t)*Math.sin(p)*R*.03])},()=>rgb('#8f2f17'),{kind:0,delay:delay+.5,dots:.3});}
}

function rose(b,c,axis,R,cols,delay){
  const at=frameAt(c,axis), [dark,mid,light]=cols.map(rgb);
  const N=19;
  for(let i=0;i<N;i++){
    const f=i/(N-1), a=i*2.39996, span=.95+f*.35;
    b.surface(7,7,(u,w,open)=>{
      const o=open*.85+.15, round=Math.sqrt(Math.max(0,1-Math.pow(w,4)*.55));
      const th=a+w*span*(.3+.7*Math.pow(u,.5));
      const reach=R*(.08+f*.92)*(.55+.45*o);
      const rad=reach*(Math.sin(u*Math.PI*.55)*.9+.1)+R*f*f*o*Math.pow(u,5)*.28;
      const h=R*((.62-f*.5)*u*round+(1-f)*.22-f*f*.34*Math.pow(u,4)*o)+R*.04*w*w*u;
      return at(Math.cos(th)*rad,Math.sin(th)*rad,h-R*.18)},
      (u,w)=>{const col=mix3(mix3(dark,mid,sm(.05,.6,u)),light,sm(.75,1,u)*.8);return mul(col,.82+.18*f+.05*(i%2))},
      {kind:2,delay:delay+f*.35,lineU:3,lineW:3,dots:.16});
  }
  for(let i=0;i<5;i++){const a=i*1.2566+.3;leaf(b,at(0,0,-R*.3),at(Math.cos(a)*R*.7,Math.sin(a)*R*.7,-R*.4),at(Math.cos(a)*R*1.15,Math.sin(a)*R*1.15,-R*.55),R*.14,delay)}
}

function lilies(){
  const b=builder(), stem=()=>rgb('#2f8a4a');
  const heads=[[[-105,250,20],[-.42,.18,1],98],[[112,215,35],[.45,.05,1],104],[[-2,355,-10],[0,.45,1],108]];
  heads.forEach(([c,ax,R],i)=>{const d=i*.3, x0=(i-1)*12;
    const curve=[[x0,-210,0],[x0*1.5,-40,(i-1)*14],[c[0]*.55,c[1]*.45,c[2]-45],sub(c,mul(norm(ax),R*.08))];
    b.tube(curve,6.5,4,stem,d); lily(b,c,ax,R,i*.7+.2,d+.2);
    const f=bishop(curve,20);
    [[5,-1],[8,1],[11,-1]].forEach(([k,s],j)=>{const P=f[k].P, dir=s*(i===1?-1:1);
      leaf(b,P,add(P,[dir*65,50-j*5,20]),add(P,[dir*(130-j*16),48+j*14,35]),17-j*2,d+.1)})});
  b.tube([[0,-200,0],[10,60,-30],[30,250,-40],[62,400,-20]],4,3,stem,.2);
  b.surface(12,10,(u,w,open)=>{const a=w*Math.PI,R=21*Math.sin(Math.PI*Math.min(.98,u*.9+.05))*(.8+.2*open);return [62+u*12+Math.cos(a)*R,398+u*70,-20+Math.sin(a)*R]},
    (u,w)=>mix3(rgb('#6fae5a'),rgb('#f29ac0'),sm(.25,.85,u)+(Math.abs(Math.sin(w*9))<.2?.1:0)),{kind:1,delay:.6});
  return b;
}

function bouquet(){
  const b=builder();
  const C={red:['#4d0413','#b5102e','#f2556a'],pink:['#86204b','#e75c92','#ffc4da'],peach:['#a94f24','#f49a5e','#ffdcbc'],
    yellow:['#9a6804','#f0bd25','#fff09a'],white:['#a99a86','#efe5d3','#ffffff'],lav:['#3f2c75','#8f72cc','#ded0fa']};
  [[-72,150,-35,'lav'],[8,178,-30,'red'],[84,142,-30,'peach'],[-122,72,-5,'yellow'],[-44,96,28,'pink'],[46,88,30,'white'],[125,68,-5,'red'],
   [-82,6,35,'peach'],[2,22,72,'red'],[86,2,36,'pink'],[-32,-6,38,'yellow'],[46,-12,34,'lav']].forEach(([x,y,z,col],i)=>{
    const d=.1+i*.11, ax=[x/240,(y-40)/260+.18,1];
    b.tube([[x*.08,-275,z*.1],[x*.1,-170,z*.2],[x*.7,y-95,z-25],sub([x,y,z],mul(norm(ax),12))],4.2,3.4,()=>rgb('#286b3c'),d*.5,6,16);
    rose(b,[x,y,z],ax,52,C[col],d)});
  for(let i=0;i<13;i++){const a=-.55+i*.34;leaf(b,[0,-60,-20],[Math.cos(a)*105,35+Math.sin(a)*100,-45],[Math.cos(a)*195,40+Math.sin(a)*170,-50],24,.3)}
  /* wrapping paper: cone sheets with soft folds */
  const sheet=(a0,a1,top,flare,col,out)=>b.surface(16,28,(u,w,open)=>{const a=(a0+a1)/2+w*(a1-a0)/2, t=u;
    const R=24+Math.pow(t,1.15)*flare+Math.sin(a*9)*5*t+out, y=-205+t*(top+205)+Math.sin(a*5)*14*t*t;
    return [Math.sin(a)*R*(.9+.1*open), y, Math.cos(a)*R*.62]},
    (u,w)=>mix3(rgb(col),rgb('#fff7ea'),u*u*.5+(Math.abs(w)>.96?.4:0)),{kind:3,delay:0,lineU:4,lineW:4,dots:.2});
  sheet(1.15,5.13,95,150,'#c99f80',4);
  sheet(-1.75,.35,-10,128,'#e6c9ac',6); sheet(-.35,1.75,-18,128,'#efdcc4',9);
  /* ribbon */
  const pink=()=>rgb('#d63a74');
  b.surface(3,30,(u,w)=>{const a=w*Math.PI,R=58+u*2;return [Math.sin(a)*R,-170+u*22,Math.cos(a)*R*.64+2]},pink,{kind:3,delay:.2,dots:.2});
  for(const s of [-1,1]){
    const loop=[[0,-158,52],[s*95,-105,62],[s*105,-205,62],[0,-160,52]], f=bishop(loop,24);
    b.surface(24,4,(u,w)=>add(f[Math.round(u*24)].P,[0,w*11,0]),pink,{kind:3,delay:.3,dots:.2});
    const tail=bishop([[0,-160,54],[s*20,-190,66],[s*30,-215,54],[s*52,-258,62]],14);
    b.surface(14,4,(u,w)=>add(tail[Math.round(u*14)].P,[w*9,w*s*3,0]),pink,{kind:3,delay:.35,dots:.2});
  }
  return b;
}

window.Flowers = { lilies, bouquet };
})();
