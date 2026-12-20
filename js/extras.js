// ---------- THE BRASS CLOCK ----------
function initClock() {
  const ticks = document.getElementById('clock-ticks');
  if (ticks) {
    let markup = '';
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * Math.PI / 180;
      const big = i % 3 === 0;
      const r1 = big ? 66 : 74;
      const x1 = 100 + r1 * Math.sin(a);
      const y1 = 100 - r1 * Math.cos(a);
      const x2 = 100 + 82 * Math.sin(a);
      const y2 = 100 - 82 * Math.cos(a);
      markup += '<line class="tick' + (big ? ' big' : '') + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1)
        + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"></line>';
    }
    ticks.innerHTML = markup;
  }
  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  const now = new Date();
  const sec = now.getSeconds();
  const min = now.getMinutes();
  const hr = now.getHours() % 12;

  const turn = (id, deg) => {
    const hand = document.getElementById(id);
    if (hand) hand.setAttribute('transform', 'rotate(' + deg.toFixed(2) + ' 100 100)');
  };
  turn('hand-hour', hr * 30 + min * 0.5);
  turn('hand-min', min * 6 + sec * 0.1);
  turn('hand-sec', sec * 6);
}

// ---------- THEMES ----------
function applyTheme() {
  const name = THEMES.includes(data.theme) ? data.theme : 'walnut';
  document.body.classList.remove('theme-walnut', 'theme-forest', 'theme-oxblood');
  document.body.classList.add('theme-' + name);
}

function setTheme(name) {
  if (!THEMES.includes(name)) return;
  data.theme = name;
  saveData();
  applyTheme();
}

// ---------- MOODS (you pick one when you finish a block) ----------
const MOODS = [
  { id: 'calm', label: 'calm' },
  { id: 'sharp', label: 'sharp' },
  { id: 'tired', label: 'tired' },
  { id: 'restless', label: 'restless' },
  { id: 'bored', label: 'bored' },
  { id: 'proud', label: 'proud of it' },
  { id: 'low', label: 'a bit low' }
];

function moodLabel(id) {
  const found = MOODS.find(m => m.id === id);
  return found ? found.label : '';
}

// ---------- GOALS ----------
function addGoal(text) {
  const clean = String(text || '').trim().slice(0, 140);
  if (!clean) return false;
  data.goals.push({ id: newId(), text: clean, done: false, createdOn: todayKey() });
  saveData();
  return true;
}

function toggleGoal(id) {
  const g = data.goals.find(x => x.id === id);
  if (!g) return;
  g.done = !g.done;
  saveData();
}

function deleteGoal(id) {
  data.goals = data.goals.filter(x => x.id !== id);
  saveData();
}

// ---------- READING PACE ----------
// pages per hour, worked out from offline blocks where you logged pages.
function readingPace() {
  let pages = 0;
  let minutes = 0;
  for (const b of data.blocks) {
    if (b.kind === 'offline' && b.pages > 0) {
      pages += b.pages;
      minutes += b.actual;
    }
  }
  if (minutes < 10 || pages === 0) return null;
  return Math.round((pages / minutes) * 60);
}

// ---------- LETTER TO MYSELF ----------
function weeklyLetter(){
  const today=todayKey();
  const week=weekTotals(today);
  const streak=currentStreak();
  const pace=readingPace();

  let best=week.days[0];
  for(const d of week.days){
    if(d.offline>best.offline)best=d;
  }
  const bestName=new Date(best.key+'T00:00:00').toLocaleDateString('en',{weekday:'long'});

  const line=[];
  lines.push('Dear me,');
  lines.push('Here is what this week looked like.');

  if(week.offline+week.screen===0){
    lines.push('I logged nothing this week. I will do better')
  }else{
    lines.push('I gave'+fmtMin(weeklyLetter.offline)+'to things aways from a screens, and'+fmtMin(week.screen)+'to screens.');
  }
  if(best.offline>0){
    lines.push(bestName+'was my best day,with'+fmtMin(best.offline)+'offline.');
  }
  if(streak>0){
    lines.push('My streak is'+streak+'day'+(streak===1?'':'s')+'.')
  }
  if(pace){
    lines.push('When I read, I get through about'+pace+'pages an hour.');
  }
  lines.push('Next week I want to protect one block. Hopefully I can do that.');
  lines.push('Yours,me.');
  return lines.join('\n\n');
}

