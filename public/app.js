const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const base=window.SITE
let site=structuredClone(base),rev=0
// Черновик мастера и новые фотографии до сохранения лежат в браузере
const photos=new Map()
const store={
 open(){return this.ready??=new Promise((ok,no)=>{
  const q=indexedDB.open('vozpriz-master',1)
  q.onupgradeneeded=()=>{q.result.createObjectStore('site');q.result.createObjectStore('photos')}
  q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)
 })},
 async run(name,mode,work){
  const d=await this.open()
  return new Promise((ok,no)=>{
   const tx=d.transaction(name,mode),q=work(tx.objectStore(name))
   tx.oncomplete=()=>ok(q?.result);tx.onerror=tx.onabort=()=>no(tx.error)
  })
 },
 get(key){return this.run('site','readonly',s=>s.get(key))},
 set(key,value){return this.run('site','readwrite',s=>s.put(value,key))},
 async loadPhotos(){
  const keys=await this.run('photos','readonly',s=>s.getAllKeys()),blobs=await this.run('photos','readonly',s=>s.getAll())
  keys.forEach((k,i)=>{if(!photos.has(k))photos.set(k,{blob:blobs[i],url:URL.createObjectURL(blobs[i])})})
 },
 async addPhoto(id,blob){
  await this.run('photos','readwrite',s=>s.put(blob,id))
  photos.set(id,{blob,url:URL.createObjectURL(blob)})
 }
}
const complete=data=>({...structuredClone(base),...data})
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const EMPTY='img/logo.webp'
const pic=k=>!k?EMPTY:k.startsWith('up:')?photos.get(k)?.url||EMPTY:k.startsWith('/api/photo/')?k:'img/'+k+'.webp'
// Лёгкие копии для карточек есть у исходных фото. Загруженные мастером показываем как есть
const small=k=>k&&!k.startsWith('up:')&&!k.startsWith('/')?'img/s/'+k+'.webp':pic(k)
const link=url=>/^https:\/\/[^\s"<>]+$/i.test(url||'')
const good=id=>site.goods.find(g=>g.id===Number(id))
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const priceOf=g=>g.price?money(g.price):'По запросу'
const clean=s=>s.replace(/\s+/gu,' ').trim()
const tel=phone=>{const n=phone.replace(/\D/g,'');return '+'+(n.length===11&&n[0]==='8'?'7'+n.slice(1):n)}
const dateText=d=>d.split('-').reverse().join('.')
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date())
const ARROW='<svg class="ico" aria-hidden="true"><use href="#arrow"/></svg>'
const memory={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}}

const menu=open=>{$('#menu').classList.toggle('open',open);$('#burger').setAttribute('aria-expanded',open)}
$('#burger').onclick=()=>menu(!$('#menu').classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('#burger'))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})

/* Тексты */
const phrases={
 out:['Пометка «нет в наличии»','Сейчас нет, подберу похожее'],
 note:['Пояснение в карточке с ценой','При изменении состава пересчитаю цену.'],
 ask:['Пояснение, когда цена по запросу','Предложу варианты и уточню стоимость после обсуждения.'],
 plain:['Пояснение к позиции без фото','Уточню наличие и состав перед заказом. Количество можно указать в комментарии.'],
 pickup:['Самовывоз, пояснение','С 8:00 до 23:00 по договорённости. Скидка 5% по промокоду ЗАБЕРУ.'],
 rate:['Доставка, пояснение','В праздники и для крупных заказов тариф выше.'],
 zone:['Пояснение к заявке на фотозону','Размеры можно сообщить позже.'],
 own:['Название заявки на свою идею','Своя композиция'],closed:['Закрытая дата','На эту дату заказы закрыты. Выберите другой день.']
}
const say=key=>site.texts['say.'+key]??phrases[key][1]
const readText=el=>[...el.childNodes].map(n=>n.nodeName==='BR'?'\n':n.textContent).join('').replace(/[ \t]*\n[ \t]*/g,'\n').trim()
const writeText=(el,text)=>el.replaceChildren(...text.split('\n').flatMap((line,i)=>i?[document.createElement('br'),line]:[line]))
const words={}
$$('[data-t]').forEach(el=>{words[el.dataset.t]??=readText(el)})
const wording=key=>site.texts[key]??words[key]
const painted={}
const html=(sel,text)=>{if(painted[sel]!==text)$(sel).innerHTML=painted[sel]=text}

