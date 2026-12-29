'use strict';
// Suppress labels only in the SVG. Endpoint identity always comes from the model.
const dotRadius=5;
function nodeRadius(port,normal){
  const mode=document.documentElement.dataset.nodeLabels;
  return mode==='none'||(mode==='ports'&&!port)?dotRadius:normal;
}
function drawNode(g,text,x,y,r,name,port){
  const dot=r===dotRadius;
  const circle=svg(g,'circle',{'data-node':name,cx:x,cy:y,r,
    fill:dot?'var(--on-plot)':port?'var(--port-fill)':'var(--junction)',
    stroke:dot?'var(--on-plot)':'var(--node-line)','stroke-width':dot?1:1.6});
  if(dot){
    circle.setAttribute('aria-label',name);
    svg(circle,'title',{},name);
  }else nodeText(text,x,y,r,name,port);
}
// Pin ports in matrix order. Ignore feedback during ranking only, never in the solver.
function portLayout(first,last,nodes,edges,metrics) {
  const inputs=[...new Set(first)].filter(n=>nodes.includes(n));
  const outputs=[...new Set(last)].filter(n=>nodes.includes(n)&&!inputs.includes(n));
  const inner=nodes.filter(n=>!inputs.includes(n)&&!outputs.includes(n));
  // Reverse breadth-first distance keeps parallel chains at the same depth
  // even if cross-couplings form cycles between the chains.
  const dist=new Map(outputs.map(n=>[n,0]));
  const queue=outputs.slice();
  for(let i=0;i<queue.length;i++){
    for(const [a,b] of edges){
      if(b===queue[i]&&inner.includes(a)&&!dist.has(a)){
        dist.set(a,dist.get(b)+1);
        queue.push(a);
      }
    }
  }
  const maxDepth=Math.max(inner.length?1:0,...dist.values());
  const cols=[inputs];
  for(let k=maxDepth;k>=1;k--){
    const column=inner.filter(n=>(dist.get(n)??maxDepth)===k);
    if(column.length) cols.push(column);
  }
  cols.push(outputs);
  const sizes=[...metrics.values()], maxW=Math.max(0,...sizes.map(m=>m.w));
  const maxH=Math.max(0,...sizes.map(m=>m.h));
  const pitch=cols.length===2?Math.max(238,90*Math.max(inputs.length,outputs.length),maxW*2+90):
    Math.max(130,maxW+86);
  const rows=Math.max(2,...cols.map(c=>c.length));
  const depth=(rows-1)*Math.max(rows===2?116:86,(cols.length===2&&maxH>36?4:2)*maxH+38);
  const pad=60, width=2*pad+(cols.length-1)*pitch;
  const points=new Map();
  cols.forEach((col,k)=>col.forEach((name,i)=>{
    const port=k===0||k===cols.length-1;
    const y=col.length===1?depth/2:depth*i/(col.length-1);
    points.set(name,{name,x:pad+k*pitch,y,k,port,r:nodeRadius(port,Math.max(18,Math.min(30,6+name.length*4)))});
  }));
  // Reserve outside lanes for long links, keeping arrows clear of intermediate nodes.
  const lanes=[[],[]], sideSlots=new Map();
  const paths=edges.map(([a,b,label,index,rank,count])=>{
    const p=points.get(a), q=points.get(b);
    const back=p.k>q.k || (p.k===q.k && p.y>=q.y);
    const link={p,q,label,back,index,rank,count};
    if(p.k===q.k){
      const side=p.k===0?-1:1;
      const key=p.k;
      link.bow=side*(40+17*(sideSlots.get(key)||0));
      sideSlots.set(key,(sideSlots.get(key)||0)+1);
    } else {
      const direct=back&&p.k===q.k+1&&p.y!==q.y&&!edges.some(([i,j])=>i===b&&j===a);
      if(direct&&!rank) return link;
      const blocked=[...points.values()].some(n=>
      n.k>p.k && n.k<q.k && Math.abs(n.y-p.y-(q.y-p.y)*(n.x-p.x)/(q.x-p.x))<n.r+16);
      if(!rank&&!back&&!blocked) return link;
      const lo=Math.min(p.x,q.x),hi=Math.max(p.x,q.x);
      const side=Number(p.y+q.y>depth || (p.y+q.y===depth&&back));
      const used=lanes[side];
      let lane=0;
      while(used[lane]?.some(([l,h])=>lo<h&&hi>l)) lane++;
      if(!used[lane]) used[lane]=[];
      used[lane].push([lo,hi]);
      link.lane=lane;
      link.via=side?depth+65+lane*(maxH+12):-65-lane*(maxH+12);
    }
    return link;
  });
  // Fan incident links out on each half of a node. A return line must
  // not leave through the same point as a forward arrow entering it.
  const sockets=new Map();
  for(const link of paths){
    for(const end of ['start','end']){
      const from=end==='start', here=from?link.p:link.q, other=from?link.q:link.p;
      if(here===other) continue;
      const side=Math.sign(link.bow||other.x-here.x);
      const angle=link.via!==undefined ? Math.sign(link.via-here.y)*.91 :
        Math.atan2(other.y-here.y,Math.abs(other.x-here.x)||Math.abs(link.bow));
      const key=here.name+' '+side;
      if(!sockets.has(key)) sockets.set(key,[]);
      sockets.get(key).push({link,end,here,side,angle});
    }
  }
  for(const group of sockets.values()){
    group.sort((a,b)=>a.angle-b.angle);
    const step=Math.min(.79,2.38/Math.max(1,group.length-1));
    let low=-1.19;
    group.forEach(({link,end,here,side,angle},i)=>{
      const theta=Math.min(1.19-(group.length-1-i)*step,Math.max(low,angle));
      low=theta+step;
      const r=here.r+(end==='end'?3:0);
      link[end]=[here.x+side*r*Math.cos(theta),here.y+r*Math.sin(theta)];
    });
  }
  return {points,paths,width,depth};
}

