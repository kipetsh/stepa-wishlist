const $=s=>document.querySelector(s)
const canvas=$('canvas'),ctx=canvas.getContext('2d')
let running=!matchMedia('(prefers-reduced-motion: reduce)').matches, frame
const flakes=Array.from({length:285},()=>[Math.random(),Math.random(),Math.random()**2*4.25+.55])
function draw(time=0){
  ctx.clearRect(0,0,innerWidth,innerHeight)
  ctx.fillStyle='#fffaf0'
  for(const [x,y,r] of flakes.slice(0,Math.min(285,Math.round(innerWidth*.24+36)))){
    ctx.globalAlpha=.32+.48*Math.sin(x*131)**2
    if(r>3.8)ctx.globalAlpha*=.55
    ctx.beginPath()
    ctx.arc(x*innerWidth+12*Math.sin(time*.0006+y*60),(y*innerHeight+time*r*.014)%innerHeight,r,0,7)
    ctx.fill()
  }
  if(running)frame=requestAnimationFrame(draw)
}
function resize(){
  cancelAnimationFrame(frame)
  canvas.width=innerWidth
  canvas.height=innerHeight
  $('#snow').setAttribute('aria-pressed',running)
  draw()
}
onresize=resize
$('#snow').onclick=()=>{running=!running;resize()}
resize()


let items=[], original='', editing=true, index=-1
const modal=$('#edit'), guide=$('#guide')
function clean(value){
  const raw=value.trim()
  const u=new URL(/^[\w-]+\./.test(raw)?'https://'+raw:raw)
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password) throw Error()
  return u.href
}
function openEdit(i){
  index=i
  $('#wish').value=items[i]?.name||''
  $('#url').value=items[i]?.url||''
  $('#edit h2').textContent=i<0?'Новое желание':'Изменить желание'
  $('#error').textContent=''
  modal.showModal()
}
function render(){
  $('#add').hidden=$('#publish').hidden=!editing
  $('#empty').hidden=items.length>0
  $('#status').textContent=JSON.stringify(items)===original?'':'Изменения пока видны только тебе.'
  $('ol').replaceChildren()
  items.forEach(({name,url},i)=>{
    const li=document.createElement('li'), link=document.createElement('a')
    link.href=clean(url)
    link.textContent=name
    link.target='_blank'
    link.rel='noopener noreferrer'
    li.append(link)
    if(editing){
      for(const [text,title,action] of [
        ['✎','Изменить',()=>openEdit(i)],
        ['×','Удалить',()=>{if(confirm('Удалить из черновика?')){items.splice(i,1);render()}}]
      ]){
        const b=document.createElement('button')
        b.textContent=text
        b.setAttribute('aria-label',title+' '+name)
        b.onclick=action
        li.append(b)
      }
    }
    $('ol').append(li)
  })
}
$('#add').onclick=()=>openEdit(-1)
$('#cancel').onclick=()=>modal.close()
$('#edit form').onsubmit=e=>{
  e.preventDefault()
  const name=$('#wish').value.trim()
  if(!name){$('#error').textContent='Введите название';return}
  let url
  try{url=clean($('#url').value)}catch{$('#error').textContent='Проверьте ссылку на подарок';return}
  items[index<0?items.length:index]={name,url}
  modal.close()
  render()
}
const statusLine=$('#status')
const endpoint='https://api.github.com/repos/kipetsh/stepa-wishlist/actions/'
let token='', busy=false, pending=false
async function request(path,method='GET',data){
  const r=await fetch(endpoint+path,{
    method,redirect:'error',credentials:'omit',cache:'no-store',
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined
  })
  if(r.status===401||r.status===403){
    token=''
    throw Error('Проверь ключ и права GitHub на Variables и Actions.')
  }
  return r
}
async function readPublished(){
  const r=await fetch('./list.json?check='+Date.now(),{cache:'no-store'})
  if(!r.ok)throw Error('Не удалось загрузить список.')
  return r.json()
}
async function publish(){
  if(busy)return
  const value=JSON.stringify(items)
  if(new TextEncoder().encode(value).length>48000){statusLine.textContent='Слишком длинный список. Сократи ссылки.';return}
  busy=true
  const buttons=document.querySelectorAll('section button')
  buttons.forEach(b=>b.disabled=true)
  statusLine.textContent='Проверяю список…'
  try{
    const r=await request('variables/PUBLIC_LIST')
    if(!r.ok&&r.status!==404)throw Error('Не удалось проверить версию списка.')
    const current=r.ok?JSON.stringify(JSON.parse((await r.json()).value).map(({name,url})=>({name,url}))):'[]'
    if(current!==original&&current!==value){
      throw Error('Список уже изменился. Обнови страницу перед новой правкой.')
    }
    if(current!==value){
      const write=await request(r.ok?'variables/PUBLIC_LIST':'variables',r.ok?'PATCH':'POST',{name:'PUBLIC_LIST',value})
      if(!write.ok)throw Error('GitHub не сохранил изменения. Проверь права на переменные.')
    }
    pending=true
    original=value
    const run=await request('workflows/deploy.yml/dispatches','POST',{ref:'main'})
    if(!run.ok)throw Error('Публикация не запустилась. Повтори сохранение.')
    statusLine.textContent='Сохранено в GitHub. Жду обновления сайта…'
    for(let i=0;i<30;i++){
      await new Promise(resolve=>setTimeout(resolve,4000))
      try{
        if(JSON.stringify(await readPublished())===value){
          pending=false
          statusLine.textContent='Опубликовано. Список доступен по общей ссылке.'
          return
        }
      }catch{}
    }
    statusLine.textContent='Сохранено в GitHub. Обновление сайта пока не подтверждено.'
  }catch(err){
    statusLine.textContent=err instanceof TypeError?'Проверь соединение и повтори сохранение.':err.message
  }finally{
    busy=false
    buttons.forEach(b=>b.disabled=false)
  }
}
$('#publish').onclick=()=>{
  if(token) return publish()
  $('#authError').textContent=''
  guide.showModal()
}
$('#close').onclick=()=>guide.close()
guide.onclose=()=>$('#token').value=''
$('#auth').onsubmit=e=>{
  e.preventDefault()
  const raw=$('#token').value.trim()
  if(!/^github_pat_[a-zA-Z0-9_]+$/.test(raw)){
    $('#authError').textContent='Нужен ключ GitHub с ограниченными правами.'
    return
  }
  token=raw
  $('#token').value=''
  guide.close()
  publish()
}
addEventListener('pagehide',()=>{token='';$('#token').value=''})
addEventListener('beforeunload',e=>{
  if(JSON.stringify(items)!==original&&original){e.preventDefault();e.returnValue=true}
})
async function loadList(){
  items=await readPublished()
  original=JSON.stringify(items)
  render()
}
loadList().catch(()=>statusLine.textContent='Не удалось загрузить список. Обнови страницу.')
