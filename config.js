const STORAGE_KEY = 'vault_liquid_wallet_zero_v1';
const API_KEY_STORAGE = 'vault_gemini_api_key';

const EMPTY_STATE = {
    privacyMode: false,
    viewMode: 'stacked',
    cards: [],
    transactions: [],
    budgets: {}
};

const CATEGORIES = {
    expense: [
        '🍔 Makan & Minum',
        '🛒 Belanja & Marketplace',
        '⛽ Transport & Kendaraan',
        '⚡ Tagihan & Utilitas',
        '🏦 Pinjaman & Cicilan',
        '🎮 Hiburan & Langganan',
        '💊 Kesehatan & Pribadi',
        '🎓 Pendidikan & Kerja',
        '🤝 Keluarga & Sosial',
        '📦 Lainnya'
    ],
    income: [
        '💼 Gaji / Upah',
        '🛵 Sampingan / Ojol / Usaha',
        '💰 Bonus / Cashback',
        '🔄 Lainnya'
    ],
    transfer: [
        '🔁 Transfer Antar Rekening',
        '💳 Bayar Utang / CC / Paylater',
        '📲 Top Up E-Wallet'
    ]
};

const CATEGORY_COLORS = {
    '🍔 Makan & Minum': '#F59E0B',
    '🛒 Belanja & Marketplace': '#F43F5E',
    '⛽ Transport & Kendaraan': '#38BDF8',
    '⚡ Tagihan & Utilitas': '#A855F7',
    '🏦 Pinjaman & Cicilan': '#06B6D4',
    '🎮 Hiburan & Langganan': '#EC4899',
    '💊 Kesehatan & Pribadi': '#10B981',
    '🎓 Pendidikan & Kerja': '#6366F1',
    '🤝 Keluarga & Sosial': '#F97316',
    '📦 Lainnya': '#94A3B8'
};

const CARD_THEMES = {
    blue: 'bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-900',
    green: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-slate-900',
    orange: 'bg-gradient-to-br from-orange-500 via-red-600 to-stone-900',
    purple: 'bg-gradient-to-br from-indigo-500 via-purple-600 to-fuchsia-950',
    dark: 'bg-gradient-to-br from-zinc-700 via-neutral-800 to-black border border-white/10'
};

const BRAND_MATCHERS = [
    { keys: ['spaylater'], name: 'SPayLater', bg: '#EE4D2D', fg: '#FFFFFF', text: 'SPL' },
    { keys: ['shopeepay', 'shopee', 'shopeefood'], name: 'Shopee', bg: '#EE4D2D', fg: '#FFFFFF', svg: `<svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8h12l-1 12H7L6 8z" fill="rgba(255,255,255,0.2)"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><text x="12" y="17.5" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" stroke="none">S</text></svg>` },
    { keys: ['tokopedia'], name: 'Tokopedia', bg: '#42B549', fg: '#FFFFFF', text: 'TKP' },
    { keys: ['tiktok'], name: 'TikTok Shop', bg: '#111111', fg: '#FFFFFF', text: 'TT' },
    { keys: ['point coffee', 'pointcoffee', 'point'], name: 'Point Coffee', bg: '#006241', fg: '#FFFFFF', svg: `<svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z" fill="rgba(255,255,255,0.2)"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/><path d="M8 5c0 1.5 1 1.5 1 3M12 5c0 1.5 1 1.5 1 3"/></svg>` },
    { keys: ['indomaret', 'idm'], name: 'Indomaret', bg: '#005BAC', fg: '#FFDD00', text: 'IDM' },
    { keys: ['alfamidi'], name: 'Alfamidi', bg: '#E31E24', fg: '#FFFFFF', text: 'MIDI' },
    { keys: ['alfamart', 'alfa'], name: 'Alfamart', bg: '#E31E24', fg: '#FFDD00', text: 'ALFA' },
    { keys: ['gopay'], name: 'GoPay', bg: '#00AED6', fg: '#FFFFFF', text: 'GP' },
    { keys: ['gojek', 'gofood', 'goride'], name: 'Gojek', bg: '#00AA13', fg: '#FFFFFF', text: 'GO' },
    { keys: ['ovo'], name: 'OVO', bg: '#4C3494', fg: '#FFFFFF', text: 'OVO' },
    { keys: ['dana'], name: 'DANA', bg: '#118EEA', fg: '#FFFFFF', text: 'D' },
    { keys: ['bca', 'blu'], name: 'BCA', bg: '#005BAA', fg: '#FFFFFF', text: 'BCA' },
    { keys: ['mandiri', 'livin'], name: 'Mandiri', bg: '#003D79', fg: '#F5B800', text: 'MDR' },
    { keys: ['bni', 'wondr'], name: 'BNI', bg: '#F15A22', fg: '#FFFFFF', text: 'BNI' },
    { keys: ['bri', 'brimo'], name: 'BRI', bg: '#00529C', fg: '#FFFFFF', text: 'BRI' },
    { keys: ['jago', 'bank jago'], name: 'Jago', bg: '#5F27CD', fg: '#FECA57', text: 'JG' },
    { keys: ['seabank'], name: 'SeaBank', bg: '#EE4D2D', fg: '#FFFFFF', text: 'SB' },
    { keys: ['kredivo'], name: 'Kredivo', bg: '#1D4ED8', fg: '#FFFFFF', text: 'KRV' },
    { keys: ['akulaku'], name: 'Akulaku', bg: '#E11D48', fg: '#FFFFFF', text: 'AK' },
    { keys: ['qris'], name: 'QRIS', bg: '#D90429', fg: '#FFFFFF', svg: `<svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h6v2h-6z" fill="currentColor"/></svg>` },
    { keys: ['grab', 'grabfood', 'grabcar', 'grabbike'], name: 'Grab', bg: '#00B14F', fg: '#FFFFFF', text: 'GRAB' },
    { keys: ['pertamina', 'bensin', 'pertalite', 'pertamax'], name: 'Pertamina', bg: '#006CB8', fg: '#FFFFFF', svg: `<svg viewBox="0 0 24 24" class="w-5 h-5" fill="currentColor"><path d="M12 2L4 20h4l4-9 4 9h4L12 2z"/></svg>` },
    { keys: ['pln', 'listrik', 'token'], name: 'PLN', bg: '#00A2E9', fg: '#FFE600', svg: `<svg viewBox="0 0 24 24" class="w-5 h-5" fill="currentColor"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>` },
    { keys: ['kopi kenangan', 'kenangan'], name: 'Kopi Kenangan', bg: '#5D4037', fg: '#FFD54F', text: 'KK' },
    { keys: ['fore'], name: 'Fore Coffee', bg: '#006B47', fg: '#FFFFFF', text: 'FORE' },
    { keys: ['starbucks', 'sbux'], name: 'Starbucks', bg: '#00704A', fg: '#FFFFFF', text: 'SBX' },
    { keys: ['netflix'], name: 'Netflix', bg: '#E50914', fg: '#FFFFFF', text: 'N' },
    { keys: ['spotify'], name: 'Spotify', bg: '#1DB954', fg: '#000000', svg: `<svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 9c5-1.5 10-1 14 1.5"/><path d="M6.5 13c4-1 8-.5 11 1.2"/><path d="M8 16.5c3-.7 6-.4 8.5.9"/></svg>` }
];