/* Каталог */
let active='',limit=8
const budget=$('#budget'),search=$('#search'),kind=$('#kind')
const visibleGood=g=>g&&!g.hidden&&!(site.seasons||[]).some(r=>g.cats.includes(r.cat)&&r.month!==Number(today.slice(5,7)))
const shown=()=>site.goods.filter(visibleGood)
const tabsButton=$('#allTabs')
function expandTabs(open){
 $('#tabs').classList.toggle('expanded',open)
 tabsButton.setAttribute('aria-expanded',open)
 tabsButton.textContent=open?'Свернуть подборки ↑':'Ещё подборки ↓'
}
tabsButton.onclick=()=>{const open=tabsButton.getAttribute('aria-expanded')!=='true';expandTabs(open);if(!open)$('#tabs').scrollIntoView({block:'nearest'})}
function paintGoods(){
 const all=shown().filter(g=>g.images.length||g.cats.length),cats=site.cats.filter(c=>all.some(g=>g.cats.includes(c)))
 tabsButton.hidden=cats.length<=2
 if(!cats.includes(active))active=''
 $('#tabs').replaceChildren(...['',...cats].map(c=>{
  const b=document.createElement('button')
  b.type='button';b.textContent=c||'Все';b.setAttribute('aria-pressed',c===active)
  b.onclick=()=>{
   const collapse=$('#tabs').classList.contains('expanded')&&innerWidth<=760
   active=c;limit=8;expandTabs(false);paintGoods()
   if(collapse)$('#tabs').scrollIntoView({block:'nearest'})
  }
  return b
 }))
 const top=Number(budget.value)
 const selection=all.filter(g=>!active||g.cats.includes(active))
 // Вначале товары основной подборки, затем композиции с этими шарами.
 if(active)selection.sort((a,b)=>Number(b.cats[0]===active)-Number(a.cats[0]===active))
 const data=top?selection.filter(g=>g.price&&g.price<=top).sort((a,b)=>a.price-b.price):selection
 $('#result').textContent=top?'В бюджете · '+data.length:'Найдено работ · '+data.length
 $('#none').hidden=!!data.length
 const cards=items=>items.map(g=>!g.images.length?
  '<button class="row textCard" data-order="'+g.id+'" data-card="'+g.id+'"><span><strong>'+esc(g.title)+'</strong><small>'+esc(g.out?say('out'):g.note)+'</small></span><b>'+priceOf(g)+'</b>'+ARROW+'</button>':
  '<button class="card'+(g.out?' out':'')+'" data-order="'+g.id+'" data-card="'+g.id+'"><picture class="signed"><img src="'+esc(small(g.images[0]))+'" width="360" height="480" alt="'+esc(g.title)+'" loading="lazy"></picture><strong>'+esc(g.title)+'</strong><small>'+esc(g.out?say('out'):g.note)+'</small><span>'+priceOf(g)+'<i aria-hidden="true">'+g.colors.map(c=>'<b style="background:'+esc(c)+'"></b>').join('')+'</i>'+ARROW+'</span></button>').join('')
 html('#priced',cards(data.slice(0,limit)))
 $('#more').hidden=data.length<=8
 $('#more').textContent=limit>=data.length?'Свернуть подборку':'Показать ещё '+Math.min(12,data.length-limit)
}
$('#more').onclick=()=>{
 const from=limit,all=$('#more').textContent==='Свернуть подборку'
 limit=all?8:limit+12
 paintGoods()
 if(all)$('#tabs').scrollIntoView();else $('#priced button:nth-child('+(from+1)+')')?.focus({preventScroll:true})
}
budget.onchange=()=>{limit=8;paintGoods()}
$('#clear').onclick=()=>{budget.value='0';budget.onchange();budget.focus()}
const normal=s=>s.trim().toLowerCase().replaceAll('ё','е')
function lookup(){
 const found=shown().filter(g=>(!kind.value||kind.value===g.group)&&normal(g.title).includes(normal(search.value)))
 $('#count').textContent=found.length?'Найдено позиций — '+found.length:'Совпадений нет. Измените запрос или выберите другой раздел.'
 html('#rows',found.map(g=>'<button class="row" data-order="'+g.id+'" data-card="'+g.id+'">'+esc(g.title)+'<b>'+(g.price?money(g.price):'по запросу')+'</b>'+ARROW+'</button>').join(''))
}
search.oninput=kind.onchange=()=>{lookup();$('#rows').scrollTop=0}

/* Фотозоны */
let zone=0
const zones=()=>site.zones.filter(z=>!z.hidden)
function paintZones(){
 const list=zones()
 html('.stack',list.map((z,i)=>'<button class="snap" data-zone="'+i+'"><picture class="signed"><img src="'+esc(small(z.image))+'" alt="'+esc(z.title)+'" loading="lazy"></picture><span>'+esc(z.title)+'</span></button>').join(''))
 turnZone(Math.min(zone,Math.max(0,list.length-1)))
}
function turnZone(i){
 const list=zones(),n=list.length
 if(!n)return
 zone=(i+n)%n
 $$('.snap').forEach((card,j)=>{
  const pos=(j-zone+n)%n
  card.dataset.pos=pos===n-1&&n>1&&pos>0?(n===2?1:2):Math.min(pos,3)
  card.setAttribute('aria-label',(pos?'Показать пример ':'Обсудить фотозону ')+list[j].title)
 })
 $('.turn').hidden=n<2
 $('.turn span').textContent=zone+1+' / '+n
 $('.story h3').textContent=list[zone].title
 $('.story p').textContent=list[zone].text
}
$('#prev').onclick=()=>turnZone(zone-1)
$('#nextZone').onclick=()=>turnZone(zone+1)
$('#zoneOrder').onclick=()=>openOrder('zone')
let touch
$('.stack').onclick=e=>{const s=e.target.closest('.snap');if(!s)return;const i=Number(s.dataset.zone);if(i===zone)openOrder('zone');else turnZone(i)}
$('.stack').addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true})
$('.stack').addEventListener('touchend',e=>{
 if(!touch)return
 const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY
 if(Math.abs(x)>40&&Math.abs(x)>Math.abs(y)){if(e.cancelable)e.preventDefault();turnZone(zone+(x<0?1:-1))}
 touch=null
},{passive:false})