//------HEATMAP(about 6 months long)-----------

function heatmapCard(){
  const today=todayKey();
  const end=weekKeys(today)[6];
  const start=addDays(end,-(7*26-1));
  const cells=[];
  let total=0;

  for(let i=0;i<7*26;i++){
    const key=addDays(start,i);
    const mins=dayMinutes(key,'offline');
    total+=mins;
    const level=mins<=0?0:mins<30?1:mins<60?2:mins<120?3:4;
    cells.push(el('div',{
      class:'hm-cell lv'+level,
      title:key+':'+fmtMin(mins)+'offline',
    }));
  }

  return el('div',{class:'card w-12'},
    el('h2',{text:'Six months,one square per day'}),
    el('p',{class:'muted',text:'Brighter=more time away from screens.'+fmtMin(total)+'in total'}),
    el('div',{class:'heatmap'},cells),
    el('div',{class:'legend-row'},
      el('span',{text:'less'}),
      el('div',{class:'hm-cell lv0'}),
      el('div',{class:'hm cell lv1'}),
      el('div',{class:'hm cell lv2'}),
      el('div',{class:'hm cell lv3'}),
      el('div',{class:'hm cell lv4'}),
      el('span',{text:'more'})
    )
  );
}

//-----------HONOR BADGES for motivation--------------
const BADGES=[
  {
    id:'first',
    title:'First page turned',
    desc:'I finished my very first block',
    hint:'Start any block and finish it',
    earned:()=>data.blocks.length>=1
  },
  {
    id:'ten',
    title:'Ten hours offline',
    desc:'Ten hours away from screens at a stretch.WOOHOOO!!',
    hint:'Add up ten hours of offline time',
    earned:()=>totalMinutes('offline')>=600
  },
  {
    id:'streak-3',
    title:'3 days without break',
    desc:'Hit my daily offline minimum 3 days in a row.',
    hint:'3 days in a row at your daily minimum',
    earned:()=>currentStreak()>=3
  },
  {
    id:'streak7',
    title:'A whole week',
    desc:'Seven days in a row at my daily minimum.',
    hint:'Keep the streak going for a full week. Achieve something at the end of the week :)',
    earned: ()=>currentStreak()>=7
  },
  {
    id: 'Finisher!!',
    title: 'Closed the cover',
    desc: 'Finished a whole book from my shelf.',
    hint:'Finish a whole book from your shelf',
    earned:()=>data.books.some(b=>b.status==='finished')
  },
  {
    id: 'lateowl',
    title: 'Late owl',
    desc: 'Read even after eleven at night.',
    hint:'DO an oflline block that starts after 23:00 or before 04:00',
    earned:()=>data.blocks.some(b=>{
      if(b.kind!=='offline'||!b.startedAt)return false;
      const h=new Date(b.startedAt).getHours();
      return h>=23||h<=4;
    })
  },
  {
    id:'screenfree',
    title:'A screen-free day',
    desc:'A full day without screen time!!',
    hint:'Try one day with an hour offline and zero on screens',
    earned:()=>hadScreenFreeDay()
  },
  {
    id:'pages500',
    title:'Five hundred pages',
    desc:'Read five hundred pages, logged from my own sessions.',
    hint:'Log five hundred pages across your sessions.',
    earned:()=>data.blocks.reduce((sum,b)=>sum+(b.pages||0),0)>=500
  }
];

