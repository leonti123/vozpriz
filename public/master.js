// Режим мастера. Меняет site, страницу перерисовывает paint() из app.js.
(()=>{
const PAGE={goods:'#sets',cats:'#sets',zones:'#zones',quiz:'#idea',wheel:'#wheel',delivery:'#delivery',faq:'#answers',reviews:'#reviews',contacts:'#contacts'}
const undo=[]
let last=JSON.stringify(site),burst=0,dirty=false,editing=true,view='home',arg=null,bubble=null,paintSoon=0,typing=null,rev=0,past=[],open=false
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
const ICON={up:'M12 20V5m-7 7 7-7 7 7',down:'M12 4v15m-7-7 7 7 7-7',del:'M5 7h14M10 7V4h4v3m3 0-1 13H8L7 7',back:'M20 12H5m7-7-7 7 7 7',x:'M5 5l14 14M19 5 5 19',undo:'M9 7H4V2m0 5c3-4 9-5 13-2s4 9 0 13-9 3-12 0',menu:'M4 6h16M4 12h16M4 18h16',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0',hidden:'M3 3l18 18M6 7c-3 2-4 5-4 5s4 7 10 7c2 0 4-1 5-2M10 5c7-1 12 7 12 7l-2 3',go:'m9 5 7 7-7 7'}
function el(tag,props={},...kids){
 const node=document.createElement(tag)
 for(const [k,v] of Object.entries(props)){
  if(k==='html')node.innerHTML=v
  else if(k==='class')node.className=v
  else if(k.startsWith('on')||k in node)node[k]=v
  else node.setAttribute(k,v)
 }
 node.append(...kids.flat().filter(k=>k!=null&&k!==false))
 return node
}
const icon=(name,label,onclick,extra={})=>el('button',{type:'button',class:'mIcon',title:label,'aria-label':label,html:svg(ICON[name]),onclick,...extra})
const button=(text,onclick,cls='')=>el('button',{type:'button',class:'mBtn '+cls,textContent:text,onclick})
const note=text=>el('p',{class:'mNote',textContent:text})

/* Каркас */
const toast=el('div',{id:'mToast',role:'status'}),status=el('span',{id:'mStatus',role:'status'})
const panelTitle=el('h2'),body=el('div',{class:'mBody'}),back=icon('back','Назад',()=>go(view==='good'?'goods':'home'))
const panel=el('aside',{id:'mPanel','aria-label':'Режим мастера'},el('div',{class:'mHead'},back,panelTitle,icon('x','Закрыть панель',()=>openPanel(false))),body)
const menuBtn=el('button',{type:'button',class:'mBtn',html:svg(ICON.menu)+'<span>Разделы</span>',onclick:()=>{const on=panel.hidden;if(on)go('home');else openPanel(false)}})
const modeBtn=el('button',{type:'button',class:'mBtn',onclick:()=>setEditing(!editing)})
const undoBtn=icon('undo','Отменить последнюю правку',back1)
const saveBtn=button('Сохранить',save,'mMain')
const bar=el('div',{id:'mBar'},menuBtn,modeBtn,undoBtn,status,saveBtn,el('button',{type:'button',class:'mBtn mExit','aria-label':'Выйти',html:svg(ICON.x)+'<span>Выйти</span>',onclick:leave}))
const picker=el('dialog',{id:'mPicker','aria-label':'Выбор фотографии'})
document.body.append(bar,panel,toast,picker)
let toastTimer
function say2(text){
 toast.textContent=text;toast.classList.add('on')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('on'),5200)
}
window.masterNote=say2

/* Правки, черновик, отмена */
function refresh(){
 clearTimeout(paintSoon)
 paintSoon=0
 try{paint()}catch(e){console.error(e)}
}
function state(){
 status.textContent=dirty?'Есть несохранённые правки':'Всё на сайте'
 saveBtn.disabled=!dirty||saving
 saveBtn.textContent=saving?'Сохраняю…':'Сохранить'
 undoBtn.disabled=!undo.length
}
function settle(){
 clearTimeout(burst);burst=0
 last=JSON.stringify(site)
 store.set('draft',dirty?{rev,site:JSON.parse(last)}:null).catch(()=>say2('Браузер не даёт хранить черновик. Проверьте, что это не приватное окно.'))
}
function change(work,redraw){
 if(burst&&(redraw||document.activeElement!==typing))settle()
 typing=document.activeElement
 if(!burst){undo.push(last);if(undo.length>80)undo.shift()}
 clearTimeout(burst)
 work()
 dirty=true
 burst=setTimeout(settle,600)
 if(redraw){settle();refresh();draw()}
 else if(!paintSoon)paintSoon=setTimeout(refresh,120)
 state()
}
function back1(){
 if(burst)settle()
 if(!undo.length)return
 site=JSON.parse(undo.pop())
 dirty=true
 settle();closeBubble();refresh()
 if(view==='good'&&!good(arg))go('goods',null,false);else draw()
 state()
}
const isInt=(n,min=0)=>Number.isInteger(n)&&n>=min&&n<=1000000
const okLink=u=>link(u)||site.sections.some(s=>'#'+s.id===u)||u==='#contacts'
function problem(){
 for(const g of site.goods){
  if(!g.title.trim())return ['Впишите название','good',g.id]
  if(!isInt(g.price))return ['Проверьте цену в карточке «'+g.title+'»','good',g.id]
 }
 if(!site.goods.some(g=>!g.hidden))return ['В каталоге нужна хотя бы одна позиция','goods']
 if(site.zones.some(z=>!z.title.trim()||!z.image))return ['У каждой фотозоны нужны название и фото','zones']
 if(site.prizes.some(p=>!p.title.trim()))return ['Впишите название подарка','wheel']
 if(new Set(site.prizes.map(full)).size<site.prizes.length)return ['Подарки на колесе не должны повторяться','wheel']
 if(site.areas.some(a=>!a.name.trim()||!isInt(a.day)||!isInt(a.night))||new Set(site.areas.map(a=>a.name)).size<site.areas.length)return ['Проверьте районы и цены доставки','delivery']
 if(site.reviews.some(r=>!r.text.trim()))return ['Впишите текст отзыва','reviews']
 if(site.faq.some(r=>!r.q.trim()||!r.a.trim()))return ['Впишите вопрос и ответ','faq']
 const c=site.contacts
 if(!c.address.trim())return ['Впишите адрес','contacts']
 if(!/^[78]\d{10}$/.test(c.phone.replace(/\D/g,'')))return ['Проверьте телефон, в номере нужно 11 цифр','contacts']
 if(['vk','reviews','map'].some(k=>c[k]&&!link(c[k]))||c.links.some(x=>!x.name.trim()||!link(x.url)))return ['Ссылки должны начинаться с https://','contacts']
 for(const s of site.sections)if(s.own&&(!s.title.trim()||s.button&&!okLink(s.url)))return [s.title.trim()?'Проверьте ссылку кнопки в разделе «'+s.title+'»':'Впишите заголовок своего раздела','sections']
}
const ERRORS={400:'Сервер не принял данные. Проверьте заполненные поля.',401:'Нужно войти снова.',403:'Пароль не подошёл.',409:'На сайте уже есть правки с другого устройства.',413:'Фото слишком большое.',429:'Слишком много попыток. Подождите 15 минут.'}
async function api(path,data){
 let r
 try{r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(45000)}:{cache:'no-store',signal:AbortSignal.timeout(20000)})}
 catch{throw Object.assign(Error('Нет связи с сайтом. Правки остались в черновике, попробуйте ещё раз.'),{status:0})}
 if(!r.ok)throw Object.assign(Error(ERRORS[r.status]||'Сервер не ответил. Правки остались в черновике, попробуйте ещё раз.'),{status:r.status})
 return r.json()
}
const take=data=>{rev=data.rev;past=data.history;return complete(data.shop)}
const base64=blob=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(blob)})
// Уже отправленные фото повторно не загружаем
const sent=new Map()
let saving=false
async function save(){
 if(saving)return
 const bad=problem()
 if(bad){go(bad[1],bad[2]??null);say2(bad[0]);return}
 settle();closeBubble()
 saving=true;state()
 const was=last
 try{
  const fresh=[...new Set(was.match(/up:[a-f0-9]{24}/g)||[])]
  for(const [i,id] of fresh.entries()){
   if(sent.has(id))continue
   say2('Отправляю фото '+(i+1)+' из '+fresh.length)
   if(!photos.has(id))throw Error('Одно из фото не нашлось на этом устройстве. Добавьте его ещё раз.')
   sent.set(id,(await api('upload',{image:await base64(photos.get(id).blob)})).photo)
  }
  const swap=t=>t.replace(/up:[a-f0-9]{24}/g,id=>sent.get(id)||id)
  const shop=JSON.parse(swap(was))
  take(await api('save',{base:rev,title:'Воздушные признания',price:1,page:{brand:'Воздушные признания',theme:'pine',shop}}))
  // Пока шла отправка, мастер мог продолжить правку
  if(burst)settle()
  dirty=last!==was
  site=JSON.parse(swap(last))
  undo.forEach((t,i)=>{undo[i]=swap(t)})
  settle();refresh()
  if(!panel.hidden&&!panel.contains(document.activeElement))draw()
  sent.clear()
  say2('Сохранено. Правки уже на сайте.')
 }catch(e){
  if(e.status===400)sent.clear()
  if(e.status===401)login()
  if(e.status===409)conflict();else say2(e.message)
 }
 saving=false;state()
}
async function conflict(){
 try{
  const data=await api('editor'),theirs=complete(data.shop)
  ask('Сайт меняли с другого устройства','Можно открыть свежий вариант с сайта или оставить свой. Если оставить свой, следующая кнопка «Сохранить» заменит чужие правки.',[
   ['Открыть с сайта',()=>{take(data);change(()=>{site=theirs},true);dirty=false;settle();state()}],
   ['Оставить мой',()=>{take(data);settle();state()}]])
 }catch(e){if(e.status===401)login();else say2(e.message)}
}
const dialog=el('dialog',{id:'mAsk'})
document.body.append(dialog)
function ask(title,text,options){
 dialog.replaceChildren(el('h2',{textContent:title}),note(text),el('div',{class:'mRow'},options.map(([t,work],i)=>button(t,()=>{dialog.close();work()},i?'':'mMain'))))
 dialog.showModal()
}
/* Вход */
const loginBox=el('dialog',{id:'mLogin','aria-label':'Вход в режим мастера'})
document.body.append(loginBox)
function login(){
 if(loginBox.open)return
 const pw=el('input',{type:'password',name:'password',autocomplete:'current-password',maxLength:128,required:true}),trouble=el('p',{class:'mTrouble',role:'alert'}),enter=el('button',{type:'submit',class:'mBtn mMain mWide',textContent:'Войти'})
 const form=el('form',{},el('h2',{textContent:'Режим мастера'}),el('input',{type:'text',name:'username',value:'master',autocomplete:'username',hidden:true}),el('label',{class:'mField'},el('span',{textContent:'Пароль'}),pw),el('label',{class:'mCheck'},el('input',{type:'checkbox',onchange:e=>{pw.type=e.target.checked?'text':'password'}}),el('span',{textContent:'Показать пароль'})),trouble,enter,button('Вернуться на сайт',leave,'mWide'))
 form.onsubmit=async e=>{
  e.preventDefault()
  enter.disabled=true;trouble.textContent=''
  try{
   await api('login',{pw:pw.value.trim()})
   loginBox.close()
   if(open)say2('Вы снова вошли. Нажмите «Сохранить» ещё раз.');else await enterStudio()
  }catch(err){trouble.textContent=err.status===401?'Пароль не подошёл':err.message;if(!loginBox.open)loginBox.showModal()}
  enter.disabled=false
 }
 loginBox.replaceChildren(form)
 loginBox.oncancel=e=>{e.preventDefault();if(!open)leave();else loginBox.close()}
 loginBox.showModal();pw.focus()
}
function leave(){
 if(burst)settle()
 Promise.race([open?api('logout',{}).catch(()=>{}):0,new Promise(r=>setTimeout(r,4000))]).then(()=>{
  history.replaceState(null,'',location.pathname+location.search)
  location.reload()
 })
}
function setEditing(on){
 editing=on
 document.body.classList.toggle('mEditing',on)
 modeBtn.innerHTML=svg(ICON.eye)+'<span>'+(on?'Просмотр':'Править')+'</span>'
 modeBtn.setAttribute('aria-label',on?'Посмотреть глазами покупателя':'Вернуться к правкам')
 closeBubble()
 if(!on)openPanel(false)
 if(modal.open)modal.close()
}
function openPanel(on){
 panel.hidden=!on
 menuBtn.setAttribute('aria-expanded',on)
}
function go(name,value=null,scroll=true){
 closeBubble()
 if(!editing)setEditing(true)
 view=name;arg=value
 openPanel(true)
 draw()
 body.scrollTop=0
 const target=scroll&&PAGE[name]&&$(PAGE[name])
 if(target&&!target.hidden&&innerWidth>740)target.scrollIntoView({block:'start'})
}
function draw(){
 const top=body.scrollTop
 const [title,make]=VIEWS[view]
 panelTitle.textContent=title
 back.hidden=view==='home'
 body.replaceChildren(...[make()].flat().filter(Boolean))
 body.scrollTop=top
}