/* Доставка */
const place=$('#place'),periods=$$('.periods button')
let night=0
const fare=(name,late)=>{const a=site.areas.find(x=>x.name===name);return a?late?a.night:a.day:0}
function quote(){
 const self=place.value==='Самовывоз'
 $('.periods').hidden=self
 $('.cost span').textContent=self?'Самовывоз, '+site.contacts.address.replace(/^Череповец, /,''):'Стоимость доставки'
 $('.cost strong').textContent=money(fare(place.value,night))
 $('.terms').textContent=say(self?'pickup':'rate')
 periods.forEach((b,i)=>b.setAttribute('aria-pressed',i===night))
}
place.onchange=quote
periods.forEach((b,i)=>b.onclick=()=>{night=i;quote()})
$('#ship').onclick=()=>openOrder('own',{delivery:true})

// При object-fit:contain ставим подпись на сам снимок, исключая поля вокруг него.
function fitMark(img){
 const {naturalWidth:w,naturalHeight:h,clientWidth:width,clientHeight:height}=img
 if(!w||!width||!height)return
 const style=getComputedStyle(img)
 if(style.objectFit!=='contain')return
 const scale=Math.min((width-2*parseFloat(style.paddingLeft))/w,(height-2*parseFloat(style.paddingTop))/h)
 img.parentElement.style.setProperty('--photo-inset',Math.max(0,(height-h*scale)/2)+'px '+Math.max(0,(width-w*scale)/2)+'px')
}
const markObserver=new ResizeObserver(entries=>entries.forEach(e=>fitMark(e.target)))
document.addEventListener('load',e=>{
 const img=e.target
 if(img.matches?.('.signed img,#picture:not(.blank)>img')&&getComputedStyle(img).objectFit==='contain'){
  markObserver.observe(img)
  fitMark(img)
 }
},true)

/* Заявка */
const form=$('#request'),modal=$('#order'),fields=form.elements,error=$('#error')
const PALETTES=['Как на фото','Своя гамма']
const birthday={match:/день\s+рожд[её]н/i,options:['Девочку','Мальчика','Любимую','Любимого','Маму','Папу','Друга','Подругу','Бабушку','Дедушку']}
const specialEvents=[
 birthday,
 {match:/выписк|роддом/i,question:'Кого встречаем из роддома?',options:['Маму с дочкой','Маму с сыном','Маму с двойней','Сюрприз для мамы'],hint:'Например, имя малыша и где будете встречать семью',wish:'Можно добавить метрику малыша (дату и время рождения, вес, рост) и/или слова для мамы.'},
 {match:/гендер/i,question:'Как вы хотите узнать пол малыша?',options:['Шар-сюрприз','Коробка с шарами','Игра в крестики-нолики','Только оформление'],hint:'Где пройдёт праздник и как хотите устроить сюрприз?',wish:'Расскажите, какие цвета подойдут для праздника. Пол малыша здесь указывать не нужно.'},
 {match:/свад|бракосочет/i,question:'Что оформить к свадьбе?',options:['Зал','Фотозону','Место церемонии','Подарок молодожёнам'],hint:'Например, название площадки и стиль свадьбы',wish:'Можно указать цвета свадьбы, имена пары и дату для надписи.'}
]
function quizContext(){
 const special=specialEvents.find(x=>x.match.test(answer.event||fields.ownEvent.value))
 $('[data-ask="quiz.q2"]').textContent=special?.question||wording('quiz.q2')
 fields.about.placeholder=special?.hint||'Чем увлекается, что любит'
 const isBirthday=special===birthday
 $('#otherRecipient').hidden=!isBirthday
 $('#demographics').hidden=!!special&&!isBirthday
 $('#gender').hidden=!!special
 const detailsParent=isBirthday?$('#demographics'):$('[data-q="2"]')
 if($('#aboutBox').parentElement!==detailsParent)detailsParent.append($('#aboutBox'))
 $('[data-t="quiz.q4b"]').textContent=special?.wish||wording('quiz.q4b')
 return special
}
function availability(){
 const days=(Date.parse(fields.date.value)-Date.parse(today))/86400000
 $('#availability').textContent=days>=0&&days<10?'До праздника меньше 10 дней. Проверю наличие и при необходимости предложу гармоничную замену.':'Проверю наличие и свяжусь с вами.'
}
fields.date.oninput=availability
fields.amount.oninput=()=>{fields.amount.value=fields.amount.value.replace(/[^0-9]/g,'');answer.budget=Number(fields.amount.value)?money(Number(fields.amount.value)):''}

