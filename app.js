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
  // پر کردن متن‌ها و نام — هر بخش جداگانه محافظت شده
  try { document.getElementById('ownerName').textContent = CONFIG.name; } catch(e) { console.warn('ownerName:', e); }
  try { const el = document.getElementById('formOwnerName'); if (el) el.textContent = CONFIG.name; } catch(e) { console.warn('formOwnerName:', e); }
  try { const el = document.getElementById('subtitleText'); if (el) el.textContent = CONFIG.texts.welcomeSubtitle; } catch(e) { console.warn('subtitleText:', e); }
  // heroMessage قبل از تولد خالی می‌مونه، بعدش پیام می‌گیره
  try { const el = document.getElementById('heroMessage'); if (el) el.textContent = ''; } catch(e) { console.warn('heroMessage:', e); }

  // بقیه بخش‌ها
  try { buildStickerGrid(); } catch(e) { console.warn('stickers:', e); }

  // بررسی وضعیت لاگین قبلی
  try {
    const { data: { session } } = await db.auth.getSession();
    if (session) isAdmin = true;
  } catch(e) { console.warn('auth:', e); }

  // شروع شمارش معکوس
  try { startCountdown(); } catch(e) { console.warn('countdown:', e); }
  // اتصال رویدادها
  try { bindEvents(); } catch(e) { console.warn('events:', e); }
  // آماده‌سازی موزیک
  try { setupMusic(); } catch(e) { console.warn('music:', e); }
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

    const daysEl = document.getElementById('cd-days');
    const hoursEl = document.getElementById('cd-hours');
    const minsEl = document.getElementById('cd-mins');
    const secsEl = document.getElementById('cd-secs');
    if (daysEl) daysEl.textContent = pad(d);
    if (hoursEl) hoursEl.textContent = pad(h);
    if (minsEl) minsEl.textContent = pad(m);
    if (secsEl) secsEl.textContent = pad(s);
  }

  tick();
  countdownInterval = setInterval(tick, 1000);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function onBirthdayReached() {
  const countdown = document.getElementById('countdown');
  if (countdown) countdown.style.display = 'none';

  const heroMsg = document.getElementById('heroMessage');
  if (heroMsg) heroMsg.textContent = CONFIG.texts.afterBirthdayMessage;

  const formSection = document.getElementById('formSection');
  if (formSection) formSection.style.display = 'none';

  const lettersSection = document.getElementById('lettersSection');
  if (lettersSection) lettersSection.style.display = 'block';

  loadLetters();
}

// ============================================
//  استیکرها
// ============================================
function buildStickerGrid() {
  const grid = document.getElementById('stickerGrid');
  if (!grid) return;
  grid.innerHTML = '';
  CONFIG.stickers.forEach((st, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sticker-option' + (i === 0 ? ' selected' : '');
    btn.textContent =st;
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
  const letterForm = document.getElementById('letterForm');
  if (letterForm) letterForm.addEventListener('submit', submitLetter);

  // مودال نامه
  const modalClose = document.getElementById('modalClose');
  if (modalClose) modalClose.addEventListener('click', () => {
    const m = document.getElementById('letterModal');
    if (m) m.classList.remove('open');
  });
  const letterModal = document.getElementById('letterModal');
  if (letterModal) letterModal.addEventListener('click', (e) => {
    if (e.target.id === 'letterModal') letterModal.classList.remove('open');
  });

  // مودال ادمین
  const adminBtn = document.getElementById('adminBtn');
  if (adminBtn) adminBtn.addEventListener('click', () => {
    if (isAdmin) {
      if (confirm('از حساب ادمین خارج می‌شی؟')) {
        db.auth.signOut().then(() => location.reload());
      }
    } else {
      const m = document.getElementById('adminModal');
      if (m) m.classList.add('open');
    }
  });

  const adminClose = document.getElementById('adminClose');
  if (adminClose) adminClose.addEventListener('click', () => {
    const m = document.getElementById('adminModal');
    if (m) m.classList.remove('open');
  });

  const adminModal = document.getElementById('adminModal');
  if (adminModal) adminModal.addEventListener('click', (e) => {
    if (e.target.id === 'adminModal') adminModal.classList.remove('open');
  });

  const adminForm = document.getElementById('adminForm');
  if (adminForm) adminForm.addEventListener('submit', adminLogin);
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
  if (!grid) return;
  grid.innerHTML = '';

  let query = db.from('letters').select('*').order('created_at', { ascending: true });

  if (!isAdmin) {
    query = query.eq('is_public', true);
  }

  const { data, error } = await query;

  if (error) {
    console.error(error);
    if (emptyMsg) {
      emptyMsg.textContent = 'خطا در لود نامه‌ها';
      emptyMsg.style.display = 'block';
    }
    return;
  }

  if (!data || data.length === 0) {
    if (emptyMsg) emptyMsg.style.display = 'block';
    return;
  }
  if (emptyMsg) emptyMsg.style.display = 'none';

  data.forEach(letter => {
    const el = document.createElement('div');
    el.className = 'envelope' + (letter.is_public ? '' : ' locked');

    el.innerHTML = `
      <span class="env-lock">${letter.is_public ? '🔓' : '🔒'}</span>
      <span class="env-sticker">${letter.sticker || '💌'}</span>
      <span class="env-author">${escapeHtml(letter.name)}</span>
    `;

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
  const sticker = document.getElementById('modalSticker');
  const author = document.getElementById('modalAuthor');
  const message = document.getElementById('modalMessage');
  const badge = document.getElementById('modalBadge');

  if (sticker) sticker.textContent = letter.sticker || '💌';
  if (author) author.textContent = letter.name;
  if (message) message.textContent = letter.message;
  if (badge) badge.textContent = letter.is_public ? 'نامه همگانی 🔓' : 'نامه خصوصی 🔒';

  const m = document.getElementById('letterModal');
  if (m) m.classList.add('open');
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
    const btn = document.getElementById('musicBtn');
    if (btn) btn.style.display = 'none';
    return;
  }
  const audio = document.getElementById('bgMusic');
  const btn = document.getElementById('musicBtn');
  if (!audio || !btn) return;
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