// Nested self-loops use different sockets, even when their gains are identical.
function parallelLoop(x,y,r,dir,height,rank,count){
  const angle=count>1?.35+rank/(count-1):.8, reach=Math.max(32,2*r)+height/3;
  const sx=r*Math.sin(angle), sy=r*Math.cos(angle);
  const ex=(r+3)*Math.sin(angle), ey=(r+3)*Math.cos(angle);
  const peak=y+dir*(8*height-sy-ey)/6;
  return 'M'+(x-sx)+' '+(y+dir*sy)+' C'+(x-reach)+' '+peak+' '+(x+reach)+' '+peak+' '+(x+ex)+' '+(y+dir*ey);
}

function drawPorts(g,first,last,nodes,edges,colors,text,metrics){
  const {points,paths,width,depth}=portLayout(first,last,nodes,edges,metrics);
  const occupied=[];
  for(const n of points.values())
    occupied.push({x:n.x,y:n.y,w:n.r+5,h:n.r+5});
  const labels=[];
  const loopGap=Math.max(36,...[...metrics.values()].map(m=>m.h+12));
  for(const {p,q,back,label,via,bow,lane,start,end,index,rank,count} of paths){
    let d;
    const x=p.x,y=p.y,u=q.x,v=q.y;
    if(p===q){
      const dir=y<depth/2?-1:1;
      d=parallelLoop(x,y,p.r,dir,65+rank*loopGap,rank,count);
    } else if(bow){
      d='M'+start+' C'+(x+2*bow)+' '+start[1]+' '+(x+2*bow)+' '+end[1]+' '+end;
    } else if(via!==undefined){
      const sign=back?-1:1;
      const offset=Math.min(Math.abs(x-u)/2-14,38+(lane%5)*9);
      const a=x+sign*offset,b=u-sign*offset,s=Math.sign(via-y),t=Math.sign(via-v);
      d='M'+start+' Q'+a+' '+start[1]+' '+a+' '+(start[1]+s*20)+
        ' V'+(via-s*13)+' Q'+a+' '+via+' '+(a+sign*13)+' '+via+
        ' H'+(b-sign*13)+' Q'+b+' '+via+' '+b+' '+(via-t*13)+
        ' V'+(end[1]+t*20)+' Q'+b+' '+end[1]+' '+end;
    } else {
      d='M'+start+' L'+end;
    }
    const color=colors[+back];
    const path=branch(g,index,p.name,q.name,label,d,color,back);
    labels.push({path,back,label,via,bow,index,diagonal:y!==v});
  }
  // Score labels against sampled arrow geometry, including crossings.
  const lines=labels.map(({path})=>{
    const length=path.getTotalLength(), count=Math.min(120,Math.ceil(length/9));
    return Array.from({length:count+1},(_,i)=>path.getPointAtLength(i*length/count));
  });
  // Place gain labels away from ports, other labels and the centre of crossed diagonals.
  for(const {path,back,label,via,bow,diagonal,index} of labels){
    const m=metrics.get(label),w=m.w/2+2,h=m.h/2+1;
    const length=path.getTotalLength();
    const fractions=diagonal&&!bow&&via===undefined?[.25,.75,.36,.64,.5]:[.5,.4,.6,.25,.75];
    let best,score=Infinity;
    for(const f of fractions){
      const pt=path.getPointAtLength(length*f);
      for(const dy of [-h-3,h+4,-h-20,h+21,-h-40,h+41]){
        const box={x:pt.x,y:pt.y+dy,w,h};
        const collisions=occupied.filter(o=>Math.abs(o.x-box.x)<o.w+w&&Math.abs(o.y-box.y)<o.h+h).length;
        const crossings=lines.filter(line=>line.some(p=>
          Math.abs(p.x-box.x)<w && Math.abs(p.y-box.y)<h)).length;
        const cost=collisions*1000+crossings*55+Math.abs(dy)+fractions.indexOf(f)*3;
        if(cost<score){best=box;score=cost;}
      }
    }
    occupied.push(best);
    putGain(g,metrics,index,label,best.x,best.y,back);
  }
  for(const {name,x,y,r,port} of points.values()){
    drawNode(g,text,x,y,r,name,port);
  }
  const box=g.getBBox();
  const left=Math.min(0,box.x-12), right=Math.max(width,box.x+box.width+12);
  return [left,box.y-20,right-left,box.height+40];
}

