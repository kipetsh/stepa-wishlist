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


let items=[], original='', editing=false, index=-1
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
  $('#owner').textContent=editing?'К просмотру':'✎ Редактировать'
  $('#add').hidden=$('#publish').hidden=!editing
  $('#empty').hidden=items.length>0
  $('#status').textContent=editing?'Черновик в этой вкладке. Обновление страницы сбросит правки.':''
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
$('#owner').onclick=()=>{
  if(editing && original!==JSON.stringify(items) && !confirm('Сбросить черновик и вернуться к опубликованному списку?'))return
  editing=!editing
  items=JSON.parse(original)
  render()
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
$('#publish').onclick=()=>{
  const value=JSON.stringify(items)
  if(new TextEncoder().encode(value).length>48000){$('#status').textContent='Список слишком большой для GitHub. Сократи ссылки.';return}
  $('textarea').value=value
  $('#copy').textContent='Скопировать список'
  guide.showModal()
}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('textarea').value);$('#copy').textContent='Скопировано'}
  catch{$('textarea').select();$('#copy').textContent='Скопируй выделенный текст вручную'}
}
$('#close').onclick=()=>guide.close()
async function loadList(){
  const r=await fetch('./list.json',{cache:'no-store'})
  if(!r.ok)throw Error()
  items=await r.json()
  original=JSON.stringify(items)
  render()
  $('#owner').hidden=false
}
loadList().catch(()=>$('#status').textContent='Не удалось загрузить список. Обновите страницу.')
