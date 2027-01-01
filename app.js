let appState = loadState();
let cashflowChartInstance = null;
let categoryChartInstance = null;
let expandedCardId = null;
let editingTxId = null;
let editingCardId = null;

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (!parsed.budgets) parsed.budgets = {};
            return parsed;
        }
    } catch (e) { console.error(e); }
    return JSON.parse(JSON.stringify(EMPTY_STATE));
}

function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) { console.error(e); }
}

function formatRupiah(amount, forceShow = false) {
    if (appState.privacyMode && !forceShow) return 'Rp •••••••';
    return 'Rp ' + Number(amount || 0).toLocaleString('id-ID');
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    document.getElementById('toastMsg').textContent = msg;
    toast.classList.remove('opacity-0', 'pointer-events-none');
    toast.classList.add('opacity-100');
    setTimeout(() => {
        toast.classList.add('opacity-0', 'pointer-events-none');
        toast.classList.remove('opacity-100');
    }, 2200);
}

function detectBrand(text) {
    if (!text) return null;
    const lower = text.toLowerCase();
    for (const brand of BRAND_MATCHERS) {
        if (brand.keys.some(k => lower.includes(k))) return brand;
    }
    return null;
}

function renderBrandBadgeHtml(brand, size = 'w-10 h-10') {
    const inner = brand.svg
        ? brand.svg
        : `<span class="font-extrabold tracking-tight leading-none ${brand.text.length > 3 ? 'text-[9px]' : 'text-[11px]'}">${brand.text}</span>`;
    return `<div class="${size} rounded-xl flex items-center justify-center shrink-0 shadow-md border border-white/15" style="background:${brand.bg}; color:${brand.fg};">${inner}</div>`;
}

function getCardLogoHtml(card) {
    const n = (card.name || '').toLowerCase();

    // Logo Bank / E-Wallet dari config.js
    const brand = detectBrand(card.name);
    if (brand) {
        return renderBrandBadgeHtml(brand, 'w-10 h-10');
    }

    // Logo Tunai / Cash (Rp / IDR)
    if (n.includes('tunai') || n.includes('cash') || n.includes('dompet')) {
        return `<div class="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 shadow-md">
            <span class="font-extrabold text-sm tracking-tight text-white">Rp</span>
        </div>`;
    }

    // Logo Badminton (Raket & Kok)
    if (n.includes('badminton') || n.includes('bultang')) {
        return `<div class="w-10 h-10 rounded-xl bg-limeBright/20 backdrop-blur-md border border-limeBright/40 flex items-center justify-center shrink-0 shadow-md text-limeBright">
            <svg viewBox="0 0 24 24" class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <ellipse cx="9" cy="8" rx="4.5" ry="5.5" transform="rotate(-35 9 8)"/>
                <path d="M12.2 12.6L16.5 19"/>
                <path d="M18.5 7.5l2.5-2.5"/>
                <path d="M17.5 6.5l3 1.5-2 2-1-3.5z" fill="currentColor" stroke="none"/>
            </svg>
        </div>`;
    }

    // Default chip polos untuk kartu lainnya
    return `<div class="w-8 h-6 rounded-md bg-amber-200/30 border border-amber-100/40"></div>`;
}

function handleBrandPreview(val) {
    const brand = detectBrand(val);
    const box = document.getElementById('brandPreviewBox');
    const label = document.getElementById('detectedBrandLabel');
    if (brand) {
        box.innerHTML = brand.svg ? brand.svg : `<span class="font-extrabold tracking-tight leading-none ${brand.text.length > 3 ? 'text-[10px]' : 'text-xs'}">${brand.text}</span>`;
        box.style.background = brand.bg;
        box.style.color = brand.fg;
        box.style.borderColor = 'rgba(255,255,255,0.35)';
        label.textContent = `✓ ${brand.name}`;
        label.style.background = brand.bg;
        label.style.color = brand.fg;
        label.classList.remove('hidden');
    } else {
        box.innerHTML = `<i data-lucide="tag" class="w-5 h-5 text-gray-500"></i>`;
        box.style.background = 'rgba(255,255,255,0.05)';
        box.style.color = '';
        box.style.borderColor = 'rgba(255,255,255,0.15)';
        label.classList.add('hidden');
        lucide.createIcons();
    }
}

function populateCategoryOptions(type, selectedVal = '') {
    const select = document.getElementById('txCategory');
    const list = CATEGORIES[type] || CATEGORIES.expense;
    select.innerHTML = list.map(c => `<option value="${c}">${c}</option>`).join('');
    if (selectedVal && list.includes(selectedVal)) select.value = selectedVal;
}

function populateFilterOptions() {
    const filterEl = document.getElementById('txCategoryFilter');
    const currentCat = filterEl.value;
    const allCats = [...new Set([...CATEGORIES.expense, ...CATEGORIES.income, ...CATEGORIES.transfer])];
    filterEl.innerHTML = `<option value="all">Semua Kategori</option>` + allCats.map(c => `<option value="${c}">${c}</option>`).join('');
    if ([...filterEl.options].some(o => o.value === currentCat)) filterEl.value = currentCat;

    const monthEl = document.getElementById('reportMonthFilter');
    const currentMonth = monthEl.value;
    const months = [...new Set(appState.transactions.map(t => (t.date || '').slice(0, 7)).filter(Boolean))].sort().reverse();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    monthEl.innerHTML = `<option value="all">Semua Waktu</option>` + months.map(m => {
        const [y, mm] = m.split('-');
        return `<option value="${m}">${monthNames[parseInt(mm, 10) - 1]} ${y}</option>`;
    }).join('');
    if ([...monthEl.options].some(o => o.value === currentMonth)) monthEl.value = currentMonth;
}

function getFilteredReportTx() {
    const monthVal = document.getElementById('reportMonthFilter')?.value || 'all';
    if (monthVal === 'all') return appState.transactions;
    return appState.transactions.filter(t => (t.date || '').startsWith(monthVal));
}