let current=null,busy=false,event=null,sentAs='',step=1,shots=[]
const answer={event:'',who:'',budget:'',sex:''}
const own=()=>current==='own'
function option(name,value,on){
 const b=document.createElement('button')
 b.type='button';b.textContent=value;b.dataset.value=value;b.setAttribute('aria-pressed',on)
 b.onclick=()=>{
  answer[name]=answer[name]===value?'':value
  if(name==='who')fields.ownWho.value=''
  if(name==='event'&&answer.event)fields.ownEvent.value=''
  for(const item of b.parentElement.children)item.setAttribute('aria-pressed',item.dataset.value===answer[name])
  error.textContent=''
 }
 return b
}
for(const [input,key] of [[fields.ownWho,'who'],[fields.ownEvent,'event']]){
 input.oninput=()=>{
  if(!input.value.trim())return
  answer[key]=''
  for(const b of $$('[data-pick="'+key+'"] button'))b.setAttribute('aria-pressed','false')
  error.textContent=''
 }
}
function paintChips(){
 const special=quizContext()
 for(const box of $$('[data-pick]')){
  const name=box.dataset.pick,list={event:site.quiz.events,who:special?.options||site.quiz.who,sex:['Мальчик','Девочка','Мужчина','Женщина']}[name]
  box.replaceChildren(...list.map(v=>option(name,v,answer[name]===v)))
 }
}
function setView(name){
 modal.dataset.view=name
 modal.classList.remove('enlarged')
 $('#zoomPhoto')?.setAttribute('aria-expanded','false')
 $('#first').hidden=name!=='first';$('#quiz').hidden=name!=='quiz';$('#second').hidden=name!=='second'
 error.textContent=''
 $('.sheet').scrollTop=0;$('.inside').scrollTop=0
}
let quizEvent=''
function showStep(n){
 if(n===2){
  const next=answer.event||fields.ownEvent.value
  if(quizEvent!==next){answer.who=answer.sex=fields.ownWho.value=fields.years.value=fields.about.value='';quizEvent=next}
  paintChips()
 }
 step=n
 $$('#quiz [data-q]').forEach(el=>{el.hidden=Number(el.dataset.q)!==n})
 $$('.progress i').forEach((el,i)=>el.classList.toggle('on',i<n))
 $('#sum').textContent='Вопрос '+n+' из 4'
 $('#quizBack').style.visibility=n>1?'':'hidden'
 setView('quiz')
}
function paintShots(){
 $('#shots').replaceChildren(...shots.map((s,i)=>{
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Убрать фото '+(i+1))
  const im=new Image;im.src='data:image/jpeg;base64,'+s;im.alt='';b.append(im,'×')
  b.onclick=()=>{shots.splice(i,1);paintShots()}
  return b
 }))
 $('.add').hidden=shots.length>2
}
async function shrink(file){
 const image=await createImageBitmap(file).catch(async()=>{
  const url=URL.createObjectURL(file)
  try{const im=new Image;im.src=url;await im.decode();return im}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
 })
 const k=Math.min(1,1200/Math.max(image.width,image.height)),c=document.createElement('canvas')
 c.width=Math.round(image.width*k);c.height=Math.round(image.height*k)
 const pen=c.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,c.width,c.height);pen.drawImage(image,0,0,c.width,c.height)
 return c.toDataURL('image/jpeg',.8).split(',')[1]
}
$('#files').onchange=async e=>{
 const files=[...e.target.files];e.target.value='';error.textContent=''
 for(const f of files.slice(0,3-shots.length))try{shots.push(await shrink(f))}catch{error.textContent='Файл «'+f.name+'» не открылся. Подойдёт фото JPG или PNG.'}
 paintShots()
}
function describe(){
 const g=good(current),z=zones()[zone]
 $('#title').textContent=own()?say('own'):current==='zone'?'Фотозона «'+z.title+'»':g.title
 if(!own())$('#sum').textContent=current==='zone'?'По запросу':priceOf(g)
 const text=current==='zone'?say('zone'):own()?'':g.text||g.group+'. '+say('plain')
 $('#desc').innerHTML=text.split('\n').map(t=>t.trim()?'<p>'+esc(t)+'</p>':'').join('')+(g?.out?'<p><b>'+esc(say('out'))+'.</b></p>':'')
 $('.note').textContent=current==='zone'?'':say(g?.price?'note':'ask')
}
function openOrder(id,{delivery,event:preset}={}){
 if(busy)return
 const g=typeof id==='number'?good(id):null
 if(typeof id==='number'&&!visibleGood(g)||id==='zone'&&!zones().length)return
 const again=current===id&&id!=='zone'
 if(!again){
  const keep=['person','phone'].map(n=>[n,fields[n].value])
  form.reset();keep.forEach(([n,v])=>{fields[n].value=v})
  Object.keys(answer).forEach(k=>{answer[k]=''});shots=[];event=null
 }
 current=id
 form.hidden=false;$('#thanks').hidden=true
 describe();paintChips();paintShots()
 const k=id==='zone'?zones()[zone].image:g?.images[0],many=g&&g.images.length>1
 $('#picture').style.removeProperty('--photo-inset')
 $('#picture').innerHTML='<img src="'+esc(k?pic(k):EMPTY)+'" alt="">'+(many?'<div class="mini">'+g.images.map((k,i)=>'<button type="button" data-shot="'+i+'" aria-label="Фото '+(i+1)+'" aria-pressed="'+!i+'"><img src="'+esc(pic(k))+'" alt=""></button>').join('')+'</div>':'')
 $('#picture').classList.toggle('blank',!k)
 if(k){
  const zoom=document.createElement('button')
  zoom.id='zoomPhoto';zoom.type='button';zoom.setAttribute('aria-expanded','false')
  zoom.setAttribute('aria-label','Развернуть или свернуть фото')
  zoom.innerHTML='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6"/><path class="plus" d="M10 7v6"/></svg>'
  zoom.onclick=()=>{
   zoom.setAttribute('aria-expanded',modal.classList.toggle('enlarged'))
   $('.inside').scrollTop=0
  }
  $('#picture').append(zoom)
  $('#picture>img').alt=$('#title').textContent
 }
 modal.classList.toggle('asking',id==='own')
 $('#event').hidden=id!=='zone'
 $('#num').hidden=!g?.age;$('#insc').hidden=g?!g.phrase:false
 if(!again)$('#colors').innerHTML='<legend>Цветовая гамма</legend>'+PALETTES.map((label,i)=>'<label><input type="radio" name="shade" value="'+label+'" '+(i?'':'checked')+'>'+label+'</label>').join('')
 $('#colors').hidden=id!=='zone'
 $('#custom').hidden=id!=='zone'||fields.shade.value!=='Своя гамма'
 $('#phraseLabel').textContent=id==='zone'?'Надпись на фотозоне':'Надпись на шаре'
 fields.phrase.placeholder=id==='zone'?'Например, наш первый год':'Например, Лизе 6 лет'
 $('#areaLabel').textContent=id==='zone'?'Район оформления':'Получение'
 fillSelect(fields.area,['Решу позже',...(id==='zone'?[]:['Самовывоз']),...site.areas.map(a=>a.name)])
 availability()
 $(id==='own'?'#slot':'#first .note')[id==='own'?'append':'before']($('#time'))
 $('#commentBox').hidden=id==='own'
 fields.date.min=today
 if(delivery){fields.area.value=place.value;fields.period.selectedIndex=night}
 shipping()
 if(id==='own'){if(preset){answer.event=preset;fields.ownEvent.value=''}paintChips();showStep(preset?2:1)}else setView('first')
 modal.showModal();$('.inside').scrollTop=$('.sheet').scrollTop=0
}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-order]'),shot=e.target.closest('[data-shot]')
 if(shot){$('#picture>img').src=pic(good(current).images[shot.dataset.shot]);$$('[data-shot]').forEach(b=>b.setAttribute('aria-pressed',b===shot))}
 if(target)openOrder(/^\d+$/.test(target.dataset.order)?Number(target.dataset.order):target.dataset.order)
})
$('#colors').onchange=()=>{$('#custom').hidden=fields.shade.value!=='Своя гамма';if(!$('#custom').hidden)fields.palette.focus()}
const closeOrder=()=>{if(!busy)modal.close()}
$('.close').onclick=$('#done').onclick=closeOrder
modal.onclick=e=>{if(e.target===modal)closeOrder()}
modal.oncancel=e=>{if(busy)e.preventDefault()}
function fail(field,message,box=error){box.textContent=message;field?.focus();box.scrollIntoView({block:'nearest'})}
function shipping(){
 $('#time').classList.toggle('hasArea',site.areas.some(a=>a.name===fields.area.value))
 const name=fields.area.value,late=fields.period.value==='night',area=site.areas.some(a=>a.name===name)
 if(current==='zone'){
  $('#when').hidden=true
  $('#rate').textContent='Соберу на месте. Время и стоимость согласуем.'
  return
 }
 $('#when').hidden=!area
 $('#rate').textContent=name==='Самовывоз'?site.contacts.address+'. '+say('pickup'):area?(late?'Ночью — ':'Днём — ')+money(fare(name,late))+'. '+say('rate'):''
}
fields.area.onchange=fields.period.onchange=shipping
function checkDate(){
 const d=fields.date
 if(!own()&&!d.value||!d.validity.valid||d.value&&d.value<today)return fail(d,'Выберите сегодняшнюю или будущую дату.')
 if(site.closed.includes(d.value))return fail(d,say('closed'))
 return true
}
const value=n=>clean(fields[n].value)
const recipient=()=>answer.who||($('#otherRecipient').hidden?'':value('ownWho'))
function summary(){
 if(own())return [answer.event||value('ownEvent'),recipient(),answer.budget,value('years')].filter(Boolean).join(' · ')
 return [$('#title').textContent,$('#sum').textContent,!$('#num').hidden&&value('age')&&'цифра '+value('age'),!$('#colors').hidden&&($('#custom').hidden?fields.shade.value:value('palette')),!$('#insc').hidden&&value('phrase')&&'«'+value('phrase')+'»',dateText(fields.date.value),fields.area.value==='Решу позже'?(current==='zone'?'Район уточним':'Получение уточним'):fields.area.value,
  !$('#when').hidden&&((fields.period.value==='night'?'ночная доставка ':'доставка ')+money(fare(fields.area.value,fields.period.value==='night')))].filter(Boolean).join(' · ')
}
function toContacts(){
 $('#total').textContent=summary();setView('second');$('#back').focus({preventScroll:true})
 if(own())$('#sum').textContent='Осталось указать контакты'
}
$('#next').onclick=()=>{
 if(!$('#num').hidden&&!fields.age.validity.valid)return fail(fields.age,'Укажите одну или две цифры.')
 if(!$('#colors').hidden&&!$('#custom').hidden&&!value('palette'))return fail(fields.palette,'Укажите свои оттенки.')
 if(checkDate())toContacts()
}
$('#quizNext').onclick=()=>{
 if(step===1&&!answer.event&&!value('ownEvent'))return fail(null,'Выберите событие или впишите своё.')
 if(step===3&&!answer.budget)return fail(fields.amount,'Укажите, на какую сумму подобрать варианты.')
 if(step<4)showStep(step+1);else toContacts()
}
$('#quizBack').onclick=()=>showStep(step-1)
$('#back').onclick=()=>{if(own())showStep(4);else setView('first')}
const okName=s=>/\p{L}.*\p{L}/u.test(s),okPhone=s=>/^\+?[\d\s()-]+$/.test(s)&&/^[78]\d{10}$/.test(s.replace(/\D/g,''))
const CONSENT='order-2026-12-27'
async function post(data){
 // Повтор той же заявки после обрыва связи не создаёт вторую
 const same=JSON.stringify({...data,base:0})
 if(same!==sentAs||!event){event=crypto.randomUUID();sentAs=same}
 const res=await fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...{...data,event},source:window.bookSource}),signal:AbortSignal.timeout(40000)})
 if(res.status===409)return null
 const out=res.ok&&await res.json()
 if(!out||!out.ok)throw Error(res.status)
 event=null
 return out
}
async function renew(){
 const fresh=await (await fetch('/api/card',{cache:'no-store',signal:AbortSignal.timeout(9000)})).json()
 rev=fresh.rev;site=complete(fresh.shop);paint()
}
const troubled=box=>{box.innerHTML='Отправка не подтверждена. Данные сохранены в форме. Со мной можно связаться '+(link(site.contacts.vk)?'<a href="'+esc(site.contacts.vk)+'" target="_blank" rel="noopener">в ВК</a> или ':'')+'<a href="tel:'+tel(site.contacts.phone)+'">по телефону</a>.';box.scrollIntoView({block:'nearest'})}
form.onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 if(!$('#quiz').hidden)return $('#quizNext').click()
 if($('#second').hidden)return $('#next').click()
 if(window.masterMode)return masterNote('В режиме мастера заявки не отправляются. Проверить форму можно на обычной странице.')
 const name=value('person'),phone=value('phone')
 if(!checkDate())return
 if(!okName(name))return fail(fields.person,'Укажите имя, минимум две буквы.')
 if(!okPhone(phone))return fail(fields.phone,'Проверьте номер, в нём 11 цифр, например +7 900 000-00-00.')
 if(!fields.agree.checked)return fail(fields.agree,'Отметьте согласие на обработку данных.')
 const g=good(current)
 const what=own()?{type:'own',event:answer.event,ownEvent:value('ownEvent'),who:recipient(),about:value('about'),budget:answer.budget,sex:$('#gender').hidden?'':answer.sex,years:$('#demographics').hidden?'':value('years'),wish:value('wish')}:
  {...(g?{type:'good',id:g.id}:{type:'zone',title:zones()[zone].title,occasion:value('occasion'),venue:value('venue'),space:value('space')}),age:$('#num').hidden?'':value('age'),shade:$('#colors').hidden?'':$('#custom').hidden?fields.shade.value:value('palette'),phrase:$('#insc').hidden?'':value('phrase')}
 const area=site.areas.some(a=>a.name===fields.area.value)
 const data={base:rev,qty:1,consent:CONSENT,website:fields.website.value,name,phone,what,date:fields.date.value,area:fields.area.value,night:current!=='zone'&&area&&fields.period.value==='night',comment:own()?'':value('comment'),...(own()&&shots.length?{images:shots}:{})}
 busy=true;error.textContent=''
 const send=$('#send');send.textContent='Отправляю…'
 for(const el of fields)el.disabled=true
 try{
  if(!await post(data)){
   await renew()
   const now=typeof current==='number'&&good(current)
   if(typeof current==='number'&&!visibleGood(now))error.textContent='Эту композицию только что убрали из каталога. Закройте окно и выберите другую.'
   else if(current==='zone'&&!zones().length)error.textContent='Фотозоны только что изменились. Закройте окно и выберите пример заново.'
   else{describe();$('#total').textContent=summary();error.textContent='Каталог только что обновился. Проверьте описание и отправьте заявку ещё раз.'}
   return
  }
  form.hidden=true;$('#thanks').hidden=false;modal.dataset.view='thanks';$('.inside').scrollTop=0;current=null
 }catch{troubled(error)}
 finally{
  busy=false;send.textContent='Отправить заявку'
  for(const el of fields)el.disabled=false
  if(form.hidden)$('#done').focus()
 }
}
form.addEventListener('input',()=>{error.textContent=''})

