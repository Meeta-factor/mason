'use strict';
const $ = id => document.getElementById(id);
let layout=null;
let answer, running=false, csvPending=false, csvData=null, csvName='';
const themePanel=$('themePanel');
window.syncTheme=()=>{
  document.documentElement.dataset.theme=Mason.isDark()?'dark':'light';
  refreshColors();
  const mode=Mason.theme();
  for(const option of themePanel.querySelectorAll('input')){
    option.checked=option.value===mode;
    if(option.checked) $('theme').setAttribute('aria-label',tr('切换主题，当前')+option.parentElement.textContent);
  }
};
$('theme').onclick=()=>themePanel.showModal();
$('closeTheme').onclick=()=>themePanel.close();
themePanel.onchange=event=>{
  Mason.setTheme(event.target.value);
  window.syncTheme();
  themePanel.close();
};
window.syncTheme();

function make(tag,parent,text) {
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  parent.appendChild(node);
  return node;
}
function input(parent,value,label,max) {
  const i=make('input',parent);
  i.value=value;
  i.setAttribute('aria-label',label);
  i.maxLength=max;
  i.autocapitalize='off';
  i.autocomplete='off';
  i.spellcheck=false;
  return i;
}
const columnNames=['起点','终点','增益'];
function add(row) {
  const line=make('div',$('rows'));
  line.className='grid';
  row.forEach((v,i)=>input(line,v,tr(columnNames[i]),i===2?100:15));
  const remove=make('button',line);
  remove.append($('trash').content.cloneNode(true));
  remove.className='delete';
  remove.setAttribute('aria-label',tr('删除此支路'));
  remove.onclick=()=>{line.remove();change();};
  return line;
}
function read() {
  const edges=Array.from($('rows').children,line=>Array.from(line.querySelectorAll('input'),i=>i.value));
  return {caseId:activeCase,importedFile,...(layout?{layout}:{}),src:names($('src').value).join(','),dst:names($('dst').value).join(','),verify:$('verify').checked,edges};
}
function load(data) {
  revealSource(false);
  selectedEdge=-1;
  layout=data.layout||null;
  activeCase=data.caseId||'';
  importedFile=data.importedFile||'';
  $('track').scrollLeft=0;
  for(const id of ['src','dst']) $(id).value=names(data[id]).join('\n');
  $('verify').checked=data.verify;
  $('rows').replaceChildren();
  data.edges.forEach(add);
  change();
  show(false);
}
function show(result) {
  $('editor').hidden=$('solve').hidden=result;
  $('results').hidden=$('back').hidden=$('latex').hidden=!result;
  window.scrollTo(0,0);
}
function change() {
  selectedEdge=-1;
  const data=read();
  if(layout && !matchesLayout(layout,data.edges)){
    layout=null;
    delete data.layout;
  }
  for(const id of ['src','dst']) $(id).rows=Math.min(5,$(id).value.split('\n').length);
  labelCase(data);
  $('add').disabled=data.edges.length>=32;
  $('error').hidden=true;
  draw(data);
  Mason.save(JSON.stringify(data));
}
const names=s=>s.trim().split(/[,、，\s]+/).filter(Boolean);
function svg(parent,tag,attrs,text) {
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  if(text!==undefined) el.textContent=text;
  parent.appendChild(el);
  return el;
}
function draw(data) {
  const edges=data.edges.map(([a,b,gain],index)=>[
    normalizeIndices(a.trim()),normalizeIndices(b.trim()),gain.trim(),index
  ]).filter(([a,b])=>a&&b);
  const pairs=new Map();
  for(const edge of edges){
    const key=JSON.stringify(edge.slice(0,2));
    if(!pairs.has(key)) pairs.set(key,[]);
    pairs.get(key).push(edge);
  }
  for(const pair of pairs.values())
    pair.forEach((edge,rank)=>edge.push(rank,pair.length));
  const all=[...new Set(edges.flatMap(r=>r.slice(0,2)))];
  const first=names(data.src).map(normalizeIndices),last=names(data.dst).map(normalizeIndices);
  const nodes=[...new Set([...first,...all.filter(n=>!last.includes(n)),...last])].filter(n=>all.includes(n));
  const g=$('graph');
  g.replaceChildren();
  if(data.layout){
    $('count').textContent=graphCount(data.layout.nodes.length,edges.length);
    renderSketch(g,data.layout.nodes,edges,first,last,false);
    highlightEdge(selectedEdge);
    resizeDiagram();
    return;
  }
  $('count').textContent=graphCount(nodes.length,edges.length);
  const metrics=measureGains(edges);
  const sizes=[...metrics.values()];
  const colors=['var(--forward)','var(--reverse)'];
  const defs=svg(g,'defs',{});
  [...colors,'var(--highlight)'].forEach((c,i)=>{
    const m=svg(defs,'marker',{id:'tip'+i,markerWidth:i===2?5:7,markerHeight:i===2?5:7,viewBox:"0 0 7 7",refX:6,refY:3.5,orient:'auto'});
    svg(m,'path',{d:'M0 0L7 3.5L0 7Z',fill:c});
  });
  const text=(a,b,t,fill,size=13)=>svg(g,'text',{x:a,y:b,fill,'font-size':size,'text-anchor':'middle','font-family':'monospace','font-weight':600,stroke:'var(--plot)','stroke-width':5,'paint-order':'stroke'},t);
  if(nodes.length&&(first.length>1||last.length>1)){
    g.setAttribute('viewBox',drawPorts(g,first,last,nodes,edges,colors,text,metrics).join(' '));
    highlightEdge(selectedEdge);
    resizeDiagram();
    return;
  }
  const isPort=n=>first.includes(n)||last.includes(n);
  const radius=n=>nodeRadius(isPort(n),16);
  const step=Math.max(92,...sizes.map(m=>m.w+56),...nodes.map(n=>radius(n)===dotRadius?0:n.length*14+50));
  const width=Math.max($('track').clientWidth,(nodes.length-1)*step+88);
  const x=n=>nodes.length===1?width/2:44+nodes.indexOf(n)*(width-88)/(nodes.length-1);
  const lanes=[[],[]];
  const links=edges.map(([a,b,label,index,rank,count])=>{
    const l=x(a),r=x(b),back=l>=r;
    const start=l-1,end=r+1;
    let lane=0;
    if(rank||back||nodes.indexOf(b)-nodes.indexOf(a)>1){
      const used=lanes[+back];
      const range=l===r?[l-29,l+29]:[Math.min(start,end)+2,Math.max(start,end)-2];
      while(used[lane]?.some(([lo,hi])=>range[1]>lo&&range[0]<hi)) lane++;
      if(!used[lane]) used[lane]=[];
      used[lane].push(range);
      lane++;
    }
    return {l,r,back,label,lane,index,a,b,rank,count};
  });
  // Curves from different sources can also share a tip. Fan them out by
  // lane so an inner return path never steals the outer path's arrow tap.
  const arrivals=new Map();
  for(const link of links){
    if(!link.lane||link.a===link.b) continue;
    const key=JSON.stringify([link.b,link.back]);
    if(!arrivals.has(key)) arrivals.set(key,[]);
    arrivals.get(key).push(link);
  }
  for(const group of arrivals.values()){
    if(group.length<2) continue;
    group.sort((a,b)=>a.lane-b.lane);
    group.forEach((link,i)=>{link.tipAngle=.38+1.07*i/(group.length-1);});
  }
  const gap=Math.max(36,...sizes.map(m=>m.h+13));
  const y=gap+12+lanes[0].length*gap, height=y+gap+12+lanes[1].length*gap;
  if(!nodes.length) text(width/2,y+5,tr('在下方添加第一条支路'),'#d3e8e5');
  const labels=[];
  for(const {l,r,back,label,lane,index,a,b,rank,count,tipAngle} of links){
    const c=colors[+back], dir=back?1:-1;
    const h=lane*gap+16,offset=metrics.get(label).h/2+4;
    const from=radius(a)+1,to=radius(b)+4;
    let d='M'+(l+from)+' '+y+' H'+(r-to),ty=y-offset;
    if(lane){
      if(a===b){
        d=parallelLoop(l,y,radius(a),dir,h,rank,count);
      } else {
        const angle=count>1?.24+1.1*rank/(count-1):1, side=back?-1:1;
        const sx=side*from*Math.cos(angle), sy=dir*from*Math.sin(angle);
        const ex=side*to*Math.cos(tipAngle??angle), ey=dir*to*Math.sin(tipAngle??angle);
        const peak=y+(8*dir*h-sy-ey)/6, dx=side*27;
        d='M'+(l+sx)+' '+(y+sy)+' C'+(l+dx)+' '+peak+' '+(r-dx)+' '+peak+' '+(r-ex)+' '+(y+ey);
      }
      ty=y+dir*(h+offset);
    }
    branch(g,index,a,b,label,d,c,back);
    labels.push([index,label,(l+r)/2,ty,back]);
  }
  labels.forEach(label=>putGain(g,metrics,...label));
  for(const n of nodes) drawNode(g,text,x(n),y,radius(n),n,isPort(n));
  const box=g.getBBox(),left=Math.min(0,box.x-10),right=Math.max(width,box.x+box.width+10);
  g.setAttribute('viewBox',[left,0,right-left,height].join(' '));
  highlightEdge(selectedEdge);
  resizeDiagram();
}
function step(title) {
  const el=make('section',$('detail'));
  el.className='step';
  const heading=make('strong',el);
  if(Array.isArray(title)) appendNames(heading,title);
  else heading.textContent=title;
  return el;
}
// Render only generated math. Unrecognized TeX falls back to selectable text.
function typeset(node, tex, plain) {
  node.classList.add('math-line');
  try {
    katex.render(tex, node, {
      displayMode:true, throwOnError:true, trust:false,
      output:'htmlAndMathml', maxExpand:1000, maxSize:30
    });
  } catch (err) {
    node.textContent=plain;
  }
  node.scrollLeft=0;
}
function line(card,tex,plain) {
  typeset(make('div',card),tex,plain);
}
function detail() {
  const a=answer, e=a.entries[Number($('entry').value)];
  $('detail').replaceChildren();
  for(const button of $('eq').querySelectorAll('[data-channel]'))
    button.setAttribute('aria-pressed',String(button.dataset.channel===$('entry').value));
  const many=a.entries.length>1;
  if(many) {
    const channel=step([e.src,e.dst]);
    const i=a.sinks.indexOf(e.dst)+1, j=a.sources.indexOf(e.src)+1;
    line(channel,'T_{'+i+','+j+'} = '+e.latex,e.value);
    if($('eq').querySelector('table')){
      const copy=make('button',channel,tr('复制此通道 LaTeX'));
      copy.onclick=()=>Mason.copy(e.latex);
    }
    if(e.check) make('small',channel,'Shannon–Happ · '+bridgeMessage(e.check));
  }
  const loops=step(tr('回路 · ')+a.loops.length);
  if(a.parallel) make('small',loops,tr('回路和前向通路按同向支路的合计增益计算。'));
  a.loops.forEach((l,i)=>{
    appendNames(make('small',loops),l.nodes);
    line(loops,'L_{'+(i+1)+'} = '+l.gainTex,'L'+(i+1)+' = '+l.gain);
  });
  if(a.groups.length) {
    make('small',loops,tr('互不接触组合'));
    const items=a.groups.map(group=>group.map(i=>'L_{'+i+'}').join(' '));
    line(loops,items.join(',\\quad '),a.groups.map(g=>g.map(i=>'L'+i).join(' × ')).join('，'));
  }
  line(loops,'\\Delta = '+a.deltaTex,'Δ = '+a.delta);
  const paths=step(tr('前向通路 · ')+e.paths.length);
  for(const [i,p] of e.paths.entries()){
    appendNames(make('small',paths),p.nodes);
    const n=i+1;
    line(paths,'P_{'+n+'} = '+p.gainTex+'\\qquad \\Delta_{'+n+'} = '+p.deltaTex,
         'P'+n+' = '+p.gain+'　 Δ'+n+' = '+p.delta);
  }
  if(e.paths.length) {
    const formula=step(tr('Mason 增益公式'));
    line(formula,'T = \\frac{\\displaystyle\\sum_{k=1}^{'+e.paths.length+'} P_k\\Delta_k}{\\Delta}',
         'T = Σ(Pₖ · Δₖ) / Δ');
  } else {
    make('small',paths,tr('无前向通路，该通道传递函数为 0。'));
  }
}
// Large symbolic matrices can contain tens of thousands of TeX characters.
// Keep the complete export, but typeset the selected channel on demand.
function matrixGrid(a) {
  const table=make('table',$('eq'));
  const header=make('tr',table);
  make('th',header,tr('出 / 入'));
  for(const input of a.sources) appendNames(make('th',header),[input]);
  a.sinks.forEach((out,i)=>{
    const row=make('tr',table);
    appendNames(make('th',row),[out]);
    a.sources.forEach((inp,j)=>{
      const index=i*a.sources.length+j;
      const button=make('button',make('td',row));
      appendNames(button,['T'+(i+1)+(j+1)]);
      button.dataset.channel=index;
      button.setAttribute('aria-label',inp+' → '+out);
      button.onclick=()=>{
        $('entry').value=String(index);
        detail();
        $('detail').scrollIntoView({block:'start'});
      };
    });
  });
}
function render(a,refresh=false) {
  answer=a;
  const many=a.entries.length>1;
  $('title').textContent=many?tr('传递矩阵'):tr('传递函数');
  const compact=many&&a.latex.length>650;
  $('eq').replaceChildren();
  $('eq').classList.remove('math-line');
  if(compact) matrixGrid(a);
  else typeset($('eq'),(many?'\\mathbf{G}':'T')+' = '+a.latex,a.text);
  $('sourceText').textContent=a.latex;
  if(!refresh) $('texSource').open=false;
  const check=a.entries[0].check;
  const order=$('order');
  order.replaceChildren();
  if(compact) order.textContent=tr('点选通道查看公式 · 底栏复制完整矩阵');
  else if(many){
    order.append(tr('行 · '));
    appendNames(order,a.sinks,', ');
    order.append(tr('　列 · '));
    appendNames(order,a.sources,', ');
  }else{
    appendNames(order,[a.sources[0],a.sinks[0]]);
    if(check) order.append('　·　Shannon–Happ '+bridgeMessage(check));
  }
  const channel=$('entry').value;
  $('entry').replaceChildren();
  a.entries.forEach((e,i)=>make('option',$('entry'),optionName(e.src)+' → '+optionName(e.dst)).value=i);
  $('entry').hidden=!many;
  if(refresh) $('entry').value=channel;
  detail();
  if(refresh) return;
  show(true);
  if(!$('viewer').open && $('graph').getBoundingClientRect().height>260) $('results').scrollIntoView();
}
let lastError='';
function fail(message) {
  lastError=message;
  $('error').textContent=bridgeMessage(message);
  $('error').hidden=false;
  $('error').scrollIntoView({block:'center'});
}
window.receive=a=>{
  running=false;
  $('editor').inert=false;
  $('goHome').disabled=$('solve').disabled=$('example').disabled=$('importCsv').disabled=false;
  resetSolve();
  if(a.error) fail(a.error);
  else render(a);
};
$('solve').onclick=()=>{
  if(running || csvPending || !connectedDraft()) return;
  document.activeElement.blur();
  running=true;
  $('editor').inert=true;
  $('error').hidden=true;
  $('goHome').disabled=$('solve').disabled=$('example').disabled=$('importCsv').disabled=true;
  solveLabel(true);
  Mason.solve(JSON.stringify(read()));
};
$('editor').oninput=e=>{
  if(layout&&(e.target===$('src')||e.target===$('dst'))) layout.auto=false;
  change();
};
$('entry').onchange=detail;
$('add').onclick=()=>{const line=add(['','','']);change();line.firstChild.focus();line.scrollIntoView({block:'center'});};
$('back').onclick=()=>show(false);
$('copy').onclick=()=>Mason.copy(answer.text);
$('latex').onclick=()=>Mason.copy(answer.latex);
// Keep the caret and the soft keyboard when inserting a subscript.
const indexKey=$('indexKey');
const editable=el=>el?.matches('.ports textarea, #rows input');
$('editor').addEventListener('focusin',e=>{indexKey.hidden=!editable(e.target);});
$('editor').addEventListener('focusout',()=>{indexKey.hidden=true;});
indexKey.onpointerdown=e=>e.preventDefault();
indexKey.onclick=()=>{
  const field=document.activeElement;
  if(!editable(field)||field.value.length>=field.maxLength) return;
  const pos=field.selectionStart;
  field.setRangeText('_',pos,pos,'end');
  field.dispatchEvent(new Event('input',{bubbles:true}));
};
const resizeDiagram=installViewer();
installPicking();
installSketch();
function connectedDraft(){
  const unused=isolatedNode(read());
  if(!unused) return true;
  fail('节点 '+optionName(unused)+' 没有连接，请在画图编辑里连线或删除。');
  return false;
}
$('exportCsv').onclick=()=>{
  if(running||csvPending||!connectedDraft()) return;
  $('error').hidden=true;
  $('exportCsv').disabled=true;
  Mason.exportCsv(JSON.stringify(read()));
};
window.exportFinished=()=>{$('exportCsv').disabled=false;};