/* Поля */
function field(label,value,set,{rows,max=600,hint,...rest}={}){
 const input=el(rows?'textarea':'input',{value:value??'',maxLength:max,...(rows?{rows}:{}),...(hint?{'aria-label':label}:{}),...rest})
 input.oninput=()=>change(()=>set(input.value))
 return el('label',{class:'mField'},el('span',{textContent:label}),input,hint&&el('small',{textContent:hint}))
}
function number(label,value,set,opt={}){
 const f=field(label,value,()=>{}, {inputMode:'numeric',max:7,...opt}),input=f.querySelector('input')
 input.oninput=()=>{
  const n=input.value.replace(/\D/g,'')
  if(n!==input.value)input.value=n
  change(()=>set(n===''?-1:Number(n)))
 }
 return f
}
function check(label,value,set){
 const input=el('input',{type:'checkbox',checked:value})
 input.onchange=()=>change(()=>set(input.checked),true)
 return el('label',{class:'mCheck'},input,el('span',{textContent:label}))
}
function select(label,options,value,set){
 const input=el('select',{'aria-label':label},options.map(([v,t])=>new Option(t,v)))
 input.value=String(value)
 input.onchange=()=>change(()=>set(input.value),true)
 return el('label',{class:'mField'},el('span',{textContent:label}),input)
}
function arrows(list,i,remove){
 const swap=j=>change(()=>{[list[i],list[j]]=[list[j],list[i]]},true)
 return el('span',{class:'mTools'},icon('up','Выше',()=>swap(i-1),{disabled:!i}),icon('down','Ниже',()=>swap(i+1),{disabled:i===list.length-1}),remove&&icon('del','Удалить',remove))
}
const drop=(list,i,name)=>()=>{change(()=>list.splice(i,1),true);say2(name+' удалено. Вернуть можно стрелкой отмены.')}
const box=(title,tools,...kids)=>el('div',{class:'mBox'},el('div',{class:'mBoxHead'},el('b',{textContent:title}),tools),...kids)

