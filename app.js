const tg = window.Telegram?.WebApp;
let items = [];
let filteredItems = [];
let selectedItemIndex = null; 
let currentCategory = 'all';

const $ = (id) => document.getElementById(id);

async function loadData() {
  const list = $('list');
  list.innerHTML = '<div style="text-align:center; color:#fff; text-shadow: 0 1px 3px rgba(0,0,0,0.8); padding:20px;">Загрузка...</div>';

  try {
    const url = `https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/gviz/tq?tqx=out:json&sheet=${CONFIG.SHEET_NAME}&t=${Date.now()}`;
    const res = await fetch(url);
    const text = await res.text();
    const json = JSON.parse(text.match(/setResponse\(([\s\S]*)\)/)[1]);
    const rows = json.table.rows;

    // Пропускаем первую строку (шапку), если в ней написаны буквы 'n', 'd' и т.д.
    items = rows.map((r) => {
      const i = Number(r.c?.[0]?.v ?? 0);
      const n = String(r.c?.[1]?.v ?? '').trim(); // Название
      const d = String(r.c?.[2]?.v ?? '0').trim(); // Описание
      const p = Number(r.c?.[3]?.v ?? 0); // Цена
      const c = Number(r.c?.[4]?.v ?? 0); // Категория
      const un = String(r.c?.[5]?.v ?? '').replace('@', '').trim(); // Юзер
      const a = Number(r.c?.[6]?.v ?? 0); // Реклама
      const s = Number(r.c?.[7]?.v ?? 0); // Состояние

      return { id: i, n, d, p, c, un, a, s };
    })
    // ЖЕСТКИЙ ФИЛЬТР: Выкидываем строку, если название пустое ИЛИ название это буква 'n' (шапка)
    // А также выкидываем, если цена - это не число (NaN)
    .filter(item => item.n !== '' && item.n.toLowerCase() !== 'n' && !isNaN(item.p) && item.n !== 'undefined');

    // Если после фильтрации ничего не осталось, значит таблица пустая
    if (items.length === 0) {
      showEmptyState();
      return;
    }

    // Форматируем данные для отрисовки
    const formattedItems = items.map(item => {
      const descText = (item.d === '0' || item.d === '') ? 'Описание отсутствует' : item.d;
      const priceText = (item.p === 0) ? 'Цена не указана' : new Intl.NumberFormat('ru-RU').format(item.p) + ' ₽';
      
      let catName = '';
      let catClass = '';
      if (item.c === 1) { catName = 'Подик'; catClass = 'badge-pod'; }
      else if (item.c === 2) { catName = 'Одноразка'; catClass = 'badge-dispo'; }
      else if (item.c === 3) { catName = 'Жижа'; catClass = 'badge-liquid'; }

      let stateText = '';
      let stateClass = '';
      let stateCardClass = '';
      if (item.s === 1) { stateText = 'FN'; stateClass = 'state-fn'; stateCardClass = 'state-fn-card'; }
      else if (item.s === 2) { stateText = 'MW'; stateClass = 'state-mw'; stateCardClass = 'state-mw-card'; }
      else if (item.s === 3) { stateText = 'FT'; stateClass = 'state-ft'; stateCardClass = 'state-ft-card'; }
      else if (item.s === 4) { stateText = 'WW'; stateClass = 'state-ww'; stateCardClass = 'state-ww-card'; }
      else if (item.s === 5) { stateText = 'BS'; stateClass = 'state-bs'; stateCardClass = 'state-bs-card'; }

      return { ...item, descText, priceText, catName, catClass, stateText, stateClass, stateCardClass };
    });

    // Сохраняем отформатированные данные
    window.allItems = formattedItems; 
    filterData();

  } catch (e) {
    console.error(e);
    showEmptyState();
  }
}

function filterData() {
  if (!window.allItems) return;

  if (currentCategory === 'all') {
    filteredItems = window.allItems;
  } else {
    filteredItems = window.allItems.filter(item => item.c === Number(currentCategory));
  }
  selectedItemIndex = null;
  renderItems();
}

function showEmptyState() {
  const list = $('list');
  list.innerHTML = `
    <div class="empty-state">
      <img src="empty.gif" alt="Пусто" class="empty-gif" onerror="this.style.display='none'">
      <div class="empty-text">Пока что ничего нет,<br>возвращайся завтра</div>
    </div>
  `;
}

function renderItems() {
  const list = $('list');
  
  if (!filteredItems || !filteredItems.length) {
    showEmptyState();
    return;
  }

  list.innerHTML = filteredItems.map((item, index) => {
    const selectedClass = (selectedItemIndex === index) ? ' selected' : '';
    
    return `
    <div class="card glass-panel ${item.stateCardClass}${selectedClass}" onclick="handleCardClick(${index})">
      ${item.a === 1 ? '<div class="ad-badge">Реклама</div>' : ''}
      <div class="card-left glass-content">
        <div class="title-row">
          <div class="card-title">${item.n}</div>
          ${item.catName ? `<span class="badge ${item.catClass}">${item.catName}</span>` : ''}
          ${item.stateText ? `<span class="state-badge ${item.stateClass}">${item.stateText}</span>` : ''}
        </div>
        <div class="card-desc ${item.descText === 'Описание отсутствует' ? 'empty' : ''}">${item.descText}</div>
      </div>
      <div class="card-right glass-content">
        <div class="price ${item.priceText === 'Цена не указана' ? 'empty' : ''}">${item.priceText}</div>
        <div class="seller">@${item.un}</div>
      </div>
    </div>
  `}).join('');
}

function handleCardClick(index) {
  if (selectedItemIndex === index) {
    openSeller(filteredItems[index].un);
    selectedItemIndex = null;
    renderItems();
  } else {
    selectedItemIndex = index;
    renderItems();
  }
}

function openSeller(username) {
  if (!username) return;
  const url = `https://t.me/${username}`;
  if (tg) tg.openTelegramLink(url);
  else window.open(url, '_blank');
}

tg?.ready();
tg?.expand();

document.getElementById('ageYes').onclick = () => {
  document.getElementById('ageGate').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  loadData();
};

document.getElementById('ageNo').onclick = () => {
  document.getElementById('ageGate').style.display = 'none';
  document.getElementById('ageBlocked').style.display = 'flex';
};

const filterBtnMain = document.getElementById('filterBtnMain');
const filterDropdown = document.getElementById('filterDropdown');
const currentFilterName = document.getElementById('currentFilterName');

filterBtnMain.onclick = (e) => {
  e.stopPropagation();
  filterDropdown.classList.toggle('open');
};

document.addEventListener('click', (e) => {
  if (!filterBtnMain.contains(e.target) && !filterDropdown.contains(e.target)) {
    filterDropdown.classList.remove('open');
  }
});

document.querySelectorAll('.filter-option').forEach(btn => {
  btn.onclick = () => {
    currentCategory = btn.dataset.cat;
    currentFilterName.textContent = btn.textContent;
    
    document.querySelectorAll('.filter-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    filterDropdown.classList.remove('open');
    filterData();
  };
});

const faqModal = document.getElementById('faqModal');
document.getElementById('faqBtn').onclick = () => faqModal.classList.add('open');
document.getElementById('faqClose').onclick = () => faqModal.classList.remove('open');
faqModal.onclick = (e) => {
  if (e.target === faqModal) faqModal.classList.remove('open');
};