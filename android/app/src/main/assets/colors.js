'use strict';
// The dialog edits a private copy. Only Save changes the model-independent preference.
window.refreshColors=(()=>{
  const get=id=>document.getElementById(id);
  const root=document.documentElement, dialog=get('palette'), hex=get('hexColor');
  const targets=[...get('colorTargets').querySelectorAll('button')];
  const labels=get('nodeLabels');
  const sliders=[...get('channels').querySelectorAll('input')];
  const keys=targets.map(button=>button.dataset.key);
  const valid=value=>/^#[0-9a-f]{6}$/i.test(value);
  const rgb=value=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
  const toHex=values=>'#'+values.map(n=>n.toString(16).padStart(2,'0')).join('');
  const label={accent:'界面主色',plot:'信号流图背景',forward:'正向支路',reverse:'返回支路',highlight:'选中高亮'};
  let active='accent', draft={}, saved={}, defaults={};

  function luminance(color){
    const linear=rgb(color).map(n=>n/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
  }
  function contrast(a,b){
    const x=luminance(a), y=luminance(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  function ink(bg){
    return luminance(bg)>.179?'#000000':'#ffffff';
  }
  function paint(element,overrides){
    const colors={...defaults,...overrides};
    const set=(name,value)=>element.style.setProperty('--'+name,value);
    for(const key of keys) set(key,colors[key]);
    const dark=root.dataset.theme==='dark';
    const surface=dark?'#191e2a':'#f4f6fa';
    const readable=(color,bg)=>contrast(color,bg)>=4.5?color:ink(bg);
    set('green',readable(colors.accent,surface));
    set('on-green',ink(colors.accent));
    set('on-plot',ink(colors.plot));
    const lightPlot=ink(colors.plot)==='#000000';
    set('port-fill',lightPlot?'#243455':'#eff6ff');
    set('port-ink',lightPlot?'#ffffff':'#17233c');
    set('junction',lightPlot?'#f4f6fa':'#243152');
    set('junction-ink',lightPlot?'#14223a':'#ffffff');
    set('node-line',lightPlot?'#283958':'#b9cbf7');
    set('tint',dark?'#252c40':'#eeefff');
    if(overrides.accent) set('tint','color-mix(in srgb,'+colors.accent+' 11%, '+surface+')');
    set('on-highlight',ink(colors.highlight));
    set('picked',readable(colors.highlight,colors.plot));
    set('selected',contrast(colors.highlight,surface)>=3?colors.highlight:defaults.selected);
    for(const key of ['forward','reverse']) set(key+'-text',readable(colors[key],colors.plot));
    return colors;
  }
  function refresh(){
    const style=getComputedStyle(root);
    for(const key of [...keys,'selected']) defaults[key]=style.getPropertyValue('--base-'+key).trim();
    const stored=JSON.parse(Mason.colors());
    saved={};
    if(['ports','none'].includes(stored?.nodeLabels)) saved.nodeLabels=stored.nodeLabels;
    root.dataset.nodeLabels=labels.value=saved.nodeLabels||'all';
    for(const key of keys) if(valid(stored?.[key])) saved[key]=stored[key];
    const colors=paint(root,saved);
    get('swatches').replaceChildren(...keys.map(key=>{
      const dot=document.createElement('i');
      dot.style.backgroundColor=colors[key];
      return dot;
    }));
    if(dialog.open) preview();
  }
  function preview(typing=false){
    const colors=paint(dialog,draft);
    for(const button of targets){
      const key=button.dataset.key;
      button.style.setProperty('--sample',colors[key]);
      button.setAttribute('aria-pressed',String(active===key));
    }
    const color=colors[active];
    get('colorName').textContent=tr(label[active]);
    if(!typing) hex.value=color.toUpperCase();
    const values=rgb(color);
    sliders.forEach((slider,i)=>{
      slider.value=values[i];
      slider.nextElementSibling.value=values[i];
      const end=n=>toHex(values.map((v,j)=>j===i?n:v));
      slider.style.backgroundImage='linear-gradient(to right,'+end(0)+','+end(255)+')';
    });
    hex.removeAttribute('aria-invalid');
    get('saveColors').disabled=false;
    const low=['forward','reverse','highlight'].filter(key=>contrast(colors[key],colors.plot)<3);
    get('colorMessage').textContent=low.length?low.map(key=>tr(label[key])).join(listSeparator())+tr('与图背景颜色接近。'):'';
  }
  function edit(colors,filename=''){
    draft={...colors};
    labels.value=draft.nodeLabels||'all';
    active='accent';
    get('importName').textContent=filename;
    get('importName').hidden=!filename;
    get('themePanel').close();
    preview();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  get('customize').onclick=()=>edit(saved);
  get('cancelColors').onclick=()=>dialog.close();
  labels.onchange=()=>{
    if(labels.value==='all') delete draft.nodeLabels;
    else draft.nodeLabels=labels.value;
  };
  get('resetColors').onclick=()=>{draft={};labels.value='all';preview();};
  get('saveColors').onclick=()=>{
    const redraw=draft.nodeLabels!==saved.nodeLabels;
    Mason.setColors(JSON.stringify(draft));
    dialog.close();
    refresh();
    if(redraw) draw(read());
  };
  for(const button of targets) button.onclick=()=>{
    active=button.dataset.key;
    preview();
  };
  for(const color of ['#ffffff','#101d39','#008777','#3562d5','#8856d9','#dc3a76','#ff933f','#ffe16f']){
    const button=document.createElement('button');
    button.style.setProperty('--sample',color);
    button.setAttribute('aria-label',color);
    button.onclick=()=>{draft[active]=color;preview();};
    get('presets').appendChild(button);
  }
  hex.oninput=()=>{
    const value=hex.value.startsWith('#')?hex.value:'#'+hex.value;
    if(!valid(value)){
      hex.setAttribute('aria-invalid','true');
      get('colorMessage').textContent=tr('请输入六位十六进制颜色值，例如 #3562D5');
      get('saveColors').disabled=true;
      return;
    }
    draft[active]=value.toLowerCase();
    preview(true);
  };
  for(const slider of sliders) slider.oninput=()=>{
    draft[active]=toHex(sliders.map(input=>Number(input.value)));
    preview();
  };
  get('importTheme').onclick=()=>{
    get('themeError').hidden=true;
    get('importTheme').disabled=true;
    Mason.chooseTheme();
  };
  window.themeResult=(state,payload,name)=>{
    get('importTheme').disabled=false;
    if(state==='cancel'||!get('themePanel').open) return;
    const data=state==='parsed'?JSON.parse(payload):{error:payload};
    if(data.error){
      get('themeError').textContent=bridgeMessage(data.error);
      get('themeError').hidden=false;
    }else{
      // Omitted sections of an imported style leave the other section intact.
      const style={...(data.colors||saved)};
      const mode=data.nodeLabels||saved.nodeLabels;
      if(mode==='all') delete style.nodeLabels;
      else if(mode) style.nodeLabels=mode;
      edit(style,name);
    }
  };
  return refresh;
})();
