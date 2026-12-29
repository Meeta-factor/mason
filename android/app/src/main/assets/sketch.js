'use strict';
// Coordinates belong to the local draft. The solver still receives one row per branch.
function matchesLayout(layout,rows){
  const keys=new Set(layout.nodes.map(n=>n.name));
  return rows.every(([a,b])=>[a,b].every(s=>!s.trim()||keys.has(normalizeIndices(s.trim()))));
}
function isolatedNode(data){
  const used=new Set(data.edges.flatMap(([a,b])=>[a,b]).map(n=>normalizeIndices(n.trim())));
  return data.layout?.nodes.find(n=>!used.has(n.name))?.name;
}

function renderSketch(g,nodes,edges,inputs,outputs,editing,metrics=measureGains(edges)){
  g.replaceChildren();
  const defs=svg(g,'defs',{}), prefix=g.id==='lessonGraph'?'lessonTip':editing?'wireTip':'tip';
  const colors=['var(--forward)','var(--reverse)','var(--highlight)'];
  colors.forEach((fill,i)=>{
    const m=svg(defs,'marker',{id:prefix+i,markerWidth:i===2?5:7,markerHeight:i===2?5:7,
      viewBox:'0 0 7 7',refX:6,refY:3.5,orient:'auto'});
    svg(m,'path',{d:'M0 0L7 3.5L0 7Z',fill});
  });
  const text=(x,y,t,fill,size)=>svg(g,'text',{x,y,fill,'font-size':size,'text-anchor':'middle',
    'font-family':'monospace','font-weight':600},t);
  const pts=new Map(nodes.map(n=>{
    const port=inputs.includes(n.name)||outputs.includes(n.name);
    return [n.name,{...n,port,r:editing?18:nodeRadius(port,16)}];
  }));
  const labels=[], ranks=new Map();
  const occupied=Array.from(pts.values(),p=>({x:p.x,y:p.y,w:p.r+4,h:p.r+4}));
  for(const [a,b,label] of edges){
    const key=JSON.stringify([a,b]);
    if(!ranks.has(key)) ranks.set(key,{count:0,rank:0,gap:38});
    const lane=ranks.get(key);
    lane.count++;
    lane.gap=Math.max(lane.gap,metrics.get(label).h+14);
  }
  for(const [a,b,label,index] of edges){
    const p=pts.get(a),q=pts.get(b),lane=ranks.get(JSON.stringify([a,b]));
    const rank=lane.rank++, dx=q.x-p.x,dy=q.y-p.y;
    const back=dx<0||(dx===0&&dy<=0);
    let d;
    if(p===q){
      const dir=p.y>96?-1:1;
      d=parallelLoop(p.x,p.y,p.r,dir,56+rank*lane.gap,rank,lane.count);
    }else{
      const len=Math.hypot(dx,dy)||1, ux=dx/len,uy=dy/len;
      // Opposite directions use opposite physical sides. Clear intervening nodes.
      const blocked=nodes.some(n=>{
        if(n.name===a||n.name===b) return false;
        const x=n.x-p.x,y=n.y-p.y,t=x*ux+y*uy;
        return t>0&&t<len&&Math.abs(x*uy-y*ux)<26;
      });
      const bend=(rank+(blocked||ranks.has(JSON.stringify([b,a]))?1:0))*lane.gap;
      const cx=(p.x+q.x)/2+2*uy*bend,cy=(p.y+q.y)/2-2*ux*bend;
      const socket=(n,r)=>{
        const t=r/Math.hypot(cx-n.x,cy-n.y);
        return [n.x+(cx-n.x)*t,n.y+(cy-n.y)*t];
      };
      d='M'+socket(p,p.r)+' Q'+cx+' '+cy+' '+socket(q,q.r+3);
    }
    const path=branch(g,index,a,b,label,d,colors[+back],back);
    path.setAttribute('marker-end','url(#'+prefix+(+back)+')');
    labels.push({index,path,label,back});
  }
  // Prefer the midpoint, moving the label away from other gains and junctions.
  for(const {index,path,label,back} of labels){
    const len=path.getTotalLength(), m=metrics.get(label),w=m.w/2,h=m.h/2;
    let best, score=Infinity;
    for(const t of [.5,.34,.66]){
      const p=path.getPointAtLength(len*t),q=path.getPointAtLength(len*t+1);
      const vertical=Math.abs(q.y-p.y)>Math.abs(q.x-p.x);
      for(const side of [-1,1]){
        const x=p.x+(vertical?side*(w+5):0),y=p.y+(vertical?0:side*(h+4));
        const overlap=occupied.filter(o=>Math.abs(x-o.x)<w+o.w+2&&Math.abs(y-o.y)<h+o.h+2).length;
        const clipped=editing&&(x<w||x+w>g.clientWidth||y<h||y+h>g.clientHeight);
        const cost=overlap*10+(clipped?20:0)+Math.abs(t-.5);
        if(cost<score){best={x,y,w,h};score=cost;}
      }
    }
    occupied.push(best);
    putGain(g,metrics,index,label,best.x,best.y,back);
  }
  for(const {x,y,r,name,port} of pts.values()){
    drawNode(g,text,x,y,r,name,port);
    if(editing&&port){
      const input=inputs.includes(name);
      const badge=text(x,y-25,(input?tr('入'):tr('出'))+((input?inputs:outputs).indexOf(name)+1),'var(--on-plot)',11);
      badge.setAttribute('stroke','var(--plot)');
      badge.setAttribute('stroke-width',4);
      badge.setAttribute('paint-order','stroke');
    }
  }
  if(!editing){
    const box=g.getBBox();
    g.setAttribute('viewBox',[box.x-18,box.y-18,box.width+36,box.height+36].join(' '));
  }
}

