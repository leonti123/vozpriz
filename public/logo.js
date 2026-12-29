'use strict'
const $ = selector => document.querySelector(selector)
const preview = $('#preview'), mark = $('#mark'), photo = $('#photo')
const thumbs = [...document.querySelectorAll('#picks button')]
const positions = [
  {x:5, y:98, size:40, place:'слева внизу'},
  {x:50, y:50, size:49, place:'по центру'},
  {x:95, y:98, size:40, place:'справа внизу'}
]
const presets = []
const statusText = $('#status').textContent
let state, original, drag, custom, copyAttempt=0

function pressed(button, on){
  button.setAttribute('aria-pressed',String(on))
}
function tab(examples){
  pressed($('#examples'),examples)
  pressed($('#tune'),!examples)
  $('#presets').hidden=!examples
  $('#settings').hidden=examples
}
$('#examples').onclick=()=>tab(true)
$('#tune').onclick=()=>tab(false)

for(const [tone,opacity] of [['Бледно',13],['Средне',32],['Ярко',55]]){
  const row=$('tbody').insertRow(), label=document.createElement('th')
  label.scope='row'
  label.textContent=tone
  row.append(label)
  for(const {place,...pos} of positions){
    const button=document.createElement('button')
    const values={...pos,opacity,white:false}
    const n=presets.push({button,values})
    button.textContent=n
    button.setAttribute('aria-label','№'+n+', '+place+', заметность '+opacity+'%')
    button.onclick=()=>change(values)
    row.insertCell().append(button)
  }
}
function number(){
  return 1+presets.findIndex(p=>Object.entries(p.values).every(([k,v])=>state[k]===v))
}
function range(id, value){
  const slider=$('#'+id)
  slider.value=value
  slider.style.setProperty('--progress',100*(value-slider.min)/(slider.max-slider.min)+'%')
  slider.setAttribute('aria-valuetext',value+'%')
  $('output[for="'+id+'"]').value=value+'%'
}
function change(values){
  state={...state,...values}
  const {x,y,size,opacity,white,id}=state
  // Проценты свободного пространства совпадают с CSS background-position в каталоге.
  mark.style.width=size+'%'
  mark.style.left=x+'%'
  mark.style.top=y+'%'
  mark.style.transform='translate(-'+x+'%,-'+y+'%)'
  mark.style.opacity=opacity/100
  mark.classList.toggle('white',white)
  for(const thumb of thumbs)pressed(thumb,thumb.dataset.photo===id)
  const thumb=thumbs.find(t=>t.dataset.photo===id)
  const src='img/'+id+'.webp'
  if(photo.getAttribute('src')!==src){
    photo.src=src
    photo.alt=thumb.querySelector('img').alt
  }
  pressed($('#white'),white)
  pressed($('#color'),!white)
  range('fade',100-opacity)
  range('size',size)
  const n=number()
  if(!n)custom=state
  $('#restore').hidden=!n||!custom
  presets.forEach(({button},i)=>pressed(button,i+1===n))
  $('#current').textContent=n?'Вариант №'+n:'Свой вариант'
  preview.setAttribute('aria-label','Положение логотипа. По горизонтали '+x+'%, по вертикали '+y+'%')
  copyAttempt++
  $('#status').textContent=statusText
  $('#copy').classList.remove('success')
  $('#copy span').textContent='Скопировать настройки'
  $('#manual').hidden=true
}
for(const t of thumbs)t.onclick=()=>change({id:t.dataset.photo})
$('#fade').oninput=e=>change({opacity:100-e.target.valueAsNumber})
$('#size').oninput=e=>change({size:e.target.valueAsNumber})
$('#color').onclick=()=>change({white:false})
$('#white').onclick=()=>change({white:true})
$('#reset').onclick=()=>change(original)
$('#restore').onclick=()=>{
  change({...custom,id:state.id})
  tab(false)
  $('#tune').focus({preventScroll:true})
}
const clamp=v=>Math.min(100,Math.max(0,Math.round(v*10)/10))
function move(e){
  if(!drag||drag.id!==e.pointerId)return
  const box=preview.getBoundingClientRect(), logo=mark.getBoundingClientRect()
  change({
    x:clamp(100*(e.clientX-box.left-drag.dx)/(box.width-logo.width)),
    y:clamp(100*(e.clientY-box.top-drag.dy)/(box.height-logo.height))
  })
}
preview.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||drag)return
  const r=mark.getBoundingClientRect()
  drag={id:e.pointerId,dx:r.width/2,dy:r.height/2}
  if(e.target===mark){
    drag.dx=e.clientX-r.left
    drag.dy=e.clientY-r.top
  }
  preview.setPointerCapture(e.pointerId)
  preview.classList.add('moving')
  move(e)
}
preview.onpointermove=move
preview.onpointerup=preview.onpointercancel=preview.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return
  drag=null
  preview.classList.remove('moving')
}
preview.onkeydown=e=>{
  const step=e.shiftKey?10:1
  const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowDown:[0,step],ArrowUp:[0,-step]}[e.key]
  if(!delta)return
  e.preventDefault()
  change({x:clamp(state.x+delta[0]),y:clamp(state.y+delta[1])})
}

function initial(){
  const q=new URLSearchParams(location.hash.slice(1))
  const id=q.get('photo'), white=q.get('white')
  const bounds={x:[0,100],y:[0,100],size:[15,90],opacity:[1,100]}
  const fallback={id:'178',...presets[5].values}
  if(!thumbs.some(t=>t.dataset.photo===id)||!['0','1'].includes(white))return fallback
  const data={id,white:white==='1'}
  for(const [key,[min,max]] of Object.entries(bounds)){
    const raw=q.get(key),v=Number(raw)
    if(!/^\d{1,3}(\.\d)?$/.test(raw)||v<min||v>max)return fallback
    if((key==='size'||key==='opacity')&&!Number.isInteger(v))return fallback
    data[key]=v
  }
  return data
}
function start(){
  custom=null
  original=initial()
  change(original)
  tab(false)
}
window.addEventListener('hashchange',start)
start()

function message(){
  const {id,white,opacity,size,x,y}=state
  const url=new URL('/logo.html','https://vozpriz.leontiweb.ru')
  url.hash=new URLSearchParams({photo:id,white:Number(white),opacity,size,x,y})
  const variant=number()?'Вариант №'+number():'Свой вариант'
  return [variant+', '+(white?'белый':'цветной')+' логотип',
    'Прозрачность '+(100-opacity)+'%, ширина '+size+'% от фото',
    'Положение по горизонтали '+x+'%, по вертикали '+y+'%',
    url.href].join('\n')
}
$('#copy').onclick=async()=>{
  const text=message(), request=++copyAttempt
  const manual=$('#manual')
  try{
    await navigator.clipboard.writeText(text)
    if(request!==copyAttempt)return
    $('#copy').classList.add('success')
    $('#copy span').textContent='Настройки скопированы'
    $('#status').textContent='Вставьте текст в сообщение ВК. По ссылке откроется ваш вариант.'
    manual.hidden=true
  }catch{
    if(request!==copyAttempt)return
    $('#status').textContent='Скопируйте выделенный текст и вставьте его в сообщение ВК.'
    manual.value=text
    manual.hidden=false
    manual.focus()
    manual.select()
    manual.setSelectionRange(0,text.length)
  }
}