/* Колесо удачи. Приз выбирает сервер, страница только показывает */
const luck=$('#luck'),luckError=$('#luckError'),calm=matchMedia('(prefers-reduced-motion:reduce)')
let angle=0,spinning=false
function split(text,n){
 const lines=['']
 for(const w of text.split(' ')){const i=lines.length-1;if(lines[i]&&(lines[i]+' '+w).length>n)lines.push(w);else lines[i]+=(lines[i]?' ':'')+w}
 return lines.slice(0,2)
}
function paintWheel(){
 const n=site.prizes.length,a=360/n,R=178,C=230,point=(deg,r)=>{const t=deg*Math.PI/180;return (C+r*Math.cos(t)).toFixed(1)+' '+(C+r*Math.sin(t)).toFixed(1)}
 const sectors=site.prizes.map((p,i)=>{
  const odd=n%2&&i===n-1,fill=odd?'#ead3dc':i%2?'#fff':'var(--green)',lines=split(p.title,13),size=lines.some(l=>l.length>10)?14.5:16.5
  const y=-(lines.length-1)*size*.55-(p.small?6:0)
  return '<g transform="rotate('+(i*a).toFixed(2)+' '+C+' '+C+')"><path d="M'+C+' '+C+'L'+point(180-a/2,R)+'A'+R+' '+R+' 0 0 1 '+point(180+a/2,R)+'Z" fill="'+fill+'"/><text x="'+(C-100)+'" y="'+(C+y+size*.35)+'" font-size="'+size+'" font-weight="700">'+lines.map((l,j)=>'<tspan x="'+(C-100)+'" dy="'+(j?size*1.1:0)+'">'+esc(l)+'</tspan>').join('')+(p.small?'<tspan class="small" x="'+(C-100)+'" dy="15">'+esc(p.small)+'</tspan>':'')+'</text></g>'
 }).join('')
 const dots=Array.from({length:16},(_,i)=>{const [x,y]=point(i*22.5,196).split(' ');return '<circle cx="'+x+'" cy="'+y+'" r="'+(i%2?4:7)+'"/>'}).join('')
 html('#disc','<path class="leg" d="M118 366 74 506q-3 9 6 11l12 3q8 2 11-6l46-126zM342 366l44 140q3 9-6 11l-12 3q-8 2-11-6l-46-126z"/><path class="stand" d="M22 300A218 218 0 0 0 438 300L424 296A206 206 0 0 1 36 296Z"/><circle class="rim" cx="230" cy="230" r="215"/><g id="rotor">'+sectors+'</g><g fill="#fff">'+dots+'</g><circle class="hub" cx="230" cy="230" r="20"/><circle cx="230" cy="230" r="13" fill="#fff"/><path class="arrowhead" d="M0 196V264L66 230Z"/>')
 $('#rotor').style.transform='rotate('+angle+'deg)'
}
function showPrize(text,instant){
 const i=site.prizes.findIndex(p=>full(p)===text),n=site.prizes.length
 if(i>=0)angle+=(instant||calm.matches?0:360*6)+((-i*360/n-angle)%360+360)%360
 const r=$('#rotor')
 if(!instant&&$('.fortune').getBoundingClientRect().top<0)$('.fortune').scrollIntoView({block:'start',behavior:calm.matches?'auto':'smooth'})
 r.style.transition=instant||calm.matches?'none':'transform 5s cubic-bezier(.12,.72,.1,1)'
 r.style.transform='rotate('+angle+'deg)'
 return new Promise(ok=>setTimeout(()=>{$('#prize strong').textContent=text;$('#prize').hidden=false;luck.hidden=true;paintBadge();ok()},instant||calm.matches?0:5100))
}
// Плавающая кнопка только при достаточном поле справа. На узких экранах она стоит под товарами.
const badge=$('#spinNow'),near=new Set,wideBadge=matchMedia('(min-width:1360px)')
const paintBadge=()=>{badge.hidden=!!window.masterMode||!$('#prize').hidden||$('#wheel').hidden||wideBadge.matches&&(scrollY<innerHeight*.6||near.size>0)}
wideBadge.addEventListener('change',paintBadge)
const watch=new IntersectionObserver(list=>{for(const e of list)near[e.isIntersecting?'add':'delete'](e.target);paintBadge()})
watch.observe($('#wheel'));watch.observe($('#contacts'));watch.observe($('#zones .story small'))
addEventListener('scroll',paintBadge,{passive:true})
const full=p=>p.title+(p.small?' '+p.small:'')
luck.onsubmit=async e=>{
 e.preventDefault()
 if(spinning)return
 const f=luck.elements,name=clean(f.person.value),phone=clean(f.phone.value)
 if(window.masterMode){
  spinning=true
  await showPrize(full(site.prizes[Math.floor(Math.random()*site.prizes.length)]))
  spinning=false;masterNote('Это проба в режиме мастера, заявка не создана.');setTimeout(()=>{$('#prize').hidden=true;luck.hidden=false},3500)
  return
 }
 if(!okName(name))return fail(f.person,'Укажите имя, минимум две буквы.',luckError)
 if(!okPhone(phone))return fail(f.phone,'Проверьте номер, в нём 11 цифр.',luckError)
 if(!f.agree.checked)return fail(f.agree,'Отметьте согласие на обработку данных.',luckError)
 spinning=true;luckError.textContent='';$('#spin').disabled=true
 try{
  let out=await post({base:rev,qty:1,consent:CONSENT,website:f.website.value,name,phone,what:{type:'wheel'}})
  if(!out){await renew();out=await post({base:rev,qty:1,consent:CONSENT,website:f.website.value,name,phone,what:{type:'wheel'}})}
  if(!out?.prize)throw Error()
  await showPrize(out.prize)
  memory.set('vz-prize',out.prize)
  fields.person.value||=name;fields.phone.value||=phone
 }catch{troubled(luckError)}
 spinning=false;$('#spin').disabled=false
}
luck.oninput=()=>{luckError.textContent=''}

