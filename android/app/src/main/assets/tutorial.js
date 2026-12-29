'use strict';

// A private graph, not a second editor draft. Only completion status is stored.
function installLearning(){
  const dialog=$('lesson'),graph=$('lessonGraph'),guide=$('handbook');
  const ids=['R','x','C'];
  let state=Mason.tutorialStatus?.()||'',first=false,fromStart=false;
  let step=1, nodes=[], edges=[], ports, assignment, gain, finished, gesture;
  let serial=0, pending=0;
  const show=(id,on)=>$(id).hidden=!on;
  const text=(id,value)=>$(id).textContent=value;
  function refresh(fresh){
    first=fresh&&!state&&typeof Mason.tutorialStatus==='function';
    if(first) text('resumeName',tr('快速入门 · 7 步，可跳过'));
    show('lessonTick',state==='completed');
  }
  function record(value){
    if(state==='completed') return;
    state=value;
    first=false;
    Mason.setTutorialStatus?.(value);
  }
  function alertUser(key){
    show('lessonAlert',!!key);
    text('lessonAlert',key?tr(key):'');
  }
  function start(automatic=false){
    fromStart=automatic;
    if(!dialog.open) dialog.showModal();
    restart();
  }
  function restart(){
    pending=0;
    nodes=[]; edges=[]; ports={src:[],dst:[]};
    assignment=''; gain=''; finished=false;
    $('lessonMath').replaceChildren();
    dialog.scrollTop=0;
    move(1);
  }
  function exit(){
    pending=0;
    if(!finished) record('skipped');
    dialog.close();
    if(fromStart) hideWelcome();
  }
  dialog.onclose=()=>{
    if(dialog.open) return;
    pending=0;gesture=null;
    graph.replaceChildren();
    $('lessonMath').replaceChildren();
    if(!home.hidden) updateWelcome();
  };
  dialog.oncancel=event=>{event.preventDefault();exit();};
  window.exitLesson=exit;
  $('lessonExit').onclick=exit;
  $('lessonFinish').onclick=exit;
  $('lessonRestart').onclick=restart;
  $('homeTutorial').onclick=()=>start();
  function move(to){
    step=to;
    gesture=null;
    alertUser('');
    text('lessonProgress',step+' / 7');
    text('lessonExit',tr(finished?'完成':'跳过'));
    $('lessonTrack').style.setProperty('--portion',step/7*100+'%');
    const titles=['','创建节点','连接第一条支路','设置前向增益','添加负反馈','指定输入和输出','求解传递函数','点亮反馈支路'];
    text('taskTitle',tr(finished?'闭环搭好了':titles[step]));
    let tip;
    if(step===1) tip=tr('轻点光圈，添加节点 {0}。',ids[nodes.length]);
    if(step===2) tip=tr('从 R 拖到 x，建立增益为 1 的支路。');
    if(step===3) tip=tr(gain?'输入 G，点确定。也可以直接点快捷键 G。':'从 x 拖到 C，建立前向支路。');
    if(step===4) tip=tr(gain?'输入 -H。负号表示反馈信号从输入中减去。':'从 C 拖回 x，让输出信号返回输入端。');
    if(step===5) tip=tr(ports.src.length?'把 C 设为输出节点。':'把 R 设为输入节点。')+' '+tr(assignment?'选择对应的端口类型。':'轻点光圈里的节点。');
    if(step===6) tip=tr('点击求解，用 Mason 公式计算 C/R，再用 Shannon–Happ 复核。');
    if(step===7) tip=tr(finished?'回路增益是 −GH，因此 Δ = 1 − (−GH) = 1 + GH。':'点返回支路的箭头、曲线或 −H，看看负号怎样影响分母。');
    text('taskText',tip);
    show('lessonGain',!!gain);
    show('lessonPorts',!!assignment);
    show('lessonSolve',step===6);
    $('lessonSolve').disabled=!!pending;
    text('lessonSolve',tr(pending?'正在本机求解…':'求解传递函数'));
    show('lessonRestart',!pending);
    show('lessonFinish',finished);
    show('lessonMath',step===7);
    if(gain){
      $('lessonValue').value='';
      $('lessonValue').placeholder=gain;
      text('fillValue',gain);
    }
    drawLesson();
  }
  function expected(){
    return step===2?[0,1]:step===3?[1,2]:[2,1];
  }
  function drawLesson(){
    if(!dialog.open||!graph.clientWidth) return;
    gesture=null;
    const width=graph.clientWidth,height=graph.clientHeight;
    const reach=Math.min(width/2-43,155);
    const points=ids.map((name,i)=>({name,x:width/2+(i-1)*reach,y:height/2}));
    nodes=points.slice(0,nodes.length);
    renderSketch(graph,nodes,edges.map((e,i)=>[...e,i]),ports.src,ports.dst,true);
    graph.classList.toggle('selecting',finished);
    function ring(i){
      const {x,y}=points[i];
      svg(graph,'circle',{cx:x,cy:y,r:26,class:'tapCue','pointer-events':'none'});
    }
    if(step===1){
      const {x,y}=points[nodes.length];
      for(const future of points.slice(nodes.length+1)){
        svg(graph,'circle',{cx:future.x,cy:y,r:18,fill:'none',stroke:'currentColor',
          'stroke-dasharray':'3 4',opacity:.48});
        svg(graph,'text',{x:future.x,y:y+5,'text-anchor':'middle',fill:'currentColor',
          'font-size':15,opacity:.65},future.name);
      }
      ring(nodes.length);
      svg(graph,'path',{d:'M'+(x-8)+' '+y+'h16M'+x+' '+(y-8)+'v16',
        fill:'none',stroke:'var(--forward)','stroke-width':2.5,'stroke-linecap':'round'});
    }
    if(step>=2&&step<=4&&!gain){
      const [a,b]=expected(),p=points[a],q=points[b];
      ring(a);
      const route=step===4
        ? `M${p.x-10} ${p.y+24} Q${(p.x+q.x)/2} ${p.y+96} ${q.x+10} ${q.y+24}`
        : `M${p.x+24} ${p.y} H${q.x-24}`;
      svg(graph,'path',{d:route,class:'dragCue',stroke:step===4?'var(--reverse)':'var(--forward)',
        'marker-end':'url(#lessonTip'+(step===4?1:0)+')'});
      const dot=svg(graph,'circle',{r:6,class:'finger','pointer-events':'none'});
      dot.style.offsetPath='path("'+route+'")';
    }
    if(step===5) ring(ports.src.length?2:0);
    if(step===7){
      const feedback=graph.querySelector('.branch[data-edge="2"]');
      if(finished){
        feedback.classList.add('lit');
        feedback.setAttribute('marker-end','url(#lessonTip2)');
        graph.querySelector('.gainBox[data-edge="2"]').classList.add('lit');
        for(const n of graph.querySelectorAll('[data-node]:not([data-node="R"])')) n.classList.add('endNode');
      }else feedback.classList.add('feedbackCue');
    }
  }
  new ResizeObserver(drawLesson).observe(graph);
  function local(e){
    const rect=graph.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  const near=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<34;
  function hitFeedback(e,p){
    const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-edge]');
    if(hit?.dataset.edge==='2') return true;
    const curve=graph.querySelector('.branch[data-edge="2"]');
    const len=curve.getTotalLength();
    for(let t=0;t<=len+3;t+=3){
      const q=curve.getPointAtLength(Math.min(t,len));
      if(Math.hypot(p.x-q.x,p.y-q.y)<14) return true;
    }
    return false;
  }
  graph.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||gain||assignment||finished||pending||step===6) return;
    const p=local(e);
    graph.setPointerCapture(e.pointerId);
    gesture={id:e.pointerId,p};
    if(step>=2&&step<=4&&near(p,nodes[expected()[0]])){
      gesture.line=svg(graph,'line',{x1:p.x,y1:p.y,x2:p.x,y2:p.y,stroke:'var(--highlight)',
        'stroke-width':3,'stroke-linecap':'round','pointer-events':'none'});
    }
  });
  graph.addEventListener('pointermove',e=>{
    if(!gesture?.line||gesture.id!==e.pointerId) return;
    const p=local(e);
    gesture.line.setAttribute('x2',p.x);
    gesture.line.setAttribute('y2',p.y);
  });
  graph.addEventListener('pointercancel',()=>{gesture?.line?.remove();gesture=null;});
  graph.addEventListener('pointerup',e=>{
    if(!gesture||gesture.id!==e.pointerId) return;
    const p=local(e),start=gesture.p;
    gesture.line?.remove();gesture=null;
    if(step===1){
      const cue=graph.querySelector('.tapCue');
      if(!near(p,{x:+cue.getAttribute('cx'),y:+cue.getAttribute('cy')})) return alertUser('请点亮起的圆圈。');
      nodes.push({});
      move(nodes.length===3?2:1);
    }else if(step<=4){
      const [a,b]=expected();
      if(!near(start,nodes[a])||!near(p,nodes[b])) return alertUser('从亮起的节点按住拖动，移到箭头指向的节点后松手。');
      if(step===2){edges.push(['R','x','1']);move(3);}
      else {gain=step===3?'G':'-H';move(step);}
    }else if(step===5){
      if(!near(p,nodes[ports.src.length?2:0])) return alertUser('请点亮起的圆圈。');
      assignment=ports.src.length?'dst':'src';
      move(5);
    }else if(step===7){
      if(!hitFeedback(e,p)) return alertUser('请点 C 返回 x 的支路。');
      finished=true;
      record('completed');
      move(7);
    }
  });
  $('fillValue').onclick=()=>{$('lessonValue').value=gain;alertUser('');};
  $('lessonGain').onsubmit=e=>{
    e.preventDefault();
    if(!gain) return;
    const raw=$('lessonValue').value.trim().replace(/−/g,'-').toUpperCase();
    if(raw!==gain) return alertUser(gain==='G'?'本步请填写 G。':'负反馈需要负号，请填写 -H。');
    const [a,b]=expected();
    edges.push([ids[a],ids[b],gain]);
    $('lessonValue').blur();
    gain='';
    move(step+1);
  };
  for(const b of $('lessonPorts').children) b.onclick=()=>{
    if(b.dataset.port!==assignment) return alertUser('端口类型不对，再试一次。');
    ports[assignment].push(assignment==='src'?'R':'C');
    assignment='';
    move(ports.dst.length?6:5);
  };
  $('lessonSolve').onclick=()=>{
    if(pending||step!==6) return;
    pending=++serial;
    move(6);
    Mason.solveLesson(JSON.stringify({src:ports.src[0],dst:ports.dst[0],edges,verify:true}),pending);
  };
  window.receiveLesson=(request,result)=>{
    if(!dialog.open||!pending||pending!==request) return;
    pending=0;
    if(result.error){move(6);alertUser(bridgeMessage(result.error));return;}
    const box=$('lessonMath');
    box.replaceChildren();
    typeset(make('div',box),'T = '+result.latex,result.text);
    make('small',box,bridgeMessage(result.entries[0].check));
    move(7);
  };
  $('homeGuide').onclick=()=>{
    const sections=$('guideSections');
    sections.replaceChildren();
    for(const [title,body] of guidePages){
      const panel=make('details',sections);
      make('summary',panel,tr(title));
      make('p',panel,tr(body));
    }
    sections.firstChild.open=true;
    sections.scrollTop=0;
    guide.showModal();
  };
  $('guideClose').onclick=()=>guide.close();
  $('guideStart').onclick=()=>{guide.close();start();};
  return {refresh,start,firstRun:()=>first};
}

