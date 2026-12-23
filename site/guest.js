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


async function showList(){
  const response=await fetch('./list.json',{cache:'no-store'})
  if(!response.ok) throw Error()
  const items=await response.json()
  const rows=document.createDocumentFragment()
  for(const item of items){
    const url=new URL(item.url)
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password) continue
    const row=document.createElement('li')
    const link=document.createElement('a')
    link.href=url.href
    link.textContent=item.name
    link.target='_blank'
    link.rel='noopener noreferrer'
    row.append(link)
    rows.append(row)
  }
  $('ol').replaceChildren(rows)
  $('#status').textContent=''
  $('#empty').hidden=!!$('ol').children.length
}
showList().catch(()=>$('#status').textContent='Не удалось загрузить список.')

window.addEventListener('focus',()=>showList().catch(()=>{}))
