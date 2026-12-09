const tg = window.Telegram?.WebApp;
let items = [];
let filteredItems = [];
let selectedItemIndex = null; 
let currentCategory = 'all';

const $ = (id) => document.getElementById(id);

async function loadData() {
  const list = $('list');
  list.innerHTML = '<div style="text-align:center; color:#fff; padding:20px;">Загрузка...</div>';

  try {
    const url = `https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/gviz/tq?tqx=out:json&sheet=${CONFIG.SHEET_NAME}&t=${Date.now()}&r=${Math.random()}`;
    const res = await fetch(url, { cache: 'no-store' });
    const text = await res.text();
    const json = JSON.parse(text.match(/setResponse\(([\s\S]*)\)/)[1]);
    
    const rows = json.table.rows;

    // 1. Ищем строку, где ты написал свои буквы (ищем по 't' и 'n')
    let headerRowIndex = -1;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !row.c) continue;
      
      const hasN = row.c.some(cell => String(cell?.v ?? '').toLowerCase().trim() === 'n');
      const hasT = row.c.some(cell => String(cell?.v ?? '').toLowerCase().trim() === 't');
      
      if (hasN && hasT) {
        headerRowIndex = i;
        break;
      }
    }

    // Если нашли твою строку с буквами, запоминаем, где какая колонка
    let colMap = { t: 0, n: 1, d: 2, p: 3, c: 4, g: 5, un: 6 }; // на случай, если не найдем
    
    if (headerRowIndex !== -1) {
      colMap = {};
      rows[headerRowIndex].c.forEach((cell, index) => {
        const val = String(cell?.v ?? '').toLowerCase().trim();
        if (['t', 'n', 'd', 'p', 'c', 'g', 'un'].includes(val)) {
          colMap[val] = index;
        }
      });
    }

    // 2. Берем данные только из строк, которые НИЖЕ твоей строки с буквами
    const dataRows = headerRowIndex !== -1 ? rows.slice(headerRowIndex + 1) : rows.slice(1);

    items = dataRows.map((r) => {
      const rawDate = r.c?.[colMap.t]?.f || r.c?.[colMap.t]?.v; 
      const n = String(r.c?.[colMap.n]?.v ?? '').trim(); 
      
      // Если названия нет или там мусор — пропускаем строку
      if (!n || n === 'undefined' || n === 'Название товара' || n.toLowerCase() === 'n') return null;

      const d = String(r.c?.[colMap.d]?.v ?? '').trim();
      const rawP = r.c?.[colMap.p]?.v;
      const c = Number(r.c?.[colMap.c]?.v ?? 0);
      const s = Number(r.c?.[colMap.g]?.v ?? 0);
      
      let rawUn = String(r.c?.[colMap.un]?.v ?? '').trim();
      const un = rawUn.replace(/[@\s"']/g, ''); // очищаем от @ и пробелов
      
      const p = (rawP !== undefined && rawP !== null && rawP !== '') ? Number(rawP) : null;

      // 3. Делаем время в формате ЧЧ:ММ
      let timeText = '';
      if (rawDate) {
        try {
          const dObj = new Date(rawDate);
          if (!isNaN(dObj.getTime())) {
            timeText = dObj.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
          }
        } catch(e) {}
      }

      return { n, d, p, c, s, un, timeText };
    }).filter(item => item !== null);

    if (items.length === 0) {
      showEmptyState();
      return;
    }

    const formattedItems = items.map((item, index) => {
      const descText = (item.d === '0' || item.d === '') ? 'Описание отсутствует' : item.d;
      const priceText = (item.p === null || item.p === 0) ? 'Цена не указана' : new Intl.NumberFormat('ru-RU').format(item.p) + ' ₽';
      
      let catName = 'Другое';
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

      return { id: index, ...item, descText, priceText, catName, catClass, stateText, stateClass, stateCardClass };
    });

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
        ${item.timeText ? `<div style="font-size:10px; color:#a0b0a0; margin-top:2px;">${item.timeText}</div>` : ''}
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

document.getElementById('publishBtn').onclick = () => {
  const formUrl = 'https://forms.gle/SXBXq8CLQkbe2BHbJA'; // Твоя ссылка
  if (tg) tg.openLink(formUrl); 
  else window.open(formUrl, '_blank');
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
