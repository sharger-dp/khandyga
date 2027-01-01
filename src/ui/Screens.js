const icon = (d, fill = 'none') =>
  '<svg width="21" height="21" viewBox="0 0 24 24" fill="' +
  fill +
  '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>'
const start = icon('M6 4L20 12 6 20Z', 'currentColor'),
  resume = icon('M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2')
const sound = icon('M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M11 4h4v4h-4zM6 10h4v4H6zM14 16h4v4h-4z')
const keys = icon('M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8')
const arrow = icon('M3 12h17M14 6l6 6-6 6')
const logo =
  '<svg width="56" height="39" viewBox="0 0 60 40" fill="none"><circle cx="40" cy="12" r="10" fill="#ffbf51"/><path d="M1 34 22 5l9 13 5-6 21 22H30L21 21l-8 13Z" stroke="#fff" stroke-width="3" fill="#14202d"/><path d="M30 19 40 33" stroke="#fff" stroke-width="3"/></svg>'
const link =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'
const controls = [
  ['W A S D', 'Движение и вождение'],
  ['Shift', 'Бег'],
  ['Пробел', 'Прыжок или ручной тормоз'],
  ['E', 'Сесть, поговорить, разгрузить'],
  ['F', 'Выйти из машины'],
  ['C', 'Сменить камеру'],
  ['Мышь + ЛКМ', 'Осмотреться'],
  ['← →', 'Поворот камеры пешком'],
  ['M', 'Карта маршрута'],
  ['F3', 'Map Debug'],
  ['Esc', 'Меню и пауза'],
]
export const times = ['Утро', 'День', 'Вечер', 'Ночь'],
  weather = ['Ясно', 'Облачно', 'Снегопад']
const select = (key, label, list) =>
  '<label>' +
  label +
  '<select id="' +
  key +
  '">' +
  list.map((s, i) => '<option value="' + i + '">' + s + '</option>').join('') +
  '</select></label>'
export function screens() {
  document.querySelector('#game').innerHTML = `
 <section id="lobby">
  <header>${logo}<div>РЕСПУБЛИКА САХА<small>ЯКУТИЯ  /  РОССИЯ</small></div></header>
  <div id="home">
   <div class="brand"><h1>ХАНДЫГА</h1><div class="subtitle"><i></i>ЗИМНИЙ РЕЙС<i></i></div></div>
   <nav>
    <button id="new">${start}Новая игра${arrow}</button>
    <button id="continue">${resume}Продолжить${arrow}</button>
    <button id="settings">${sound}Настройки${arrow}</button>
    <button id="controls">${keys}Управление${arrow}</button>
   </nav>
  </div>
  <div id="panel" hidden><div id="prefs"><h2>Настройки</h2>
   ${select('time', 'Время суток', times)}${select('weather', 'Погода', weather)}
   ${select('quality', 'Графика', ['Быстрая', 'Средняя', 'Высокая'])}
   <label>Громкость<input id="volume" type="range" min="0" max="100"></label>
   <label>Счётчик FPS<input id="stats" type="checkbox"></label></div>
   <div id="controlList"><h2>Управление</h2>${controls.map(([k, t]) => '<label>' + t + '<kbd>' + k + '</kbd></label>').join('')}</div>
   <div id="confirm"><h2>Новая игра</h2><p>Текущий рейс и его сохранение будут заменены.</p><button id="replace" class="on">Начать заново</button></div>
   <button id="back">←　Назад</button>
  </div>
  <footer><span>${link}　·　Copernicus DEM</span><strong>62°38′52″ N　135°34′30″ E</strong></footer>
 </section>
 <section id="hud" hidden>
  <div id="mission" class="glass"><div class="kicker"><b id="num"></b><span id="metres"></span></div><h3 id="job"></h3><div id="goal"></div></div>
  <div id="vitals" class="glass"><div id="money"></div><div class="health">✚ <div><i id="bar"></i></div><b id="hp"></b></div></div>
  <div id="radar"><canvas id="mini" width="360" height="360"></canvas><b>С</b><span id="street"></span></div>
  <div id="speed" class="glass"><small id="model"></small><b id="km"></b> км/ч</div>
  <div id="hint"></div><div id="tips"></div><div id="toast" hidden></div>
  <div id="marker"><div></div><span></span></div>
  <div id="fps"></div>
 </section>
 <section id="atlas" hidden>
  <div class="toolbar"><h3>Хандыга</h3><button id="center">Общий вид</button><button id="debug">Map Debug　F3</button><button id="closeMap">Закрыть　M</button></div>
  <canvas id="chart"></canvas>
  <div id="legend" hidden class="glass"><strong>Сравнение геометрии</strong>
   <label style="color:#63def9"><input type="checkbox" checked id="srcRoad">Оси дорог OSM</label>
   <label style="color:#ffc353"><input type="checkbox" checked id="simRoad">Оси и края в игре</label>
   <label style="color:#f3afd9"><input type="checkbox" checked id="srcB">Здания OSM</label>
   <label style="color:#77efa2"><input type="checkbox" checked id="simB">Стены в игре</label>
   <pre id="measure"></pre>
  </div>
  <footer><span>Колесо　Масштаб　　 ЛКМ　Перемещение　　 <b>◆　Цель</b></span>${link}</footer>
 </section>`
}
