'use strict';
// Pin ports in matrix order. Ignore feedback during ranking only, never in the solver.
function portLayout(first,last,nodes,edges) {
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
  const pitch=cols.length===2?Math.max(238,90*Math.max(inputs.length,outputs.length)):
    Math.max(130,...edges.map(e=>Math.min(e[2].length,15)*8+66));
  const rows=Math.max(2,...cols.map(c=>c.length));
  const depth=(rows-1)*(rows===2?116:86);
  const pad=60, width=2*pad+(cols.length-1)*pitch;
  const points=new Map();
  cols.forEach((col,k)=>col.forEach((name,i)=>{
    const port=k===0||k===cols.length-1;
    const y=col.length===1?depth/2:depth*i/(col.length-1);
    points.set(name,{name,x:pad+k*pitch,y,k,port,r:Math.max(18,Math.min(30,6+name.length*4))});
  }));
  // Reserve outside lanes for long links, keeping arrows clear of intermediate nodes.
  const lanes=[[],[]], sideSlots=new Map();
  const paths=edges.map(([a,b,label])=>{
    const p=points.get(a), q=points.get(b);
    const back=p.k>q.k || (p.k===q.k && p.y>=q.y);
    const link={p,q,label,back};
    if(p.k===q.k){
      const side=p.k===0?-1:1;
      const key=p.k;
      link.bow=side*(40+17*(sideSlots.get(key)||0));
      sideSlots.set(key,(sideSlots.get(key)||0)+1);
    } else {
      const direct=back&&p.k===q.k+1&&p.y!==q.y&&!edges.some(([i,j])=>i===b&&j===a);
      if(direct) return link;
      const blocked=[...points.values()].some(n=>
      n.k>p.k && n.k<q.k && Math.abs(n.y-p.y-(q.y-p.y)*(n.x-p.x)/(q.x-p.x))<n.r+16);
      if(!back&&!blocked) return link;
      const lo=Math.min(p.x,q.x),hi=Math.max(p.x,q.x);
      const side=Number(p.y+q.y>depth || (p.y+q.y===depth&&back));
      const used=lanes[side];
      let lane=0;
      while(used[lane]?.some(([l,h])=>lo<h&&hi>l)) lane++;
      if(!used[lane]) used[lane]=[];
      used[lane].push([lo,hi]);
      link.lane=lane;
      link.via=side?depth+65+lane*35:-65-lane*35;
    }
    return link;
  });
  return {points,paths,width,depth};
}

function drawPorts(g,first,last,nodes,edges,colors,text){
  const {points,paths,width,depth}=portLayout(first,last,nodes,edges);
  const occupied=[];
  for(const n of points.values())
    occupied.push({x:n.x,y:n.y,w:n.r+5,h:n.r+5});
  const labels=[];
  for(const {p,q,back,label,via,bow,lane} of paths){
    let d;
    const x=p.x,y=p.y,u=q.x,v=q.y;
    if(p===q){
      const dir=y<depth/2?-1:1, s=dir*Math.sqrt(p.r*p.r-13*13);
      d='M'+(x-13)+' '+(y+s)+' C'+(x-64)+' '+(y+dir*77)+' '+(x+64)+' '+(y+dir*77)+' '+(x+13)+' '+(y+s+dir*4);
    } else if(bow){
      const side=Math.sign(bow);
      d='M'+(x+side*p.r)+' '+y+' C'+(x+2*bow)+' '+y+' '+(x+2*bow)+' '+v+' '+(u+side*(q.r+3))+' '+v;
    } else if(via!==undefined){
      const sign=back?-1:1;
      const offset=Math.min(Math.abs(x-u)/2-14,38+(lane%5)*9);
      const a=x+sign*offset,b=u-sign*offset,s=Math.sign(via-y),t=Math.sign(via-v);
      d='M'+(x+sign*p.r)+' '+y+' Q'+a+' '+y+' '+a+' '+(y+s*23)+
        ' V'+(via-s*13)+' Q'+a+' '+via+' '+(a+sign*13)+' '+via+
        ' H'+(b-sign*13)+' Q'+b+' '+via+' '+b+' '+(via-t*13)+
        ' V'+(v+t*23)+' Q'+b+' '+v+' '+(u-sign*(q.r+3))+' '+v;
    } else {
      const len=Math.hypot(u-x,v-y), dx=(u-x)/len, dy=(v-y)/len;
      d='M'+(x+dx*p.r)+' '+(y+dy*p.r)+' L'+(u-dx*(q.r+3))+' '+(v-dy*(q.r+3));
    }
    const color=colors[+back];
    const path=svg(g,'path',{d,fill:'none',stroke:color,'stroke-width':1.8,
      'marker-end':'url(#tip'+(+back)+')','data-from':p.name,'data-to':q.name});
    svg(path,'title',{},p.name+' → '+q.name+'  '+label);
    labels.push({path,color,label,via,bow,diagonal:y!==v});
  }
  // Place gain labels away from ports, other labels and the centre of crossed diagonals.
  for(const {path,color,label,via,bow,diagonal} of labels){
    const caption=label.length>15?label.slice(0,13)+'…':label||'?';
    const length=path.getTotalLength(), w=caption.length*4+5;
    const fractions=diagonal&&!bow&&via===undefined?[.25,.75,.36,.64,.5]:[.5,.4,.6,.25,.75];
    let best,score=Infinity;
    for(const f of fractions){
      const pt=path.getPointAtLength(length*f);
      for(const dy of [-13,14,-26,27]){
        const box={x:pt.x,y:pt.y+dy,w,h:10};
        const collisions=occupied.filter(o=>Math.abs(o.x-box.x)<o.w+w&&Math.abs(o.y-box.y)<o.h+10).length;
        const cost=collisions*1000+Math.abs(dy)+fractions.indexOf(f)*3;
        if(cost<score){best=box;score=cost;}
      }
    }
    occupied.push(best);
    text(best.x,best.y+4,caption,color);
  }
  for(const {name,x,y,r,port} of points.values()){
    svg(g,'circle',{cx:x,cy:y,r,fill:port?'#e0fff3':'#144e47',stroke:'#b1f4df','stroke-width':1.6,'data-node':name});
    const t=text(x,y+5,name,port?'#103c3a':'white',14);
    t.setAttribute('stroke','none');
    if(name.length>5 || /[^\x00-\x7F]/.test(name)&&name.length>2){
      t.setAttribute('textLength',2*r-5);
      t.setAttribute('lengthAdjust','spacingAndGlyphs');
    }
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
      $('hint').textContent=w*scale>available+1?'左右滑动查看':'随输入更新';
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