// Reuse one SVG in both views. Resizing only changes the viewport, never the model.
function installViewer(){
  const slot=$('plotSlot'), plot=$('plot'), track=$('track'), g=$('graph'), dialog=$('viewer');
  let ratio=1,minimum=1,maximum=4,frame=0;
  const pointers=new Map();
  function size(w,h){
    g.setAttribute('width',w);
    g.setAttribute('height',h);
  }
  function resize(){
    const {width:w,height:h}=g.viewBox.baseVal;
    if(!w||!h) return;
    const available=track.clientWidth;
    if(!dialog.open){
      const scale=Math.min(1,Math.max(.76,available/w),300/h);
      size(w*scale,h*scale);
      $('hint').classList.toggle('canScroll',w*scale>available+1);
      $('hint').textContent=w*scale>available+1?tr('左右滑动查看'):tr('随输入更新');
      return;
    }
    pointers.clear();
    const base=Math.min(available/w,track.clientHeight/h);
    if(!base) return;
    minimum=Math.min(1,base);
    maximum=Math.max(4,base*2);
    zoom(base);
    track.scrollTop=track.scrollLeft=0;
  }
  function zoom(next,cx=track.clientWidth/2,cy=track.clientHeight/2,shiftX=0,shiftY=0){
    const {width:w,height:h}=g.viewBox.baseVal;
    const anchor=(span,total,scroll,c)=> (scroll+c-Math.max(0,(span-total*ratio)/2))/ratio;
    const x=anchor(track.clientWidth,w,track.scrollLeft,cx);
    const y=anchor(track.clientHeight,h,track.scrollTop,cy);
    ratio=Math.max(minimum,Math.min(maximum,next));
    size(w*ratio,h*ratio);
    track.scrollLeft=x*ratio-cx-shiftX;
    track.scrollTop=y*ratio-cy-shiftY;
    $('scale').textContent=Math.round(ratio*100)+'%';
    $('minus').disabled=ratio<=minimum;
    $('plus').disabled=ratio>=maximum;
  }
  $('expand').onclick=()=>{
    slot.style.height=plot.offsetHeight+'px';
    const oldScroll=track.scrollLeft;
    slot.dataset.previewScroll=oldScroll;
    dialog.appendChild(plot);
    dialog.showModal();
    document.documentElement.classList.add('viewing');
    Mason.expandDiagram(true);
    resize();
  };
  window.closeDiagram=()=>{
    if($('sketch').open){closeSketch();return;}
    if(!dialog.open) return;
    pointers.clear();
    dialog.close();
    slot.appendChild(plot);
    document.documentElement.classList.remove('viewing');
    slot.style.height='';
    Mason.expandDiagram(false);
    resize();
    track.scrollLeft=Number(slot.dataset.previewScroll);
    $('expand').focus({preventScroll:true});
  };
  dialog.oncancel=e=>{e.preventDefault();window.closeDiagram();};
  $('collapse').onclick=window.closeDiagram;
  $('plus').onclick=()=>zoom(ratio*1.35);
  $('minus').onclick=()=>zoom(ratio/1.35);
  $('fit').onclick=resize;
  function gesture(){
    const [p,q=p]=pointers.values(),box=track.getBoundingClientRect();
    return {x:(p.x+q.x)/2-box.left,y:(p.y+q.y)/2-box.top,d:Math.hypot(p.x-q.x,p.y-q.y)};
  }
  track.onpointerdown=e=>{
    if(!dialog.open||pointers.size>=2) return;
    track.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  track.onpointermove=e=>{
    if(!pointers.has(e.pointerId)) return;
    const prev=gesture();
    pointers.set(e.pointerId,e);
    const now=gesture();
    zoom(prev.d&&now.d?ratio*now.d/prev.d:ratio,prev.x,prev.y,now.x-prev.x,now.y-prev.y);
  };
  track.onpointerup=track.onpointercancel=track.onlostpointercapture=e=>pointers.delete(e.pointerId);
  window.onresize=()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{if(dialog.open) resize();else draw(read());});
  };
  return resize;
}

