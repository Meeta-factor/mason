'use strict';
const $ = id => document.getElementById(id);
const examples = {
  base: [['R','x','1'],['x','C','G'],['C','x','-H']],
  two: [['R','x1','G1'],['x1','x2','G2'],['x2','C','G3'],['x2','x1','-H1'],['C','x2','-H2']],
  sep: [['R','x','1'],['x','y','G1'],['y','C','G2'],['x','x','-A'],['y','y','-B']],
  sys: [['R','x','1'],['x','C','10/(s*(s+2))'],['C','x','-1']],
  matrix: [['R1','C1','G11'],['R1','C2','G12'],['R2','C1','G21'],['R2','C2','G22']],
  empty: [['','','']]
};
let answer, running=false;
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
function add(row) {
  const line=make('div',$('rows'));
  line.className='grid';
  row.forEach((v,i)=>input(line,v,['起点','终点','增益'][i],i===2?100:12));
  const remove=make('button',line,'×');
  remove.className='delete';
  remove.setAttribute('aria-label','删除此支路');
  remove.onclick=()=>{line.remove();change();};
  return line;
}
function read() {
  const edges=Array.from($('rows').children,line=>Array.from(line.querySelectorAll('input'),i=>i.value));
  return {src:$('src').value,dst:$('dst').value,verify:$('verify').checked,edges};
}
function load(data) {
  $('src').value=data.src;
  $('dst').value=data.dst;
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
  const data=read();
  $('add').disabled=data.edges.length>=24;
  $('error').hidden=true;
  draw(data);
  Mason.save(JSON.stringify(data));
}
const names=s=>s.trim().split(/[,，\s]+/).filter(Boolean);
function svg(parent,tag,attrs,text) {
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  if(text!==undefined) el.textContent=text;
  parent.appendChild(el);
  return el;
}
function draw(data) {
  const edges=data.edges.map(r=>r.map(v=>v.trim())).filter(([a,b])=>a&&b);
  const all=[...new Set(edges.flatMap(r=>r.slice(0,2)))];
  const first=names(data.src),last=names(data.dst);
  const nodes=[...new Set([...first,...all.filter(n=>!last.includes(n)),...last])].filter(n=>all.includes(n));
  const g=$('graph');
  g.replaceChildren();
  $('count').textContent=nodes.length+' 节点 · '+edges.length+' 支路';
  const step=Math.max(92,...edges.map(e=>Math.min(164,e[2].length*8+46)),...nodes.map(n=>n.length*14+50));
  const width=Math.max($('track').clientWidth,(nodes.length-1)*step+88);
  const x=n=>nodes.length===1?width/2:44+nodes.indexOf(n)*(width-88)/(nodes.length-1);
  const lanes=[[],[]];
  const links=edges.map(([a,b,label])=>{
    const l=x(a),r=x(b),back=l>=r;
    const start=l-1,end=r+1;
    let lane=0;
    if(back||nodes.indexOf(b)-nodes.indexOf(a)>1){
      const used=lanes[+back];
      const range=l===r?[l-29,l+29]:[Math.min(start,end)+2,Math.max(start,end)-2];
      while(used[lane]?.some(([lo,hi])=>range[1]>lo&&range[0]<hi)) lane++;
      if(!used[lane]) used[lane]=[];
      used[lane].push(range);
      lane++;
    }
    return {l,r,back,label,lane};
  });
  const y=52+lanes[0].length*35, height=y+55+lanes[1].length*34;
  g.setAttribute('width',width);g.setAttribute('height',height);
  $('hint').textContent=width>$('track').clientWidth?'左右滑动查看':'随输入更新';
  const colors=['#91efce','#ffc16b'];
  const defs=svg(g,'defs',{});
  colors.forEach((c,i)=>{
    const m=svg(defs,'marker',{id:'tip'+i,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto'});
    svg(m,'path',{d:'M0 0L7 3.5L0 7Z',fill:c});
  });
  const text=(a,b,t,fill,size=13)=>svg(g,'text',{x:a,y:b,fill,'font-size':size,'text-anchor':'middle','font-family':'monospace','font-weight':600,stroke:'#103c3a','stroke-width':5,'paint-order':'stroke'},t);
  if(!nodes.length) text(width/2,y+5,'在下方添加第一条支路','#d3e8e5');
  const labels=[];
  for(const {l,r,back,label,lane} of links){
    const c=colors[+back], dir=back?1:-1;
    const h=(lane-1)*34+51;
    let d='M'+(l+17)+' '+y+' H'+(r-20),ty=y-10;
    if(lane){
      const start=y+dir*14,peak=y+dir*(h-14)*4/3+dir*14;
      const dx=back?-9:9;
      d='M'+(l+dx)+' '+start+' C'+(l+dx*3)+' '+peak+' '+(r-dx*3)+' '+peak+' '+(r-dx)+' '+(start+dir*3);
      ty=y+dir*(h+11)+5;
    }
    svg(g,'path',{d,fill:'none',stroke:c,'stroke-width':1.8,'marker-end':'url(#tip'+(+back)+')'});
    labels.push([(l+r)/2,ty,label.length>15?label.slice(0,13)+'…':label||'?',c]);
  }
  labels.forEach(label=>text(...label));
  for(const n of nodes){
    const port=first.includes(n)||last.includes(n);
    svg(g,'circle',{cx:x(n),cy:y,r:16,fill:port?'#e0fff3':'#144e47',stroke:'#b1f4df','stroke-width':1.6});
    const t=text(x(n),y+5,n,port?'#103c3a':'white',n.length>3?11:14);
    t.setAttribute('stroke','none');
    if(n.length>3){t.setAttribute('textLength',28);t.setAttribute('lengthAdjust','spacingAndGlyphs');}
  }
}
function step(title) {
  const el=make('section',$('detail'));
  el.className='step';
  make('strong',el,title);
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
  const many=a.entries.length>1;
  if(many) {
    const channel=step(e.src+' → '+e.dst);
    const i=a.sinks.indexOf(e.dst)+1, j=a.sources.indexOf(e.src)+1;
    line(channel,'T_{'+i+','+j+'} = '+e.latex,e.value);
    if(e.check) make('small',channel,'Shannon–Happ · '+e.check);
  }
  const loops=step('回路 · '+a.loops.length);
  a.loops.forEach((l,i)=>{
    make('small',loops,l.nodes.join(' → '));
    line(loops,'L_{'+(i+1)+'} = '+l.gainTex,'L'+(i+1)+' = '+l.gain);
  });
  if(a.groups.length) {
    make('small',loops,'互不接触组合');
    const items=a.groups.map(group=>group.map(i=>'L_{'+i+'}').join(' '));
    line(loops,items.join(',\\quad '),a.groups.map(g=>g.map(i=>'L'+i).join(' × ')).join('，'));
  }
  line(loops,'\\Delta = '+a.deltaTex,'Δ = '+a.delta);
  const paths=step('前向通路 · '+e.paths.length);
  for(const [i,p] of e.paths.entries()){
    make('small',paths,p.nodes.join(' → '));
    const n=i+1;
    line(paths,'P_{'+n+'} = '+p.gainTex+'\\qquad \\Delta_{'+n+'} = '+p.deltaTex,
         'P'+n+' = '+p.gain+'　 Δ'+n+' = '+p.delta);
  }
  if(e.paths.length) {
    const formula=step('Mason 增益公式');
    line(formula,'T = \\frac{\\displaystyle\\sum_{k=1}^{'+e.paths.length+'} P_k\\Delta_k}{\\Delta}',
         'T = Σ(Pₖ · Δₖ) / Δ');
  } else {
    make('small',paths,'无前向通路，该通道传递函数为 0。');
  }
}
function render(a) {
  answer=a;
  const many=a.entries.length>1;
  $('title').textContent=many?'传递矩阵':'传递函数';
  typeset($('eq'),(many?'\\mathbf{G}':'T')+' = '+a.latex,a.text);
  $('sourceText').textContent=a.latex;
  $('texSource').open=false;
  const check=a.entries[0].check;
  $('order').textContent=many?'行 · '+a.sinks.join(', ')+'　列 · '+a.sources.join(', '):
      a.sources[0]+' → '+a.sinks[0]+(check?'　·　Shannon–Happ '+check:'');
  $('entry').replaceChildren();
  a.entries.forEach((e,i)=>make('option',$('entry'),e.src+' → '+e.dst).value=i);
  $('entry').hidden=!many;
  detail();
  show(true);
}
function fail(message) {
  $('error').textContent=message;
  $('error').hidden=false;
  $('error').scrollIntoView({block:'center'});
}
window.receive=a=>{
  running=false;
  $('editor').inert=false;
  $('solve').disabled=$('example').disabled=false;
  $('solve').innerHTML='求解传递函数 <span>→</span>';
  if(a.error) fail(a.error);
  else render(a);
};
$('solve').onclick=()=>{
  if(running) return;
  document.activeElement.blur();
  running=true;
  $('editor').inert=true;
  $('error').hidden=true;
  $('solve').disabled=$('example').disabled=true;
  $('solve').textContent='正在本机求解…';
  Mason.solve(JSON.stringify(read()));
};
$('editor').oninput=change;
$('entry').onchange=detail;
$('add').onclick=()=>{const line=add(['','','']);change();line.firstChild.focus();line.scrollIntoView({block:'center'});};
$('example').onchange=()=>{
  const key=$('example').value, matrix=key==='matrix';
  load({src:matrix?'R1,R2':'R',dst:matrix?'C1,C2':'C',edges:examples[key],verify:true});
  $('example').value='';
};
$('back').onclick=()=>show(false);
$('copy').onclick=()=>Mason.copy(answer.text);
$('latex').onclick=()=>Mason.copy(answer.latex);
window.onresize=()=>draw(read());
for(const id of ['src','dst']) $(id).autocapitalize='off';
const saved=Mason.restore();
load(saved?JSON.parse(saved):{src:'R',dst:'C',edges:examples.base,verify:true});

// The update panel cannot navigate the calculator WebView to a remote page.
const panel=$('updatePanel');
let updateState='idle';
window.updateStatus=(state,version)=>{
  updateState=state;
  const available=state==='available';
  const messages={
    checking:'正在检查 GitHub 上的版本…',
    available:'发现新版本 v'+version,
    current:'当前已是最新版本。',
    empty:'发布页暂时没有可用的 Android 安装包。',
    limited:'GitHub 暂时限制了请求次数，请稍后再试。',
    error:'无法连接更新服务，请检查网络后重试。离线求解仍然可用。'
  };
  $('updates').textContent=available?'有新版本':'检查更新';
  $('updates').classList.toggle('available',available);
  $('updateMessage').textContent=messages[state];
  $('download').hidden=!available;
  $('retry').disabled=state==='checking';
};
$('updates').onclick=()=>{
  panel.showModal();
  if(updateState!=='checking' && updateState!=='available') Mason.check(true);
};
$('dismiss').onclick=()=>panel.close();
$('retry').onclick=()=>Mason.check(true);
$('download').onclick=()=>Mason.openUpdates(true);
$('releases').onclick=()=>Mason.openUpdates(false);
$('autoUpdate').onchange=()=>Mason.setAutoUpdate($('autoUpdate').checked);
$('installed').textContent='Mason Solver  ·  v'+Mason.version();
$('autoUpdate').checked=Mason.autoUpdate();
if($('autoUpdate').checked) Mason.check(false);
