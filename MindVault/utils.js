/* ═══════════════════════════════════════════════════
   MindVault— utils.js
   Shared UI helpers: toast, escHtml, dates, canvas,
   togglePassword.  NO storage / auth here.
═══════════════════════════════════════════════════ */


const API_KEY_SESSION = 'ghj_anthropic_key';
function getApiKey()       { return sessionStorage.getItem(API_KEY_SESSION) || ''; }
function storeApiKey(key)  { sessionStorage.setItem(API_KEY_SESSION, key); }

// ── DATE FORMATTING ──────────────────────────────
function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  });
}
function formatDateShort(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

// ── TOAST ────────────────────────────────────────
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className   = `toast ${type}`;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 3200);
}

// ── HTML ESCAPE ──────────────────────────────────
function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── TOGGLE PASSWORD ───────────────────────────────
window.togglePassword = function (id, btn) {
  const el   = document.getElementById(id);
  const show = el.type === 'password';
  el.type    = show ? 'text' : 'password';
  btn.innerHTML = show
    ? '<i class="fas fa-eye-slash"></i>'
    : '<i class="fas fa-eye"></i>';
};

// ── BACKGROUND CANVAS ────────────────────────────
(function initCanvas() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let dots   = [];

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    dots = Array.from({ length: 100 }, () => ({
      x:     Math.random() * canvas.width,
      y:     Math.random() * canvas.height,
      r:     Math.random() * 1.4 + .4,
      a:     Math.random(),
      speed: Math.random() * .004 + .001,
      pulse: Math.random() * Math.PI * 2
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const g1 = ctx.createRadialGradient(
      canvas.width * .15, canvas.height * .1, 0,
      canvas.width * .15, canvas.height * .1, canvas.width * .55
    );
    g1.addColorStop(0, 'rgba(220,160,100,.10)');
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const g2 = ctx.createRadialGradient(
      canvas.width * .85, canvas.height * .85, 0,
      canvas.width * .85, canvas.height * .85, canvas.width * .45
    );
    g2.addColorStop(0, 'rgba(140,120,200,.06)');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    dots.forEach(s => {
      s.pulse += s.speed;
      const alpha = s.a * (.15 + .1 * Math.sin(s.pulse));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,112,58,${alpha})`;
      ctx.fill();
    });

    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  draw();
})();