for(const id of ['src','dst']){
  $(id).onblur=()=>{
    $(id).value=names($(id).value).join('\n');
    $(id).rows=Math.min(5,$(id).value.split('\n').length);
  };
}
let activeCase='', importedFile='', previous=null;
const library=installLibrary(JSON.parse(Mason.examples()));
$('importCsv').onclick=()=>{
  if(running || csvPending) return;
  csvPending=true;
  $('goHome').disabled=$('importCsv').disabled=$('solve').disabled=$('example').disabled=true;
  document.activeElement.blur();
  Mason.chooseCsv();
};
window.csvResult=(state,payload,filename)=>{
  csvPending=false;
  $('goHome').disabled=$('importCsv').disabled=$('solve').disabled=$('example').disabled=false;
  if(state==='cancel') return;
  if(state==='error'){importError(payload);return;}
  let parsed;
  try{parsed=JSON.parse(payload);}catch(e){importError('无法解析 CSV');return;}
  if(parsed.error){importError(parsed.error);return;}
  csvData=parsed;csvName=filename;
  $('csvSummary').textContent=filename+' · '+branchCount(parsed.edges.length);
  $('csvNodes').textContent=tr('可用节点：')+parsed.nodes.join(listSeparator());
  $('csvSrc').value=names(parsed.src).join('\n');
  $('csvDst').value=names(parsed.dst).join('\n');
  $('csvError').hidden=true;
  $('csvPanel').showModal();
};
$('cancelCsv').onclick=()=>$('csvPanel').close();
$('csvPanel').onclose=()=>{csvData=null;csvName='';};
$('applyCsv').onclick=()=>{
  if(!csvData) return;
  const src=names($('csvSrc').value),dst=names($('csvDst').value);
  const nodes=new Set(csvData.nodes.map(normalizeIndices));
  const a=src.map(normalizeIndices),b=dst.map(normalizeIndices);
  if(!a.length||a.length>5||!b.length||b.length>5||
     new Set(a).size!==a.length||new Set(b).size!==b.length||
     [...a,...b].some(n=>!nodes.has(n))||a.some(n=>b.includes(n))){
    $('csvError').textContent=tr('输入与输出各填 1 至 5 个不同的已有节点，两组不能重叠。');
    $('csvError').hidden=false;return;
  }
  previous=read();
  const data={src:src.join(','),dst:dst.join(','),edges:csvData.edges,verify:previous.verify,
              importedFile:csvName};
  $('csvPanel').close();
  hideWelcome();
  load(data);
};
function revealSource(show){
  $('caseOrigin').hidden=!show;
  $('modelDetails').setAttribute('aria-expanded',String(show));
}
$('modelDetails').onclick=()=>revealSource($('caseOrigin').hidden);
function labelCase(data) {
  const meta=$('caseInfo'), c=library.get(activeCase);
  meta.hidden=!c&&!previous&&!importedFile&&!data.layout;
  $('undoCase').hidden=!previous;
  $('undoCase').textContent=data.layout?tr('撤销画图'):tr('撤销载入');
  const edited=c && (data.src!==c.src || data.dst!==c.dst ||
      JSON.stringify(c.edges)!==JSON.stringify(data.edges) ||
      (c.group==='mine' && JSON.stringify(c.layout)!==JSON.stringify(data.layout)));
  $('caseName').textContent=(c?c.title:importedFile||(data.layout?tr('自绘信号流图'):tr('空白模型')))+(edited?tr(' · 已编辑'):'');
  const inputCount=names(data.src).length, outputCount=names(data.dst).length;
  $('modelKind').textContent=inputCount&&outputCount?
    (inputCount===1?'S':'M')+'I'+(outputCount===1?'S':'M')+'O':'—';
  $('caseOrigin').textContent=c?c.description:(importedFile?tr('本地 CSV · 不上传文件'):'');
  $('modelDetails').disabled=!$('caseOrigin').textContent;
  if($('modelDetails').disabled) revealSource(false);
}
$('undoCase').onclick=()=>{
  const stored=previous;
  previous=null;
  load(stored);
};
const saved=Mason.restore();
load(saved?JSON.parse(saved):{...library.get('base'),caseId:'base',verify:true});
document.fonts.ready.then(()=>{if(!$('viewer').open) draw(read());});
// The update panel cannot navigate the calculator WebView to a remote page.
const panel=$('updatePanel');
function setUpdateLabel(available){
  const label=tr(available?'有新版本':'检查更新');
  $('updates').setAttribute('aria-label',label);
  $('updates').title=label;
}
setUpdateLabel(false);
let updateState='idle', updateVersion='';
window.updateStatus=(state,version)=>{
  updateState=state;
  updateVersion=version;
  const available=state==='available';
  const messages={
    checking:tr('正在检查 GitHub 上的版本…'),
    available:tr('发现新版本 v')+version,
    current:tr('当前已是最新版本。'),
    empty:tr('发布页暂时没有可用的 Android 安装包。'),
    limited:tr('GitHub 暂时限制了请求次数，请稍后再试。'),
    error:tr('无法连接更新服务，请检查网络后重试。离线求解仍然可用。')
  };
  setUpdateLabel(available);
  $('updates').classList.toggle('available',available);
  $('updateMessage').textContent=messages[state];
  $('download').hidden=!available;
  $('retry').disabled=state==='checking';
};
function showAbout(privacy){
  const channel=Mason.edition?.();
  const edition=channel==='PREVIEW'?tr('国际版 · 试用'):channel==='INTERNATIONAL'?tr('国际版'):'';
  $('installed').textContent=['Mason Solver',edition,'v'+Mason.version()].filter(Boolean).join(' · ');
  $('privacy').open=privacy;
  panel.showModal();
  panel.scrollTop=0;
}
$('homePrivacy').onclick=()=>showAbout(true);
$('updates').onclick=()=>showAbout(false);
$('dismiss').onclick=()=>panel.close();
$('retry').onclick=()=>Mason.check(true);
$('download').onclick=()=>Mason.openUpdates(true);
$('releases').onclick=()=>Mason.openUpdates(false);
$('autoUpdate').onchange=()=>Mason.setAutoUpdate($('autoUpdate').checked);
$('autoUpdate').checked=Mason.autoUpdate();
if($('autoUpdate').checked) Mason.check(false);