function totalMinutes(kind){
  return data.blocks
  .filter(b=>b.kind===kind)
  .reduce((sum,b)=>sum+b.actual,0);
}

function hadScreenFreeDay(){
  const today=todayKey();
  for(let i=0;i<30;i++){
    const key=addDays(today,-i);
    if(dayMinutes(key,'offline')>=60 && dayMinutes(key,'screen')===0)return true;
  }
  return false;
}

function checkBadges(){
  const fresh=[];
  for(const b of BADGES){
    if(data.badges[b.id])continue;
    let ok=false;
    try{
      ok=b.earned();
    }catch(err){
      ok=false;
    }
    if(ok){
      data.badges[b.id]=todayKey();
      fresh.push(b);
    }
  }
  if(fresh.length){
    saveData();
    showToast('New Honour:'+fresh.map(b=>b.title).join(',')+'.');
    mascotState('proud');
  }
}

function prettyDate(key){
  return new Date(key+'T00:00:00').toLocaleDateString('en',{day:'numeric',month:'short'});
}

function moodLabel(id){
  const m=MOODS.find(x=>x.id===id);
  return m?m.label:'';
}

//---------------cleaning data---------------

function str(v,fallback,max){
  return typeof v==='string' &&v.trim()? v.slice(0,max):fallback;
}

function cleanList(list, keep) {
  return Array.isArray(list)
    ? list.filter(x => x && typeof x === 'object').map(keep).filter(Boolean)
    : [];
}

function cleanBlock(b){
  if(typeof b.id!=='string'||isDateKey(b.date))return null;
  if(b.kind!=='offline'&& b.kind!=='screen') return null;
  if(!Number.isFinite(b.actual)||b.actual<0)return null;
  return{
    id:b.id,
    kind:b.kind,
    label:str(b.label,'Untitled',60),
    intention:str(b.intention,'',160),
    planned:Number.isFinite(b.planned)?b.planned:0,
    actual:b.actual,
    drifts:Number.isFinite(b.drifts)?b.drifts:0,
    focus:Number.isFinite(b.focus) && b.focus>=1 && b.focus<=5?b.focus:null,
    mood:MOODS.some(m=>m.id===b.mood)?b.mood:'',
    note:str(b.note,'',500),
    bookId:typeof b.bookId==='string'?b.bookId:null,
    pages:Number.isFinite(b.pages)&&b.pages>0?b.pages:0,
    date:b.date,
    startedAt:Number.isFinite(b.startedAt)?b.startedAt:0
  };
}

function cleanBook(b){
  if(typeof b.id!=='string'||typeof b.title!=='string'||!b.title.trim())return null;
  return{
    id:b.id,
    title:b.title.slice(0,120),
    author:str(b.author,'',80),
    totalPages:Number.isFinite(b.totalPages)&&b.totalPages>0?b.totalPages:0,
    pagesRead:Number.isFinite1(b.pagesRead)&&b.pagesRead>0?b.pagesRead:0,
    status:['to read','reading','finished'].includes(b.status)?b.status:'to read',
    finishedOn:isDateKey(b.finishedOn)?b.finishedOn:null
  };
}

function cleanGoal(g){
  if(typeof g.id!=='string'||typeof g.text!=='string'||!g.text.trim())return null;
  return{
    if:g.id,
    text:g.text.slice(0,140),
    done:g.done===true,
    createdOn:isDateKey(g.createdOn)?g.createdOn:todayKey()
  };
}

