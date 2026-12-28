'use strict';
(()=>{
const C=window.UBON_LANDING;
if(!C||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(C.exec))return;
const $=id=>document.getElementById(id);
const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let lang='TH',data=null,selected='',pending=null,error=false,lastAttempt=0,sequence=0;
const tr=(th,en)=>lang==='TH'?th:en;
const num=n=>Number(n).toLocaleString(lang==='TH'?'th-TH':'en-US');
const icons={I:'✦',D:'⌘',C:'♡',T:'✺',L:'↗'};
const affEnglish={P1:'Primary Education Service Area 1',P2:'Primary Education Service Area 2',P3:'Primary Education Service Area 3',P4:'Primary Education Service Area 4',P5:'Primary Education Service Area 5',S:'Secondary Education Service Area',PR:'Private general education',LA:'Local government schools',IN:'International schools',VG:'Public vocational education',VP:'Private vocational education',DL:'Learning encouragement',DE:'University demonstration schools',SP:'Special education',BP:'Border Patrol Police schools',NF:'Private non-formal education',OS:'Out-of-school children',OTHER:'Unspecified affiliation'};
const levelEnglish={P:'Primary',M:'Secondary',X:'Not grouped by level'},sizeEnglish={S:'Small',M:'Medium',L:'Large',XL:'Extra large',X:'Not grouped by size'};
const numberLabel=n=>n==null?'—':num(n);
const validCount=n=>Number.isSafeInteger(n)&&n>=0;
const formatTime=s=>{try{return new Intl.DateTimeFormat(lang==='TH'?'th-TH':'en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(s));}catch(_){return ''}};
const formatDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(s||'')))return '';try{return new Intl.DateTimeFormat(lang==='TH'?'th-TH':'en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric'}).format(new Date(s+'T12:00:00Z'));}catch(_){return ''}};
function validLine(raw){return typeof raw==='string'&&(/^https:\/\/lin\.ee\/[A-Za-z0-9_-]{1,100}$/.test(raw)||/^https:\/\/line\.me\/R\/ti\/p\/%40[A-Za-z0-9._-]{1,80}$/.test(raw));}
function validSnapshot(x){
  if(!x||!['1.9.1',C.version].includes(x.version)||!validCount(x.total)||!x.talents||!Number.isFinite(Date.parse(x.asOf))||typeof x.open!=='boolean')return false;
  let total=0;
  for(const [id] of C.talents){
    const r=x.talents[id];if(!r||!validCount(r.count)||!r.byAff||!r.byGroup)return false;
    let sum=0;
    for(const [code] of C.aff){if(!validCount(r.byAff[code]))return false;sum+=r.byAff[code];}
    if('OTHER'in r.byAff){if(!validCount(r.byAff.OTHER))return false;sum+=r.byAff.OTHER;}
    if(sum!==r.count)return false;
    for(const g of C.groups){if(g.id in r.byGroup&&!validCount(r.byGroup[g.id]))return false;}
    total+=r.count;
  }
  return total===x.total;
}
function renderSchedule(){
  const el=$('schedule');
  if(!data){el.textContent=error?tr('ตรวจสอบสถานะไม่ได้ · ดูกำหนดการในระบบรับสมัคร','Status unavailable · see application portal'):tr('กำลังตรวจสอบกำหนดการรับเสนอชื่อ…','Checking application dates…');return;}
  const open=data.open,dates=[formatDate(data.start),formatDate(data.end)].filter(Boolean).join(' – ');
  el.innerHTML='<span class="status-pill '+(open?'open':'')+'">'+escape(data.published?tr('ประกาศผลแล้ว','Results published'):open?tr('เปิดรับการเสนอชื่อ','Nominations open'):tr('ขณะนี้ยังไม่เปิดรับ','Nominations closed'))+'</span> '+escape(dates)+(error?' · '+escape(tr('ข้อมูลล่าสุดที่แสดง','Last known status')):'');
  const line=$('lineLink');line.hidden=!validLine(data.lineUrl);if(!line.hidden)line.href=data.lineUrl;else line.removeAttribute('href');
}
function statusText(){
  const el=$('dataStatus');
  const prev=data?tr(' · ข้อมูล ณ ',' · Last snapshot: ')+formatTime(data.asOf):'';
  el.className=error?'error':'';
  el.textContent=error?tr('เชื่อมต่อยอดผู้สมัครไม่ได้ กรุณาอัปเดตอีกครั้ง หรือเข้าสู่ระบบเดิม','Could not load counts. Refresh or open the application portal.')+prev:pending?tr('กำลังอัปเดตยอดผู้สมัคร…','Updating counts…')+prev:data?tr('ข้อมูล ณ ','As of ')+formatTime(data.asOf):tr('กำลังโหลดยอดผู้สมัคร…','Loading nomination counts…');
  $('refresh').disabled=!!pending;
}
function renderCards(){
  $('totalCount').textContent=numberLabel(data?.total);
  $('talentCards').innerHTML=C.talents.map(([id,th,en])=>{
    const n=data?.talents[id]?.count;
    return '<button type="button" class="talent '+escape(id)+'" data-talent="'+escape(id)+'" id="talent-'+escape(id)+'" aria-expanded="'+(selected===id)+'" aria-controls="detail"><span class="talent-icon" aria-hidden="true">'+escape(icons[id])+'</span><span class="talent-name">'+escape(tr(th,en))+'</span><span class="talent-n">'+escape(numberLabel(n))+' <small>'+escape(tr('คน','nominees'))+'</small></span><span class="talent-more">'+escape(tr('ดูแยกตามสังกัด','View by affiliation'))+' <span aria-hidden="true">→</span></span></button>';
  }).join('');
}
function renderDetail(){
  const el=$('detail'),talent=C.talents.find(t=>t[0]===selected);
  el.hidden=!talent;
  if(!talent){el.innerHTML='';return;}
  const row=data?.talents[selected],byAff=row?.byAff||{};
  const codes=C.aff.map(([id,label])=>[id,label]);if((byAff.OTHER||0)>0)codes.push(['OTHER','ไม่ระบุสังกัด']);
  codes.sort((a,b)=>(byAff[b[0]]||0)-(byAff[a[0]]||0));
  const markup=codes.map(([id,label])=>{
    const n=row?byAff[id]||0:null;
    const groups=C.groups.filter(g=>g.aff===id);
    const groupMarkup=groups.map(g=>{
      const groupLabel=[g.level==='X'?'':tr(C.levels[g.level],levelEnglish[g.level]),g.size==='X'?'':tr(C.sizes[g.size],sizeEnglish[g.size])].filter(Boolean).join(' · ')||tr('ไม่จำแนกระดับและขนาด','Not subdivided');
      return '<div class="group-count"><span>'+escape(groupLabel)+'</span><strong>'+escape(numberLabel(row?(row.byGroup[g.id]||0):null))+'</strong></div>';
    }).join('');
    return '<details class="'+(n===0?'zero':'')+'"><summary><span>'+escape(tr(label,affEnglish[id]))+'</span><strong>'+escape(numberLabel(n))+' <small>'+escape(tr('คน','nominees'))+'</small></strong></summary>'+groupMarkup+'</details>';
  }).join('');
  el.innerHTML='<div class="detail-head"><div><h3>'+escape(tr(talent[1],talent[2]))+'</h3><p>'+escape(tr('เลือกสังกัดเพื่อดูแยกระดับและขนาด','Expand an affiliation to view level and size'))+'</p><strong class="detail-total">'+escape(tr('รวมด้านนี้ ','Talent total: '))+escape(numberLabel(row?.count))+' '+escape(tr('คน','nominees'))+'</strong></div><button type="button" class="button subtle" id="closeDetail">'+escape(tr('ปิดรายละเอียด','Close details'))+'</button></div><div class="aff-grid">'+markup+'</div>';
}
let hallData=null,hallPending=null,hallError=false,hallTalent='',hallPage=1;
const photoUrl=x=>typeof x==='string'&&x.length<=131072&&/^[A-Za-z0-9+/]+={0,2}$/.test(x)?'data:image/jpeg;base64,'+x:'';
function validHall(x){
  return x&&x.published===true&&validCount(x.total)&&Number.isSafeInteger(x.page)&&Number.isSafeInteger(x.pages)&&x.page>=1&&x.page<=x.pages&&Array.isArray(x.items)&&x.items.length<=12&&x.items.every(a=>a&&typeof a.name==='string'&&typeof a.school==='string'&&typeof a.group==='string'&&C.talents.some(t=>t[0]===a.talent)&&typeof a.photo==='string'&&(!a.photo||photoUrl(a.photo)));
}
function renderHall(){
  const published=data?.published===true;
  $('hall').hidden=!published;$('nominationDashboard').hidden=published;$('nominationSteps').hidden=published;
  document.querySelectorAll('[data-route="nominate"]').forEach(el=>{el.hidden=published;});
  if(!published){hallData=null;return;}
  $('hallFilters').innerHTML=[['',tr('ทุกด้าน','All talents')],...C.talents.map(x=>[x[0],tr(x[1],x[2])])].map(([id,label])=>'<button type="button" data-hall-talent="'+escape(id)+'" aria-pressed="'+(id===hallTalent)+'">'+escape(label)+'</button>').join('');
  const el=$('hallItems');
  if(hallPending){el.innerHTML='<p class="hall-status">'+escape(tr('กำลังโหลดทำเนียบ…','Loading awardees…'))+'</p>';return;}
  if(hallError){el.innerHTML='<p class="hall-status">'+escape(tr('โหลดทำเนียบไม่สำเร็จ กรุณาลองอีกครั้ง','Could not load the directory. Try again.'))+'</p><div class="hall-nav"><button type="button" data-hall-page="'+hallPage+'">'+escape(tr('ลองอีกครั้ง','Retry'))+'</button></div>';return;}
  if(!hallData){el.innerHTML='<p class="hall-status">'+escape(tr('กำลังโหลดทำเนียบ…','Loading awardees…'))+'</p>';return;}
  const r=hallData;
  const cards=r.items.map(a=>{const src=photoUrl(a.photo),cat=C.talents.find(t=>t[0]===a.talent);return '<article class="hall-card"><div class="hall-photo">'+(src?'<img src="'+src+'" loading="lazy" alt="'+escape(a.name)+'">':'<span class="hall-placeholder" aria-hidden="true">✦</span>')+'</div><div class="hall-card-info"><span class="hall-category">'+escape(tr(cat[1],cat[2]))+'</span><h3>'+escape(a.name)+'</h3><p>'+escape(a.school)+'</p><span class="hall-group">'+escape(a.group)+'</span></div></article>';}).join('');
  el.innerHTML='<p class="hall-status">'+escape(tr('ผู้ได้รับรางวัล ','Award recipients: '))+escape(num(r.total))+' '+escape(tr('คน','recipients'))+'</p>'+(cards?'<div class="hall-grid">'+cards+'</div>':'<p>'+escape(tr('ไม่มีผู้ได้รับรางวัลในด้านนี้','No award recipients in this category'))+'</p>')+'<div class="hall-nav">'+(r.page>1?'<button type="button" data-hall-page="'+(r.page-1)+'">'+escape(tr('ก่อนหน้า','Previous'))+'</button>':'')+'<span>'+r.page+' / '+r.pages+'</span>'+(r.page<r.pages?'<button type="button" data-hall-page="'+(r.page+1)+'">'+escape(tr('ถัดไป','Next'))+'</button>':'')+'<button type="button" data-hall-page="'+r.page+'">'+escape(tr('อัปเดต','Refresh'))+'</button></div>';
}
function settleHall(ok,snapshot){
  const req=hallPending;if(!req)return;
  clearTimeout(req.timer);req.script.remove();hallPending=null;hallData=null;
  if(ok&&validHall(snapshot)){hallData=snapshot;hallPage=snapshot.page;hallError=false;}
  else hallError=true;
  renderHall();
}
window.__ubonFutureHallFeed=result=>{if(hallPending&&result&&result.rid===hallPending.rid)settleHall(result.ok===true,result.data);};
function loadHall(){
  if(data?.published!==true)return;
  if(hallPending){clearTimeout(hallPending.timer);hallPending.script.remove();hallPending=null;}
  hallData=null;hallError=false;
  const rid=String(Date.now())+String(++sequence).padStart(3,'0'),script=document.createElement('script'),url=new URL(C.exec);
  url.searchParams.set('view','public-hall-v1');url.searchParams.set('rid',rid);url.searchParams.set('talent',hallTalent);url.searchParams.set('page',String(hallPage));
  script.src=url.href;script.async=true;script.referrerPolicy='no-referrer';
  hallPending={rid,script,timer:setTimeout(()=>{if(hallPending?.rid===rid)settleHall(false);},25000)};
  script.onerror=script.onload=()=>{if(hallPending?.rid===rid)settleHall(false);};
  renderHall();document.head.appendChild(script);
}
function render(){renderCards();renderDetail();renderSchedule();statusText();renderHall();}
function settle(success,snapshot){
  const request=pending;if(!request)return;
  clearTimeout(request.timer);request.script.remove();pending=null;
  if(success&&validSnapshot(snapshot)){data=snapshot;error=false;if(data.published===true)loadHall();}
  else error=true;
  render();
}
window.__ubonFuturePublicFeed=result=>{
  if(!pending||!result||result.rid!==pending.rid)return;
  settle(result.ok===true,result.data);
};
function load(force=false){
  if(pending||(!force&&data&&Date.now()-Date.parse(data.asOf)<60000)||Date.now()-lastAttempt<5000)return;
  lastAttempt=Date.now();error=false;
  const rid=String(Date.now())+String(++sequence).padStart(3,'0'),script=document.createElement('script');
  const url=new URL(C.exec);url.searchParams.set('view','public-feed-v1');url.searchParams.set('rid',rid);
  script.src=url.href;script.async=true;script.referrerPolicy='no-referrer';
  pending={rid,script,timer:setTimeout(()=>{if(pending?.rid===rid)settle(false);},18000)};
  script.onerror=()=>{if(pending?.rid===rid)settle(false);};
  script.onload=()=>{if(pending?.rid===rid)settle(false);};
  statusText();document.head.appendChild(script);
}
function setLanguage(){
  document.documentElement.lang=lang==='TH'?'th':'en';
  document.querySelectorAll('[data-th][data-en]').forEach(el=>{el.textContent=lang==='TH'?el.dataset.th:el.dataset.en;});
  const b=$('languageButton');b.textContent=lang==='TH'?'EN':'TH';b.setAttribute('aria-label',lang==='TH'?'Switch to English':'เปลี่ยนเป็นภาษาไทย');render();
}
// Public click routes are links, not authenticated RPC. Only fixed views are available.
const access=new URLSearchParams(location.hash.slice(1)).get('access');
if(access&&/^A\.UK2027-\d{4,}\.[a-f0-9]{64}$/.test(access)){
  location.replace(C.exec+'#access='+encodeURIComponent(access));return;
}
$('groupCount').textContent=num(C.groups.length);$('slotCount').textContent=num(C.awardSlots);
$('refresh').addEventListener('click',()=>load(true));
$('languageButton').addEventListener('click',()=>{lang=lang==='TH'?'EN':'TH';setLanguage();});
$('talentCards').addEventListener('click',ev=>{
  const btn=ev.target.closest('[data-talent]');if(!btn)return;
  const id=btn.dataset.talent;if(!C.talents.some(t=>t[0]===id))return;
  selected=selected===id?'':id;renderCards();renderDetail();$('talent-'+id)?.focus({preventScroll:true});
  if(selected)$('detail').scrollIntoView({block:'nearest'});
});
$('detail').addEventListener('click',ev=>{
  if(ev.target.closest('#closeDetail')){const old=selected;selected='';renderCards();renderDetail();$('talent-'+old)?.focus();}
});
$('hallFilters').addEventListener('click',ev=>{const b=ev.target.closest('[data-hall-talent]');if(!b)return;const id=b.dataset.hallTalent;if(id&&!C.talents.some(x=>x[0]===id))return;hallTalent=id;hallPage=1;loadHall();});
$('hallItems').addEventListener('click',ev=>{const b=ev.target.closest('[data-hall-page]');if(!b)return;hallPage=Number(b.dataset.hallPage)||1;loadHall();});
render();load();
})();