function solveLabel(busy){
  $('solve').classList.toggle('busy',busy);
  $('solve').setAttribute('aria-busy',String(busy));
  $('solve').querySelector('span').textContent=tr(busy?'正在本机求解…':'求解传递函数');
}
function resetSolve(){ solveLabel(false); }
$('language').onclick=()=>languagePanel.showModal();
$('closeLanguage').onclick=()=>languagePanel.close();
languagePanel.onchange=event=>{
  const mode=event.target.value;
  Mason.setLanguage(mode);
  languagePanel.close();
  applyLanguage(mode);
  window.syncTheme();
  library.refresh();
  updateWelcome();
  for(const row of $('rows').children){
    row.querySelectorAll('input').forEach((input,i)=>input.setAttribute('aria-label',tr(columnNames[i])));
    row.querySelector('.delete').setAttribute('aria-label',tr('删除此支路'));
  }
  if(running) solveLabel(true);
  else resetSolve();
  if(updateState!=='idle') window.updateStatus(updateState,updateVersion);
  else setUpdateLabel(false);
  if(!$('error').hidden) $('error').textContent=bridgeMessage(lastError);
  $('themeError').hidden=true;
  const data=read();
  labelCase(data);
  draw(data);
  if(!$('results').hidden) render(answer,true);
};

