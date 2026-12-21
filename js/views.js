let currentTab='today';
let journalFilter='all';
let toastTimer=null;

function el(tag, props,...children){
  const node= document.createElement(tag);
  const p=props||{};
  for(const key of Object.keys(p)){
    const v=p[key];
    if(v===null||v===undefined|| v===false) continue;
    if(key==='class') node.className=v;
    else if(key==='text') node.textContent=v;
    else if(key==='value')node.value=v;
    else if(key==='checked'||key==='selected'|| key==='disabled')node[key]=v===true;
    else if(key.startsWith('on')&&typeof v==='function')node.addEventListener(key.slice(2),v);
    else node.setAttribute(key,v==true?'':String(v));
  }
  for(const c of children.flat()){
    if(c===null|| c===undefined|| c===false)continue;
    node.appendChild(c instanceof Node? c:document.createTextNode(String(c)));
  }
  return node;
}

function isTyping(){
  const a=document.activeElement;
  return !!a && ['INPUT','TEXTAREA','SELECT'].includes(a.tagName);
}

function showToast(message){
  const t=document.getElementById('toast');
  t.textContent=message;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.add('hidden'),3800);
}

//A progress bar. The percent is kept b/w 0 and 100.
function progressBar(pct, cls){
  const v=Math.max(0,Math.min(100,Math.round(pct)||0));
  return el('div',{
    class:'bar'+ (cls||''),
    role:'progressbar',
    'aria-valuenow':v,
    'aria-valuemin':0,
    'aria-valuemax':100
  },el('div',{class:'fill', style:'width:'+v+'%'}));
}

//offline on the left(teal), screens on the right(plum)
function splitBar(off,scr){
  const total=off+scr;
  const offPct=total>0?(off/total)*100:0;
  return el('div', {class:'split'},
    el('div',{class:'split-off',style:'width:'+offPct+'%'}),
    el('div',{class:'split-screen', style:'width:'+(total>0?100-offPct:0)+'%'}));
}

function statBlock(value,label,cls){
  return el('div',null,
    el('p',{class:'big'+cls, text:value}),
    el('p',{class:'muted',text: label})
  );
}

function barRow(label,pct,note,cls){
  return el('div',{class:'label-rpw'},
    el('div',{class:'label-top'},el('span',{text:label}),el('span',{class:'muted',text:note})),
    progressBar(pct,cls)
  );
}

function labelList(items,cls){
  if(!items.length) return el('p',{class:'muted',text:'Nothing logged this week yet.'});
  const max=Math.max(...items.map(i=>i.minutes),1);
  return el('div',null,items.map(item=>
    barRow(item.label,(items.minute/max)*100, fmtMin(item.minutes),cls)
  ));
}

function formatClock(ms){
  const total=Math.floor(ms/1000);
  const h=Math.floor(total/3600);
  const m=Math.floor((total%3600)/60);
  const s=total%60;
  const mm=pad2(m);
  const ss=pad2(s);
  return h>0? h+':'+mm+':'+ss:mm+':'+ss;
}

function openModal(content){
  const modal=document.getElementById('modal');
  modal.replaceChildren(el('div',{class:'modal-card'},content));
  modal.classList.remove('hidden');
}

function closeModal(){
  const modal=document.getElementById('modal');
  modal.classList.add('hidden');
  modal.replaceChildren();
}

function confetti(){
  if(document.body.classList.contains('calm'))return;
  const colours=['#fff8fc7','#ffe16b','#2ec4b6','#8b5cf6','#ff6b3d','#7df9c4'];
  for(let i=0; i<40; i++){
    const piece=el('span',{
      class:'confetti',
      style:'left:'+(Math.random()*100).toFixed(1)+'vw;background:'+colours[i%colours.length]
       +';animation-delay:'+(Math.random()*0.4).toFixed(2)+'s'
    });
    document.body.appendChild(piece);
    setTimeout(()=>piece.remove(),3000);
  }
}

function copyText(text){
  if(!navigator.clipboard){
    showToast('Copy is not supported here. Select the text instead.');
    return;
  }
  navigator.clipboard.writeText(text).then(
    ()=>showToast('Copied.'),
    ()=>showToast('Could not copy. Select the text instead.')
  );
}

//------------------header and live bar-------------
function renderHeader(){
  const hour=new Date().getHours();
  const part=hour<5?'Still up?':hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
  document.getElementById('greeting').textContent=part+(data.nickname?','+data.nickname:'')+'.';
  document.getElementById('why').textContent=data.why?'"'+data.why+'"':'';
}

function renderLiveBar(){
  const bar=document.getElementById('live-bar');
  const a= data.active;
  if(!a){
    bar.classList.add('hidden');
    if(mood==='focus'||mood==='alert')setMood('idle',{silent:true,force:true});
    return;
  }
  bar.classList.add('hidden');
  bar.classList.toggle('is-screen',a.kind==='screen');
  document.getElementById('live-label').textContent=(a.kind==='offline'?'Offline:':'Screen:')+a.label;
  document.getElementById('live-pause').textContent=isPaused(a)?'Resume':'Pause';
  document.getElementById('live-dot').classList.toggle('paused',isPaused(a));

  const box=document.getElementById('checkin');
  box.classList.toggle('hidden',!checkinOpen);
  if(checkinOpen){
    document.getElementById('checkin-text').textContent =
      'Check-in: ' + Math.floor(elapsedMinutes(a)) + ' minutes in. Still on what you planned?';
    setMood('alert');

  }
}