// Canonical identifier spelling shared with the Python bridge. Only names
// get subscripts, so typing a number by itself cannot create a new constant.
const subDigits='₀₁₂₃₄₅₆₇₈₉';
// Keep in sync with bridge.py. The character set only applies to node labels.
const letters='A-Za-zぁ-ゖァ-ヺー一-鿿', alnum=letters+'0-9';
const bracedIndex=new RegExp('(['+letters+']['+alnum+']*)_\\{(['+alnum+']+)\\}(?!['+alnum+'_₀-₉])','g');
const subscriptIndex=new RegExp('(['+letters+'])([₀-₉]+)(?!['+alnum+'_₀-₉])','g');
const numericIndex=new RegExp('(['+letters+'])_([0-9]+)(?!['+alnum+'_])','g');
const splitIndex=new RegExp('^([^_]+)_(['+alnum+']+)$');
const splitSuffix=new RegExp('^(.*['+letters+'])([0-9]+)$');
function normalizeIndices(value){
  return value.replace(bracedIndex,'$1_$2')
    .replace(subscriptIndex,(_,base,digits)=>base+Array.from(digits,d=>subDigits.indexOf(d)).join(''))
    .replace(numericIndex,'$1$2');
}
function labelParts(name){
  const match=name.match(splitIndex)||name.match(splitSuffix);
  return match?[match[1],match[2]]:[name,''];
}
function nodeText(text,x,y,r,name,port){
  const [base,sub]=labelParts(name);
  const t=text(x,y+(sub?4:5),base,port?'var(--port-ink)':'var(--junction-ink)',15);
  t.setAttribute('stroke','none');
  t.setAttribute('aria-label',name);
  if(sub) svg(t,'tspan',{dy:4,'font-size':11},sub);
  if(t.getComputedTextLength()>2*r-5){
    t.setAttribute('textLength',2*r-5);
    t.setAttribute('lengthAdjust','spacingAndGlyphs');
  }
}
function appendNames(parent,names,sep=' → '){
  names.forEach((name,i)=>{
    if(i) parent.append(sep);
    const [base,sub]=labelParts(name);
    const label=make('span',parent,base);
    label.className='nodeName';
    if(sub) make('sub',label,sub);
  });
}
function optionName(name){
  const [base,sub]=labelParts(name);
  return /^\d+$/.test(sub)?base+sub.replace(/\d/g,d=>subDigits[d]):name;
}