const guidePages=[
  ["从画布开始", "点「新建模型」再点「画图编辑」。轻点空白处添加节点，按住起点拖到终点，填好增益后点「确定」。第一个节点默认为输入，最后一个默认为输出。点节点可修改端口类型。切换到「移动」可调整布局，点「完成」同步到支路表。"],
  ["增益、下标与负反馈", "在增益栏输入 G_1、H_in 或 1/(s^2+2*s+1)。乘法写成 G1*G2，负反馈写成 -H。以单环为例，回路增益为 −GH，传递函数为 G/(1+GH)。"],
  ["平行支路与点选高亮", "在相同的起点和终点之间再次连线，或在支路表中另填一行。各支路可单独编辑，求解时同向增益相加。在主图点箭头、曲线或公式高亮对应行，再点一次取消。密集时可点「全屏」双指放大。"],
  ["多输入多输出 · MIMO", "在输入、输出框中分别填 R1,R2 和 C1,C2。每组最多 5 个端口。传递矩阵按输出排成行、输入排成列。切换通道可查看对应的前向通路与余因子。"],
  ["求解、复核与 LaTeX", "点「求解传递函数」查看回路、前向通路和 Δ。勾选 Shannon–Happ 可复核，复杂图可能跳过复核。结果页可复制纯文本或 LaTeX。每张图最多 32 条支路、10 个简单回路，每个通道最多 32 条前向通路。"],
  ["保存模型与导入导出 CSV", "「模型库」里的「保存当前模型」会保留手绘布局，星标可以收藏。导入 CSV 时使用 start,end,gain 表头，每行一条支路，预览后确认端口。导出 CSV 可备份支路和端口顺序，不包含节点坐标。卸载前请备份。"],
  ["主题、圆点与 YAML", "点顶部半圆图标，进入「自定义样式」调整画布、正向支路、返回支路和高亮色。隐藏节点名可显示教材式圆点。导入本机 YAML 文件后先预览，再点「保存样式」。"],
  ["导出论文插图", "点主图右下角「论文插图」。选择印刷宽度、配色和标注，拖动公式微调位置。论文排版可选 PDF 或 SVG，需要位图时可选 300 或 600 dpi 的 PNG。"]
];
