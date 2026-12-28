(()=>{
 const $=s=>document.querySelector(s)
 const ref=(new URLSearchParams(location.search).get('utm_source')|| (document.referrer?new URL(document.referrer).hostname:'')).toLowerCase()
 const source=!ref||ref===location.hostname?'Прямой':/^(vk|вк)$|(^|\.)vk\.(ru|com)$/.test(ref)?'ВК':/yandex|^(ya|direct)$/.test(ref)?'Яндекс':/google/.test(ref)?'Google':/telegram|^t\.me$|^tg$/.test(ref)?'Telegram':/^max(\.ru)?$/.test(ref)?'MAX':'Другой'
 const send=(path,body)=>fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,source}),signal:AbortSignal.timeout(15000)})
 let last='',event
 window.bookSource=source
 window.bookRequest=async(payload,date,legacy)=>{
   const key=JSON.stringify([payload,date])
   if(key!==last){last=key;event=crypto.randomUUID()}
   const res=await send('lead',{...payload,date,details:[payload.details,payload.comment].filter(Boolean).join(' · '),qty:1,book:'request',consent:'book-1',event})
   if(res.ok){
     last=''
     fetch(legacy,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),keepalive:true}).catch(()=>{})
   }
   return res
 }
 let closed=[],host
 function check(input){
   if(!input||input.type!=='date')return false
   if(input.dataset.bookClosed){input.setCustomValidity('');delete input.dataset.bookClosed}
   if(!closed.includes(input.value))return false
   input.dataset.bookClosed='1'
   input.setCustomValidity('На выбранную дату заказы закрыты. Выберите другой день.')
   input.reportValidity()
   return true
 }
 document.addEventListener('input',e=>check(e.target),true)
 document.addEventListener('change',e=>check(e.target),true)
 document.addEventListener('submit',e=>{
   const field=e.target.querySelector('input[type=date]')||(e.target.id==='lead'?$('#date'):null)
   if(check(field)){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 const demo=/^(granishokolada|happyhouse67)\./.test(location.hostname)
 async function paint(count){
   const res=await send('visit',{count:count&&!location.hash.includes('master')})
   if(!res.ok)return
   const data=await res.json()
   closed=data.closed
   const anchor=$('#catalog,#collection,#shop,#sets,#calc')
   if(!anchor||!data.works.length){host?.remove();return}
   if(host?.shadowRoot?.querySelector('dialog[open]'))return
   if(!host){host=document.createElement('div');host.id='book-works';host.attachShadow({mode:'open'})}
   anchor.after(host)
   const root=host.shadowRoot
   root.innerHTML=`<style>
    *{box-sizing:border-box}section{width:min(1120px,90%);margin:44px auto}h2{font-size:clamp(26px,4vw,40px);margin:0 0 20px}
    .cards{display:grid;grid-auto-flow:column;grid-auto-columns:min(76vw,290px);gap:18px;overflow:auto;scroll-snap-type:x mandatory;padding-bottom:14px}
    article{display:flex;flex-direction:column;gap:12px;scroll-snap-align:start;overflow-wrap:anywhere}
    picture{position:relative}picture:after{content:"";position:absolute;inset:0;background:url(/img/mark.webp) center / 49% auto no-repeat;opacity:.13;pointer-events:none}
    img{display:block;aspect-ratio:1;width:100%;object-fit:cover;border-radius:20px}strong{font-size:19px}
    button,input{font:inherit;padding:12px;border:1px solid;border-radius:12px;background:transparent;color:inherit;cursor:pointer}
    button{margin-top:auto}button:hover{opacity:.76}dialog{border:none;border-radius:20px;max-width:min(420px,95vw);padding:22px;color:#312921;background:#fffcf6}
    dialog::backdrop{background:#0007}form,label{display:grid;gap:8px}form{gap:15px}input{width:100%;min-width:0}label{min-width:0;font-size:16px}
    .agree{display:block;font-size:14px}.agree input{width:auto}button[type=submit]{background:#312921;color:white}output{white-space:normal}
   </style><section><h2>Работы на заказ</h2><div class="cards"></div></section>
   <dialog><form><strong></strong><label>Ваше имя<input name="person" required minlength="2" maxlength="70"></label>
   <label>Телефон<input name="phone" type="tel" required maxlength="25"></label><label>Желаемая дата<input name="date" type="date" required></label>
   <label>Пожелания<input name="details" maxlength="380"></label>
   <label class="agree"><input required type="checkbox"> Согласен на обработку имени, телефона и пожеланий для ответа на ${demo?'тестовую заявку разработчику':'заявку'}</label><output role="status"></output><button type="submit">${demo?'Тестовая заявка':'Оставить заявку'}</button><button type="button">Закрыть</button></form></dialog>`
   const dialog=root.querySelector('dialog'),f=root.querySelector('form'),out=f.querySelector('output'),submit=f.querySelector('button')
   f.elements.date.min=new Intl.DateTimeFormat('sv-SE',{timeZone:/edel-flowers|vkusnyebukety/.test(location.hostname)?'Asia/Yekaterinburg':'Europe/Moscow'}).format(new Date())
   f.elements.date.oninput=e=>check(e.target)
   f.querySelector('[type=button]').onclick=()=>dialog.close()
   for(const w of data.works){
     const card=document.createElement('article')
     card.innerHTML='<picture><img loading="lazy" alt=""></picture><strong></strong><span></span><button>Хочу похожее</button>'
     card.querySelector('img').src='/api/works/'+w.id
     card.querySelector('strong').textContent=w.title
     const price=w.price.toLocaleString('ru')+' ₽'
     card.querySelector('span').textContent=price
     card.querySelector('button').onclick=()=>{
       f.reset();out.textContent='';submit.hidden=false
       f.elements.date.setCustomValidity('')
       f.querySelector('strong').textContent=w.title+' · '+price
       let id=crypto.randomUUID()
       dialog.showModal()
       f.onsubmit=async e=>{
         e.preventDefault()
         const b=Object.fromEntries(new FormData(f))
         if(check(f.elements.date)||submit.disabled)return
         if(b.person.trim().length<2||!/^\d{10,15}$/.test(b.phone.replace(/\D/g,''))){out.textContent='Проверьте имя и телефон';return}
         submit.disabled=true;out.textContent='Отправляем…'
         try{
           const r=await send('lead',{...b,name:b.person,qty:1,book:'work',work:w.id,event:id,consent:'book-1'})
           if(!r.ok){out.textContent=r.status===409?'Дата или работа недоступна. Обновите страницу.':'Проверьте поля и повторите позже';return}
           submit.hidden=true;f.reset();out.textContent=demo?'Тестовая заявка принята.':'Заявка принята. Дата будет подтверждена отдельно.'
         }catch{out.textContent='Нет подтверждения. Повторите отправку в этой форме.'}finally{submit.disabled=false}
       }
     }
     root.querySelector('.cards').append(card)
   }
 }
 paint(true).catch(()=>{})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint(false).catch(()=>{})})
})()
