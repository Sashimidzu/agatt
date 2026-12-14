const places=[
 ['Горно-Алтайск','Город · Музей','Начните с Национального музея имени А. В. Анохина. После прогулки по центру поднимитесь на гору Тугая, чтобы увидеть город между хребтами.','Перед поездкой проверьте часы работы музея. Из города выезжайте к Майме на Чуйский тракт.'],
 ['Манжерок','Озеро · Канатная дорога','У подножия Малой Синюхи лежит озеро Манжерокское. Пройдите вдоль берега или поднимитесь по канатной дороге к панораме долины Катуни.','На развилке у Усть-Семы сверните с Чуйского тракта в сторону Чемала.'],
 ['Остров Патмос','Подвесной мост · Чемал','На скалистом острове посреди Катуни стоит храм Иоанна Богослова. К нему ведёт узкий подвесной мост с высокого берега.','Оставьте машину в Чемале. Перед выходом на мост проверьте ограничения на проход.'],
 ['Чемал','Река Катунь · Пешая прогулка','От Патмоса вдоль берега идёт Козья тропа. С неё открывается вид на Катунь и устье реки Чемал.','Наденьте обувь с цепкой подошвой. Для продолжения маршрута вернитесь к Усть-Семе и двигайтесь в сторону Онгудая.'],
 ['Семинский перевал','Кедровый лес · Перевал','На вершине дорога выходит на широкое плато. Здесь можно сделать короткую остановку у обелиска и прогуляться вдоль кедрового леса.','Даже летом на перевале бывает прохладно. Возьмите ветровку.'],
 ['Чике-Таман','Серпантин · Смотровая','За Онгудаем дорога поднимается петлями на перевал. Со смотровой площадки видны горные склоны и участки старого тракта.','Остановитесь на оборудованной площадке. На поворотах серпантина мало места для парковки.'],
 ['Иня','Катунь · Старый мост','У села сохранился подвесной мост Цаплина. Лучше всего конструкцию видно с берега, откуда открывается и изгиб Катуни.','Осмотрите старый мост с берега. Дальше по тракту находится слияние Чуи и Катуни.'],
 ['Акташ','Посёлок · Долина Чуи','Акташ расположен у подножия Курайского хребта. Здесь удобно остановиться перед поездкой в степь или свернуть в сторону Улагана.','Заправьтесь и загрузите карты для работы без связи. В сторону Курая продолжайте по Чуйскому тракту.'],
 ['Курайская степь','Степь · Панорама гор','У Курая долина раскрывается в широкую котловину. На юге над степью поднимаются снежные вершины Северо-Чуйского хребта.','Для съёмки выбирайте утро или вечер. Оставайтесь на существующих дорогах и не выезжайте на траву.']
];
const el=id=>document.getElementById(id);
let savedOnly=false,returnY=0;
const saved=new Set(JSON.parse(localStorage.getItem('altai-favorites')||'[]'));
function favorite(i){
 saved.has(i)?saved.delete(i):saved.add(i);
 localStorage.setItem('altai-favorites',JSON.stringify([...saved]));
 render();
}
function cards(){
 const term=el('query').value.trim().toLowerCase();
 el('saved').setAttribute('aria-pressed',savedOnly);
 el('heading').textContent=savedOnly?'Избранное':'Остановки';
 el('cards').innerHTML=places.map(([name,type],i)=>{
  if((savedOnly&&!saved.has(i))||!(name+' '+type).toLowerCase().includes(term))return '';
  return `<div class="card"><img src="altai/${i}.jpg" alt="${name}">
  <a href="#p${i}">${name}</a><p>${type}</p>
  <button class="heart" aria-label="Избранное — ${name}" aria-pressed="${saved.has(i)}" onclick="favorite(${i})">${saved.has(i)?'♥':'♡'}</button></div>`;
 }).join('') || '<p>Здесь пока нет мест. <button onclick="overview(true)">Все остановки →</button></p>';
}
function overview(top){
 if(top){savedOnly=false;el('query').value=''}
 history.replaceState(null,'',location.pathname);
 render();
 top?scrollTo(0,0):el('route').scrollIntoView();
}
function render(){
 const match=location.hash.match(/^#p([0-8])$/);
 const detail=el('detail');
 if(!match){
  detail.hidden=true;el('list').hidden=false;cards();return;
 }
 const i=+match[1],[name,type,story,tip]=places[i];
 el('list').hidden=true;detail.hidden=false;
 const map='https://yandex.ru/maps/?text='+encodeURIComponent(name+' Республика Алтай');
 detail.innerHTML=`<div class="actions"><button onclick="overview(false);scrollTo(0,returnY)">← Все места</button>
 <b>0${i+1} / 09</b><button onclick="favorite(${i})">${saved.has(i)?'♥ В избранном':'♡ В избранное'}</button></div>
 <section class="hero"><img src="altai/${i}.jpg" alt="${name}"><div><small>${type.toUpperCase()}</small><h1>${name}</h1></div></section>
 <article><div class="actions"><button ${i===0?'disabled':''} onclick="location.hash='p${i-1}'">← Назад</button>
 <button class="primary" onclick="${i===8?'overview(true)':"location.hash='p"+(i+1)+"'"}">${i===8?'К началу':places[i+1][0]} →</button></div>
 <p>${story}</p><aside>${tip}</aside><p><a target="_blank" rel="noopener" href="${map}">Открыть на карте ↗</a></p></article>`;
}
el('query').oninput=cards;
el('cards').onclick=e=>{if(e.target.closest('a'))returnY=scrollY};
window.onhashchange=()=>{render();scrollTo(0,location.hash?0:returnY)};
el('credits').innerHTML=photos.map(([author,url,license],i)=>{
 const link=license==='pd'?'publicdomain/mark/1.0':license==='zero'?'publicdomain/zero/1.0':'licenses/'+license;
 return `<p><a href="${url}">${places[i][0]}</a> · ${author} <a href="https://creativecommons.org/${link}/">${license==='pd'?'Public domain':license==='zero'?'CC0':'CC '+license.toUpperCase()}</a></p>`;
}).join('');
render();
// Restore the browser shortcuts after activating a toolbar button.
document.addEventListener('click',event=>{
 if(event.target.matches('button'))event.target.blur();
});