/* Вся страница собирается из site */
function paintContacts(){
 const c=site.contacts
 $$('.tel').forEach(a=>{a.href='tel:'+tel(c.phone);a.querySelector('span').textContent=c.phone})
 $('#hours').textContent=c.hours
 const map=$('#map');map.textContent=c.address
 if(link(c.map))map.href=c.map;else map.removeAttribute('href')
 html('#links',[...(link(c.vk)?[{name:'Студия ВКонтакте',url:c.vk}]:[]),...c.links].filter(x=>link(x.url)).map(x=>'<a target="_blank" rel="noopener" href="'+esc(x.url)+'">'+esc(x.name)+' ↗</a>').join(''))
 $('.source').hidden=!link(c.reviews);$('.source').href=c.reviews
}
function paintSections(){
 $$('.own').forEach(el=>el.remove())
 for(const row of site.sections){
  let el=document.getElementById(row.id)
  if(row.own){
   el=document.createElement('section')
   el.id=row.id;el.className='own section'+(row.image?'':' plain');el.dataset.section=row.id
   el.innerHTML='<div class="wrap"><div><h2></h2><p></p></div></div>'
   writeText(el.querySelector('h2'),row.title);writeText(el.querySelector('p'),row.text)
   if(row.button&&(link(row.url)||/^#[\w-]+$/.test(row.url))){
    const a=document.createElement('a')
    a.className='btn';a.href=row.url;a.textContent=row.button
    if(link(row.url)){a.target='_blank';a.rel='noopener'}
    el.querySelector('.wrap>div').append(a)
   }
   if(row.image){const im=new Image;im.src=pic(row.image);im.alt=row.title;im.loading='lazy';el.firstChild.append(im)}
  }
  el.hidden=!row.on||row.id==='reviews'&&!site.reviews.length||row.id==='sets'&&!shown().length||row.id==='zones'&&!zones().length||row.id==='wheel'&&site.prizes.length<3
  if($('#parts').children[site.sections.indexOf(row)]!==el)$('#parts').append(el)
  const a=$('#menu a[href="#'+row.id+'"]')
  if(a){a.hidden=el.hidden;$('#menu a[href="#contacts"]').before(a)}
 }
}
function fillSelect(el,list){
 const was=el.value
 el.replaceChildren(...list.map(x=>Array.isArray(x)?new Option(x[1],x[0]):new Option(x,x)))
 el.value=was;if(el.selectedIndex<0)el.selectedIndex=0
}
function paint(){
 document.title=site.title
 $$('[data-t]').forEach(el=>{
  const text=wording(el.dataset.t)
  if(readText(el)!==text)writeText(el,text)
  el.classList.toggle('blankText',!text)
 })
 $$('[data-ask]').forEach(el=>{if(!el.dataset.t)el.textContent=wording(el.dataset.ask)})
 $('#banner').hidden=!site.banner;$('#banner').textContent=site.banner
 const css=document.documentElement.style
 for(const k of ['berry','green','paper'])css.setProperty('--'+k,site.look[k])
 document.body.dataset.head=site.look.font
 $$('[data-img]').forEach(el=>{const src=pic(site.images[el.dataset.img]);if(el.getAttribute('src')!==src)el.src=src})
 const h=good(site.heroGood)
 const featured=visibleGood(h)?h:shown().find(g=>g.images.length)
 $('#heroCard').hidden=!featured
 if(featured&&featured!==h)$('#heroCard img').src=pic(featured.images[0])
 $('#heroCard').onclick=()=>featured&&openOrder(featured.id)
 $('#heroCard em').textContent=featured?.title||'';$('#heroCard b').textContent=featured?priceOf(featured):'';$('#heroCard img').alt=featured?.title||''
 fillSelect(kind,[['','Все разделы'],...site.groups.filter(g=>shown().some(x=>x.group===g))])
 const names=site.areas.map(a=>a.name)
 fillSelect(place,[...names,'Самовывоз']);fillSelect(fields.area,['Решу позже','Самовывоз',...names])
 $('#starts').replaceChildren(...site.quiz.events.map(v=>{const b=document.createElement('button');b.type='button';b.textContent=v;b.onclick=()=>openOrder('own',{event:v});return b}),(()=>{const b=document.createElement('button');b.type='button';b.textContent='Другой повод';b.onclick=()=>openOrder('own');return b})())
 html('#faq',site.faq.map((r,i)=>'<details'+(i?'':' open')+'><summary>'+esc(r.q)+'</summary><p>'+esc(r.a)+'</p></details>').join(''))
 html('.quotes',site.reviews.map(r=>'<blockquote>'+(r.image?'<img src="'+esc(pic(r.image))+'" alt="" loading="lazy">':'')+'<p>«'+esc(r.text)+'»</p><cite>'+esc(r.name)+'</cite></blockquote>').join(''))
 paintSections();paintContacts();paintGoods();lookup();paintZones();paintWheel();paintBadge();quote()
}
function openMaster(){
 if(window.masterMode||location.hash!=='#master')return
 window.masterMode=true
 const css=document.createElement('link'),js=document.createElement('script')
 css.rel='stylesheet';css.href='master.css?v=1';js.src='master.js?v=7'
 js.onerror=()=>{window.masterMode=false}
 document.head.append(css,js)
}
async function loadCard(){
 for(let i=0;;i++)try{
  if(!i)return await window.firstCard
  const r=await fetch('/api/card',{cache:'no-store',signal:AbortSignal.timeout(9000)})
  if(!r.ok)throw Error(r.status)
  return await r.json()
 }catch(e){if(i>1)throw e;await new Promise(r=>setTimeout(r,700))}
}
async function boot(){
 let fresh=true
 try{const c=await loadCard();rev=c.rev;site=complete(c.shop)}
 catch(e){console.error(e);fresh=false;site=structuredClone(base);site.banner='Не удалось загрузить свежие цены. Обновите страницу или позвоните '+site.contacts.phone}
 paint()
 const won=memory.get('vz-prize')
 if(won&&location.hash!=='#master')showPrize(won,true)
 document.documentElement.classList.remove('loading')
 if(fresh&&location.hash.length>1&&location.hash!=='#master')document.getElementById(location.hash.slice(1))?.scrollIntoView()
 openMaster()
}
addEventListener('hashchange',openMaster)
boot()
