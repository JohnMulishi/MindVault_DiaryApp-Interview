/* ═══════════════════════════════════════════════════
   GOLDEN HOUR JOURNAL — auth.js
   Firebase Authentication:
   - Email/password sign-up & sign-in
   - Google OAuth sign-in
   - Facebook OAuth sign-in
   - onAuthStateChanged → redirect to app.html
   Depends on: firebase-config.js (ES module),
               utils.js (loaded as classic script)
═══════════════════════════════════════════════════ */
import { auth } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  FacebookAuthProvider,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ── REDIRECT IF ALREADY SIGNED IN ────────────────
onAuthStateChanged(auth, user => {
  if (user) window.location.href = 'app.html';
});

// ── TAB SWITCHING ────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    document.getElementById(`${tab}-form`).classList.add('active');
  });
});

// Enter-key submit
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const loginActive = document.getElementById('login-form').classList.contains('active');
  if (loginActive) loginUser(); else registerUser();
});

// ── HELPERS ───────────────────────────────────────
function setLoading(btnId, loading, label, icon) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<span class="spinner"></span><span>Please wait…</span>'
    : `<span>${label}</span><i class="${icon}"></i>`;
}

function firebaseErrMsg(code) {
  const map = {
    'auth/email-already-in-use':    'That email is already registered.',
    'auth/invalid-email':           'Enter a valid email address.',
    'auth/weak-password':           'Password must be at least 6 characters.',
    'auth/user-not-found':          'No account found with that email.',
    'auth/wrong-password':          'Incorrect password.',
    'auth/invalid-credential':      'Invalid email or password.',
    'auth/too-many-requests':       'Too many attempts. Try again later.',
    'auth/popup-closed-by-user':    'Sign-in popup was closed.',
    'auth/cancelled-popup-request': 'Sign-in cancelled.',
    'auth/account-exists-with-different-credential':
      'An account already exists with this email using a different sign-in method.'
  };
  return map[code] || 'Something went wrong. Please try again.';
}

// ── REGISTER ─────────────────────────────────────
window.registerUser = async function () {
  const name  = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const pass  = document.getElementById('reg-password').value;
  const errEl = document.getElementById('reg-error');
  errEl.textContent = '';

  if (!name || !email || !pass) { errEl.textContent = 'Please fill in all fields.'; return; }
  if (!/\S+@\S+\.\S+/.test(email)) { errEl.textContent = 'Enter a valid email address.'; return; }
  if (pass.length < 6) { errEl.textContent = 'Password must be at least 6 characters.'; return; }

  setLoading('reg-submit', true);
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    // Store display name in Firebase Auth profile
    await updateProfile(cred.user, {
      displayName: name,
      photoURL:    null
    });
    showToast('Account created! Redirecting… ✨', 'success');
    // onAuthStateChanged will handle redirect
  } catch (err) {
    errEl.textContent = firebaseErrMsg(err.code);
    setLoading('reg-submit', false, 'Start Journaling', 'fas fa-feather-alt');
  }
};

// ── LOGIN ─────────────────────────────────────────
window.loginUser = async function () {
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pass  = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.textContent = '';

  if (!email || !pass) { errEl.textContent = 'Please fill in all fields.'; return; }

  setLoading('login-submit', true);
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    showToast('Welcome back! Redirecting… ☀️', 'success');
    // onAuthStateChanged handles redirect
  } catch (err) {
    errEl.textContent = firebaseErrMsg(err.code);
    setLoading('login-submit', false, 'Enter Journal', 'fas fa-arrow-right');
  }
};

// ── SOCIAL LOGIN ──────────────────────────────────
window.socialLogin = async function (platform) {
  const provider = platform === 'Google'
    ? new GoogleAuthProvider()
    : new FacebookAuthProvider();

  try {
    await signInWithPopup(auth, provider);
    showToast(`Signed in with ${platform} ✓`, 'success');
    // onAuthStateChanged handles redirect
  } catch (err) {
    showToast(firebaseErrMsg(err.code), 'error');
  }
};
