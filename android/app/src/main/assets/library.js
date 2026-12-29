'use strict';

// Thumbnails use the model's directed edges, never the live editor DOM.
function modelThumbnail(parent,c){
  const ports=key=>names(c[key]).map(normalizeIndices);
  const inputs=ports('src'),outputs=ports('dst');
  const edges=c.edges.map(([a,b])=>[a,b].map(v=>normalizeIndices(v.trim()))).filter(([a,b])=>a&&b);
  const manual=c.layout?.nodes||[];
  const nodes=[...new Set([...edges.flat(),...manual.map(n=>normalizeIndices(n.name))])];
  const pos=new Map(), points=[];
  if(manual.length){
    for(const n of manual) pos.set(normalizeIndices(n.name),[n.x,n.y]);
  }
  const src=inputs.filter(n=>nodes.includes(n)),dst=outputs.filter(n=>nodes.includes(n)&&!src.includes(n));
  const mid=nodes.filter(n=>!src.includes(n)&&!dst.includes(n));
  const lanes=Math.max(1,src.length,dst.length,Math.ceil(mid.length/7));
  const cols=[src];
  for(let i=0;i<mid.length;i+=lanes) cols.push(mid.slice(i,i+lanes));
  cols.push(dst);
  cols.forEach((col,i)=>col.forEach((n,j)=>{
    if(!pos.has(n)) pos.set(n,[i,(j+1)/(col.length+1)]);
  }));
  const xs=Array.from(pos.values(),p=>p[0]),ys=Array.from(pos.values(),p=>p[1]);
  const scale=(x,v,w)=>Math.max(...v)===Math.min(...v)?0:w*((x-Math.min(...v))/(Math.max(...v)-Math.min(...v))-.5);
  for(const [name,[x,y]] of pos) pos.set(name,[54+scale(x,xs,82),39+scale(y,ys,40)]);
  const g=svg(parent,'svg',{viewBox:'0 0 108 78','aria-hidden':'true',class:'miniGraph'});
  const used=new Map();
  for(const [u,v] of edges){
    const [x,y]=pos.get(u),[a,b]=pos.get(v),key=JSON.stringify([u,v]);
    const i=used.get(key)||0;
    used.set(key,i+1);
    const back=a<x||a===x&&b<=y;
    const col=back?'var(--reverse)':'var(--forward)';
    let d;
    if(u===v) d='M'+x+' '+y+'c-13 -20 13 -20 0 0';
    else {
      const bend=(back?1:-1)*Math.min(55,(back?30:0)+i*27+(!back&&a-x>100/(cols.length-1)?19:0));
      const cx=(a+x)/2+(a===x?bend:0),cy=(b+y)/2+(a!==x?bend:0);
      d='M'+x+' '+y+' Q'+cx+' '+cy+' '+a+' '+b;
      if(nodes.length<10){
        const angle=Math.atan2(b-y,a-x)*180/Math.PI;
        points.push({transform:'translate('+((x+2*cx+a)/4)+' '+((y+2*cy+b)/4)+') rotate('+angle+')',fill:col});
      }
    }
    svg(g,'path',{d,fill:'none',stroke:col,'stroke-width':nodes.length>10?1.15:1.7,'stroke-linecap':'round'});
  }
  for(const attrs of points) svg(g,'path',{...attrs,d:'M-2.4 -3.3L4 0L-2.4 3.3Z'});
  for(const [cx,cy] of pos.values()) svg(g,'circle',{cx,cy,r:nodes.length>10?2.4:3.7,fill:'var(--on-plot)',stroke:'var(--plot)','stroke-width':1});
  return nodes.length;
}

