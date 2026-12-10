// ============================================
//  app.js — منطق اصلی سایت
// ============================================

const { createClient } = supabase;
const db = createClient(CONFIG.supabase.url, CONFIG.supabase.key);

// --- state ---
let isAdmin = false;
let isBirthday = false;
let selectedSticker = CONFIG.stickers[0];
let countdownInterval = null;

// ============================================
//  راه‌اندازی اولیه
// ============================================
document.addEventListener('DOMContentLoaded', init);

async function init() {
  // پر کردن متن‌ها و نام
  document.getElementById('ownerName').textContent = CONFIG.name;
  document.getElementById('formOwnerName').textContent = CONFIG.name;
  document.getElementById('subtitleText').textContent = CONFIG.texts.welcomeSubtitle;
  document.getElementById('heroMessage').textContent = CONFIG.texts.beforeBirthdayMessage;

  // ساخت گرید استیکرها
  buildStickerGrid();

  // بررسی وضعیت لاگین قبلی
  const { data: { session } } = await db.auth.getSession();
  if (session) {
    isAdmin = true;
  }

  // شروع شمارش معکوس
  startCountdown();

  // اتصال رویدادها
  bindEvents();

  // آماده‌سازی موزیک
  setupMusic();
}

// ============================================
//  شمارش معکوس
// ============================================
function startCountdown() {
  const target = new Date(
    CONFIG.birthday.year,
    CONFIG.birthday.month - 1,
    CONFIG.birthday.day,
    CONFIG.birthday.hour,
    CONFIG.birthday.minute,
    CONFIG.birthday.second
  ).getTime();

  function tick() {
    const now = Date.now();
    const diff = target - now;

    if (diff <= 0) {
      // رسیدیم به تولد!
      if (!isBirthday) {
        isBirthday = true;
        onBirthdayReached();
      }
      clearInterval(countdownInterval);
      return;
    }

    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / (1000 * 60)) % 60);
    const s = Math.floor((diff / 1000) % 60);

    document.getElementById('cd-days').textContent = pad(d);
    document.getElementById('cd-hours').textContent = pad(h);
    document.getElementById('cd-mins').textContent = pad(m);
    document.getElementById('cd-secs').textContent = pad(s);
  }

  tick();
  countdownInterval = setInterval(tick, 1000);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function onBirthdayReached() {
  // مخفی کردن شمارش معکوس
  document.getElementById('countdown').style.display = 'none';
  document.getElementById('heroMessage').textContent = CONFIG.texts.afterBirthdayMessage;

  // مخفی کردن فرم، نمایش پاکت‌ها
  document.getElementById('formSection').style.display = 'none';
  document.getElementById('lettersSection').style.display = 'block';

  loadLetters();
}

// ============================================
//  استیکرها
// ============================================
function buildStickerGrid() {
  const grid = document.getElementById('stickerGrid');
  grid.innerHTML = '';
  CONFIG.stickers.forEach((st, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sticker-option' + (i === 0 ? ' selected' : '');
    btn.textContent = st;
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sticker-option').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedSticker = st;
    });
    grid.appendChild(btn);
  });
}

// ============================================
//  رویدادها
// ============================================
function bindEvents() {
  // فرم نامه
  document.getElementById('letterForm').addEventListener('submit', submitLetter);

  // مودال نامه
  document.getElementById('modalClose').addEventListener('click', () => {
    document.getElementById('letterModal').classList.remove('open');
  });
  document.getElementById('letterModal').addEventListener('click', (e) => {
    if (e.target.id === 'letterModal') {
      document.getElementById('letterModal').classList.remove('open');
    }
  });

  // مودال ادمین
  document.getElementById('adminBtn').addEventListener('click', () => {
    if (isAdmin) {
      // اگه قبلاً لاگین کرده، خروج
      if (confirm('از حساب ادمین خارج می‌شی؟')) {
        db.auth.signOut().then(() => location.reload());
      }
    } else {
      document.getElementById('adminModal').classList.add('open');
    }
  });
  document.getElementById('adminClose').addEventListener('click', () => {
    document.getElementById('adminModal').classList.remove('open');
  });
  document.getElementById('adminModal').addEventListener('click', (e) => {
    if (e.target.id === 'adminModal') {
      document.getElementById('adminModal').classList.remove('open');
    }
  });
  document.getElementById('adminForm').addEventListener('submit', adminLogin);
}