// Home is independent of the editor. Opening it must not reload or clear a graph.
const home=$('welcome');
let homeFromEditor=false;
const editorParts=document.querySelectorAll('body>header, body>main, body>footer');
function updateWelcome(){
  if(home.hidden) return;
  const fresh=!saved&&!homeFromEditor;
  $('welcomeTitle').textContent=tr(fresh?'欢迎使用':'欢迎回来');
  $('resumeTitle').textContent=tr(!$('results').hidden?'返回求解结果':fresh?'开始使用':'继续编辑');
  $('resumeName').textContent=$('caseName').textContent||tr('空白模型');
  learning.refresh(fresh);
  if(!intro.hidden) refreshIntroLabels();
  $('skipWelcome').checked=Mason.skipWelcome?.()||false;
}
function importError(text){
  if(home.hidden) return fail(text);
  $('homeError').textContent=bridgeMessage(text);
  $('homeError').hidden=false;
}
function syncHomeBack(){
  Mason.homeBackEnabled?.(!home.hidden && (homeFromEditor||!intro.hidden||!!document.querySelector('dialog[open]')));
}
function openWelcome(fromEditor){
  if(running||csvPending) return;
  homeFromEditor=fromEditor;
  for(const el of editorParts) el.inert=true;
  document.documentElement.classList.add('atHome');
  home.hidden=false;
  home.scrollTop=0;
  $('homeError').hidden=true;
  updateWelcome();
  syncHomeBack();
  if(fromEditor) $('homeResume').focus({preventScroll:true});
}
function hideWelcome(){
  if(home.hidden) return;
  home.hidden=true;
  document.documentElement.classList.remove('atHome');
  for(const el of editorParts) el.inert=false;
  syncHomeBack();
  $('goHome').focus({preventScroll:true});
}
window.backFromWelcome=()=>{
  if(home.hidden) return;
  const open=document.querySelector('dialog[open]');
  if(open===$('lesson')) window.exitLesson();
  else if(open) open.close();
  else if(!intro.hidden) {
    if(slide>0) showSlide(slide-1);
    else closeIntro();
  }else if(homeFromEditor) hideWelcome();
};
for(const id of ['languagePanel','themePanel','palette','csvPanel','catalog','lesson','handbook','updatePanel']){
  const panel=$(id);
  new MutationObserver(()=>{
    if(!home.hidden){
      syncHomeBack();
      if(!panel.open) updateWelcome();
    }
  }).observe(panel,{attributes:true,attributeFilter:['open']});
}
for(const [target,source] of [['homeMark','goHome'],['homeLang','language'],['homeTheme','theme']]){
  $(target).append($(source).querySelector('svg').cloneNode(true));
}
katex.render('T = \\frac{G_1+G_2}{1+H(G_1+G_2)}',$('homeFormula'),{displayMode:true,throwOnError:false});
$('goHome').onclick=()=>openWelcome(true);
$('homeTheme').onclick=()=>themePanel.showModal();
$('homeLang').onclick=()=>languagePanel.showModal();
$('homeDemo').onclick=()=>library.choose('parallel');
$('homeModels').onclick=()=>$('example').click();
$('homeNew').onclick=()=>library.choose('');
const learning=installLearning();
$('homeResume').onclick=()=>{
  if(learning.firstRun()) learning.start(true);
  else hideWelcome();
};
$('skipWelcome').onchange=e=>Mason.setSkipWelcome(e.target.checked);
$('homeImport').onclick=()=>{
  $('homeError').hidden=true;
  $('importCsv').click();
};

