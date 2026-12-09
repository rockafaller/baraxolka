const tg = window.Telegram?.WebApp;
let items = [];
let filteredItems = [];
let selectedItemIndex = null; 
let currentCategory = 'all';

const $ = (id) => document.getElementById(id);

// Загрузка данных
async function loadData() {
  const list = $('list');
  list.innerHTML = '<div style="text-align:center; color:#888; padding:20px;">Загрузка...</div>';

  try {
    const url = `https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/gviz/tq?tqx=out:json&sheet=${CONFIG.SHEET_NAME}&t=${Date.now()}`;
    const res = await fetch(url);
    const text = await res.text();
    const json = JSON.parse(text.match(/setResponse\(([\s\S]*)\)/)[1]);
    const rows = json.table.rows;

    items = rows.map((r) => {
      const i = Number(r.c?.[0]?.v ?? 0);
      const n = String(r.c?.[1]?.v ?? '');
      const d = String(r.c?.[2]?.v ?? '0');
      const p = Number(r.c?.[3]?.v ?? 0);
      const c = Number(r.c?.[4]?.v ?? 0);
      const un = String(r.c?.[5]?.v ?? '').replace('@', '');
      const a = Number(r.c?.[6]?.v ?? 0);
      const s = Number(r.c?.[7]?.v ?? 0);

      const descText = (d === '0' || d === '') ? 'Описание отсутствует' : d;
      const priceText = (p === 0) ? 'Цена не указана' : new Intl.NumberFormat('ru-RU').format(p) + ' ₽';
      
      let catName = '';
      let catClass = '';
      if (c === 1) { catName = 'Подик'; catClass = 'badge-pod'; }
      else if (c === 2) { catName = 'Одноразка'; catClass = 'badge-dispo'; }
      else if (c === 3) { catName = 'Жижа'; catClass = 'badge-liquid'; }

      let stateText = '';
      let stateClass = '';
      let stateCardClass = '';
      if (s === 1) { stateText = 'FN'; stateClass = 'state-fn'; stateCardClass = 'state-fn-card'; }
      else if (s === 2) { stateText = 'MW'; stateClass = 'state-mw'; stateCardClass = 'state-mw-card'; }
      else if (s === 3) { stateText = 'FT'; stateClass = 'state-ft'; stateCardClass = 'state-ft-card'; }
      else if (s === 4) { stateText = 'WW'; stateClass = 'state-ww'; stateCardClass = 'state-ww-card'; }
      else if (s === 5) { stateText = 'BS'; stateClass = 'state-bs'; stateCardClass = 'state-bs-card'; }

      return { id: i, n, descText, priceText, catName, catClass, un, isAd: a === 1, stateText, stateClass, stateCardClass, category: c };
    }).filter(item => item.n !== '');

    filterData();
  } catch (e) {
    console.error(e);
    list.innerHTML = '<div style="text-align:center; color:#ff3b30; padding:20px;">Ошибка загрузки</div>';
  }
}

// Фильтрация
function filterData() {
  if (currentCategory === 'all') {
    filteredItems = items;
  } else {
    filteredItems = items.filter(item => item.category === Number(currentCategory));
  }
  selectedItemIndex = null;
  renderItems();
}

// Отрисовка
function renderItems() {
  const list = $('list');
  if (!filteredItems.length) {
    list.innerHTML = '<div style="text-align:center; color:#888; padding:20px;">Объявлений нет</div>';
    return;
  }

  list.innerHTML = filteredItems.map((item, index) => {
    const selectedClass = (selectedItemIndex === index) ? ' selected' : '';
    
    return `
    <div class="card ${item.stateCardClass}${selectedClass}" onclick="handleCardClick(${index})">
      ${item.isAd ? '<div class="ad-badge">Реклама</div>' : ''}
      <div class="card-left">
        <div class="title-row">
          <div class="card-title">${item.n}</div>
          ${item.catName ? `<span class="badge ${item.catClass}">${item.catName}</span>` : ''}
          ${item.stateText ? `<span class="state-badge ${item.stateClass}">${item.stateText}</span>` : ''}
        </div>
        <div class="card-desc ${item.descText === 'Описание отсутствует' ? 'empty' : ''}">${item.descText}</div>
      </div>
      <div class="card-right">
        <div class="price ${item.priceText === 'Цена не указана' ? 'empty' : ''}">${item.priceText}</div>
        <div class="seller">@${item.un}</div>
      </div>
    </div>
  `}).join('');
}

// Клик по карточке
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

// Переход к продавцу
function openSeller(username) {
  if (!username) return;
  const url = `https://t.me/${username}`;
  if (tg) tg.openTelegramLink(url);
  else window.open(url, '_blank');
}

// Инициализация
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

// Логика фильтра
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

// Логика FAQ
const faqModal = document.getElementById('faqModal');
document.getElementById('faqBtn').onclick = () => faqModal.classList.add('open');
document.getElementById('faqClose').onclick = () => faqModal.classList.remove('open');
faqModal.onclick = (e) => {
  if (e.target === faqModal) faqModal.classList.remove('open');
};