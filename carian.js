let lots = JSON.parse(localStorage.getItem('containerLots')) || [];
let activeLotId = null;

registerServiceWorker();
bindStaticEvents();
renderLots();

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js')
                .then(() => console.log('Service Worker Berjaya!'))
                .catch(err => console.log('Gagal:', err));
        });
    }
}

function bindStaticEvents() {
    document.getElementById('btnBackToLots').addEventListener('click', backToLots);
    document.getElementById('searchInput').addEventListener('input', renderContainers);
    document.getElementById('btnClearSearch').addEventListener('click', clearSearch);

    // Event delegation untuk senarai lot
    document.getElementById('lotsContainer').addEventListener('click', event => {
        const target = event.target.closest('[data-action]');
        if (!target) return;

        const action = target.dataset.action;
        const lotId = target.dataset.lotId;

        if (action === 'open') openLot(lotId);
        if (action === 'edit') editLotName(lotId);
        if (action === 'delete') deleteLot(lotId);
    });

    // Event delegation untuk senarai kontena
    document.getElementById('containerList').addEventListener('click', event => {
        const target = event.target.closest('[data-action]');
        if (!target) return;

        const action = target.dataset.action;
        const number = target.dataset.number;

        if (action === 'toggle') toggleCheck(number);
        if (action === 'copy') copyNumber(number, target);
    });
}

function saveLots() {
    localStorage.setItem('containerLots', JSON.stringify(lots));
}

function renderLots() {
    lots = JSON.parse(localStorage.getItem('containerLots')) || [];
    const container = document.getElementById('lotsContainer');
    container.innerHTML = '';

    if (lots.length === 0) {
        container.innerHTML = `
            <div class="empty-msg">
                Tiada Lot dijumpai.<br><br>
                Sila buka <strong>App 1</strong>, ekstrak nombor kontena dan tekan "Simpan ke Memori Lot" dahulu.
            </div>`;
        return;
    }

    lots.forEach(lot => {
        const total = lot.containers.length;
        const checkedCount = lot.containers.filter(c => c.checked).length;

        const card = document.createElement('div');
        card.className = 'lot-card';
        card.innerHTML = `
            <div class="lot-info" data-action="open" data-lot-id="${lot.id}">
                <div class="lot-title">📁 ${lot.name}</div>
                <div class="lot-meta">${total} kontena | <span class="lot-meta-done">${checkedCount} selesai</span></div>
            </div>
            <div class="lot-actions">
                <button type="button" class="btn-edit" data-action="edit" data-lot-id="${lot.id}">Edit</button>
                <button type="button" class="btn-del" data-action="delete" data-lot-id="${lot.id}">Padam</button>
            </div>
        `;
        container.appendChild(card);
    });
}

function openLot(lotId) {
    activeLotId = lotId;
    const lot = lots.find(l => l.id === lotId);
    if (!lot) return;

    document.getElementById('navToApp1').classList.add('hidden');
    document.getElementById('lotsView').classList.add('hidden');
    document.getElementById('detailView').classList.remove('hidden');
    document.getElementById('activeLotTitle').innerText = `📁 ${lot.name}`;

    const searchInput = document.getElementById('searchInput');
    searchInput.value = '';
    renderContainers();
    searchInput.focus();
}

function backToLots() {
    activeLotId = null;
    document.getElementById('detailView').classList.add('hidden');
    document.getElementById('lotsView').classList.remove('hidden');
    document.getElementById('navToApp1').classList.remove('hidden');
    renderLots();
}

function editLotName(lotId) {
    const lot = lots.find(l => l.id === lotId);
    if (!lot) return;

    const newName = prompt('Masukkan nama baru untuk lot ini:', lot.name);
    if (newName && newName.trim() !== '') {
        lot.name = newName.trim();
        saveLots();
        renderLots();
    }
}

function deleteLot(lotId) {
    const lot = lots.find(l => l.id === lotId);
    if (!lot) return;

    if (confirm(`Betul nak padam "${lot.name}"?`)) {
        lots = lots.filter(l => l.id !== lotId);
        saveLots();
        renderLots();
    }
}

function clearSearch() {
    const input = document.getElementById('searchInput');
    input.value = '';
    input.focus();
    renderContainers();
}

function toggleCheck(number) {
    const lot = lots.find(l => l.id === activeLotId);
    if (!lot) return;

    const item = lot.containers.find(c => c.number === number);
    if (item) {
        item.checked = !item.checked;
        saveLots();
        renderContainers();
    }
}

function copyNumber(number, btnEl) {
    navigator.clipboard.writeText(number).then(() => {
        const origText = btnEl.innerText;
        btnEl.innerText = 'Disalin!';
        btnEl.classList.add('copied');
        setTimeout(() => {
            btnEl.innerText = origText;
            btnEl.classList.remove('copied');
        }, 900);
    });
}

function renderContainers() {
    const lot = lots.find(l => l.id === activeLotId);
    if (!lot) return;

    const query = document.getElementById('searchInput').value.trim().toUpperCase();
    const listEl = document.getElementById('containerList');
    listEl.innerHTML = '';

    const total = lot.containers.length;
    const checkedTotal = lot.containers.filter(c => c.checked).length;

    document.getElementById('lotStats').innerText = `Jumlah: ${total}`;
    document.getElementById('checkedStats').innerText = `Selesai: ${checkedTotal} / ${total}`;

    const filtered = query
        ? lot.containers.filter(c => c.number.includes(query))
        : lot.containers;

    if (filtered.length === 0) {
        listEl.innerHTML = '<li class="empty-msg">Tiada nombor kontena yang padan.</li>';
        return;
    }

    const displayLimit = filtered.slice(0, 100);

    displayLimit.forEach(item => {
        const li = document.createElement('li');
        li.className = `container-item ${item.checked ? 'checked' : ''}`;

        let displayNum = item.number;
        if (query) {
            const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(`(${escapedQuery})`, 'gi');
            displayNum = item.number.replace(regex, '<span class="highlight">$1</span>');
        }

        li.innerHTML = `
            <div class="container-number" data-action="toggle" data-number="${item.number}">${displayNum}</div>
            <div class="item-actions">
                <button type="button" class="btn-copy" data-action="copy" data-number="${item.number}">Copy</button>
                <button type="button" class="btn-check" data-action="toggle" data-number="${item.number}">${item.checked ? '✓' : 'Check'}</button>
            </div>
        `;
        listEl.appendChild(li);
    });

    if (filtered.length > 100) {
        const infoLi = document.createElement('li');
        infoLi.className = 'empty-msg';
        infoLi.innerText = `...dan ${filtered.length - 100} lagi. Taip nombor di kotak carian untuk tapis.`;
        listEl.appendChild(infoLi);
    }
}