function saveCustomApiKey() {
    const key = document.getElementById('customApiKeyInput').value.trim();
    if (key) { localStorage.setItem(API_KEY_STORAGE, key); showToast('API Key disimpan'); }
    else { localStorage.removeItem(API_KEY_STORAGE); showToast('API Key dihapus'); }
}

async function handleReceiptScan(event) {
    const file = event.target.files[0];
    if (!file) return;
    const statusEl = document.getElementById('scanStatusText');
    const btnLabel = document.getElementById('scanBtnLabel');
    statusEl.textContent = 'Membaca gambar dengan AI...';
    btnLabel.textContent = 'Proses...';

    try {
        const base64Data = await fileToBase64(file);
        const mimeType = file.type || 'image/jpeg';
        const apiKey = localStorage.getItem(API_KEY_STORAGE) || "";
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

        const prompt = `Analisis screenshot struk pembayaran atau bukti transfer ini. Ekstrak dalam JSON murni:
- amount: angka bulat nominal total pembayaran Rupiah (tanpa titik/koma/Rp).
- type: "income" jika uang masuk/transfer diterima, atau "expense" jika pembayaran/pembelian/uang keluar.
- title: nama merchant/platform singkat (contoh: "Shopee", "Indomaret", "PLN", "Bank Jago").
- note: detail singkat barang atau keperluan yang dibeli. Jika tidak tertulis, kosongkan "".
- category: pilih SATU yang paling cocok dari: "🍔 Makan & Minum", "🛒 Belanja & Marketplace", "⛽ Transport & Kendaraan", "⚡ Tagihan & Utilitas", "🏦 Pinjaman & Cicilan", "🎮 Hiburan & Langganan", "💊 Kesehatan & Pribadi", "🎓 Pendidikan & Kerja", "🤝 Keluarga & Sosial", "📦 Lainnya" (untuk expense) atau "💼 Gaji / Upah", "🛵 Sampingan / Ojol / Usaha", "💰 Bonus / Cashback", "🔄 Lainnya" (untuk income).
- date: tanggal transaksi format YYYY-MM-DD (jika tidak jelas, gunakan tanggal hari ini).`;

        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }, { inlineData: { mimeType, data: base64Data } }] }],
            generationConfig: { responseMimeType: "application/json" }
        };

        const response = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (!response.ok) throw new Error('API Error: ' + response.status);
        const result = await response.json();
        const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error('Respons AI kosong');
        const parsed = JSON.parse(text);

        if (parsed.type === 'income' || parsed.type === 'expense') {
            document.querySelector(`input[name="txType"][value="${parsed.type}"]`).checked = true;
            updateTxTypeUI(parsed.category);
        }
        if (parsed.amount) document.getElementById('txAmount').value = Math.round(parsed.amount);
        if (parsed.title) {
            document.getElementById('txTitle').value = parsed.title;
            handleBrandPreview(parsed.title);
        }
        if (parsed.note) document.getElementById('txNote').value = parsed.note;
        if (parsed.date && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)) document.getElementById('txDate').value = parsed.date;

        statusEl.textContent = '✓ Berhasil dibaca! Cek & Simpan.';
        showToast('Struk berhasil dibaca AI');
    } catch (err) {
        console.error('Gagal scan struk:', err);
        statusEl.textContent = 'Gagal baca. Cek API Key / isi manual.';
        showToast('Gagal membaca struk');
    } finally {
        btnLabel.textContent = 'Pilih';
        event.target.value = '';
    }
}

async function handleQuickTextParse() {
    const inputEl = document.getElementById('quickTextInput');
    const rawText = inputEl.value.trim();
    if (!rawText) return showToast('Tulis catatan dulu');
    const btn = document.getElementById('quickTextBtn');
    btn.textContent = '...';
    btn.disabled = true;

    try {
        const apiKey = localStorage.getItem(API_KEY_STORAGE) || "";
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
        const prompt = `Ubah catatan keuangan bahasa Indonesia berikut menjadi JSON murni: "${rawText}".
Properti:
- amount: angka bulat Rupiah (contoh "25rb" -> 25000).
- type: "income" atau "expense".
- title: nama merchant/tempat/barang singkat (JANGAN kosong, contoh "Warung Sate", "Shopee", "Pertamina").
- note: barang/keperluan yang dibeli.
- category: pilih SATU dari: "🍔 Makan & Minum", "🛒 Belanja & Marketplace", "⛽ Transport & Kendaraan", "⚡ Tagihan & Utilitas", "🏦 Pinjaman & Cicilan", "🎮 Hiburan & Langganan", "💊 Kesehatan & Pribadi", "🎓 Pendidikan & Kerja", "🤝 Keluarga & Sosial", "📦 Lainnya" (untuk expense) atau "💼 Gaji / Upah", "🛵 Sampingan / Ojol / Usaha", "💰 Bonus / Cashback", "🔄 Lainnya" (untuk income).`;

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: "application/json" }
            })
        });
        if (!response.ok) throw new Error('API Error');
        const result = await response.json();
        const parsed = JSON.parse(result?.candidates?.[0]?.content?.parts?.[0]?.text || '{}');

        if (parsed.type === 'income' || parsed.type === 'expense') {
            document.querySelector(`input[name="txType"][value="${parsed.type}"]`).checked = true;
            updateTxTypeUI(parsed.category);
        }
        if (parsed.amount) document.getElementById('txAmount').value = Math.round(parsed.amount);
        const fallbackTitle = parsed.title || parsed.note || rawText;
        document.getElementById('txTitle').value = fallbackTitle;
        handleBrandPreview(fallbackTitle);
        if (parsed.note) document.getElementById('txNote').value = parsed.note;
        inputEl.value = '';
        showToast('Teks diterjemahkan! Cek & Simpan');
    } catch (e) {
        showToast('Gagal proses teks AI. Cek API Key');
    } finally {
        btn.textContent = 'Isi';
        btn.disabled = false;
    }
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function renderAll() {
    document.getElementById('privacyIcon').setAttribute('data-lucide', appState.privacyMode ? 'eye-off' : 'eye');
    populateFilterOptions();
    renderNetWorth();
    renderCards();
    renderDebtTab();
    renderBudgetsUI();
    renderTransactionsUI();
    renderChart();
    lucide.createIcons();
}