/* Фотографии */
async function convert(file,fill){
 let image
 try{image=await createImageBitmap(file)}catch{
  const url=URL.createObjectURL(file)
  try{image=new Image;image.src=url;await image.decode()}catch{throw Error('Файл «'+file.name+'» не открылся. Подойдёт фото JPG, PNG или WebP.')}finally{URL.revokeObjectURL(url)}
 }
 const k=Math.min(1,1400/Math.max(image.width,image.height)),canvas=el('canvas',{width:Math.round(image.width*k),height:Math.round(image.height*k)})
 const pen=canvas.getContext('2d')
 pen.drawImage(image,0,0,canvas.width,canvas.height)
 const make=type=>new Promise(r=>canvas.toBlob(r,type,.85))
 pen.globalCompositeOperation='destination-over';pen.fillStyle=fill;pen.fillRect(0,0,canvas.width,canvas.height)
 const blob=await make('image/jpeg')
 const id='up:'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
 await store.addPhoto(id,blob)
 return id
}
function upload(label,done,multiple=false,fill='#fff'){
 const input=el('input',{type:'file',accept:'image/*',multiple})
 input.onchange=async()=>{
  const files=[...input.files],ids=[]
  input.value=''
  say2(files.length>1?'Готовлю фотографии…':'Готовлю фото…')
  let trouble=''
  for(const f of files)try{ids.push(await convert(f,fill))}catch(e){trouble=e.message||'Фото не сохранилось. Проверьте свободное место.'}
  if(ids.length)done(ids)
  say2(trouble||(ids.length>1?'Фотографии добавлены':'Фото добавлено'))
 }
 return el('label',{class:'mBtn mMain mUpload'},label,input)
}
function choosePhoto(title,done,reset,fill){
 const all=new Set([...base.goods,...site.goods].flatMap(g=>g.images).concat(Object.values(base.images),Object.values(site.images),site.zones.map(z=>z.image),base.zones.map(z=>z.image),site.reviews.map(r=>r.image),[...photos.keys()]).filter(Boolean))
 const pick=id=>{picker.close();done(id)}
 picker.replaceChildren(
  el('div',{class:'mHead'},el('h2',{textContent:title}),icon('x','Закрыть',()=>picker.close())),
  el('div',{class:'mRow'},upload('Загрузить своё фото',ids=>pick(ids[0]),false,fill),reset&&button('Вернуть исходное',()=>pick(null))),
  el('div',{class:'mPhotos'},[...all].map((k,i)=>el('button',{type:'button','aria-label':'Фото '+(i+1),onclick:()=>pick(k)},el('img',{src:pic(k),alt:'',loading:'lazy'})))))
 picker.showModal()
}
const SPOTS={hero:'Первый экран',about:'Обо мне'}
const spot=k=>choosePhoto(SPOTS[k],id=>change(()=>{site.images[k]=id??base.images[k]},true),site.images[k]!==base.images[k])

/* Логотип на фото: нажать место, выбрать размер и прозрачность */
async function stamp(key,done){
 const load=async src=>{const im=new Image;im.src=src;await im.decode();return im}
 let photo,mark
 try{[photo,mark]=await Promise.all([load(pic(key)),load('img/mark.webp')])}catch{return say2('Фото не загрузилось. Попробуйте ещё раз.')}
 const k=Math.min(1,1400/Math.max(photo.naturalWidth,photo.naturalHeight)),W=Math.round(photo.naturalWidth*k),H=Math.round(photo.naturalHeight*k)
 const canvas=el('canvas',{width:W,height:H}),pen=canvas.getContext('2d'),set={x:.944,y:.975,size:36,alpha:100,white:false}
 const white=el('canvas',{width:mark.naturalWidth,height:mark.naturalHeight}),wp=white.getContext('2d')
 wp.drawImage(mark,0,0);wp.globalCompositeOperation='source-in';wp.fillStyle='#fff';wp.fillRect(0,0,white.width,white.height)
 const paintIt=()=>{
  const w=W*set.size/100,h=w*mark.naturalHeight/mark.naturalWidth
  pen.globalAlpha=1;pen.shadowBlur=0;pen.fillStyle='#fff';pen.fillRect(0,0,W,H);pen.drawImage(photo,0,0,W,H)
  pen.globalAlpha=set.alpha/100;pen.shadowColor=set.white?'#0008':'#fffc';pen.shadowBlur=W*.012
  pen.drawImage(set.white?white:mark,set.x*(W-w),set.y*(H-h),w,h);pen.globalAlpha=1;pen.shadowBlur=0
 }
 const move=e=>{
  const r=canvas.getBoundingClientRect(),w=W*set.size/100,h=w*mark.naturalHeight/mark.naturalWidth
  const position=(point,extent,size)=>extent<=size ? .5 : Math.min(1,Math.max(0,(point-size/2)/(extent-size)))
  set.x=position((e.clientX-r.left)*W/r.width,W,w)
  set.y=position((e.clientY-r.top)*H/r.height,H,h)
  paintIt()
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);move(e)}
 canvas.onpointermove=e=>{if(e.buttons)move(e)}
 const range=(label,name,min,max)=>{const i=el('input',{type:'range',min,max,value:set[name]});i.oninput=()=>{set[name]=Number(i.value);paintIt()};return el('label',{class:'mField'},el('span',{textContent:label}),i)}
 const light=el('input',{type:'checkbox'});light.onchange=()=>{set.white=light.checked;paintIt()}
 picker.replaceChildren(el('div',{class:'mHead'},el('h2',{textContent:'Логотип на фото'}),icon('x','Закрыть',()=>picker.close())),
  el('div',{class:'mStamp'},canvas,el('div',{},note('На сайте справа внизу уже есть цветной логотип. Здесь можно добавить второй прямо на фото. Перетащите его в нужное место.'),range('Размер','size',20,95),range('Насколько заметный','alpha',1,100),el('label',{class:'mCheck'},light,el('span',{textContent:'Белый логотип, для тёмных фото'})),
   button('Добавить второй логотип',async()=>{
    const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.88)),id='up:'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
    try{await store.addPhoto(id,blob)}catch{return say2('Фото не сохранилось. Проверьте свободное место.')}
    picker.close();done(id);say2('Логотип на месте. Вернуть фото без него можно стрелкой отмены.')
   },'mMain mWide'))))
 paintIt();picker.showModal()
}

