'use strict';
// All three formats share a vector scene in graph coordinates. No screenshot,
// embedded HTML, CSS variables or remote fonts are needed in the output.
const Paper=(()=>{
  const num=x=>String(Math.round(x*10000)/10000);
  const pathText=ops=>ops.map(([op,...args])=>op+args.map(num).join(' ')).join('');
  const shift=(ops,x,y,k=1)=>ops.map(([op,...args])=>
    [op,...args.map((v,i)=>v*k+(i%2?y:x))]);
  const rectangle=(x,y,w,h)=>[['M',x,y],['L',x+w,y],['L',x+w,y+h],['L',x,y+h],['Z']];
  function dot(x,y,r){
    const a=.55228475*r;
    return [['M',x+r,y],['C',x+r,y+a,x+a,y+r,x,y+r],['C',x-a,y+r,x-r,y+a,x-r,y],
      ['C',x-r,y-a,x-a,y-r,x,y-r],['C',x+a,y-r,x+r,y-a,x+r,y],['Z']];
  }
  function bounds(ops){
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d',pathText(ops));
    return p;
  }
  // Only absolute commands produced by app.js, sketch.js and diagram.js.
  function commands(d){
    let x=0,y=0;
    return d.match(/[MLQCHV][^MLQCHV]+/g).map(part=>{
      let op=part[0], a=part.slice(1).trim().split(/[ ,]+/).map(Number);
      if(op==='H'){op='L';a=[a[0],y];}
      if(op==='V'){op='L';a=[x,a[0]];}
      if(!a.every(Number.isFinite)) throw Error('geometry');
      [x,y]=a.slice(-2);
      return [op,...a];
    });
  }
  const extraGlyphs=new Map();
  let fonts;
  function glyph(c,style){
    if(!fonts) fonts=JSON.parse(Mason.figureFonts());
    const face=style.fontFamily.match(/KaTeX_(Math|Size[1-4]|Main)/)?.[1]||'Main';
    const key=face+(style.fontStyle==='italic'||face==='Math'?'-Italic':'-Regular');
    const shape=fonts[key]?.[c]||fonts['Main-Regular'][c]||fonts['Math-Italic'][c];
    if(shape) return shape;
    if(!extraGlyphs.has(c)){
      const outline=JSON.parse(Mason.figureGlyph(c));
      if(!outline.length) throw Error('glyph');
      if(extraGlyphs.size>256) extraGlyphs.clear();
      extraGlyphs.set(c,outline);
    }
    return extraGlyphs.get(c);
  }

  // Measure KaTeX at large scale so the baseline and fraction rules retain
  // subpixel precision. An empty inline block marks the baseline of each run.
  function prepareLabel(probe,value,node){
    const box=make('div',probe);
    box.style.cssText='width:max-content;font-size:100px;white-space:nowrap;line-height:1.25';
    if(node){
      const [base,sub]=labelParts(value);
      const run=make('span',box,base);
      run.style.font=/^[a-zA-Z]+$/.test(base)?'italic 100px KaTeX_Math':'100px KaTeX_Main, serif';
      if(sub) make('sub',box,sub).style.font='70px KaTeX_Main, serif';
    }else{
      katex.render('\\displaystyle '+gainTex(value),box,{trust:false,throwOnError:true,
        maxSize:20,maxExpand:500,output:'html'});
      box.querySelector('.katex').style.fontSize='100px';
      // Never drop parts of an unsupported stretchy delimiter silently.
      if(box.querySelector('svg')) throw Error('delimiter');
    }
    const walker=document.createTreeWalker(box,NodeFilter.SHOW_TEXT), runs=[];
    while(walker.nextNode()){
      const text=walker.currentNode;
      if(text.data.trim().replaceAll('\u200b','')) runs.push({text});
    }
    for(const run of runs){
      const mark=document.createElement('i');
      mark.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';
      run.text.before(mark);
      run.mark=mark;
    }
    return (layer,size)=>{
      const ops=[], rect=box.getBoundingClientRect(), k=size/100, range=document.createRange();
      for(const {text,mark} of runs){
        const style=getComputedStyle(text.parentElement), y=mark.getBoundingClientRect().top-rect.top;
        for(let i=0;i<text.length;i++){
          const c=text.data[i];
          if(/[\s\u200b]/.test(c)) continue;
          range.setStart(text,i); range.setEnd(text,i+1);
          const x=range.getBoundingClientRect().left-rect.left;
          ops.push(...shift(glyph(c,style),x*k,y*k,k*parseFloat(style.fontSize)/1000));
        }
      }
      for(const rule of box.querySelectorAll('.frac-line')){
        const r=rule.getBoundingClientRect();
        ops.push(...rectangle((r.x-rect.x)*k,(r.y-rect.y)*k,r.width*k,Math.max(.5,r.height*k)));
      }
      if(!ops.length) throw Error('formula');
      const path=bounds(ops);
      layer.append(path);
      const b=path.getBBox();
      path.remove();
      return {w:b.width/2,h:b.height/2,ops:shift(ops,-b.x-b.width/2,-b.y-b.height/2)};
    };
  }

  function snapshot(){
    const nodes=[...$('graph').querySelectorAll('[data-node]')].map(n=>({
      name:n.dataset.node,x:+n.getAttribute('cx'),y:+n.getAttribute('cy')}));
    const edges=[...$('graph').querySelectorAll('path.branch')].map(p=>({
      ...p.dataset,route:p.getAttribute('d')}));
    const data=read();
    if(!edges.length||edges.length!==data.edges.length||edges.some(e=>!e.gain)||
       nodes.length>64||edges.length>32||nodes.some(n=>!n.name||n.name.length>15))
      throw Error('incomplete');
    return {nodes,edges,ports:[...names(data.src),...names(data.dst)].map(normalizeIndices),
            selected:selectedEdge};
  }

  async function compose(graph,opt){
    const probe=make('div',document.body);
    probe.className='gainProbe';
    const layer=svg(probe,'svg',{width:1,height:1});
    try{
      const {nodes,edges,ports,selected}=graph;
      const byName=new Map(nodes.map(n=>[n.name,n]));
      const labels=new Map();
      for(const e of edges)
        if(!labels.has(e.gain)) labels.set(e.gain,prepareLabel(probe,e.gain,false));
      const visible=nodes.filter(n=>opt.nodes==='all'||(opt.nodes==='ports'&&ports.includes(n.name)));
      const names=visible.map(n=>prepareLabel(probe,n.name,true));
      // Force layout before waiting for all required font faces.
      probe.getBoundingClientRect();
      await document.fonts.ready;
      const em=opt.size, stroke=em*.069;
      for(const [key,measure] of labels) labels.set(key,measure(layer,em));
      const nodeLabels=names.map(measure=>measure(layer,em*.94));
      const shapes=[], occupied=[], samples=[];
      let warning=false;
      function paint(id,ops,color,width=0){shapes.push({id,ops,color,width});}
      const [ink,forward,reverse,accent]=opt.colors;
      for(const n of nodes) occupied.push({...n,w:5,h:5});
      const routes=edges.map(e=>{
        const p=byName.get(e.from), q=byName.get(e.to), ops=commands(e.route);
        // Dots replace the on-screen circles. Extend each route to its actual
        // endpoints so no arrow is left floating beside a smaller node.
        ops[0]=['M',p.x,p.y];
        ops[ops.length-1].splice(-2,2,q.x,q.y);
        const path=bounds(ops), length=path.getTotalLength();
        if(!(length>0)) throw Error('geometry');
        const at=f=>path.getPointAtLength(f*length);
        const count=Math.min(500,Math.ceil(length/4));
        const line=Array.from({length:count+1},(_,i)=>at(i/count));
        samples.push(line);
        const active=opt.highlight&&selected===Number(e.edge);
        const color=active?accent:e.tip==='1'?reverse:forward;
        const id='branch-'+(Number(e.edge)+1);
        paint(id,ops,color,stroke*(active?1.8:1));
        return {id,at,length,color,e,active};
      });
      // Position arrowheads along branches, away from crossings and dots.
      routes.forEach(({id,at,length,color,active},i)=>{
        let f=.5;
        const p=at(.01), q=at(.99);
        const diagonal=Math.abs(p.x-q.x)>30&&Math.abs(p.y-q.y)>30;
        const fractions=diagonal?[.72,.28,.62,.38,.5,.82]:[.5,.62,.38,.72,.28,.82];
        for(const t of fractions){
          const a=at(t);
          if(!samples.some((line,j)=>i!==j&&line.some(p=>Math.hypot(p.x-a.x,p.y-a.y)<11))){
            f=t; break;
          }
        }
        routes[i].anchor=f;
        const a=at(f), b=at(f-.002), theta=Math.atan2(a.y-b.y,a.x-b.x);
        const dx=Math.cos(theta),dy=Math.sin(theta),r=Math.min(em*(active ? .89 : .72),length*.32);
        const point=(op,u,v)=>[op,a.x+r*(dx*u-dy*v),a.y+r*(dy*u+dx*v)];
        paint(id+'-arrow',[point('M',.56,0),point('L',-.54,.31),point('L',-.38,0),
          point('L',-.54,-.31),['Z']],color);
        occupied.push({x:a.x,y:a.y,w:r*(.54*Math.abs(dx)+.28*Math.abs(dy)),
          h:r*(.54*Math.abs(dy)+.28*Math.abs(dx))});
      });
      function place(id,label,candidates,color){
        const {w,h}=label;
        let best,score=Infinity;
        for(const [x,y,cost] of candidates){
          const clash=occupied.some(b=>Math.abs(b.x-x)<w+b.w+2.5&&Math.abs(b.y-y)<h+b.h+2.5);
          const cross=samples.some(line=>line.some(p=>Math.abs(p.x-x)<w+2.5&&Math.abs(p.y-y)<h+2.5));
          const total=cost+(clash?1000:0)+(cross?500:0);
          if(total<score){score=total;best={x,y,w,h};}
        }
        if(score>=500) warning=true;
        occupied.push(best);
        paint(id,shift(label.ops,best.x,best.y),color);
        shapes[shapes.length-1].box=best;
      }
      for(const {id,at,e,color,anchor} of routes){
        const label=labels.get(e.gain), candidates=[];
        const sign=e.tip==='1'?1:-1;
        for(const t of [anchor,.5,.38,.62,.26,.74,.17,.83]){
          const p=at(t), q=at(t+.001), vert=Math.abs(q.y-p.y)>Math.abs(q.x-p.x);
          for(const side of [sign,-sign]){
            for(const extra of [0,6,14]){
              const x=p.x+(vert?side*(label.w+9+extra):0);
              const y=p.y+(vert?0:side*(label.h+9+extra));
              candidates.push([x,y,Math.abs(t-anchor)*54+(side===sign?0:4)+extra]);
            }
          }
        }
        place(id+'-gain',label,candidates,color);
      }
      nodes.forEach((n,i)=>paint('node-'+(i+1),dot(n.x,n.y,em*.198),ink));
      visible.forEach((n,i)=>{
        const label=nodeLabels[i], port=ports.includes(n.name);
        const outward=n.x<(Math.min(...nodes.map(v=>v.x))+Math.max(...nodes.map(v=>v.x)))/2?-1:1;
        const sides=[[outward,0],[-outward,0]], vertical=[[0,1],[0,-1]];
        const choices=port?[...sides,...vertical]:[...vertical,...sides];
        choices.push([1,1],[-1,1],[1,-1],[-1,-1]);
        const candidates=choices.map(([u,v],j)=>[n.x+u*(label.w+9),n.y+v*(label.h+9),j]);
        place('label-'+(nodes.indexOf(n)+1),label,candidates,ink);
      });
      for(const shape of shapes) layer.append(bounds(shape.ops));
      const b=layer.getBBox(), margin=em*.88;
      const width=b.width+2*margin,height=b.height+2*margin;
      for(const s of shapes){
        s.ops=shift(s.ops,margin-b.x,margin-b.y);
        if(s.box){
          s.box.x+=margin-b.x;
          s.box.y+=margin-b.y;
        }
      }
      if(!opt.transparent) shapes.unshift({id:'paper',color:'#ffffff',width:0,ops:rectangle(0,0,width,height)});
      return {width,height,shapes,warning,em};
    }finally{probe.remove();}
  }


  function vector(scene,mm){
    const {width,height,shapes}=scene;
    const root=document.createElementNS('http://www.w3.org/2000/svg','svg');
    root.setAttribute('width',mm+'mm');
    root.setAttribute('height',num(mm*height/width)+'mm');
    root.setAttribute('viewBox','0 0 '+num(width)+' '+num(height));
    root.setAttribute('stroke-linejoin','round');
    root.setAttribute('stroke-linecap','round');
    svg(root,'title',{},tr('信号流图'));
    for(const {id,ops,color,width:w} of shapes){
      const style=w?{fill:'none',stroke:color,'stroke-width':num(w)}:{fill:color};
      svg(root,'path',{id,...style,d:pathText(ops)});
    }
    return root;
  }

  // A one-page, outline-only PDF. Streams and object offsets are ASCII bytes.
  function pdf(scene,mm){
    const scale=72*mm/25.4/scene.width, w=num(scene.width*scale),h=num(scene.height*scale);
    let stream='q\n'+[num(scale),0,0,num(-scale),0,h].join(' ')+' cm\n1 J 1 j\n';
    for(const {ops,color,width} of scene.shapes){
      const rgb=color.slice(1).match(/../g).map(c=>num(parseInt(c,16)/255));
      const gray=rgb.every(v=>v===rgb[0]);
      const op=gray?'g':'rg';
      stream+=(gray?rgb[0]:rgb.join(' '))+' '+(width?op.toUpperCase():op)+'\n';
      if(width) stream+=num(width)+' w\n';
      let x=0,y=0;
      for(const [op,...values] of ops){
        if(op==='Z'){stream+='h\n';continue;}
        let pts=values;
        if(op==='Q'){
          const [cx,cy,u,v]=values;
          pts=[(x+2*cx)/3,(y+2*cy)/3,(u+2*cx)/3,(v+2*cy)/3,u,v];
        }
        stream+=pts.map(num).join(' ')+' '+({M:'m',L:'l',C:'c',Q:'c'})[op]+'\n';
        [x,y]=values.slice(-2);
      }
      stream+=width?'S\n':'f\n';
    }
    stream+='Q\n';
    const objects=['<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << >> /Contents 4 0 R >>',
      '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
    let doc='%PDF-1.4\n', table='xref\n0 5\n0000000000 65535 f \n';
    objects.forEach((object,i)=>{
      table+=String(doc.length).padStart(10,'0')+' 00000 n \n';
      doc+=(i+1)+' 0 obj\n'+object+'\nendobj\n';
    });
    return doc+table+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+doc.length+'\n%%EOF\n';
  }

  // Canvas encoders often write 96 dpi. Emit exactly one pHYs chunk to
  // preserve the physical print size when inserted in a document.
  function density(raw,dpi){
    const length=n=>String.fromCharCode(n>>>24,(n>>>16)&255,(n>>>8)&255,n&255);
    const ppm=length(Math.round(dpi/.0254));
    const body='pHYs'+ppm+ppm+'\x01';
    let crc=-1;
    for(let i=0;i<body.length;i++){
      crc^=body.charCodeAt(i);
      for(let j=0;j<8;j++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    let bytes=raw.slice(0,33)+length(9)+body+length(~crc);
    for(let i=33;i<raw.length;){
      let n=0;
      for(let j=0;j<4;j++) n=n*256+raw.charCodeAt(i+j);
      if(raw.slice(i+4,i+8)!=='pHYs') bytes+=raw.slice(i,i+n+12);
      i+=n+12;
    }
    return bytes;
  }
  function pixels(scene,mm,dpi){
    const w=Math.round(mm*dpi/25.4),h=Math.max(1,Math.round(w*scene.height/scene.width));
    return {w,h,ok:w*h<=14000000&&h<=8192};
  }
  function png(scene,mm,dpi){
    const {w,h,ok}=pixels(scene,mm,dpi);
    if(!ok) throw Error('size');
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    try{
      const ctx=canvas.getContext('2d');
      ctx.scale(w/scene.width,h/scene.height);
      ctx.lineCap=ctx.lineJoin='round';
      for(const {ops,color,width} of scene.shapes){
        const path=new Path2D(pathText(ops));
        if(width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);}
        else{ctx.fillStyle=color;ctx.fill(path);}
      }
      const data=canvas.toDataURL('image/png').split(',')[1];
      if(!data) throw Error('size');
      return density(atob(data),dpi);
    }finally{canvas.width=canvas.height=0;}
  }
  function encode(scene,format,mm,dpi){
    if(format==='png') return btoa(png(scene,mm,dpi));
    if(format==='pdf') return btoa(pdf(scene,mm));
    const xml=new XMLSerializer().serializeToString(vector(scene,mm));
    const bytes=new TextEncoder().encode(xml);
    let binary='';
    for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary);
  }
  function moveLabel(shape,dx,dy){
    shape.ops=shift(shape.ops,dx,dy);
    shape.box.x+=dx;
    shape.box.y+=dy;
  }
  return {snapshot,compose,vector,pixels,encode,moveLabel};
})();


(()=>{
  const panel=$('paper'), art=$('paperArt'), save=$('paperSave'), note=$('paperNote');
  const palettes={
    marine:['#142936','#125873','#b34b26','#8d2757'],
    mono:['#000000','#000000','#000000','#000000'],
    jade:['#162f32','#00695c','#694789','#a13622']
  };
  const offsets=new Map();
  let scene,graph,ink='marine',generation=0,saving=false;
  const options=()=>({nodes:$('paperNodes').value,size:+$('paperSize').value,colors:palettes[ink],
    highlight:$('paperMark').checked,transparent:$('paperAlpha').checked});
  const format=()=>$('paperFormat').value, mm=()=>+$('paperWidth').value, dpi=()=>+$('paperDpi').value;
  function error(message){
    note.textContent=tr(message);
    note.classList.add('problem');
  }
  function preview(){
    const raster=format()==='png';
    $('dpiRow').hidden=!raster;
    if(!scene) return;
    const {w,h,ok}=Paper.pixels(scene,mm(),dpi());
    const pt=scene.em*mm()*72/25.4/scene.width;
    $('paperStats').textContent=mm()+' × '+(mm()*scene.height/scene.width).toFixed(1)+' mm · '+
      (raster?w+' × '+h+' px':pt.toFixed(1)+' pt');
    const root=Paper.vector(scene,mm());
    art.replaceChildren(root);
    handles(root);
    $('paperReset').disabled=saving||!offsets.size;
    note.textContent='';
    note.classList.remove('problem');
    save.disabled=saving||(raster&&!ok);
    if(raster&&!ok) error('文件过大，请减小宽度或使用矢量格式。');
    else if(scene.warning) error('标注较密，请检查预览或调整节点位置。');
    else if(pt<6) error('字号较小，建议加宽或放大公式。');
  }
  async function build(){
    const id=++generation;
    save.disabled=true;
    scene=null;
    $('paperReset').disabled=true;
    note.textContent=tr('正在生成插图…');
    try{
      const next=await Paper.compose(graph,options());
      if(id!==generation) return;
      scene=next;
      for(const shape of scene.shapes){
        if(!shape.box||!offsets.has(shape.id)) continue;
        const [dx,dy]=offsets.get(shape.id);
        Paper.moveLabel(shape,dx,dy);
      }
      preview();
    }catch(e){
      if(id!==generation) return;
      art.replaceChildren();
      $('paperStats').textContent='';
      error('请检查公式或节点名，无法生成插图。');
    }
  }
  $('openPaper').onclick=()=>{
    if(running||csvPending||saving) return;
    try{graph=Paper.snapshot();}
    catch{fail('请先填写完整的支路和增益。');return;}
    offsets.clear();
    $('paperMarkRow').hidden=graph.selected<0;
    $('paperMark').checked=false;
    $('paperNodes').value=document.documentElement.dataset.nodeLabels||'all';
    art.classList.remove('zoom');
    $('paperZoom').textContent='2×';
    $('paperZoom').setAttribute('aria-label',tr('放大'));
    $('paperStage').scrollLeft=$('paperStage').scrollTop=0;
    panel.showModal();
    panel.scrollTop=0;
    build();
  };
  $('paperClose').onclick=()=>panel.close();
  panel.onclose=()=>{generation++;scene=null;art.replaceChildren();};
  $('paperZoom').onclick=()=>{
    const zoom=art.classList.toggle('zoom');
    $('paperZoom').textContent=zoom?'1×':'2×';
    $('paperZoom').setAttribute('aria-label',tr(zoom?'缩小':'放大'));
  };
  const inks=panel.querySelectorAll('[data-ink]');
  for(const button of inks) button.onclick=()=>{
    if(saving) return;
    ink=button.dataset.ink;
    for(const el of inks) el.setAttribute('aria-pressed',String(el===button));
    build();
  };
  // Drag only the proof. Hit targets are never included in a saved file.
  let drag=null;
  function handles(root){
    drag=null;
    for(const shape of scene.shapes){
      if(!shape.box) continue;
      const {x,y,w,h}=shape.box;
      const target=svg(root,'rect',{x:x-w-3,y:y-h-4,width:2*w+6,height:2*h+8,
          fill:'transparent',rx:3,'data-handle':shape.id});
      target.onpointerdown=e=>{
        if(!scene||saving||drag||!e.isPrimary) return;
        const inverse=root.getScreenCTM().inverse();
        const pos=ev=>new DOMPoint(ev.clientX,ev.clientY).matrixTransform(inverse);
        const origin=pos(e);
        const label=root.querySelector('#'+shape.id);
        drag={id:e.pointerId,dx:0,dy:0};
        target.setPointerCapture(e.pointerId);
        target.setAttribute('fill','#398ab72b');
        target.onpointermove=ev=>{
          if(!drag||ev.pointerId!==drag.id) return;
          const p=pos(ev);
          drag.dx=Math.min(scene.width-x-w-3,Math.max(w+3-x,p.x-origin.x));
          drag.dy=Math.min(scene.height-y-h-3,Math.max(h+3-y,p.y-origin.y));
          const offset='translate('+drag.dx+' '+drag.dy+')';
          label.setAttribute('transform',offset);
          target.setAttribute('transform',offset);
        };
        target.onpointerup=target.onpointercancel=ev=>{
          if(!drag||ev.pointerId!==drag.id) return;
          if(ev.type==='pointerup'){
            const prev=offsets.get(shape.id)||[0,0];
            offsets.set(shape.id,[prev[0]+drag.dx,prev[1]+drag.dy]);
            Paper.moveLabel(shape,drag.dx,drag.dy);
          }
          drag=null;
          preview();
        };
      };
    }
  }
  $('paperReset').onclick=()=>{offsets.clear();build();};
  panel.onchange=e=>{
    if(e.target.id==='paperNodes'||e.target.id==='paperSize') offsets.clear();
    if(['paperFormat','paperWidth','paperDpi'].includes(e.target.id)) preview();
    else build();
  };
  window.figureFinished=state=>{
    saving=false;
    panel.querySelector('.paperOptions').inert=false;
    if(!panel.open) return;
    preview();
    if(state==='saved') note.textContent=tr('插图已保存');
    if(state==='error') error('保存失败，请重新选择保存位置。');
  };
  save.onclick=async()=>{
    if(!scene||saving||drag) return;
    saving=true;
    save.disabled=true;
    $('paperReset').disabled=true;
    panel.querySelector('.paperOptions').inert=true;
    note.textContent=tr('正在生成插图…');
    await new Promise(resolve=>setTimeout(resolve,30));
    if(!panel.open){window.figureFinished('cancel');return;}
    try{
      const data=Paper.encode(scene,format(),mm(),dpi());
      if(data.length>16*1024*1024) throw Error('size');
      Mason.saveFigure(format(),data);
    }catch(e){
      window.figureFinished('error');
      if(e.message==='size') error('文件过大，请减小宽度或使用矢量格式。');
    }
  };
})();