function installLibrary(builtins){
  const dialog=$('catalog'),form=$('modelForm'),list=$('caseList'),search=$('searchCases');
  const filters=Array.from($('shelfFilters').children);
  let group='all', collection={models:[],stars:[]}, readable=true;
  try {
    const saved=Mason.modelLibrary?.();
    if(saved){
      const data=JSON.parse(saved);
      if(!Array.isArray(data.models)||!Array.isArray(data.stars)) throw Error();
      collection=data;
    }
  } catch {readable=false;}
  function message(id,key){
    $(id).hidden=!key;
    $(id).textContent=key?tr(key):'';
  }
  function commit(next){
    try{
      if(!readable||!Mason.saveModelLibrary(JSON.stringify(next))) throw Error();
      collection=next;
      message('shelfError','');
      return true;
    }catch{
      message(form.open?'modelError':'shelfError','本机保存失败，请检查存储空间后重试。');
      return false;
    }
  }
  const local=id=>collection.models.find(item=>item.id===id);
  function get(id){
    const item=local(id);
    if(item) return {...item,group:'mine',description:item.description||tr('我的模型')};
    const c=builtins[id];
    if(!c) return null;
    const i={zh:0,en:1,ja:2}[language];
    return {...c,title:c.title[i],description:c.description[i]};
  }
  function choose(id){
    hideWelcome();
    previous=read();
    dialog.close();
    const c=get(id)||{src:'R',dst:'C',edges:[['','','']]};
    load({src:c.src,dst:c.dst,edges:c.edges,caseId:id,verify:c.verify??true,
      layout:c.layout?JSON.parse(JSON.stringify(c.layout)):null,importedFile:c.importedFile||''});
  }
  function card(id,c){
    const box=make('article',list);
    box.className='modelCard';
    const button=make('button',box);
    button.dataset.example=id;
    const n=modelThumbnail(button,c);
    const copy=make('span',button);
    copy.className='modelCopy';
    make('strong',copy,c.title);
    make('span',copy,c.description);
    const meta=make('small',copy);
    const type=(names(c.src).length>1?'M':'S')+'I'+(names(c.dst).length>1?'M':'S')+'O';
    make('b',meta,type);
    meta.append(graphCount(n,c.edges.length));
    button.onclick=()=>choose(id);
    const star=make('button',box);
    star.className='modelStar';
    const icon=svg(star,'svg',{viewBox:'0 0 24 24',width:21,height:21,'aria-hidden':'true'});
    svg(icon,'path',{d:'M12 2.5l2.92 6.12 6.7.83-4.91 4.69 1.24 6.66L12 17.56 6.05 20.8l1.24-6.66-4.91-4.69 6.7-.83Z',stroke:'currentColor','stroke-width':1.65,'stroke-linejoin':'round'});
    const update=()=>{
      const on=collection.stars.includes(id);
      star.setAttribute('aria-label',tr(on?'取消收藏':'收藏模型')+' · '+c.title);
      star.setAttribute('aria-pressed',String(on));
    };
    update();
    star.onclick=()=>{
      const stars=collection.stars.includes(id)?collection.stars.filter(s=>s!==id):[id,...collection.stars];
      if(commit({...collection,stars})){
        if(group==='stars') refresh(false);
        else update();
      }
    };
    if(c.group==='mine'){
      const controls=make('div',box);
      make('button',controls,tr('编辑信息')).onclick=()=>edit('rename',id);
      make('button',controls,tr('删除')).onclick=()=>edit('delete',id);
    }
  }
  function refresh(reset=true){
    if(!dialog.open) return;
    const y=reset?0:list.scrollTop;
    list.replaceChildren();
    const terms=search.value.trim().toLowerCase().split(/\s+/);
    const ids=group==='stars'?collection.stars:[...collection.models.map(c=>c.id),...Object.keys(builtins)];
    for(const id of ids){
      const c=get(id);
      if(!c||!['all','stars',c.group].includes(group)) continue;
      const original=builtins[id],input=names(c.src).length,output=names(c.dst).length;
      const type=(input>1?'M':'S')+'I'+(output>1?'M':'S')+'O';
      const haystack=[id,c.title,c.description,c.alias,c.importedFile,c.src,c.dst,type,output+' × '+input,
        filters.find(b=>b.dataset.group===c.group)?.textContent,
        ...(original?.title||[]),...(original?.description||[]),...c.edges.flat()].join(' ').toLowerCase();
      if(terms.every(term=>haystack.includes(term))) card(id,c);
    }
    const count=list.childElementCount;
    $('caseCount').textContent=count;
    if(!count){
      const empty=group==='stars'?'点卡片上的星标即可收藏模型':'点下方「保存当前模型」即可保留画布和支路';
      make('p',list,tr(search.value.trim()?'没有匹配的模型':empty));
    }
    list.scrollTop=y;
  }
  function select(key){
    group=key;
    for(const b of filters) b.setAttribute('aria-pressed',String(b.dataset.group===group));
    refresh();
  }
  function edit(mode,id){
    const current=local(id),deleting=mode==='delete',saving=mode==='save';
    const name=$('modelName'),note=$('modelNote');
    const updating=saving&&!!current;
    $('modelNameLabel').hidden=$('modelNoteLabel').hidden=deleting;
    $('modelFormTitle').textContent=tr(deleting?'删除模型':!saving?'编辑信息':updating?'更新模型':'保存当前模型');
    $('modelHint').textContent=deleting?tr('删除「{0}」？当前画布不会被清空。',current.title):
      updating?tr('将替换「{0}」的内容。要保留原模型，请另存为。',current.title):tr('保存在本机的「我的模型」中。');
    name.value=current?.title||get(id)?.title||importedFile.replace(/\.csv$/i,'');
    note.value=current?.description||'';
    message('modelError','');
    $('saveCopy').hidden=!updating;
    $('confirmModel').textContent=tr(deleting?'删除':'保存');
    form.classList.toggle('removing',deleting);
    function submit(copy){
      const title=name.value.trim();
      const key=current&&!copy?id:'user-'+Date.now().toString(36);
      const others=collection.models.filter(m=>m.id!==key);
      if(deleting){
        if(!commit({models:others,stars:collection.stars.filter(s=>s!==key)})) return;
        if(activeCase===key){activeCase='';Mason.save(JSON.stringify(read()));}
        if(previous?.caseId===key) previous.caseId='';
      }else{
        if(!title){message('modelError','请输入模型名称');return;}
        if(others.some(m=>m.title.toLowerCase()===title.toLowerCase())){
          message('modelError','名称已存在，请换个名称');return;
        }
        const snapshot=saving?JSON.parse(JSON.stringify(read())):current;
        const item={...snapshot,id:key,caseId:key,title,description:note.value.trim()};
        if(!commit({...collection,models:[item,...others]})) return;
        if(saving){activeCase=key;Mason.save(JSON.stringify(read()));}
      }
      form.close();
      labelCase(read());
      if(saving){search.value='';select('mine');}
      else refresh(false);
    }
    $('saveCopy').onclick=()=>submit(true);
    $('confirmModel').onclick=()=>submit(false);
    form.showModal();
    if(!deleting) name.select();
  }
  $('saveCurrent').onclick=()=>{
    const c=read();
    if(!c.edges.some(row=>row.some(v=>v.trim()))&&!c.layout?.nodes?.length){
      message('shelfError','请先添加节点或支路');return;
    }
    edit('save',activeCase);
  };
  $('cancelModel').onclick=()=>form.close();
  for(const button of filters) button.onclick=()=>select(button.dataset.group);
  search.oninput=()=>refresh();
  $('example').onclick=()=>{
    search.value='';
    message('shelfError',readable?'':'本机保存失败，请检查存储空间后重试。');
    dialog.showModal();
    Mason.libraryOpen?.(true);
    select('all');
  };
  $('closeCases').onclick=()=>dialog.close();
  $('emptyCase').onclick=()=>choose('');
  window.closeLibrary=()=>form.open?form.close():dialog.close();
  dialog.onclose=()=>{
    if(dialog.open) return;
    list.replaceChildren();
    Mason.libraryOpen?.(false);
  };
  return {get,refresh,choose};
}