// Presentation only. Never evaluate a gain or interpret user text as TeX.
function gainTex(raw){
  const source=normalizeIndices(raw).replaceAll('−','-').replaceAll('×','*');
  if(source.length>100) throw Error('gain length');
  const tokens=source.match(/[A-Za-z][A-Za-z0-9_]*|\d+(?:\.\d*)?|\.\d+|\*\*|[^\s]/g)||[];
  const greek=new Set('alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi chi psi omega Delta Gamma Lambda Xi Pi Sigma Upsilon Phi Psi Omega Theta'.split(' '));
  let i=0;
  function expression(min=0){
    const token=tokens[i++];
    let lhs;
    if(token==='('){
      const inside=expression();
      if(tokens[i++]!==')') throw Error('group');
      lhs={tex:'\\left('+inside.tex+'\\right)',body:inside.tex};
    }else if(token==='-'||token==='+'){
      lhs={tex:token+expression(3).tex};
    }else if(token&&/^[A-Za-z]/.test(token)){
      const [,base,sub]=token.match(/^([^_]*?)(?:_([A-Za-z0-9_]+))$/)||
         token.match(/^([A-Za-z]+)(\d+)$/)||[null,token,''];
      const safe=s=>s.replaceAll('_','\\_');
      const name=greek.has(base)?'\\'+base+' ':base.length===1?base:'\\mathit{'+safe(base)+'}';
      lhs={tex:name+(sub?'_{'+safe(sub)+'}':'')};
    }else if(token&&/^[\d.]/.test(token)&&token!=='.') lhs={tex:token};
    else throw Error('operand');
    while(i<tokens.length){
      const op=tokens[i];
      const power=op==='^'||op==='**';
      const prec=power?4:op==='*'||op==='/'?2:op==='+'||op==='-'?1:-1;
      if(prec<min) break;
      i++;
      const rhs=expression(power?3:prec+1);
      if(power) lhs={tex:'{'+lhs.tex+'}^{'+(rhs.body??rhs.tex)+'}'};
      else if(op==='/') lhs={tex:'\\frac{'+(lhs.body??lhs.tex)+'}{'+(rhs.body??rhs.tex)+'}'};
      else lhs={tex:lhs.tex+(op==='*'?'\\,\\cdot\\,':op)+rhs.tex};
    }
    return lhs;
  }
  const tex=expression().tex;
  if(i!==tokens.length) throw Error('trailing input');
  return tex;
}

const gainCache=new Map();
function gainElement(raw){
  if(gainCache.has(raw)) return gainCache.get(raw).cloneNode(true);
  const el=document.createElement('div');
  el.className='gainMath';
  try {
    katex.render('\\displaystyle '+gainTex(raw),el,{
      trust:false,throwOnError:true,maxSize:20,maxExpand:500,output:'html'
    });
  } catch { el.textContent=raw||'?'; }
  if(gainCache.size>=100) gainCache.clear();
  gainCache.set(raw,el);
  return el.cloneNode(true);
}

// Measure unscaled labels together before routing, including tall fractions.
function measureGains(edges){
  const probe=make('div',document.body);
  probe.className='gainProbe';
  const metrics=new Map();
  for(const [,,raw] of edges){
    if(metrics.has(raw)) continue;
    const el=gainElement(raw);
    probe.appendChild(el);
    metrics.set(raw,{el});
  }
  for(const m of metrics.values()){
    m.w=m.el.offsetWidth+5;
    m.h=m.el.offsetHeight+4;
  }
  probe.remove();
  return metrics;
}
function putGain(g,metrics,index,raw,cx,cy,back){
  const {w,h,el}=metrics.get(raw);
  const box=svg(g,'foreignObject',{x:cx-w/2,y:cy-h/2,width:w,height:h,
    class:'gainBox','data-edge':index,'aria-hidden':'true'});
  box.style.color=back?'var(--reverse-text)':'var(--forward-text)';
  box.appendChild(el.cloneNode(true));
}
function branch(g,index,from,to,label,d,color,back){
  const path=svg(g,'path',{d,fill:'none',stroke:color,'stroke-width':1.9,
    'marker-end':'url(#tip'+(+back)+')','data-tip':+back,'data-edge':index,
    'data-from':from,'data-to':to,'data-gain':label,tabindex:0,role:'button',
    'aria-label':tr('第 {0} 行',index+1)+' · '+from+' → '+to+'  '+label,class:'branch'});
  svg(path,'title',{},path.getAttribute('aria-label'));
  return path;
}