function renderNetWorth() {
    const totalAssets = appState.cards.filter(c => c.type === 'bank').reduce((s, c) => s + Number(c.balance), 0);
    const totalDebt = appState.cards.filter(c => c.type === 'debt').reduce((s, c) => s + Number(c.balance), 0);
    document.getElementById('netWorthValue').textContent = formatRupiah(totalAssets - totalDebt);
    document.getElementById('totalAssetsValue').textContent = formatRupiah(totalAssets);
    document.getElementById('totalDebtValue').textContent = formatRupiah(totalDebt);
    document.getElementById('cardsCountBadge').textContent = appState.cards.length;
}

function renderCards() {
    const container = document.getElementById('cardsListContainer');
    const btnStacked = document.getElementById('btnViewStacked');
    const btnFull = document.getElementById('btnViewFull');
    if (appState.viewMode === 'stacked') {
        container.classList.add('stacked'); container.classList.remove('full');
        btnStacked.className = 'px-3 py-1 rounded-full text-xs font-bold transition-all bg-limeBright text-vaultBg shadow-sm';
        btnFull.className = 'px-3 py-1 rounded-full text-xs font-semibold transition-all text-gray-400 hover:text-white';
    } else {
        container.classList.remove('stacked'); container.classList.add('full');
        btnFull.className = 'px-3 py-1 rounded-full text-xs font-bold transition-all bg-limeBright text-vaultBg shadow-sm';
        btnStacked.className = 'px-3 py-1 rounded-full text-xs font-semibold transition-all text-gray-400 hover:text-white';
        expandedCardId = null;
    }
    if (appState.cards.length === 0) {
        container.innerHTML = `<div class="glass-panel rounded-3xl p-6 text-center border-dashed border border-white/15"><div class="w-12 h-12 rounded-2xl bg-limeBright/10 text-limeBright mx-auto flex items-center justify-center mb-3"><i data-lucide="credit-card" class="w-6 h-6"></i></div><p class="text-sm font-bold text-white mb-1">Belum Ada Rekening / Kartu</p><p class="text-xs text-gray-400 mb-4">Tekan tombol <strong>+</strong> di bawah untuk menambahkan bank, e-wallet, tunai, atau kartu kredit pertama Anda.</p><button onclick="openAddCardModal('bank')" class="px-4 py-2 rounded-xl bg-limeBright text-vaultBg font-bold text-xs active:scale-95 transition">+ Tambah Rekening</button></div>`;
        return;
    }
    container.innerHTML = appState.cards.map((card, idx) => {
        const isDebt = card.type === 'debt';
        const remainingLimit = isDebt ? Math.max(0, (card.limit || 0) - card.balance) : 0;
        const isExpanded = appState.viewMode === 'stacked' && expandedCardId === card.id;
        const theme = CARD_THEMES[card.theme] || CARD_THEMES.blue;
        const labelText = (() => {
            if (isDebt) return 'UTANG / CC';
            if (card.label) return card.label.toUpperCase();
            const n = (card.name || '').toLowerCase();
            if (n.includes('tunai') || n.includes('cash') || n.includes('dompet')) return 'CASH / TUNAI';
            if (n.includes('badminton') || n.includes('kas') || n.includes('tabungan') || n.includes('celengan') || n.includes('lain')) return 'LAINNYA / KAS';
            return 'BANK / WALLET';
        })();
        return `<div onclick="handleCardClick('${card.id}')" style="z-index:${idx + 1}" class="wallet-card ${theme} ${isExpanded ? 'expanded' : ''} rounded-3xl p-5 min-h-[164px] flex flex-col justify-between text-white select-none"><div class="flex items-center justify-between relative z-10"><div class="flex items-center gap-2"><span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-black/25 backdrop-blur-sm border border-white/15">${labelText}</span>${isDebt && card.dueDate ? `<span class="text-[11px] font-medium text-white/85">Tempo: ${card.dueDate}</span>` : ''}</div><span class="text-xs font-mono tracking-widest text-white/80">•••• ${card.last4 || '0000'}</span></div><div class="my-2 relative z-10"><h4 class="text-xl font-extrabold tracking-tight drop-shadow">${card.name}</h4></div><div class="flex items-end justify-between relative z-10"><div><p class="text-[10px] font-semibold uppercase tracking-wider text-white/70">${isDebt ? 'Tagihan Terpakai' : 'Saldo Tersedia'}</p><p class="text-lg font-extrabold tracking-tight tabular-nums">${formatRupiah(card.balance)}</p></div>${isDebt ? `<div class="text-right"><p class="text-[10px] text-white/70">Sisa Limit</p><p class="text-xs font-bold tabular-nums">${formatRupiah(remainingLimit)}</p></div>` : getCardLogoHtml(card)}</div></div>`;
    }).join('');
}

function handleCardClick(cardId) {
    if (appState.viewMode === 'stacked') {
        if (expandedCardId === cardId) openCardDetail(cardId);
        else { expandedCardId = cardId; renderCards(); }
    } else openCardDetail(cardId);
}