// The tour illustrates one model. It never loads that model into the editor.
const intro=$('productIntro'), slides=[...intro.querySelectorAll('.tourCopy>div')];
const dots=[...intro.querySelectorAll('.tourDots button')];
let slide=0, replay=false, swipe=null;
function refreshIntroLabels(){
  $('introOpen').textContent=tr(replay?'返回首页':'直接使用');
}
function showSlide(index){
  slide=Math.max(0,Math.min(index,slides.length-1));
  intro.dataset.slide=slide;
  slides.forEach((part,i)=>{
    part.hidden=i!==slide;
    dots[i].setAttribute('aria-current',String(i===slide));
  });
  const last=slide===slides.length-1;
  $('introNext').hidden=last;
  $('introPractice').hidden=!last;
  $('introSkip').hidden=last||replay;
  home.scrollTop=0;
}
function openIntro(manual){
  replay=manual;
  home.querySelector('.homeBody').hidden=true;
  $('homeOverview').hidden=$('homeTheme').hidden=true;
  intro.hidden=false;
  if(!$('tourMath').firstChild)
    katex.render('T = \\frac{G}{1 + GH}',$('tourMath'),{displayMode:true,throwOnError:false});
  refreshIntroLabels();
  showSlide(0);
  syncHomeBack();
}
function closeIntro(){
  swipe=null;
  if(!replay) Mason.finishIntro?.();
  intro.hidden=true;
  $('introSkip').hidden=true;
  home.querySelector('.homeBody').hidden=false;
  $('homeOverview').hidden=$('homeTheme').hidden=false;
  home.scrollTop=0;
  updateWelcome();
  syncHomeBack();
  $(replay?'homeOverview':'homeResume').focus({preventScroll:true});
}
$('homeOverview').onclick=()=>openIntro(true);
$('introSkip').onclick=closeIntro;
$('introOpen').onclick=()=>{
  closeIntro();
  if(!replay) hideWelcome();
};
$('introPractice').onclick=()=>{
  closeIntro();
  learning.start(!replay);
};
dots.forEach((dot,i)=>dot.onclick=()=>showSlide(i));
$('introNext').onclick=()=>showSlide(slide+1);
intro.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.target.closest('button')) {swipe=null;return;}
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
  intro.setPointerCapture(e.pointerId);
});
intro.addEventListener('pointercancel',()=>{swipe=null;});
intro.addEventListener('pointerup',e=>{
  if(!swipe||swipe.id!==e.pointerId) return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
  swipe=null;
  if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.5) showSlide(slide-Math.sign(dx));
});
if(Mason.showWelcome?.()){
  openWelcome(false);
  // 'saved' is the snapshot taken before the default example is autosaved.
  if(!saved && Mason.introSeen?.()===false) openIntro(false);
}