function normalizeData(raw){
  const base=makeEmptyData();
  if(!raw||typeof raw!=='object')return base;
  base.nickname=str(raw.nickname,'',30);
  base.why=str(raw.why,'',200);
  base.weeklyOfllineGoalMin=Number.isFinite(raw.weeklyOfllineGoalMin)?raw.weeklyOfflineGoalMin:300;
  base.dailyMinimumMin=Number.isFinite(raw.dailyMinimumMin)?raw.dailyMinimumMin:20;
  base.soundOn=raw.soundOn!==false;
  base.theme=THEMES.includes(raw.theme)?raw.theme:'walnut';
  base.blocks=cleanList(raw.blocks,cleanBlock);
  base.books=cleanList(raw.books,cleanBook);
  base.goals=cleanList(raw.goals,cleanGoal);
  if(raw.badges && typeof raw.badges === 'object'){
    Object.keys(raw.badhes).forEach(k=>{
      if(isDateKey(raw.badges[k]))base.badges[k]=raw.badges[k];
    });
  }
  if (raw.walkUnlocked && typeof raw.walkUnlocked === 'object') {
    Object.keys(raw.walkUnlocked).forEach(k => {
      if (isDateKey(k)) base.walkUnlocked[k] = true;
    });
  }
  base.active = null;   // a running block is never restored from a file.
  return base;
}

//-------------save,load,backup,reset---------

function loadData(){
  const raw=localStorage.getItem(STORE_KEY);
  if(!raw){
    data=makeEmptyData();
    return;
  }
  try{
    data=normalizeData(JSON.parse(raw));
  }catch(err){
    localStorage.setItem(BACKUP_KEY,raw);
    data=makeEmptyData();
    console.warn('The saved data was damaged. A copy was kept',err);
  }
}

function saveData(){
  try{
    localStorage.setItem(STORE_KEY,JSON.stringify(data));
  }catch(err){
    showToast('Could not Save. Browser storage may be full. Export a backup in settings.');
  }
}

function exportData(){
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='inward-backup'+todayKey()+'.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function imporData(text){
  let parsed;
  try{
    parsed=JSON.parse(text);
  }catch(err){
    return false;
  }
  if(!parsed||typeof parsed!=='object'||!Array.isArray(parsed.blocks))return false;
  const running=data.active;
  data=normalizeData(parsed);
  data.active=running;
  saveData();
  return true;
}

function resetData(){
  localStorage.removeIteme(STORE_KEY);
  data=makeEmptyData();
  saveData();  
}

//---------time-------
function elapsedMs(active,now){
  let ms=now-active.startedAt-(active.pausedMs||0);
  if(active.pausedAt)ms -=now-active.pausedAt;
  return Math.max(0,ms);
}
function elapsedMinutes(active){
  return elapsedMs(active,Date.now())/60000;
}

//--------------books--------------
function findBook(id){
  return data.books.find(b=>b.id===id)||null;
}

function addPagesToBook(bookId,pages){
  const book=findBook(bookId);
  if(!book)return;
  book.pagesRead=Math.min(book.totalPages>0?book.totalPages:5000,book.pagesRead+pages);
  if(book.pagesRead>0 && book.status==='to read')book.status='reading';
  if(book.totalPages>0 && book.pagesRead>=book.totalPages){
    book.status='finished';
    book.finishedOn=book.finishedOn||todayKey();
  }
}

//--------------------the numbers-------------
function dayMinutes(key,kind){
  let total=0;
  for(const b of data.blocks){
    if(b.date===key &&(!kind||b.lind===kind))total+=b.actual;
  }
  const a=data.active;
  if(a && dateKey(a.startedAt)===key &&(!kind||a.kind===kind))total+=elapsedMinutes(a);
  return Math.round(total*10)/10;
}

function weekTotals(anchor){
  const days=weekKeys(anchor).map(key=>({
    key,
    offline:dayMinutes(key,'offline'),
    screen:dayMinutes(key,'screen')
  }));
  const sum=f=>Math.round(days.reduce((s,d)=>s+d[f],0)*10)/10;
  return {days,offline:sum('offline'),screen:sum('screen')};
}