function openCardDetail(cardId) {
    const card = appState.cards.find(c => c.id === cardId);
    if (!card) return;
    const isDebt = card.type === 'debt';
    document.getElementById('detailModalTitle').textContent = `${card.name}`;
    const remainingLimit = isDebt ? Math.max(0, (card.limit || 0) - card.balance) : 0;
    document.getElementById('detailModalBody').innerHTML = `<div class="${CARD_THEMES[card.theme] || CARD_THEMES.blue} rounded-2xl p-4 text-white"><p class="text-[11px] uppercase tracking-wider opacity-80">${isDebt ? 'Tagihan Terpakai' : 'Saldo Saat Ini'}</p><p class="text-2xl font-extrabold mt-0.5 tabular-nums">${formatRupiah(card.balance, true)}</p>${isDebt ? `<p class="text-xs opacity-85 mt-2">Sisa Limit: <strong>${formatRupiah(remainingLimit, true)}</strong> • Tempo: <strong>${card.dueDate || '-'}</strong></p>` : ''}</div><div class="flex gap-2">${isDebt && card.balance > 0 ? `<button onclick="openPayDebtModal('${card.id}')" class="flex-1 py-3 rounded-xl bg-limeBright text-vaultBg font-bold text-xs flex items-center justify-center gap-1.5"><i data-lucide="check-circle" class="w-4 h-4"></i> Bayar</button>` : ''}<button onclick="openEditCardModal('${card.id}')" class="${isDebt && card.balance > 0 ? 'px-4' : 'flex-1'} py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-bold text-xs flex items-center justify-center gap-1.5"><i data-lucide="pencil" class="w-4 h-4"></i> Edit</button><button onclick="deleteCard('${card.id}')" class="${isDebt && card.balance > 0 ? 'px-4' : 'flex-1'} py-3 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/25 font-bold text-xs flex items-center justify-center gap-1.5"><i data-lucide="trash-2" class="w-4 h-4"></i> Hapus</button></div>`;
    openModal('cardDetailModal');
    lucide.createIcons();
}

function openEditCardModal(cardId) {
    const card = appState.cards.find(c => c.id === cardId);
    if (!card) return;
    editingCardId = cardId;
    closeModal('cardDetailModal');
    switchAddModalTab('card');
    document.querySelector(`input[name="cardType"][value="${card.type}"]`).checked = true;
    updateCardTypeUI();
    document.getElementById('cardName').value = card.name || '';
    document.getElementById('cardLast4').value = card.last4 || '';
    document.getElementById('cardBalance').value = card.balance || 0;
    if (card.type === 'debt') {
        document.getElementById('cardLimit').value = card.limit || 0;
        document.getElementById('cardDueDate').value = card.dueDate || '';
    }
    const themeRadio = document.querySelector(`input[name="cardTheme"][value="${card.theme || 'blue'}"]`);
    if (themeRadio) themeRadio.checked = true;
    document.getElementById('cardSubmitBtn').textContent = 'Simpan Perubahan Kartu';
    openModal('addModal');
}

function deleteCard(cardId) {
    appState.cards = appState.cards.filter(c => c.id !== cardId);
    saveState(); closeModal('cardDetailModal'); renderAll(); showToast('Rekening dihapus');
}

function renderDebtTab() {
    const debtCards = appState.cards.filter(c => c.type === 'debt');
    document.getElementById('debtTabTotal').textContent = formatRupiah(debtCards.reduce((s, c) => s + Number(c.balance), 0));
    const container = document.getElementById('debtListContainer');
    if (debtCards.length === 0) {
        container.innerHTML = `<div class="glass-panel rounded-2xl p-6 text-center text-gray-400 text-xs">Tidak ada catatan utang atau kartu kredit aktif.</div>`;
        return;
    }
    const today = new Date().getDate();
    container.innerHTML = debtCards.map(card => {
        const pct = Math.min(100, Math.round((card.balance / (card.limit || 1)) * 100));
        let dueBadge = '';
        const matchDay = (card.dueDate || '').match(/\d+/);
        if (matchDay && card.balance > 0) {
            const dueDay = parseInt(matchDay[0], 10);
            const diff = dueDay - today;
            if (diff >= 0 && diff <= 5) {
                dueBadge = `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold">H-${diff === 0 ? '0 Hari Ini' : diff}</span>`;
            }
        }
        return `<div class="glass-panel rounded-2xl p-4 space-y-3"><div class="flex items-center justify-between gap-2"><div class="min-w-0"><h4 class="font-bold text-white text-sm truncate">${card.name} <span class="text-xs font-mono text-gray-400">•••• ${card.last4 || '0000'}</span></h4><p class="text-[11px] text-rose-300 font-medium mt-0.5">Jatuh tempo: ${card.dueDate || '-'}${dueBadge}</p></div><div class="flex items-center gap-2 shrink-0"><button onclick="openPayDebtModal('${card.id}')" class="px-3 py-1.5 rounded-xl bg-limeBright text-vaultBg font-bold text-xs">Bayar</button><button onclick="deleteCard('${card.id}')" class="p-1.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/25 hover:bg-rose-500/25 active:scale-95 transition" title="Hapus"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div></div><div class="flex justify-between text-xs tabular-nums"><span class="text-gray-400">Terpakai: <strong class="text-white">${formatRupiah(card.balance)}</strong></span><span class="text-gray-400">Limit: ${formatRupiah(card.limit || 0)}</span></div><div class="w-full h-2 bg-white/10 rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-limeBright to-rose-500 rounded-full" style="width:${pct}%"></div></div></div>`;
    }).join('');
}

