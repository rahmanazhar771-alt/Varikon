let currentExtracted = [];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

registerServiceWorker();
updateSavedLotsCount();
bindEvents();

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js')
                .then(() => console.log('Service Worker Berjaya!'))
                .catch(err => console.log('Gagal:', err));
        });
    }
}

function bindEvents() {
    document.getElementById('pdfInput').addEventListener('change', loadPDFFile);
    document.getElementById('btnExtract').addEventListener('click', extractText);
    document.getElementById('btnReset').addEventListener('click', () => clearWorkspace(true));
    document.getElementById('btnSaveLot').addEventListener('click', saveToLot);
    document.getElementById('btnPdf').addEventListener('click', exportPDF);
    document.getElementById('btnWa').addEventListener('click', shareWhatsApp);
}

function updateSavedLotsCount() {
    const lots = JSON.parse(localStorage.getItem('containerLots')) || [];
    document.getElementById('savedLotsCount').innerText = `Lot Tersimpan: ${lots.length}`;
}

function loadPDFFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function () {
        const typedarray = new Uint8Array(this.result);
        pdfjsLib.getDocument(typedarray).promise.then(async function (pdfDoc) {
            let fullText = '';
            for (let i = 1; i <= pdfDoc.numPages; i++) {
                const page = await pdfDoc.getPage(i);
                const textContent = await page.getTextContent();
                const pageText = textContent.items.map(item => item.str).join(' ');
                fullText += pageText + '\n';
            }
            document.getElementById('bulkInput').value = fullText;
            extractText();
        }).catch(err => {
            alert('Gagal membaca fail PDF. Pastikan ia bukan PDF bergambar.');
            console.error(err);
        });
    };
    reader.readAsArrayBuffer(file);
    event.target.value = '';
}

function extractText() {
    const rawText = document.getElementById('bulkInput').value;
    if (!rawText.trim()) {
        alert('Sila masukkan teks atau pilih fail PDF dahulu.');
        return;
    }

    const regex = /[A-Z]{4}\s?\d{7}/gi;
    const matches = rawText.match(regex);

    if (matches) {
        const uniqueSet = new Set(currentExtracted);
        let newCount = 0;
        matches.forEach(item => {
            const clean = item.replace(/\s+/g, '').toUpperCase();
            if (!uniqueSet.has(clean)) {
                uniqueSet.add(clean);
                currentExtracted.push(clean);
                newCount++;
            }
        });
        document.getElementById('bulkInput').value = '';
        renderPreview();
        alert(`Berjaya tapis ${newCount} nombor kontena!`);
    } else {
        alert('Tiada nombor kontena format standard (4 huruf + 7 nombor) dijumpai.');
    }
}

function saveToLot() {
    if (currentExtracted.length === 0) {
        alert('Tiada nombor kontena untuk disimpan. Sila tapis teks/PDF dahulu.');
        return;
    }

    const lotName = document.getElementById('lotNameInput').value.trim();
    if (!lotName) {
        alert('Sila masukkan Nama Lot dahulu (cth: Lot NBCT Pagi).');
        document.getElementById('lotNameInput').focus();
        return;
    }

    let lots = JSON.parse(localStorage.getItem('containerLots')) || [];
    const existingLotIndex = lots.findIndex(l => l.name.toLowerCase() === lotName.toLowerCase());

    if (existingLotIndex !== -1) {
        const existingNumbers = new Set(lots[existingLotIndex].containers.map(c => c.number));
        let added = 0;
        currentExtracted.forEach(num => {
            if (!existingNumbers.has(num)) {
                lots[existingLotIndex].containers.push({ number: num, checked: false });
                added++;
            }
        });
        alert(`Berjaya tambah ${added} nombor baru ke dalam "${lots[existingLotIndex].name}"!`);
    } else {
        const newLot = {
            id: 'lot_' + Date.now(),
            name: lotName,
            createdAt: new Date().toLocaleString('ms-MY'),
            containers: currentExtracted.map(num => ({ number: num, checked: false }))
        };
        lots.unshift(newLot);
        alert(`Berjaya cipta "${lotName}" dengan ${currentExtracted.length} nombor kontena!`);
    }

    localStorage.setItem('containerLots', JSON.stringify(lots));
    updateSavedLotsCount();
    clearWorkspace(false);
}

function clearWorkspace(ask = true) {
    if (ask && !confirm('Kosongkan senarai tapisan semasa? (Lot yang sudah disimpan tidak akan terpadam)')) return;
    currentExtracted = [];
    document.getElementById('bulkInput').value = '';
    document.getElementById('lotNameInput').value = '';
    renderPreview();
}

function renderPreview() {
    const listEl = document.getElementById('previewList');
    document.getElementById('extractCount').innerText = `Hasil Tapisan Semasa: ${currentExtracted.length} kontena`;
    listEl.innerHTML = '';

    if (currentExtracted.length === 0) {
        listEl.innerHTML = '<li class="empty-msg">Belum ada nombor ditapis. Pilih PDF atau paste teks di atas.</li>';
        return;
    }

    currentExtracted.forEach((item, index) => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${index + 1}. <strong>${item}</strong></span>`;
        listEl.appendChild(li);
    });
}

function exportPDF() {
    if (currentExtracted.length === 0) {
        alert('Tiada data untuk dieksport ke PDF.');
        return;
    }

    const lotName = document.getElementById('lotNameInput').value.trim() || 'SENARAI NOMBOR KONTENA';
    document.getElementById('pdfTitle').innerText = lotName.toUpperCase();

    const tbody = document.getElementById('pdfTableBody');
    tbody.innerHTML = '';
    currentExtracted.forEach((item, index) => {
        tbody.innerHTML += `
            <tr class="pdf-row">
                <td class="pdf-td-no">${index + 1}</td>
                <td class="pdf-td-num">${item}</td>
            </tr>`;
    });

    const now = new Date();
    document.getElementById('pdfDate').innerText = `Tarikh/Masa: ${now.toLocaleDateString()} ${now.toLocaleTimeString()} | Jumlah: ${currentExtracted.length} Kontena`;

    const element = document.getElementById('pdfContent');
    element.style.display = 'block';

    const opt = {
        margin: 10,
        filename: `${lotName.replace(/\s+/g, '_')}_${now.toISOString().slice(0, 10)}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().from(element).set(opt).save().then(() => {
        element.style.display = 'none';
    });
}

function shareWhatsApp() {
    if (currentExtracted.length === 0) {
        alert('Tiada data untuk dikongsi.');
        return;
    }
    const lotName = document.getElementById('lotNameInput').value.trim() || 'SENARAI KONTENA';
    let text = `📦 *${lotName.toUpperCase()}* (${currentExtracted.length} unit)\n`;
    text += `----------------------------------\n`;
    currentExtracted.forEach((item, index) => {
        text += `${index + 1}. ${item}\n`;
    });
    text += `----------------------------------\n`;
    text += `Created by Rahman Azhar`;

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
}