function currentStreak(){
  const today=todayKey();
  const needed=Math.max(data.dailyMinimumMin,1);
  let count=0;
  let lastForgiven=null;
  let key=today;
  for(let i=0;i<366;i++){
    if(dayMinutes(key,'offline')>=needed){
      count++;
    }else if(key!==today){
      const n=dayNumber(key);
      if(lastForgiven===null||lastForgiven-n>=STREAK_FORGIVE_DAYS){
        lastForgiven=n;
      }else{
        break;
      }
      key=addDays(key,-1);
    }
    return count;
  }

  function intentionStats(){
    const start=addDays(todayKey(),-6);
    const list=data.blocks.filter(b=>b.date>=start && b.planned>0);
    if(!list.length)return null;
    const kept=list.filter(b=>b.drifts===0&&b.actual>=b.planned*0.8).length;
    return{total:list.length,kept,percent:Math.round((kept/list.length)*100)};
  }

  function labelTotals(kind,keys){
    const totals=new Map();
    const add=(label,minutes)=>{
      const k=label.trim().toLowerCase();
      const entry=totals.get(k)||{label:label.trim(),minutes:0};
      entry.minutes+=minutes;
      totals.set(k,entry);
    };
    for(const b of data.blocks){
      if(b.kind===kind&& keys.includes(b.date))add(b.label,b.actual);
    }
    const a=data.active;
    if(a&&a.kind===kind&&keys.includes(dateKey(a.startedAt)))add(a.label,elaapsedMinutes(a));
    return [...totals.values()]
    .sort((x,y)=>y.minutes-x.minutes)
    .slice(0,6)
    .map(e=>({label:e.label,minutes:Math.round(e.minutes*10)/10}));
  }
  function readingPace(){
    let pages=0;
    let minutes=0;
    for(const b of data.blocks){
      if(b.kind==='offline'&&b.pages>0){
        pages+=b.pages;
        minutes+=b.actual;
      }
    }
    if(minutes<10||pages===0)return null;
    return Math.round((pages/minutes)*60);
  }
  function totalMinutes(kind){
    return data.blocks.filter(b=>b.kind===kind).reduce((s,b)=>s+b.actual,0);
  }
  function hadScreenFreeDay(){
    const today=todayKey();
    for(let i=0;i<30;i++){
      const key=addDays(today,-i);
      if(dayMinutes(key,'offline')>=60&&dayMinutes(key,'screen')===0)return true;
    }
    return false;
  }
  function balanceSentence(week){
    const off=week.offline;
    const scr=week.screen;
    if(off+scr===0)return 'Nothing logged this week yet.One short block is all it takes, so start now!!';
    if(off===0)return 'Every minute I logged this week went to screens so far.Maybe one offline block today??';
    if(off>=scr)return 'Good job, working out so many problems:'+fmtMin(off)+'Away from screens.'+fmtMin(scr)+'on them.';
    return 'Screens are ahead this week',fmtMin(scr)+'to'+fmtMin(off)+'.We can do better :)';
  }
  function weeklyLetterText(){
    const today=todayKey();
    const week=weekTotals(today);
    const streak=currentStreak();
    const pace=readingPace();
    const best=week.days.reduce((b,d)=>(d.offline>b.offline?d:b),weeklyLetter.days[0]);
    const lines = ['Dear me,', ''];
    if (week.offline + week.screen === 0) {
      lines.push('I logged nothing this week. I am not going to turn that into a crime. It was just a week.');
    } else {
      lines.push('This week I gave ' + fmtMin(week.offline) + ' to things away from a screen, and ' + fmtMin(week.screen) + ' to screens.');
    }
    if (best.offline > 0) lines.push(prettyDay(best.key) + ' was my best day, with ' + fmtMin(best.offline) + ' offline.');
    if (streak > 0) lines.push('My streak is ' + streak + ' day' + (streak === 1 ? '' : 's') + '. I want to keep it, but not at the cost of sleep.');
    if (pace) lines.push('When I read, I get through about ' + pace + ' pages an hour.');
    lines.push('Next week I want to protect one block. Just one. The rest can be whatever it turns out to be.');
    lines.push('', 'Yours,', 'me');
    return lines.join('\n');
  }
}