function renderBudgetsUI() {
    const container = document.getElementById('budgetListContainer');
    if (!container) return;
    const txList = getFilteredReportTx().filter(t => t.type === 'expense');
    const spentMap = {};
    txList.forEach(t => { spentMap[t.category || '📦 Lainnya'] = (spentMap[t.category || '📦 Lainnya'] || 0) + Number(t.amount); });

    container.innerHTML = CATEGORIES.expense.map(cat => {
        const limit = Number(appState.budgets[cat] || 0);
        const spent = spentMap[cat] || 0;
        if (limit <= 0) return '';
        const pct = Math.min(100, Math.round((spent / limit) * 100));
        const barColor = pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-limeBright';
        return `<div class="space-y-1">
            <div class="flex justify-between text-[11px]">
                <span class="text-gray-200 truncate">${cat}</span>
                <span class="tabular-nums text-white font-bold">${formatRupiah(spent)} / ${formatRupiah(limit)}</span>
            </div>
            <div class="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div class="h-full ${barColor} rounded-full" style="width:${pct}%"></div>
            </div>
        </div>`;
    }).join('') || `<p class="text-[11px] text-gray-500 text-center py-2">Belum ada target budget. Atur di menu <strong>Atur → Target Budget</strong>.</p>`;

    const settingContainer = document.getElementById('budgetInputsContainer');
    if (settingContainer) {
        settingContainer.innerHTML = CATEGORIES.expense.map(cat => `
            <div class="flex items-center justify-between gap-2">
                <span class="text-xs text-gray-300 truncate">${cat}</span>
                <input type="number" min="0" data-budget-cat="${cat}" value="${appState.budgets[cat] || ''}" placeholder="Rp 0" class="w-28 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs text-white text-right tabular-nums focus:outline-none focus:border-limeBright">
            </div>
        `).join('');
    }
}

function saveBudgets() {
    document.querySelectorAll('[data-budget-cat]').forEach(inp => {
        const val = Number(inp.value) || 0;
        const cat = inp.dataset.budgetCat;
        if (val > 0) appState.budgets[cat] = val;
        else delete appState.budgets[cat];
    });
    saveState();
    renderAll();
    showToast('Target budget disimpan');
}

function openPayDebtModal(debtCardId) {
    closeModal('cardDetailModal');
    const debtCard = appState.cards.find(c => c.id === debtCardId);
    if (!debtCard) return;
    editingTxId = null;
    document.getElementById('txSubmitBtn').textContent = 'Simpan Transaksi';
    switchAddModalTab('tx');
    document.querySelector('input[name="txType"][value="transfer"]').checked = true;
    updateTxTypeUI('💳 Bayar Utang / CC / Paylater');
    document.getElementById('txAmount').value = debtCard.balance;
    document.getElementById('txTitle').value = `Bayar ${debtCard.name}`;
    document.getElementById('txNote').value = 'Pelunasan tagihan';
    handleBrandPreview(`Bayar ${debtCard.name}`);
    document.getElementById('txDestCard').value = debtCard.id;
    openModal('addModal');
}

function buildTxItemHtml(tx, allowDelete = true, compact = false) {
    const isInc = tx.type === 'income';
    const isTrans = tx.type === 'transfer';
    const card = appState.cards.find(c => c.id === tx.cardId);
    const brand = detectBrand(tx.title);
    const catLabel = tx.category || (isInc ? '💰 Pemasukan' : isTrans ? '🔁 Transfer' : '📦 Lainnya');
    const noteHtml = tx.note ? `<p class="text-[11px] text-limeBright/90 truncate mt-0.5">${tx.note}</p>` : '';
    const iconHtml = brand
        ? renderBrandBadgeHtml(brand, 'w-10 h-10')
        : `<div class="w-10 h-10 rounded-xl ${isInc ? 'text-limeBright bg-limeBright/15' : isTrans ? 'text-sky-400 bg-sky-500/15' : 'text-rose-400 bg-rose-500/15'} flex items-center justify-center shrink-0"><i data-lucide="${isInc ? 'arrow-down-left' : isTrans ? 'arrow-left-right' : 'arrow-up-right'}" class="w-5 h-5"></i></div>`;
    const sign = isInc ? '+' : isTrans ? '' : '-';
    const wrapperClass = compact
        ? 'py-3 flex items-center justify-between gap-2'
        : 'glass-panel rounded-2xl p-3 flex items-center justify-between gap-2';
    return `
    <div class="${wrapperClass}">
        <div class="flex items-center gap-3 min-w-0">
            ${iconHtml}
            <div class="min-w-0">
                <p class="text-sm font-bold text-white truncate">${tx.title}</p>
                ${noteHtml}
                <p class="text-[10px] text-gray-400 truncate mt-0.5">${catLabel} • ${tx.date} • ${card ? card.name : 'Rekening'}</p>
            </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
            <span class="text-xs font-extrabold tabular-nums ${isInc ? 'text-limeBright' : isTrans ? 'text-sky-300' : 'text-rose-400'}">${sign}${formatRupiah(tx.amount)}</span>
            ${allowDelete ? `<button onclick="editTransaction('${tx.id}')" class="p-1.5 rounded-lg text-gray-400 hover:text-limeBright transition" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button><button onclick="deleteTransaction('${tx.id}')" class="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 transition" title="Hapus"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>` : ''}
        </div>
    </div>`;
}