function installSketch(){
  const panel=$('sketch'), pad=$('pad'), canvas=$('canvas'), inspector=$('inspector');
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const canonical=s=>normalizeIndices(s.trim());
  const parsePorts=s=>names(s).map(canonical);
  let model,history,moving,gesture,metrics;
  let leftEdge=0,topEdge=0;
  const hint=s=>{$('sketchHelp').textContent=s;};
  const snapshot=()=>JSON.stringify(model);
  function remember(before=snapshot()){
    history.push(before);
    if(history.length>50) history.shift();
  }
  function automaticPorts(){
    if(!model.auto) return;
    const list=model.nodes;
    model.src=list.length?[list[0].name]:[];
    model.dst=list.length>1?[list[list.length-1].name]:[];
  }
  function resize(){
    if(!panel.open) return;
    if(gesture) return;
    redraw();
  }
  function redraw(fast=false){
    const {nodes,edges,src,dst}=model;
    const rows=edges.map(([a,b,v],i)=>[a,b,v,i]);
    if(!fast) metrics=measureGains(rows);
    renderSketch(canvas,nodes,rows,src,dst,true,metrics);
    if(!fast){
      // Extend the scrollable area for outer parallel curves, without shifting
      // the visible nodes or changing model coordinates when the keyboard opens.
      const box=canvas.getBBox();
      const x=nodes.length?Math.min(0,Math.floor(box.x-16)):0;
      const y=nodes.length?Math.min(0,Math.floor(box.y-16)):0;
      const w=Math.max(pad.clientWidth,Math.ceil(box.x+box.width+20))-x;
      const h=Math.max(pad.clientHeight,Math.ceil(box.y+box.height+24))-y;
      const sx=pad.scrollLeft+leftEdge-x,sy=pad.scrollTop+topEdge-y;
      canvas.setAttribute('width',w);
      canvas.setAttribute('height',h);
      canvas.setAttribute('viewBox',[x,y,w,h].join(' '));
      leftEdge=x;topEdge=y;
      pad.scrollLeft=sx;pad.scrollTop=sy;
    }
    $('undoSketch').disabled=!history.length;
    $('clearSketch').disabled=!nodes.length;
    $('sketchStatus').textContent=graphCount(nodes.length,edges.length)+tr('　输入 ')+(src.map(optionName).join(listSeparator())||'—')+tr('　输出 ')+(dst.map(optionName).join(listSeparator())||'—');
    hint(moving?tr('拖动节点调整位置，拖动空白处平移画布。'):tr('点空白处加节点，拖到另一节点连线。点节点设端口，点支路改增益。'));
  }
  function mode(move){
    moving=move;
    $('wireMode').setAttribute('aria-pressed',String(!move));
    $('moveMode').setAttribute('aria-pressed',String(move));
    redraw();
  }
  $('moveMode').onclick=()=>mode(true);
  $('wireMode').onclick=()=>mode(false);
  $('undoSketch').onclick=()=>{
    if(!history.length) return;
    model=JSON.parse(history.pop());
    resize();
  };
  function empty(){return {nodes:[],edges:[],src:[],dst:[],auto:true,next:1};}
  $('clearSketch').onclick=()=>{
    remember();
    model=empty();
    mode(false);
    hint(tr('已清空，可撤销。第一个节点默认为输入，最后一个为输出。'));
  };
  $('editGraph').onclick=()=>{
    if(running||csvPending) return;
    const data=read(), edges=data.edges.filter(row=>row.some(s=>s.trim()));
    if(edges.some(([a,b])=>!a.trim()||!b.trim())){
      fail('请先补齐或删除起点、终点不完整的支路。');
      return;
    }
    history=[];
    gesture=null;
    model=empty();
    panel.showModal();
    document.documentElement.classList.add('viewing');
    Mason.expandDiagram(true);
    if(data.layout||edges.length){
      model.src=parsePorts(data.src);
      model.dst=parsePorts(data.dst);
      model.edges=edges.map(([a,b,g])=>[canonical(a),canonical(b),g.trim()]);
      if(data.layout){
        model.nodes=data.layout.nodes.map(n=>({...n}));
        model.next=data.layout.next;
        model.auto=data.layout.auto;
      }else{
        model.auto=false;
        // Seed the editor with the current automatic layout.
        const circles=Array.from($('graph').querySelectorAll('[data-node]'));
        const xs=circles.map(c=>+c.getAttribute('cx')),ys=circles.map(c=>+c.getAttribute('cy'));
        const left=Math.min(...xs),top=Math.min(...ys);
        const offsetX=Math.max(48,(pad.clientWidth-Math.max(...xs)+left)/2);
        const offsetY=Math.max(86,(pad.clientHeight-Math.max(...ys)+top)/2);
        model.nodes=circles.map((c,i)=>({name:c.dataset.node,x:xs[i]-left+offsetX,y:ys[i]-top+offsetY}));
      }
    }
    leftEdge=topEdge=0;
    pad.scrollLeft=pad.scrollTop=0;
    mode(false);
  };
  function exit(){
    gesture=null;
    canvas.replaceChildren();
    panel.close();
    document.documentElement.classList.remove('viewing');
    Mason.expandDiagram(false);
  }
  window.closeSketch=()=>{
    if(inspector.open) inspector.close();
    else exit();
  };
  panel.oncancel=e=>{e.preventDefault();closeSketch();};
  $('discardSketch').onclick=exit;
  $('applySketch').onclick=()=>{
    const {nodes,src,dst,edges,next,auto}=model;
    const old=read();
    exit();
    previous=old;
    load({src:src.join(','),dst:dst.join(','),edges,verify:old.verify,caseId:old.caseId?.startsWith('user-')?old.caseId:'',
      layout:nodes.length?{nodes,next,auto}:null});
  };
  function nextName(){
    while(model.nodes.some(n=>n.name==='x'+model.next)) model.next++;
    return 'x'+model.next++;
  }
  function position(p){
    return {x:clamp(Math.round(p.x),leftEdge+36,leftEdge+canvas.clientWidth-36),
      y:clamp(Math.round(p.y),topEdge+50,topEdge+canvas.clientHeight-42)};
  }
  function addPoint(p){
    if(model.nodes.length>=64){hint(tr('最多 64 个节点'));return;}
    const pos=position(p);
    if(model.nodes.some(n=>distance(n,pos)<56)){hint(tr('两个节点太近，请点远一点。'));return;}
    remember();
    model.nodes.push({name:nextName(),...pos});
    automaticPorts();
    redraw();
  }
  $('dismissInspect').onclick=()=>inspector.close();
  function inspect(title,node,remove,save){
    $('inspectTitle').textContent=title;
    $('inspectError').textContent='';
    $('roleForm').hidden=!node;
    $('gainForm').hidden=node;
    $('removeItem').hidden=!remove;
    $('removeItem').textContent=node?tr('删除节点及连线'):tr('删除支路');
    $('removeItem').onclick=()=>{remember();remove();inspector.close();redraw();};
    $('saveItem').onclick=()=>{
      const before=snapshot(),error=save();
      if(error){$('inspectError').textContent=error;return;}
      if(before!==snapshot()) remember(before);
      inspector.close();
      redraw();
    };
    inspector.showModal();
  }
  function editNode(n){
    const name=n.name,role=$('portRole');
    role.value=model.src.includes(name)?'src':model.dst.includes(name)?'dst':'inner';
    const current=role.value;
    $('addLoop').onclick=()=>{inspector.close();editEdge(name,name);};
    inspect(tr('节点 ')+optionName(name),true,()=>{
      model.nodes=model.nodes.filter(o=>o!==n);
      model.edges=model.edges.filter(([a,b])=>a!==name&&b!==name);
      for(const k of ['src','dst']) model[k]=model[k].filter(s=>s!==name);
      automaticPorts();
    },()=>{
      if(role.value===current) return;
      if(role.value!=='inner'&&model[role.value].length>=5) return tr('每组最多 5 个端口');
      model.auto=false;
      for(const k of ['src','dst']) model[k]=model[k].filter(s=>s!==name);
      if(role.value!=='inner') model[role.value].push(name);
    });
  }
  const gainField=$('gainInput');
  for(const b of $('quickGain').children) b.onclick=()=>{gainField.value=b.textContent.replace('−','-');};
  gainField.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('saveItem').click();}};
  function editEdge(a,b,index=-1){
    const fresh=index<0;
    if(fresh&&model.edges.length>=32){hint(tr('最多 32 条支路。'));return;}
    let i=1;
    const used=new Set(model.edges.map(row=>canonical(row[2])));
    while(used.has('G'+i)) i++;
    gainField.value=fresh?'G'+i:model.edges[index][2];
    inspect((fresh?tr('新支路'):tr('第 {0} 行',index+1))+' · '+optionName(a)+' → '+optionName(b),
      false,fresh?null:()=>model.edges.splice(index,1),()=>{
        const raw=gainField.value.trim();
        if(!raw) return tr('请输入增益');
        if(fresh) model.edges.push([a,b,raw]);
        else model.edges[index][2]=raw;
      });
    gainField.focus();
    gainField.select();
  }
  function point(e){
    const box=canvas.getBoundingClientRect();
    return {x:e.clientX-box.left+leftEdge,y:e.clientY-box.top+topEdge};
  }
  function closest(p){
    return model.nodes.find(n=>distance(n,p)<=26);
  }
  function edgeNear(p,e){
    const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-edge]');
    if(el&&canvas.contains(el)) return Number(el.dataset.edge);
    let best=13,found=-1;
    for(const path of canvas.querySelectorAll('.branch')){
      const len=path.getTotalLength();
      for(let s=0;s<=len;s+=5){
        const d=distance(p,path.getPointAtLength(s));
        if(d<best){found=Number(path.dataset.edge);best=d;}
      }
    }
    return found;
  }
  // The canvas consumes touch gestures itself, including taps and panning.
  pad.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
  pad.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||gesture) return;
    const p=point(e), node=closest(p);
    pad.setPointerCapture(e.pointerId);
    gesture={id:e.pointerId,p,node,x:e.clientX,y:e.clientY,sx:pad.scrollLeft,sy:pad.scrollTop,
      before:snapshot(),origin:node&&{...node}};
  };
  pad.onpointermove=e=>{
    const t=gesture;
    if(!t||e.pointerId!==t.id) return;
    const dx=e.clientX-t.x,dy=e.clientY-t.y;
    if(!t.drag&&Math.hypot(dx,dy)<7) return;
    t.drag=true;
    if(!t.node){
      pad.scrollLeft=t.sx-dx;
      pad.scrollTop=t.sy-dy;
    }else if(moving){
      Object.assign(t.node,position({x:t.origin.x+dx,y:t.origin.y+dy}));
      redraw(true);
    }else{
      const p=point(e),target=closest(p);
      if(!t.line) t.line=svg(canvas,'line',{x1:t.node.x,y1:t.node.y,stroke:'var(--highlight)',
        'stroke-width':2.5,'stroke-dasharray':'6 4','marker-end':'url(#wireTip2)'});
      t.line.setAttribute('x2',p.x);
      t.line.setAttribute('y2',p.y);
      for(const c of canvas.querySelectorAll('circle')) c.classList.toggle('target',c.dataset.node===target?.name);
    }
  };
  pad.onpointerup=e=>{
    const t=gesture;
    if(!t||e.pointerId!==t.id) return;
    // A quick flick can deliver only a down and an up in a single frame.
    if(!t.drag&&Math.hypot(e.clientX-t.x,e.clientY-t.y)>=7) pad.onpointermove(e);
    gesture=null;
    const p=point(e);
    if(t.drag){
      if(!t.node) return;
      if(moving){
        if(model.nodes.some(n=>n!==t.node&&distance(n,t.node)<54)) Object.assign(t.node,t.origin);
        else remember(t.before);
        redraw();
      }else{
        const target=closest(p);
        redraw();
        if(target) editEdge(t.node.name,target.name);
        else hint(tr('请拖到目标节点上松手。'));
      }
    }else if(t.node) editNode(t.node);
    else{
      const index=edgeNear(p,e);
      if(index>=0) editEdge(model.edges[index][0],model.edges[index][1],index);
      else if(!moving) addPoint(p);
    }
  };
  pad.onpointercancel=pad.onlostpointercapture=e=>{
    if(!gesture||gesture.id!==e.pointerId) return;
    model=JSON.parse(gesture.before);
    gesture=null;
    redraw();
  };
  window.addEventListener('resize',resize);
}
