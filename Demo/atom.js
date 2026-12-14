const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const colors = ['#ffa897','#9ae7cf','#94caff','#d6aeff'];
const blocks = ['s','p','d','f'];
const block = ([symbol,,x,y]) => y>7 ? 3 : x<=2 || symbol==='He' ? 0 : x>=13 ? 1 : 2;
let selected, yaw, pitch, zoom, time=0, last=0;
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons=elements.map((entry,i)=>{
  const [symbol,name,x,y]=entry, button=document.createElement('button');
  button.style.gridArea=y+' / '+x;
  button.style.setProperty('--c',colors[block(entry)]);
  button.innerHTML='<small>'+(i+1)+'</small>'+symbol;
  button.title=name;
  button.setAttribute('aria-label',(i+1)+' '+name+' '+symbol);
  button.onclick=()=>select(i);
  $('grid').append(button);
  return button;
});
$('legend').innerHTML=blocks.map((b,i)=>'<span style="color:'+colors[i]+'">● '+b+'-блок</span>').join('');
function select(i){
  buttons[selected]?.setAttribute('aria-pressed','false');
  selected=i;
  buttons[i].setAttribute('aria-pressed','true');
  const [symbol,name,,,shells]=elements[i];
  $('num').textContent='№ '+(i+1)+'   /   '+symbol;
  $('num').style.color=colors[block(elements[i])];
  $('name').textContent=name;
  $('stats').textContent='Протоны  '+(i+1)+'　 Электроны  '+(i+1);
  $('shells').textContent='Оболочки　'+shells.join(' · ');
  if(!paused) $('name').animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],220);
  draw();
}
$('search').oninput=e=>{
  const q=e.target.value.trim().toLowerCase();
  if(!q)return;
  let i=elements.findIndex(([s],n)=>s.toLowerCase()===q||String(n+1)===q);
  if(i<0)i=elements.findIndex(([s,n])=>n.toLowerCase().startsWith(q)||s.toLowerCase().startsWith(q));
  e.target.setCustomValidity(i<0?'Элемент не найден':'');
  if(i>=0){select(i);buttons[i].scrollIntoView({block:'nearest',inline:'nearest'})}
};
function reset(){yaw=.35;pitch=.55;zoom=1;draw()}
$('reset').onclick=reset;
function toggle(){
  $('pause').textContent=paused?'Продолжить':'Пауза';
  if(!paused){last=performance.now();requestAnimationFrame(frame)}
}
$('pause').onclick=()=>{paused=!paused;toggle()};
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  yaw+=e.movementX*.015;pitch+=e.movementY*.015;draw();
};
canvas.onwheel=e=>{
  e.preventDefault();
  zoom=Math.max(.55,Math.min(1.7,zoom*Math.exp(-e.deltaY*.001)));
  draw();
};
function frame(now){
  if(paused)return;
  time+=Math.min(.05,(now-last)/1000);
  last=now;draw();requestAnimationFrame(frame);
}
// Rotate each orbital plane in 3D, then project its points through a perspective camera.
function project(x,y,z){
  const a=yaw+time*.18, u=x*Math.cos(a)-z*Math.sin(a), v=x*Math.sin(a)+z*Math.cos(a);
  const depth=y*Math.sin(pitch)+v*Math.cos(pitch), scale=420/(420-depth);
  return [u*scale,(y*Math.cos(pitch)-v*Math.sin(pitch))*scale,depth,scale];
}
function sphere([x,y,,scale],radius,color){
  const r=radius*scale;
  const g=ctx.createRadialGradient(x-r*.36,y-r*.41,0,x,y,r);
  g.addColorStop(0,'white');g.addColorStop(.38,color);g.addColorStop(1,'#27204b');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function draw(){
  if(selected===undefined||!canvas.clientWidth)return;
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2);
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  }
  ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.translate(canvas.width/2,canvas.height/2);
  const k=Math.min(w,h)*d*zoom/230;
  ctx.scale(k,k);
  const shells=elements[selected][4], particles=[];
  shells.forEach((count,i)=>{
    const radius=22+78*(i+1)/shells.length, tilt=i*1.14+.32;
    const orbit=a=>project(radius*Math.cos(a),radius*Math.sin(a)*Math.cos(tilt),radius*Math.sin(a)*Math.sin(tilt));
    ctx.beginPath();
    for(let j=0;j<=120;j++)ctx.lineTo(...orbit(j*Math.PI/60).slice(0,2));
    ctx.strokeStyle='#c2d4ff66';ctx.lineWidth=.85;ctx.stroke();
    for(let j=0;j<count;j++)particles.push([orbit(time*1.6/(1+.35*i)+j*2*Math.PI/count),count>12?3:5,'#72eaff']);
  });
  // The nucleus is a single symbolic sphere, not an isotope model.
  particles.push([project(0,0,0),12+Math.cbrt(selected+1)*1.6,colors[block(elements[selected])]]);
  particles.sort((a,b)=>a[0][2]-b[0][2]).forEach(args=>sphere(...args));
}
new ResizeObserver(draw).observe(canvas);
reset();select(5);toggle();

// The browser's link navigator ignores buttons. Navigate this grid by atomic number.
function focusAtom(i) {
  const button = buttons[(i + buttons.length) % buttons.length];
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest',inline:'nearest'});
}
window.addEventListener('keydown', e => {
  if(e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.isComposing) return;
  if(e.target === $('search')){
    if(e.key==='Escape' || (e.key==='Enter' && e.target.reportValidity())){
      e.preventDefault();
      focusAtom(selected);
    }
    return;
  }
  const i=buttons.indexOf(document.activeElement);
  const current=i<0 ? selected : i;
  const step={KeyQ:-1, KeyE:1, ArrowLeft:-1, ArrowRight:1}[e.code];
  if(step) {
    e.preventDefault();
    focusAtom(current+step);
  } else if(/^(Digit|Numpad)[1-9]$/.test(e.code)){
    e.preventDefault();
    const index=Number(e.code.at(-1))-1;
    focusAtom(index);
    select(index);
  } else if(e.key==='Enter' && i>=0){
    e.preventDefault();
    select(i);
  }
},true);