function renderTransactionsUI() {
    const baseList = getFilteredReportTx();
    const sorted = [...baseList].sort((a, b) => new Date(b.date) - new Date(a.date));
    const allSorted = [...appState.transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
    const recentEl = document.getElementById('recentTxContainer');
    const fullEl = document.getElementById('transactionsListContainer');
    const filterCat = document.getElementById('txCategoryFilter').value || 'all';
    const searchQ = (document.getElementById('txSearchInput')?.value || '').trim().toLowerCase();

    const filtered = sorted.filter(t => {
        const matchCat = filterCat === 'all' || (t.category || '📦 Lainnya') === filterCat;
        const matchSearch = !searchQ || (t.title || '').toLowerCase().includes(searchQ) || (t.note || '').toLowerCase().includes(searchQ) || (t.category || '').toLowerCase().includes(searchQ);
        return matchCat && matchSearch;
    });

    document.getElementById('txCountBadge').textContent = `${filtered.length} transaksi`;
    recentEl.innerHTML = allSorted.length === 0
        ? `<div class="py-5 text-center text-gray-500 text-xs">Belum ada transaksi tercatat.</div>`
        : allSorted.slice(0, 4).map(tx => buildTxItemHtml(tx, false, true)).join('');
    fullEl.innerHTML = filtered.length > 0
        ? filtered.map(tx => buildTxItemHtml(tx, true)).join('')
        : `<div class="glass-panel rounded-2xl p-5 text-center text-gray-500 text-xs">Tidak ada transaksi yang cocok.</div>`;
    lucide.createIcons();
}

function renderChart() {
    const baseTx = getFilteredReportTx();
    const expenses = baseTx.filter(t => t.type === 'expense');
    const income = baseTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
    const expense = expenses.reduce((s, t) => s + Number(t.amount), 0);
    document.getElementById('reportIncome').textContent = formatRupiah(income);
    document.getElementById('reportExpense').textContent = formatRupiah(expense);
    const netEl = document.getElementById('reportNetCashflow');
    if (netEl) {
        const net = income - expense;
        const prefix = net > 0 ? '+' : '';
        netEl.textContent = prefix + formatRupiah(net);
        netEl.className = 'text-xs font-extrabold tabular-nums ' + (net > 0 ? 'text-limeBright' : net < 0 ? 'text-rose-400' : 'text-gray-300');
    }

    const breakdownCard = document.getElementById('categoryBreakdownCard');
    const breakdownList = document.getElementById('categoryBreakdownList');
    if (expenses.length > 0) {
        const map = {};
        expenses.forEach(t => {
            const cat = t.category || '📦 Lainnya';
            map[cat] = (map[cat] || 0) + Number(t.amount);
        });
        const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
        const labels = entries.map(([cat]) => cat);
        const dataValues = entries.map(([, total]) => total);
        const colors = entries.map(([cat]) => CATEGORY_COLORS[cat] || '#A3E635');
        breakdownCard.classList.remove('hidden');

        const catCtx = document.getElementById('categoryChart').getContext('2d');
        if (categoryChartInstance) categoryChartInstance.destroy();
        categoryChartInstance = new Chart(catCtx, {
            type: 'doughnut',
            data: { labels, datasets: [{ data: dataValues, backgroundColor: colors, borderWidth: 2, borderColor: '#121814' }] },
            options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${formatRupiah(ctx.raw, true)} (${Math.round((ctx.raw / expense) * 100)}%)` } } } }
        });

        breakdownList.innerHTML = entries.map(([cat, total], i) => {
            const pct = Math.max(1, Math.round((total / expense) * 100));
            return `<div class="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-0"><div class="flex items-center gap-2 min-w-0"><span class="w-3 h-3 rounded-full shrink-0" style="background:${colors[i]};"></span><span class="text-gray-200 font-medium truncate">${cat}</span></div><span class="text-white font-bold tabular-nums shrink-0">${formatRupiah(total)} <span class="text-[10px] text-gray-400">(${pct}%)</span></span></div>`;
        }).join('');
    } else {
        breakdownCard.classList.add('hidden');
    }

    const ctx = document.getElementById('cashflowChart').getContext('2d');
    if (cashflowChartInstance) cashflowChartInstance.destroy();

    const dailyMap = {};
    baseTx.forEach(t => {
        if (t.type !== 'income' && t.type !== 'expense') return;
        const d = t.date || '';
        if (!d) return;
        if (!dailyMap[d]) dailyMap[d] = { income: 0, expense: 0 };
        dailyMap[d][t.type] += Number(t.amount) || 0;
    });

    const sortedDates = Object.keys(dailyMap).sort();
    const labels = sortedDates.length
        ? sortedDates.map(d => {
            const parts = d.split('-');
            return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d;
        })
        : ['Belum ada data'];
    const incomeData = sortedDates.length ? sortedDates.map(d => dailyMap[d].income) : [0];
    const expenseData = sortedDates.length ? sortedDates.map(d => dailyMap[d].expense) : [0];

    cashflowChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Pemasukan',
                    data: incomeData,
                    backgroundColor: '#A3E635',
                    borderRadius: 6,
                    maxBarThickness: 18
                },
                {
                    label: 'Pengeluaran',
                    data: expenseData,
                    backgroundColor: '#F43F5E',
                    borderRadius: 6,
                    maxBarThickness: 18
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#9CA3AF', font: { size: 10, family: 'Inter' } }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.06)' },
                    ticks: {
                        color: '#9CA3AF',
                        font: { size: 10, family: 'Inter' },
                        callback: v => v >= 1000000 ? (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'jt' : (v >= 1000 ? (v / 1000) + 'rb' : v)
                    }
                }
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#D1D5DB', font: { size: 11, family: 'Inter' }, boxWidth: 12 }
                },
                tooltip: {
                    callbacks: {
                        label: c => ` ${c.dataset.label}: ${formatRupiah(c.raw, true)}`
                    }
                }
            }
        }
    });
}

function editTransaction(txId) {
    const tx = appState.transactions.find(t => t.id === txId);
    if (!tx) return;
    editingTxId = txId;
    switchAddModalTab('tx');
    document.querySelector(`input[name="txType"][value="${tx.type}"]`).checked = true;
    updateTxTypeUI(tx.category || '');
    document.getElementById('txAmount').value = tx.amount;
    document.getElementById('txTitle').value = tx.title || '';
    handleBrandPreview(tx.title || '');
    document.getElementById('txNote').value = tx.note || '';
    document.getElementById('txSourceCard').value = tx.cardId;
    if (tx.type === 'transfer' && tx.destCardId) document.getElementById('txDestCard').value = tx.destCardId;
    document.getElementById('txDate').value = tx.date;
    document.getElementById('txSubmitBtn').textContent = 'Simpan Perubahan';
    openModal('addModal');
}

function deleteTransaction(txId) {
    const tx = appState.transactions.find(t => t.id === txId);
    if (tx) {
        const src = appState.cards.find(c => c.id === tx.cardId);
        if (src) {
            if (tx.type === 'income') src.balance = src.type === 'debt' ? src.balance + tx.amount : Math.max(0, src.balance - tx.amount);
            else if (tx.type === 'expense') src.balance = src.type === 'debt' ? Math.max(0, src.balance - tx.amount) : src.balance + tx.amount;
            else if (tx.type === 'transfer' && tx.destCardId) {
                const dst = appState.cards.find(c => c.id === tx.destCardId);
                if (src.type === 'bank') src.balance += tx.amount;
                if (dst) dst.balance = dst.type === 'debt' ? dst.balance + tx.amount : Math.max(0, dst.balance - tx.amount);
            }
        }
    }
    appState.transactions = appState.transactions.filter(t => t.id !== txId);
    saveState(); renderAll(); showToast('Transaksi dihapus & saldo disesuaikan');
}

function populateCardSelects() {
    const warn = document.getElementById('noCardWarning');
    const wrapper = document.getElementById('txCardSelectsWrapper');
    const btn = document.getElementById('txSubmitBtn');
    if (appState.cards.length === 0) { warn.classList.remove('hidden'); wrapper.classList.add('hidden'); btn.disabled = true; btn.classList.add('opacity-50'); return; }
    warn.classList.add('hidden'); wrapper.classList.remove('hidden'); btn.disabled = false; btn.classList.remove('opacity-50');
    const opts = appState.cards.map(c => `<option value="${c.id}">${c.name} — ${c.type === 'debt' ? 'Utang/CC' : 'Aset'}</option>`).join('');
    document.getElementById('txSourceCard').innerHTML = opts;
    document.getElementById('txDestCard').innerHTML = opts;
}

function updateTxTypeUI(selectedCat = '') {
    const type = document.querySelector('input[name="txType"]:checked').value;
    document.getElementById('txDestContainer').classList.toggle('hidden', type !== 'transfer');
    document.getElementById('txSourceLabel').textContent = type === 'transfer' ? 'Dari Rekening' : (type === 'income' ? 'Masuk ke Rekening' : 'Bayar Menggunakan');
    populateCategoryOptions(type, selectedCat);
}

function updateCardTypeUI() {
    const isDebt = document.querySelector('input[name="cardType"]:checked').value === 'debt';
    document.getElementById('debtExtraFields').classList.toggle('hidden', !isDebt);
    document.getElementById('cardBalanceLabel').textContent = isDebt ? 'Tagihan Terpakai Awal (Rp)' : 'Saldo Awal (Rp)';
}

function switchAddModalTab(tab) {
    const txForm = document.getElementById('txForm');
    const cardForm = document.getElementById('cardForm');
    const tabTx = document.getElementById('modalTabTx');
    const tabCard = document.getElementById('modalTabCard');
    if (tab === 'tx') {
        txForm.classList.remove('hidden'); cardForm.classList.add('hidden');
        tabTx.className = 'py-2 rounded-xl text-xs font-bold bg-limeBright text-vaultBg transition';
        tabCard.className = 'py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white transition';
        populateCardSelects(); updateTxTypeUI();
        document.getElementById('txDate').value = new Date().toISOString().split('T')[0];
        document.getElementById('scanStatusText').textContent = 'AI baca nominal, brand & barang';
    } else {
        txForm.classList.add('hidden'); cardForm.classList.remove('hidden');
        tabCard.className = 'py-2 rounded-xl text-xs font-bold bg-limeBright text-vaultBg transition';
        tabTx.className = 'py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white transition';
    }
}

function openAddCardModal(defaultType = 'bank') {
    editingCardId = null;
    document.getElementById('cardSubmitBtn').textContent = 'Tambahkan Kartu / Rekening';
    switchAddModalTab('card');
    document.querySelector(`input[name="cardType"][value="${defaultType}"]`).checked = true;
    updateCardTypeUI();
    openModal('addModal');
}

function handleTxSubmit(e) {
    e.preventDefault();
    if (appState.cards.length === 0) return;
    if (editingTxId) {
        const oldTx = appState.transactions.find(t => t.id === editingTxId);
        if (oldTx) {
            const oldSrc = appState.cards.find(c => c.id === oldTx.cardId);
            if (oldSrc) {
                if (oldTx.type === 'income') oldSrc.balance = oldSrc.type === 'debt' ? oldSrc.balance + oldTx.amount : Math.max(0, oldSrc.balance - oldTx.amount);
                else if (oldTx.type === 'expense') oldSrc.balance = oldSrc.type === 'debt' ? Math.max(0, oldSrc.balance - oldTx.amount) : oldSrc.balance + oldTx.amount;
                else if (oldTx.type === 'transfer' && oldTx.destCardId) {
                    const oldDst = appState.cards.find(c => c.id === oldTx.destCardId);
                    if (oldSrc.type === 'bank') oldSrc.balance += oldTx.amount;
                    if (oldDst) oldDst.balance = oldDst.type === 'debt' ? oldDst.balance + oldTx.amount : Math.max(0, oldDst.balance - oldTx.amount);
                }
            }
        }
        appState.transactions = appState.transactions.filter(t => t.id !== editingTxId);
        editingTxId = null;
        document.getElementById('txSubmitBtn').textContent = 'Simpan Transaksi';
    }

    const type = document.querySelector('input[name="txType"]:checked').value;
    const amount = Number(document.getElementById('txAmount').value);
    const category = document.getElementById('txCategory').value;
    const note = document.getElementById('txNote').value.trim();
    const rawTitle = document.getElementById('txTitle').value.trim();
    const title = rawTitle || note || category.replace(/^[^\w]+/, '').trim() || 'Transaksi';
    const sourceId = document.getElementById('txSourceCard').value;
    const destId = document.getElementById('txDestCard').value;
    const date = document.getElementById('txDate').value;

    const src = appState.cards.find(c => c.id === sourceId);
    if (!src || amount <= 0) return;
    if (type === 'income') src.balance = src.type === 'debt' ? Math.max(0, src.balance - amount) : src.balance + amount;
    else if (type === 'expense') src.balance = src.type === 'debt' ? src.balance + amount : Math.max(0, src.balance - amount);
    else if (type === 'transfer') {
        const dst = appState.cards.find(c => c.id === destId);
        if (dst && sourceId !== destId) {
            if (src.type === 'bank') src.balance = Math.max(0, src.balance - amount);
            dst.balance = dst.type === 'debt' ? Math.max(0, dst.balance - amount) : dst.balance + amount;
        }
    }

    appState.transactions.push({ id: 't_' + Date.now(), type, category, title, note, amount, cardId: sourceId, destCardId: type === 'transfer' ? destId : null, date });
    saveState(); e.target.reset(); handleBrandPreview(''); closeModal('addModal'); renderAll(); showToast('Transaksi berhasil disimpan');
}

function handleCardSubmit(e) {
    e.preventDefault();
    const type = document.querySelector('input[name="cardType"]:checked').value;
    const name = document.getElementById('cardName').value.trim();
    const last4 = document.getElementById('cardLast4').value.trim() || '0000';
    const balance = Number(document.getElementById('cardBalance').value) || 0;
    const theme = document.querySelector('input[name="cardTheme"]:checked').value;

    if (editingCardId) {
        const idx = appState.cards.findIndex(c => c.id === editingCardId);
        if (idx !== -1) {
            appState.cards[idx] = {
                ...appState.cards[idx], type, name, last4, balance, theme,
                limit: type === 'debt' ? (Number(document.getElementById('cardLimit').value) || 0) : undefined,
                dueDate: type === 'debt' ? (document.getElementById('cardDueDate').value.trim() || '') : undefined
            };
        }
        editingCardId = null;
        document.getElementById('cardSubmitBtn').textContent = 'Tambahkan Kartu / Rekening';
        showToast('Kartu / rekening diperbarui');
    } else {
        const newCard = { id: 'c_' + Date.now(), type, name, last4, balance, theme };
        if (type === 'debt') {
            newCard.limit = Number(document.getElementById('cardLimit').value) || 0;
            newCard.dueDate = document.getElementById('cardDueDate').value.trim() || '';
        }
        appState.cards.push(newCard);
        showToast('Rekening / kartu ditambahkan');
    }
    saveState(); e.target.reset(); closeModal('addModal'); renderAll();
}

function exportData() {
    const a = document.createElement('a');
    a.href = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(appState, null, 2));
    a.download = `vault-wallet-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click(); showToast('Backup JSON diunduh');
}

function exportCSV() {
    const headers = ['Tanggal', 'Tipe', 'Kategori', 'Merchant', 'Catatan', 'Nominal', 'Rekening'];
    const rows = appState.transactions.map(t => {
        const card = appState.cards.find(c => c.id === t.cardId);
        return [t.date, t.type, `"${(t.category || '').replace(/"/g, '""')}"`, `"${(t.title || '').replace(/"/g, '""')}"`, `"${(t.note || '').replace(/"/g, '""')}"`, t.amount, `"${(card ? card.name : '').replace(/"/g, '""')}"`].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = `vault-transaksi-${new Date().toISOString().split('T')[0]}.csv`;
    a.click(); showToast('File CSV diunduh');
}

function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = ev => {
        try {
            const data = JSON.parse(ev.target.result);
            if (Array.isArray(data.cards)) { if (!data.budgets) data.budgets = {}; appState = data; saveState(); renderAll(); showToast('Data berhasil dipulihkan'); }
            else showToast('Format JSON tidak valid');
        } catch { showToast('Gagal membaca file'); }
    };
    r.readAsText(file); e.target.value = '';
}

function resetToZero() {
    appState = JSON.parse(JSON.stringify(EMPTY_STATE));
    saveState(); closeModal('confirmResetModal'); renderAll(); showToast('Semua data direset ke Rp 0');
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function switchTab(target) {
    document.querySelectorAll('.nav-btn').forEach(b => {
        const active = b.dataset.tab === target;
        b.classList.toggle('text-limeBright', active);
        b.classList.toggle('text-gray-400', !active);
        b.querySelector('span').classList.toggle('font-bold', active);
        b.querySelector('span').classList.toggle('font-medium', !active);
    });
    document.querySelectorAll('.tab-view').forEach(v => v.classList.add('hidden'));
    document.getElementById(`tab-${target}`).classList.remove('hidden');
    if (target === 'laporan') { renderChart(); renderBudgetsUI(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.addEventListener('DOMContentLoaded', () => {
    renderAll();
    const savedKey = localStorage.getItem(API_KEY_STORAGE);
    if (savedKey) document.getElementById('customApiKeyInput').value = savedKey;
    document.getElementById('togglePrivacyBtn').addEventListener('click', () => { appState.privacyMode = !appState.privacyMode; saveState(); renderAll(); });
    document.getElementById('btnViewStacked').addEventListener('click', () => { appState.viewMode = 'stacked'; saveState(); renderCards(); });
    document.getElementById('btnViewFull').addEventListener('click', () => { appState.viewMode = 'full'; saveState(); renderCards(); });
    document.getElementById('fabAddBtn').addEventListener('click', () => {
        editingTxId = null; editingCardId = null;
        document.getElementById('txSubmitBtn').textContent = 'Simpan Transaksi';
        document.getElementById('cardSubmitBtn').textContent = 'Tambahkan Kartu / Rekening';
        switchAddModalTab(appState.cards.length === 0 ? 'card' : 'tx');
        openModal('addModal');
    });
    document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    document.querySelectorAll('.modal-backdrop').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); }));
});