// ============================================
//  ارسال نامه
// ============================================
async function submitLetter(e) {
  e.preventDefault();
  const btn = document.getElementById('submitBtn');
  const status = document.getElementById('formStatus');

  const name = document.getElementById('authorName').value.trim();
  const message = document.getElementById('message').value.trim();
  const isPublic = document.getElementById('isPublic').checked;

  if (!name || !message) {
    status.textContent = 'اسم و متن نامه رو پر کن 💔';
    status.className = 'form-status err';
    return;
  }

  btn.disabled = true;
  status.textContent = 'در حال ارسال...';
  status.className = 'form-status';

  const { error } = await db.from('letters').insert({
    name,
    message,
    is_public: isPublic,
    sticker: selectedSticker
  });

  if (error) {
    console.error(error);
    status.textContent = 'خطا در ارسال. دوباره تلاش کن.';
    status.className = 'form-status err';
    btn.disabled = false;
    return;
  }

  status.textContent = 'نامه‌ت رسید! 💝';
  status.className = 'form-status ok';
  document.getElementById('letterForm').reset();
  selectedSticker = CONFIG.stickers[0];
  document.querySelectorAll('.sticker-option').forEach((b, i) => {
    b.classList.toggle('selected', i === 0);
  });
  btn.disabled = false;
}

// ============================================
//  لود نامه‌ها
// ============================================
async function loadLetters() {
  const grid = document.getElementById('envelopesGrid');
  const emptyMsg = document.getElementById('emptyMsg');
  grid.innerHTML = '';

  // همه نامه‌های همگانی + اگه ادمین بودیم، همه
  let query = db.from('letters').select('*').order('created_at', { ascending: true });

  if (!isAdmin) {
    query = query.eq('is_public', true);
  }

  const { data, error } = await query;

  if (error) {
    console.error(error);
    emptyMsg.textContent = 'خطا در لود نامه‌ها';
    emptyMsg.style.display = 'block';
    return;
  }

  if (!data || data.length === 0) {
    emptyMsg.style.display = 'block';
    return;
  }
  emptyMsg.style.display = 'none';

  data.forEach(letter => {
    const el = document.createElement('div');
    el.className = 'envelope' + (letter.is_public ? '' : ' locked');

    el.innerHTML = `
      <span class="env-lock">${letter.is_public ? '🔓' : '🔒'}</span>
      <span class="env-sticker">${letter.sticker || '💌'}</span>
      <span class="env-author">${escapeHtml(letter.name)}</span>
    `;

    // فقط اگه نامه همگانی بود یا ادمین بودیم، کلیک باز کنه
    if (letter.is_public || isAdmin) {
      el.addEventListener('click', () => openLetter(letter));
    }

    grid.appendChild(el);
  });
}

// ============================================
//  باز کردن مودال نامه
// ============================================
function openLetter(letter) {
  document.getElementById('modalSticker').textContent = letter.sticker || '💌';
  document.getElementById('modalAuthor').textContent = letter.name;
  document.getElementById('modalMessage').textContent = letter.message;
  document.getElementById('modalBadge').textContent =
    letter.is_public ? 'نامه همگانی 🔓' : 'نامه خصوصی 🔒';
  document.getElementById('letterModal').classList.add('open');
}

// ============================================
//  لاگین ادمین
// ============================================
async function adminLogin(e) {
  e.preventDefault();
  const email = document.getElementById('adminEmail').value.trim();
  const pass = document.getElementById('adminPass').value;
  const status = document.getElementById('adminStatus');

  status.textContent = 'در حال ورود...';
  status.className = 'form-status';

  const { error } = await db.auth.signInWithPassword({ email, password: pass });

  if (error) {
    status.textContent = 'ایمیل یا رمز اشتباهه';
    status.className = 'form-status err';
    return;
  }

  status.textContent = 'خوش اومدی ادمین! 🎉';
  status.className = 'form-status ok';
  setTimeout(() => location.reload(), 800);
}

// ============================================
//  موزیک
// ============================================
function setupMusic() {
  if (!CONFIG.musicUrl) {
    document.getElementById('musicBtn').style.display = 'none';
    return;
  }
  const audio = document.getElementById('bgMusic');
  const btn = document.getElementById('musicBtn');
  audio.src = CONFIG.musicUrl;

  btn.addEventListener('click', () => {
    if (audio.paused) {
      audio.play();
      btn.classList.add('playing');
    } else {
      audio.pause();
      btn.classList.remove('playing');
    }
  });
}

// ============================================
//  کمکی: جلوگیری از XSS
// ============================================
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}