/* Разделы панели */
const thumb=k=>el('img',{class:'mThumb',src:small(k),onerror(){this.onerror=null;this.src=pic(k)},alt:'',loading:'lazy'})
const STATES=[['on','На сайте'],['out','Нет в наличии'],['hidden','Скрыт']]
const stateOf=g=>g.hidden?'hidden':g.out?'out':'on'
const setState=(g,v)=>{g.hidden=v==='hidden';g.out=v==='out'}
let group='photo',query='',many=30
const newId=()=>Math.max(0,...site.goods.map(g=>g.id),...base.goods.map(g=>g.id))+1
function addGood(){
 const id=newId()
 change(()=>site.goods.unshift({id,title:'',price:0,note:'',text:'',group:site.groups.includes(group)?group:site.groups[0],cats:[],colors:[],images:[],age:false,phrase:true,out:false,hidden:false}))
 go('good',id);body.querySelector('input[maxlength]')?.focus()
}
function removeGood(g){
 if(site.heroGood===g.id)return say2('Эту композицию открывает первый экран. Сначала выберите там другую в разделе «Фотографии оформления».')
 if(site.goods.length<2)return say2('В каталоге нужна хотя бы одна позиция')
 change(()=>site.goods.splice(site.goods.indexOf(g),1),true)
 if(view==='good')go('goods')
 say2('Удалено. Вернуть можно стрелкой отмены.')
}
const logoHelp=()=>note('Загружайте фото без логотипа. После сохранения на сайте справа внизу автоматически появится цветной логотип. Кнопка «Логотип» нужна только для второй надписи.')
function goodView(){
 const g=good(arg)
 if(!g)return note('Этой композиции уже нет.')
 return [
  logoHelp(),
  el('div',{class:'mField'},el('span',{textContent:'Фотографии, первая стоит в каталоге'}),
   el('div',{class:'mShots'},g.images.map((k,i)=>el('div',{},thumb(k),el('span',{class:'mTools'},
    icon('back','Раньше',()=>change(()=>{[g.images[i-1],g.images[i]]=[g.images[i],g.images[i-1]]},true),{disabled:!i}),
    icon('del','Убрать фото',()=>change(()=>g.images.splice(i,1),true))),button('Логотип',()=>stamp(k,id=>change(()=>{g.images[i]=id},true)),'mSmall')))),
   el('div',{class:'mRow'},upload('Добавить фото',ids=>change(()=>g.images.push(...ids.slice(0,15-g.images.length)),true),true),button('Выбрать с сайта',()=>choosePhoto('Фото композиции',id=>change(()=>{if(g.images.length<15)g.images.push(id)},true))))),
  !g.images.length&&note('Без фото товар показывается строкой в выбранной подборке. Если подборка не выбрана, он останется только в прайсе.'),
  field('Название',g.title,v=>{g.title=v},{max:70}),
  select('Показывать',STATES,stateOf(g),v=>setState(g,v)),
  number('Цена, ₽',g.price||'',v=>{g.price=Math.max(0,v)},{hint:'Если оставить пустой, на сайте будет «По запросу»'}),
  field('Коротко под названием',g.note,v=>{g.note=v},{max:60}),
  field('Описание и состав',g.text,v=>{g.text=v},{rows:7,max:1200}),
  el('div',{class:'mField'},el('span',{textContent:'Повод'}),el('div',{class:'mTags'},site.cats.map(c=>check(c,g.cats.includes(c),on=>{g.cats=site.cats.filter(x=>x===c?on:g.cats.includes(x))})))),
  select('Раздел прайса',site.groups.map(x=>[x,x]),g.group,v=>{g.group=v}),
  el('div',{class:'mField'},el('span',{textContent:'Кружочки с цветами'}),el('div',{class:'mRow'},g.colors.map((c,i)=>{const f=el('input',{type:'color',value:c,'aria-label':'Цвет '+(i+1)});f.oninput=()=>change(()=>{g.colors[i]=f.value});return el('span',{class:'mDot'},f,icon('del','Убрать цвет',()=>change(()=>g.colors.splice(i,1),true)))}),g.colors.length<5&&button('Добавить',()=>change(()=>g.colors.push('#edadbc'),true)))),
  check('Спрашивать цифру',g.age,v=>{g.age=v}),check('Спрашивать надпись',g.phrase,v=>{g.phrase=v}),
  el('div',{class:'mRow'},
   button('Сделать копию',()=>{const id=newId();change(()=>site.goods.splice(site.goods.indexOf(g)+1,0,{...structuredClone(g),id,title:(g.title+' (копия)').slice(0,70)}));go('good',id)}),
   button('Удалить',()=>removeGood(g),'mDanger'))]
}
function goodsList(box){
 const q=normal(query),list=site.goods.filter(g=>(group==='photo'?g.images.length||q:group==='all'||g.group===group)&&normal(g.title).includes(q))
 const move=(g,step)=>change(()=>{const other=list[list.indexOf(g)+step],a=site.goods.indexOf(g),b=site.goods.indexOf(other);[site.goods[a],site.goods[b]]=[site.goods[b],site.goods[a]]},true)
 box.replaceChildren(note('Нашлось позиций — '+list.length),...list.slice(0,many).map((g,i)=>{
  const st=el('select',{'aria-label':'Показывать, '+g.title},STATES.map(([v,t])=>new Option(t,v)));st.value=stateOf(g);st.onchange=()=>change(()=>setState(g,st.value),true)
  const price=el('input',{value:g.price||'',placeholder:'цена',inputMode:'numeric',maxLength:7,'aria-label':'Цена, '+g.title})
  price.oninput=()=>{const n=price.value.replace(/\D/g,'');price.value=n;change(()=>{g.price=Number(n)})}
  return el('div',{class:'mWork '+stateOf(g)},
   el('button',{type:'button',class:'mOpen',onclick:()=>go('good',g.id)},g.images.length?thumb(g.images[0]):el('span',{class:'mThumb mPlus',textContent:'+'}),el('span',{textContent:g.title||'Без названия'})),
   el('span',{class:'mTools'},icon('up','Выше',()=>move(g,-1),{disabled:!i}),icon('down','Ниже',()=>move(g,1),{disabled:i===list.length-1}),icon('del','Удалить',()=>removeGood(g))),
   el('div',{class:'mPair'},st,el('label',{class:'mPrice'},price,'₽')))
 }),list.length>many?button('Показать ещё '+(list.length-many),()=>{many=Infinity;goodsList(box)},'mWide'):'')
}
const TEXT_GROUPS=[['Шапка и меню',['brand.','nav.']],['Первый экран',['hero.','perks.']],['Каталог и прайс',['sets.','price.','say.out','say.note','say.ask','say.plain']],['Фотозоны',['zones.','say.zone']],['Своя композиция',['idea.','quiz.','say.own']],['Колесо удачи',['wheel.']],['Обо мне',['about.']],['Отзывы',['reviews.']],['Доставка и вопросы',['delivery.','faq.','say.pickup','say.rate']],['Заявка',['done.','say.']],['Контакты',['contacts.']]]
const setText=(key,initial)=>v=>{if(v===initial)delete site.texts[key];else site.texts[key]=v}
async function loadOrders(list){
 let data
 try{data=await api('inbox')}catch(e){
  if(e.status===401)login()
  list.replaceChildren(note(e.status===401?'Нужно войти снова.':'Не удалось загрузить заявки.'),button('Обновить',()=>loadOrders(list)))
  return
 }
 const sentTo=new Map(data.delivery.map(x=>[x.lead,x]))
 const fmt=t=>new Date(t*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
 list.replaceChildren(
  el('div',{class:'mRow'},button('Обновить',()=>loadOrders(list))),
  ...(data.items.length?data.items.map(x=>{
   const way=sentTo.get(x.id),wheel=x.title?.startsWith('Колесо')||x.details.startsWith('Выпало: ')
   return el('div',{class:'mBox mOrder'+(x.done?' done':'')},
    el('div',{class:'mBoxHead'},el('b',{textContent:(wheel?'Колесо удачи №':'Заявка №')+x.id+(x.price?' · '+money(x.price):'')}),el('small',{textContent:fmt(x.created)})),
    el('p',{},x.name+' · ',el('a',{href:'tel:'+x.phone.replace(/[^+\d]/g,''),textContent:x.phone})),
    el('p',{class:'mOrderText',textContent:x.details}),
    x.images?el('div',{class:'mShots'},Array.from({length:x.images},(_,i)=>el('a',{href:'/api/order-image/'+x.id+'/'+i,target:'_blank'},el('img',{class:'mThumb',src:'/api/order-image/'+x.id+'/'+i,alt:'Фото от покупателя '+(i+1),loading:'lazy'})))):'',
    way&&el('small',{textContent:way.delivered?'Отправлена вам в ВК':'Ждёт отправки в ВК'}),
    button(x.done?'Вернуть в новые':'Готово',async e=>{
     e.target.disabled=true
     try{await api('mark',{id:x.id,done:!x.done});loadOrders(list)}catch(err){e.target.disabled=false;say2(err.message)}
    }))
  }):[note('Заявок пока нет. Как только покупатель отправит форму, она появится здесь.')]))
}
function renameList(list,i,names,apply){
 return (input,old)=>{
  const v=input.value.trim()
  if(!v||names.some((x,j)=>x===v&&j!==i)){input.value=old;return say2(v?'Такое название уже есть':'Название не может быть пустым')}
  if(v!==old)change(()=>apply(v),true)
 }
}
const line=(value,label,save,tools,...more)=>{const input=el('input',{value,maxLength:40,'aria-label':label});input.onchange=()=>save(input,value);return el('div',{class:'mLine'},...more,input,tools)}
const freshName=(names,word)=>{let name=word,n=2;while(names.includes(name))name=word+' '+n++;return name}
const listBox=(title,hint,list,label,word,least=0)=>box(title,null,hint&&note(hint),...list.map((x,i)=>line(x,label,renameList(list,i,list,v=>{list[i]=v}),arrows(list,i,list.length>least?drop(list,i,'Вариант'):null))),button('Добавить вариант',()=>change(()=>list.push(freshName(list,word)),true),'mWide'))
const CHANCES=[[1,'Редко'],[3,'Обычно'],[6,'Часто']]
const VIEWS={
 home:['Что поменять',()=>[
  note('Нажмите на текст, фото или композицию прямо на странице, и рядом откроется правка. Заявки, цены и всё остальное есть в разделах ниже.'),
  el('nav',{class:'mMenu'},[
   ['orders','Заявки','Все заявки с сайта за 30 дней'],
   ['goods','Композиции и прайс',site.goods.filter(g=>!g.hidden).length+' на сайте, '+site.goods.filter(g=>!g.hidden&&g.images.length).length+' с фото'],
   ['cats','Поводы и разделы',site.cats.join(', ')],
   ['zones','Фотозоны',site.zones.filter(z=>!z.hidden).length+' на сайте'],
   ['quiz','Вопросы «Своя композиция»','События и получатели'],
   ['wheel','Колесо удачи',site.prizes.map(p=>p.title).join(', ')],
   ['delivery','Доставка и закрытые даты','Районы, цены днём и ночью'],
   ['contacts','Контакты','Телефон, адрес, ссылки'],
   ['faq','Вопросы и ответы',site.faq.length+' на сайте'],['reviews','Отзывы',site.reviews.length+' на сайте'],
   ['photos','Фотографии оформления','Первый экран, обо мне'],['look','Цвета и объявление','Готовые сочетания'],['sections','Разделы страницы','Порядок, скрытие, свои разделы'],['texts','Все тексты списком','Включая форму заявки'],['versions','Прошлые версии','Вернуть сайт как был'],['password','Пароль','Сменить пароль для входа']
  ].map(([k,t,d])=>el('button',{type:'button',onclick:()=>go(k)},el('b',{textContent:t}),el('small',{textContent:d}),el('i',{html:svg(ICON.go)})))),
  note('После кнопки «Сохранить» правки сразу видят все, кто открывает сайт. До этого они лежат в черновике на вашем устройстве.')]],
 orders:['Заявки',()=>{const list=el('div',{class:'mOrders'},note('Загружаю заявки…'));loadOrders(list);return list}],
 goods:['Композиции и прайс',()=>{
  const list=el('div',{class:'mList'}),find=el('input',{type:'search',value:query,placeholder:'Название','aria-label':'Поиск'}),part=el('select',{'aria-label':'Раздел'},[['photo','С фото, в каталоге'],['all','Все позиции'],...site.groups.map(g=>[g,g])].map(([v,t])=>new Option(t,v)))
  part.value=group;if(part.selectedIndex<0)part.value=group='photo'
  find.oninput=()=>{query=find.value;many=30;goodsList(list)}
  part.onchange=()=>{group=part.value;many=30;goodsList(list)}
  goodsList(list)
  return [button('Добавить композицию',addGood,'mMain mWide'),el('div',{class:'mPair'},find,part),
   note('«Нет в наличии» оставляет композицию на сайте с пометкой. «Скрыт» убирает её с сайта, вернуть можно в любой момент.'),list]
 }],
 good:['Композиция',goodView],
 cats:['Поводы и разделы',()=>[
  box('Поводы, кнопки каталога',null,note('Кнопка появится на сайте, когда в подборке будет хотя бы один видимый товар.'),...site.cats.map((c,i)=>line(c,'Повод',renameList(site.cats,i,site.cats,v=>{site.cats[i]=v;for(const r of site.seasons||[])if(r.cat===c)r.cat=v;for(const g of site.goods)g.cats=g.cats.map(x=>x===c?v:x);if(active===c)active=v}),arrows(site.cats,i,()=>{change(()=>{site.cats.splice(i,1);site.seasons=(site.seasons||[]).filter(r=>r.cat!==c);for(const g of site.goods)g.cats=g.cats.filter(x=>x!==c)},true);say2('Повод убран, композиции остались.')}))),
   button('Добавить повод',()=>change(()=>site.cats.push(freshName(site.cats,'Новый повод')),true),'mWide')),
  box('Сезонные подборки',null,note('Выберите месяц показа или скройте подборку до нужного момента. Все её товары исчезнут и из других подборок, и из прайса. Сами карточки сохранятся.'),
   ...site.cats.map(c=>select(c,[[-1,'Круглый год'],[0,'Скрыть'],...['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'].map((m,i)=>[i+1,m])],site.seasons?.find(r=>r.cat===c)?.month??-1,v=>{
    site.seasons=(site.seasons||[]).filter(r=>r.cat!==c)
    if(+v>=0)site.seasons.push({cat:c,month:+v})
   }))),
  box('Разделы прайса',null,...site.groups.map((c,i)=>line(c,'Раздел прайса',renameList(site.groups,i,site.groups,v=>{site.groups[i]=v;for(const g of site.goods)if(g.group===c)g.group=v}),arrows(site.groups,i,site.goods.some(g=>g.group===c)||site.groups.length<2?null:drop(site.groups,i,'Раздел')))),
   button('Добавить раздел',()=>change(()=>site.groups.push(freshName(site.groups,'Новый раздел')),true),'mWide'),note('Удалить можно только пустой раздел.'))]],
 zones:['Фотозоны',()=>[logoHelp(),
  upload('Добавить фотозону',ids=>change(()=>site.zones.unshift({title:'Новая фотозона',text:'',image:ids[0],hidden:false}),true)),
  ...site.zones.map((z,i)=>box(z.title||'Фотозона',arrows(site.zones,i,drop(site.zones,i,'Фотозона')),
   el('div',{class:'mRow'},thumb(z.image),button('Заменить фото',()=>choosePhoto('Фото фотозоны',id=>change(()=>{z.image=id},true))),button('Логотип',()=>stamp(z.image,id=>change(()=>{z.image=id},true)))),
   field('Название',z.title,v=>{z.title=v},{max:50}),field('Описание',z.text,v=>{z.text=v},{rows:4,max:600}),check('Показывать',!z.hidden,v=>{z.hidden=!v})))]],
 quiz:['Вопросы «Своя композиция»',()=>[
  note('Тексты самих вопросов меняются в разделе «Все тексты», здесь готовые варианты ответа.'),
  listBox('1. Событие','Первые варианты видны и на странице.',site.quiz.events,'Событие','Новое событие',1),
  listBox('2. Кого радуем','',site.quiz.who,'Кого радуем','Новый вариант',1),
  note('Вместо готовых сумм покупатель вводит свой бюджет в рублях. Для дня рождения, выписки, свадьбы и гендер-пати предусмотрены свои варианты ответа.')]],
 wheel:['Колесо удачи',()=>{
  const row=site.sections.find(s=>s.id==='wheel')
  return [check('Показывать колесо на сайте',row.on,v=>{row.on=v}),
   note('Одна попытка на номер телефона. Подарок сразу виден в разделе «Заявки» и действует при заказе от 1 500 ₽ с этого номера. Нужно от 3 до 12 подарков.'),
   ...site.prizes.map((p,i)=>box(full(p)||'Подарок',arrows(site.prizes,i,site.prizes.length>3?drop(site.prizes,i,'Подарок'):null),
    field('Подарок',p.title,v=>{p.title=v},{max:26}),field('Мелкая подпись',p.small,v=>{p.small=v},{max:24}),
    select('Как часто выпадает',CHANCES.some(([v])=>v===p.chance)?CHANCES:[...CHANCES,[p.chance,'Как сейчас']],p.chance,v=>{p.chance=Number(v)}))),
   site.prizes.length<12&&button('Добавить подарок',()=>change(()=>site.prizes.push({title:freshName(site.prizes.map(full),'Новый подарок'),small:'',chance:3}),true),'mWide')]
 }],
 delivery:['Доставка и закрытые даты',()=>[
  ...site.areas.map((a,i)=>box(a.name||'Новый район',arrows(site.areas,i,drop(site.areas,i,'Район')),field('Район',a.name,v=>{a.name=v},{max:60}),el('div',{class:'mPair'},number('Днём, ₽',a.day,v=>{a.day=v}),number('Ночью, ₽',a.night,v=>{a.night=v})))),
  button('Добавить район',()=>change(()=>site.areas.push({name:freshName(site.areas.map(a=>a.name),'Новый район'),day:300,night:600}),true),'mWide'),
  box('Когда заказы закрыты',null,
   el('div',{class:'mTags'},site.closed.map((d,i)=>el('button',{type:'button',class:'mChip',textContent:dateText(d)+' ×','aria-label':'Открыть дату '+dateText(d),onclick:()=>change(()=>site.closed.splice(i,1),true)}))),
   (()=>{const d=el('input',{type:'date','aria-label':'Дата'});return el('div',{class:'mRow'},d,button('Закрыть дату',()=>{
    if(!d.value)return say2('Выберите дату')
    if(!site.closed.includes(d.value))change(()=>{site.closed.push(d.value);site.closed.sort()},true)
   }))})())]],
 faq:['Вопросы и ответы',()=>[
  ...site.faq.map((r,i)=>box(r.q||'Новый вопрос',arrows(site.faq,i,drop(site.faq,i,'Вопрос')),field('Вопрос',r.q,v=>{r.q=v},{max:160}),field('Ответ',r.a,v=>{r.a=v},{rows:4,max:1500}))),
  button('Добавить вопрос',()=>change(()=>site.faq.push({q:'',a:''}),true),'mWide')]],
 reviews:['Отзывы',()=>[
  button('Добавить отзыв',()=>change(()=>site.reviews.unshift({name:'',text:'',image:''}),true),'mMain mWide'),
  ...site.reviews.map((r,i)=>box(r.name||'Новый отзыв',arrows(site.reviews,i,drop(site.reviews,i,'Отзыв')),
   el('div',{class:'mRow'},r.image&&thumb(r.image),button(r.image?'Заменить фото':'Добавить фото',()=>choosePhoto('Фото к отзыву',id=>change(()=>{r.image=id},true))),r.image&&button('Убрать',()=>change(()=>{r.image=''},true))),
   field('Имя и дата',r.name,v=>{r.name=v},{max:80}),field('Текст',r.text,v=>{r.text=v},{rows:4,max:900})))]],
 contacts:['Контакты',()=>{
  const c=site.contacts
  return [field('Телефон',c.phone,v=>{c.phone=v},{max:24,type:'tel'}),field('Адрес самовывоза',c.address,v=>{c.address=v},{max:160}),field('Часы работы',c.hours,v=>{c.hours=v},{max:120}),
   field('Группа ВК',c.vk,v=>{c.vk=v.trim()},{max:300,type:'url'}),field('Обсуждение с отзывами',c.reviews,v=>{c.reviews=v.trim()},{max:300,type:'url'}),field('Ссылка на карту',c.map,v=>{c.map=v.trim()},{max:300,type:'url'}),
   ...c.links.map((x,i)=>box(x.name||'Ссылка',arrows(c.links,i,drop(c.links,i,'Ссылка')),field('Название',x.name,v=>{x.name=v},{max:30}),field('Ссылка',x.url,v=>{x.url=v.trim()},{max:300,type:'url',placeholder:'https://'}))),
   button('Добавить мессенджер или ссылку',()=>change(()=>c.links.push({name:'MAX',url:''}),true),'mWide')]
 }],
 photos:['Фотографии оформления',()=>[
  ...Object.keys(SPOTS).map(k=>el('button',{type:'button',class:'mSpot',onclick:()=>spot(k)},el('img',{class:'mThumb',src:pic(site.images[k]),alt:''}),el('span',{},el('b',{textContent:SPOTS[k]}),el('small',{textContent:'Заменить'})))),
  select('Какая композиция на первом экране',site.goods.filter(g=>g.images.length).map(g=>[g.id,g.title+(g.hidden?' (скрыт)':'')]),site.heroGood,v=>{site.heroGood=Number(v);site.images.hero=good(v).images[0]}),
  note('Фотографии фотозон меняются в разделе «Фотозоны», композиций — в карточке каждой композиции.')]],
 look:['Цвета и объявление',()=>{
  const KEYS=['berry','green','paper']
  const sets=[['Фирменные',base.look],['Пудра',{berry:'#8f3553',green:'#f0c3cc',paper:'#fbf3f4'}],['Небо',{berry:'#23486b',green:'#b5d8ee',paper:'#f0f5f8'}],['Лаванда',{berry:'#50346f',green:'#d6c4ea',paper:'#f5f1f9'}],['Хвоя',{berry:'#1f4a3a',green:'#e3c98a',paper:'#f3f4ee'}],['Вишня',{berry:'#9c1330',green:'#f3d9a4',paper:'#fbf4ee'}]]
  return [
   field('Объявление над шапкой',site.banner,v=>{site.banner=v},{rows:2,max:160,placeholder:'31 декабря доставляю до 18:00'}),
   el('div',{class:'mField'},el('span',{textContent:'Готовые сочетания'}),el('div',{class:'mSets'},sets.map(([name,c])=>el('button',{type:'button','aria-pressed':String(KEYS.every(k=>c[k]===site.look[k])),onclick:()=>change(()=>{for(const k of KEYS)site.look[k]=c[k]},true)},el('i',{style:`background:linear-gradient(90deg,${c.berry} 45%,${c.green} 45% 75%,${c.paper} 75%)`}),name)))),
   el('div',{class:'mColors'},[['berry','Основной'],['green','Кнопки'],['paper','Фон']].map(([k,t])=>field(t,site.look[k],v=>{site.look[k]=v},{type:'color'}))),
   field('Название во вкладке и поиске',site.title,v=>{site.title=v},{rows:2,max:110})]
 }],
 sections:['Разделы страницы',()=>[
  ...site.sections.map((s,i)=>box({sets:'Каталог',zones:'Фотозоны',idea:'Своя композиция',wheel:'Колесо удачи',about:'Обо мне',reviews:'Отзывы',delivery:'Доставка и вопросы'}[s.id]||s.title||'Свой раздел',arrows(site.sections,i,s.own?drop(site.sections,i,'Раздел'):null),
   check('Показывать',s.on,v=>{s.on=v}),
   ...(s.own?[field('Заголовок',s.title,v=>{s.title=v},{max:80}),field('Текст',s.text,v=>{s.text=v},{rows:5,max:1500}),
    field('Надпись на кнопке',s.button,v=>{s.button=v},{max:40}),field('Куда ведёт кнопка',s.url,v=>{s.url=v.trim()},{max:300,placeholder:'https:// или #sets'}),
    el('div',{class:'mRow'},s.image&&thumb(s.image),button(s.image?'Заменить фото':'Добавить фото',()=>choosePhoto('Фото раздела',id=>change(()=>{s.image=id},true))),s.image&&button('Убрать',()=>change(()=>{s.image=''},true)))]:[]))),
  button('Добавить свой раздел',()=>{
   const id='own-'+Date.now().toString(36)
   change(()=>site.sections.push({id,on:true,own:true,title:'Новый раздел',text:'',button:'',url:'',image:''}),true)
   document.getElementById(id).scrollIntoView({block:'center'})
  },'mWide'),
  note('Шапка, первый экран и контакты всегда на месте.')]],
 texts:['Все тексты',()=>{
  const keys=[...Object.keys(words),...Object.keys(phrases).map(k=>'say.'+k)],taken=new Set()
  return [...TEXT_GROUPS.map(([name,starts])=>{
   const list=keys.filter(k=>!taken.has(k)&&starts.some(s=>k===s||s.endsWith('.')&&k.startsWith(s)))
   list.forEach(k=>taken.add(k))
   return el('details',{class:'mBox'},el('summary',{textContent:name}),list.map(k=>{
    const phrase=k.startsWith('say.')&&phrases[k.slice(4)],initial=phrase?phrase[1]:words[k],value=site.texts[k]??initial
    return field(phrase?phrase[0]:initial.replace(/\n/g,' ').slice(0,48),value,setText(k,initial),{rows:Math.min(6,Math.ceil(value.length/40)+value.split('\n').length-1)||1})
   }))
  })]
 }],
 versions:['Прошлые версии',()=>[
  note('Сайт хранит последние 20 сохранений. Возвращённая версия сразу появится у покупателей.'),
  ...past.filter(h=>h.rev!==rev).map(h=>el('div',{class:'mLine'},el('span',{textContent:new Date(h.created*1000).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}),button('Вернуть',()=>ask('Вернуть эту версию?',dirty?'Она заменит сайт, несохранённые правки пропадут.':'Она заменит нынешний сайт. Его тоже можно будет вернуть из этого списка.',[['Вернуть',async()=>{
   try{const next=take(await api('restore',{rev:h.rev,base:rev}));change(()=>{site=next},true);undo.length=0;dirty=false;settle();state();draw();say2('Версия вернулась на сайт.')}
   catch(e){if(e.status===401)login();if(e.status===409)conflict();else say2(e.message)}
  }],['Отмена',()=>{}]])))),
  past.length<2&&note('Прошлые версии появятся после первого сохранения.'),
  button('Открыть исходный сайт',()=>{change(()=>{site=structuredClone(base)},true);say2('Открыт исходный вариант. На сайт он попадёт после кнопки «Сохранить».')},'mWide')]],
 password:['Пароль',()=>{
  const old=el('input',{type:'password',autocomplete:'current-password',maxLength:128}),next=el('input',{type:'password',autocomplete:'new-password',maxLength:128})
  return [el('label',{class:'mField'},el('span',{textContent:'Нынешний пароль'}),old),el('label',{class:'mField'},el('span',{textContent:'Новый пароль'}),next,el('small',{textContent:'Не короче 12 символов'})),
   button('Сменить пароль',async()=>{
    if(next.value.trim().length<12)return say2('Новый пароль короче 12 символов')
    try{await api('password',{current:old.value.trim(),next:next.value.trim()});go('home');say2('Пароль изменён. Войдите с новым.');login()}
    catch(e){if(e.status===401)login();else say2(e.status===400?'Новый пароль должен отличаться от нынешнего':e.message)}
   },'mMain mWide'),
   note('Если забудете пароль, напишите Леонтию, он выдаст новый.')]
 }]
}

/* Правка нажатием на страницу */
function closeBubble(){
 bubble?.remove();bubble=null
 $$('.mNow').forEach(n=>n.classList.remove('mNow'))
}
function editText(target,key){
 closeBubble()
 if(innerWidth<=740)openPanel(false)
 const area=el('textarea',{value:wording(key),maxLength:900,rows:Math.min(7,Math.ceil(wording(key).length/34)+wording(key).split('\n').length-1)||1,'aria-label':'Текст'})
 area.oninput=()=>{change(()=>setText(key,words[key])(area.value));reset.hidden=!(key in site.texts)}
 area.onkeydown=e=>{if(e.key==='Escape')closeBubble()}
 const reset=button('Исходный текст',()=>{change(()=>{delete site.texts[key]});area.value=words[key];reset.hidden=true})
 reset.hidden=!(key in site.texts)
 bubble=el('div',{id:'mBubble',role:'dialog','aria-label':'Правка текста'},area,el('div',{class:'mRow'},button('Готово',closeBubble,'mMain'),reset))
 document.body.append(bubble)
 target.classList.add('mNow')
 if(innerWidth>740){
  const r=target.getBoundingClientRect(),h=bubble.offsetHeight,w=bubble.offsetWidth
  const under=r.bottom+12+h<innerHeight
  bubble.style.left=Math.max(12,Math.min(r.left,innerWidth-w-12-(panel.hidden?0:panel.offsetWidth)))+'px'
  bubble.style.top=Math.max(72,Math.min(under?r.bottom+12:r.top-h-12,innerHeight-h-12))+'px'
 }else target.scrollIntoView({block:'center'})
 area.focus({preventScroll:true})
}
addEventListener('scroll',()=>{if(bubble&&innerWidth>740&&!bubble.contains(document.activeElement))closeBubble()},{passive:true})
document.addEventListener('click',e=>{
 if(!open||!editing||e.target.closest('#mLogin,#mBar,#mPanel,#mBubble,#mPicker,#mToast'))return
 const hit=s=>e.target.closest(s)
 const stop=()=>{e.preventDefault();e.stopPropagation()}
 if(hit('#prev,#nextZone,#tabs,.filters,#clear,#more,.lookup,.periods,#place,#burger,#luck,#price summary'))return
 const text=hit('[data-t]'),card=hit('[data-card]'),image=hit('[data-img]'),mine=hit('[data-section]'),area=hit('[data-panel]'),anchor=hit('a')
 if(text){stop();return editText(text,text.dataset.t)}
 if(card){stop();return go('good',good(card.dataset.card).id,false)}
 if(image){stop();return spot(image.dataset.img)}
 if(hit('.portrait')){stop();return spot('about')}
 if(hit('#heroCard')){stop();return go('good',site.heroGood,false)}
 if(hit('.snap')){if(Number(hit('.snap').dataset.zone)!==zone)return;stop();return go('zones',null,false)}
 if(hit('.fortune')){stop();return go('wheel',null,false)}
 if(mine){stop();return go('sections')}
 if(area){stop();return go(area.dataset.panel,null,false)}
 if(anchor){
  if(anchor.getAttribute('href')==='#master'||!anchor.getAttribute('href').startsWith('#'))stop()
  return
 }
},true)
async function enterStudio(){
 let data
 try{data=await api('editor')}catch(e){
  if(e.status===401)login()
  else ask('Редактор не открылся',e.message,[['Повторить',enterStudio],['Вернуться на сайт',leave]])
  return
 }
 site=take(data)
 let word=''
 try{
  await store.loadPhotos()
  const draft=await store.get('draft')
  if(draft?.site){
   const live=JSON.stringify(site)
   last=live
   site=complete(draft.site);dirty=true
   undo.push(live)
   word=draft.rev===rev?'Открыт черновик с прошлого раза. Стрелка отмены вернёт вариант с сайта.':'Открыт ваш черновик, но сайт с тех пор меняли. Стрелка отмены вернёт свежий вариант с сайта.'
  }
 }catch{word='В приватном окне черновик не сохранится. Откройте сайт в обычном.'}
 last=JSON.stringify(site)
 open=true
 bar.hidden=false
 document.body.classList.add('mReady')
 refresh();setEditing(true);state()
 if(innerWidth>740)go('home');else openPanel(false)
 if(word)say2(word)
}
bar.hidden=true;panel.hidden=true
enterStudio()
window.M={go,change,picker,openPanel}
})()