let selectedEdge=-1;
function highlightEdge(index){
  const g=$('graph'),links=g.querySelectorAll('.branch');
  const chosen=Array.from(links).find(path=>Number(path.dataset.edge)===index);
  selectedEdge=chosen?index:-1;
  $('plot').classList.toggle('selecting',!!chosen);
  for(const path of links){
    const active=path===chosen;
    path.classList.toggle('lit',active);
    path.setAttribute('aria-pressed',String(active));
    path.setAttribute('marker-end','url(#tip'+(active?2:path.dataset.tip)+')');
  }
  for(const box of g.querySelectorAll('.gainBox'))
    box.classList.toggle('lit',Number(box.dataset.edge)===selectedEdge);
  for(const node of g.querySelectorAll('[data-node]'))
    node.classList.toggle('endNode',!!chosen&&
      (node.dataset.node===chosen.dataset.from||node.dataset.node===chosen.dataset.to));
  Array.from($('rows').children).forEach((row,i)=>row.classList.toggle('lit',i===selectedEdge));
  const info=$('picked');
  info.replaceChildren();
  info.hidden=!chosen;
  if(chosen){
    const {from,to,gain}=chosen.dataset;
    const title=make('strong',info,tr('第 {0} 行',index+1)+' · ');
    appendNames(title,[from,to]);
    info.appendChild(gainElement(gain));
    info.scrollLeft=0;
  }
}

// Use a screen-space tolerance so thin curves remain tappable at any zoom.
function edgeAt(x,y){
  const g=$('graph'),hit=document.elementFromPoint(x,y)?.closest('[data-edge]');
  if(hit?.classList.contains("gainBox")&&g.contains(hit)) return Number(hit.dataset.edge);
  const matrix=g.getScreenCTM();
  if(!matrix) return -1;
  const pt=new DOMPoint(x,y).matrixTransform(matrix.inverse());
  let distance=Math.min(8,10/matrix.a), index=-1;
  for(const path of g.querySelectorAll('.branch')){
    const tip=path.getPointAtLength(path.getTotalLength());
    const d=Math.hypot(tip.x-pt.x,tip.y-pt.y);
    if(d<distance){distance=d;index=Number(path.dataset.edge);}
  }
  if(index!==-1) return index;
  if(hit&&g.contains(hit)) return Number(hit.dataset.edge);
  distance=13/matrix.a;
  for(const path of g.querySelectorAll('.branch')){
    const rect=path.getBBox();
    if(pt.x<rect.x-distance||pt.x>rect.x+rect.width+distance||
      pt.y<rect.y-distance||pt.y>rect.y+rect.height+distance) continue;
    if(!path.samples){
      const len=path.getTotalLength(), count=Math.max(1,Math.min(1500,Math.ceil(len/4)));
      path.samples=Array.from({length:count+1},(_,i)=>path.getPointAtLength(i*len/count));
    }
    for(const p of path.samples){
      const d=Math.hypot(p.x-pt.x,p.y-pt.y);
      if(d<distance){distance=d;index=Number(path.dataset.edge);}
    }
  }
  return index;
}
function installPicking(){
  const track=$('track');
  let tap=null;
  const toggle=i=>highlightEdge(i===selectedEdge?-1:i);
  track.addEventListener('pointerdown',e=>{
    tap=e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  });
  track.addEventListener('pointermove',e=>{
    if(tap&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)>7) tap=null;
  });
  track.addEventListener('pointercancel',()=>{tap=null;});
  track.addEventListener('pointerup',e=>{
    if(tap&&tap.id===e.pointerId&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<=7)
      toggle(edgeAt(e.clientX,e.clientY));
    tap=null;
  });
  track.addEventListener('keydown',e=>{
    if(e.target.matches('.branch')&&(e.key==='Enter'||e.key===' ')){
      e.preventDefault();
      toggle(Number(e.target.dataset.edge));
    }
  });
  track.addEventListener('click',e=>{
    if(e.detail===0&&e.target.matches('.branch')) toggle(Number(e.target.dataset.edge));
  });
}
