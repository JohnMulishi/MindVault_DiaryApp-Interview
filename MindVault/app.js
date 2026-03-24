/* ═══════════════════════════════════════════════════
   MindVault — app.js
   Firebase Auth  → session guard + user info
═══════════════════════════════════════════════════ */
import { auth, db } from "./firebase-config.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection, doc,
  addDoc, updateDoc, deleteDoc,
  query, orderBy, onSnapshot,
  serverTimestamp, Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ── STATE ─────────────────────────────────────────
let currentUser   = null;
let entries       = [];
let unsubEntries  = null;
let editingId     = null;
let selectedMood  = '';
let aiSummaryText = '';

// ── SESSION GUARD ─────────────────────────────────

let authResolved = false;

onAuthStateChanged(auth, user => {
  if (user) {
    authResolved  = true;
    currentUser   = user;
    initApp();
  } else {
    // Only redirect once Firebase has confirmed "no session"
    if (authResolved) {
      // User just logged out — clear all state first
      clearAppState();
      window.location.href = 'index.html';
    } else {
     
      authResolved = true;
      window.location.href = 'index.html';
    }
  }
});

// ── CLEAR STATE ON LOGOUT ─────────────────────────
function clearAppState() {
  if (unsubEntries) { unsubEntries(); unsubEntries = null; }
  entries      = [];
  currentUser  = null;
  editingId    = null;
  selectedMood = '';
}

// ── INIT ──────────────────────────────────────────
function initApp() {
  const name   = currentUser.displayName || currentUser.email.split('@')[0];
  const avatar = name[0].toUpperCase();

  document.getElementById('user-avatar').textContent     = avatar;
  document.getElementById('menu-user-name').textContent  = name;
  document.getElementById('menu-user-email').textContent = currentUser.email;

  subscribeEntries();
  watchOnlineStatus();

  document.addEventListener('click', e => {
    if (!e.target.closest('.nav-right')) {
      document.getElementById('user-menu').classList.remove('open');
    }
  });
}

// ── SYNC STATUS INDICATOR ─────────────────────────
function setSyncStatus(state, msg) {
  const el = document.getElementById('sync-status');
  if (!el) return;
  const icons = { saving: '⏳', saved: '✓', error: '✕', offline: '⚡', '': '' };
  el.className  = `sync-status ${state}`;
  el.textContent = state ? `${icons[state]} ${msg}` : '';
  if (state === 'saved') {
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = 'sync-status'; el.textContent = ''; }, 2500);
  }
}

function watchOnlineStatus() {
  const update = () => {
    if (!navigator.onLine) setSyncStatus('offline', 'Offline — changes saved locally');
    else setSyncStatus('', '');
  };
  window.addEventListener('online',  update);
  window.addEventListener('offline', update);
  update();
}

// ── LOGOUT ────────────────────────────────────────
window.logout = async function () {
  clearAppState();           // unsub listener + clear entries before signOut
  await signOut(auth);
  // onAuthStateChanged will fire null → redirect handled there
};

window.toggleUserMenu = function () {
  document.getElementById('user-menu').classList.toggle('open');
};

// ── FIRESTORE: REAL-TIME SUBSCRIPTION ────────────
function subscribeEntries() {
  if (unsubEntries) { unsubEntries(); unsubEntries = null; }

  const ref = collection(db, 'users', currentUser.uid, 'entries');
  // Order by createdAt descending — works for both Timestamp and Date types
  const q   = query(ref, orderBy('createdAt', 'desc'));

  unsubEntries = onSnapshot(q,
    { includeMetadataChanges: false },   // skip pending-write noise
    snapshot => {
      entries = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      renderEntries(document.getElementById('search-input')?.value || '');
      updateStats();
    },
    err => {
      console.error('Firestore snapshot error:', err);
      showToast('Could not load entries: ' + err.message, 'error');
    }
  );
}

// ── STATS ─────────────────────────────────────────
function updateStats() {
  document.getElementById('stat-entries').textContent = entries.length;

  const today     = new Date(); today.setHours(0, 0, 0, 0);
  const entryDays = new Set(entries.map(e => {
    // Handle both Firestore Timestamp and plain Date/string
    const raw = e.createdAt;
    const d   = raw?.toDate ? raw.toDate() : new Date(raw);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }).filter(t => !isNaN(t)));

  let streak = 0, day = today.getTime();
  while (entryDays.has(day)) { streak++; day -= 86400000; }
  document.getElementById('stat-streak').textContent = streak;

  const lastMood = entries.length ? entries[0].mood : '';
  document.getElementById('stat-mood').textContent =
    lastMood ? lastMood.split(' ')[0] : '—';
}

// ── RENDER ENTRIES ────────────────────────────────
function renderEntries(filter = '') {
  const list  = document.getElementById('entries-list');
  const empty = document.getElementById('empty-state');
  const query = filter.toLowerCase();

  const filtered = entries.filter(e =>
    (e.title   || '').toLowerCase().includes(query) ||
    (e.content || '').toLowerCase().includes(query)
  );

  if (!filtered.length) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  list.innerHTML = filtered.map((e, i) => {
    const raw     = e.createdAt;
    const dateStr = raw
      ? formatDateShort((raw?.toDate ? raw.toDate() : new Date(raw)).toISOString())
      : '—';
    return `
    <div class="entry-card" style="animation-delay:${i * .05}s" onclick="viewEntry('${e.id}')">
      <div class="card-top">
        <div class="card-title">${escHtml(e.title || 'Untitled')}</div>
        <div class="card-meta">
          <span class="card-mood">${e.mood ? e.mood.split(' ')[0] : ''}</span>
          <span class="card-date">${dateStr}</span>
        </div>
      </div>
      <div class="card-preview">${escHtml(e.content)}</div>
      <div class="card-footer">
        <span class="card-emotion-tag ${e.emotion ? '' : 'hidden'}">${escHtml(e.emotion || '')}</span>
        <div class="card-actions">
          <button class="card-action-btn edit"
            onclick="event.stopPropagation();openEditor('${e.id}')">
            <i class="fas fa-edit"></i>
          </button>
          <button class="card-action-btn delete"
            onclick="event.stopPropagation();deleteEntry('${e.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>
    </div>`;
  }).join('');
}

window.filterEntries = function () {
  renderEntries(document.getElementById('search-input').value);
};

// ── EDITOR ────────────────────────────────────────
window.openEditor = function (id) {
  editingId     = id;
  selectedMood  = '';
  aiSummaryText = '';

  const entry = id ? entries.find(e => e.id === id) : null;
  const entryRaw = entry?.createdAt;
  const date     = entryRaw
    ? (entryRaw?.toDate ? entryRaw.toDate() : new Date(entryRaw)).toISOString()
    : new Date().toISOString();

  document.getElementById('editor-date-display').textContent = formatDate(date);
  document.getElementById('entry-title').value   = entry?.title   || '';
  document.getElementById('entry-content').value = entry?.content || '';

  selectedMood = entry?.mood || '';
  document.getElementById('selected-mood-text').textContent = selectedMood;
  document.querySelectorAll('.mood-opt').forEach(b =>
    b.classList.toggle('active', !!(entry?.mood && b.dataset.mood === entry.mood))
  );

  document.getElementById('btn-delete-entry').classList.toggle('hidden', !id);
  document.getElementById('ai-panel').classList.add('hidden');
  document.getElementById('ai-share-row').classList.add('hidden');
  document.getElementById('editor-modal').classList.remove('hidden');
};

window.closeEditor = function () {
  document.getElementById('editor-modal').classList.add('hidden');
};

window.selectMood = function (btn) {
  document.querySelectorAll('.mood-opt').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedMood = btn.dataset.mood;
  document.getElementById('selected-mood-text').textContent = selectedMood;
};

// ── SAVE ENTRY ────────────────────────────────────
// Strategy: show spinner on button, await the write, THEN close.
// This prevents "saved" toast when write silently failed.
window.saveEntry = async function () {
  const title   = document.getElementById('entry-title').value.trim();
  const content = document.getElementById('entry-content').value.trim();
  if (!content) { showToast('Write something first ✍️', 'error'); return; }

  // Show spinner on save button
  const btnSave = document.querySelector('.btn-save');
  btnSave.disabled  = true;
  btnSave.innerHTML = '<span class="spinner"></span><span>Saving…</span>';
  setSyncStatus('saving', 'Saving…');

  const isEdit = !!editingId;
  const snapId = editingId;
  const ref    = collection(db, 'users', currentUser.uid, 'entries');
  const now    = Timestamp.fromDate(new Date());

  try {
    if (isEdit) {
      await updateDoc(doc(ref, snapId), {
        title:     title || 'Untitled',
        content,
        mood:      selectedMood,
        updatedAt: now
      });
    } else {
      await addDoc(ref, {
        title:     title || 'Untitled',
        content,
        mood:      selectedMood,
        emotion:   '',
        createdAt: now,
        updatedAt: now
      });
    }
    closeEditor();
    showToast(isEdit ? 'Entry updated ✓' : 'Entry saved ✓', 'success');
    setSyncStatus('saved', 'Saved to Firebase');

  } catch (err) {
    console.error('Firestore write error:', err);
    showToast('Save failed: ' + err.message, 'error');
    setSyncStatus('error', 'Save failed');
  } finally {
    btnSave.disabled  = false;
    btnSave.innerHTML = '<i class="fas fa-save"></i><span>Save</span>';
  }
};

// ── DELETE ENTRY ──────────────────────────────────
window.deleteCurrentEntry = async function () {
  if (!editingId) return;
  if (!confirm('Delete this entry? This cannot be undone.')) return;
  const id = editingId;
  closeEditor();
  await _deleteDoc(id);
};

window.deleteEntry = async function (id) {
  if (!confirm('Delete this entry?')) return;
  await _deleteDoc(id);
};

async function _deleteDoc(id) {
  setSyncStatus('saving', 'Deleting…');
  try {
    await deleteDoc(doc(db, 'users', currentUser.uid, 'entries', id));
    showToast('Entry deleted', '');
    setSyncStatus('saved', 'Deleted');
  } catch (err) {
    console.error('Firestore delete error:', err);
    showToast('Delete failed: ' + err.message, 'error');
    setSyncStatus('error', 'Delete failed');
  }
}

// ── VIEW MODAL ────────────────────────────────────
window.viewEntry = function (id) {
  const e = entries.find(x => x.id === id);
  if (!e) return;
  editingId = id;

  const raw  = e.createdAt;
  const date = raw ? (raw?.toDate ? raw.toDate() : new Date(raw)).toISOString() : new Date().toISOString();

  document.getElementById('view-date').textContent    = formatDate(date);
  document.getElementById('view-title').textContent   = e.title || 'Untitled';
  document.getElementById('view-content').textContent = e.content;
  document.getElementById('view-mood-badge').textContent = e.mood || '';

  const emBadge = document.getElementById('view-emotion-badge');
  if (e.emotion) { emBadge.textContent = e.emotion; emBadge.classList.remove('hidden'); }
  else emBadge.classList.add('hidden');

  document.getElementById('view-modal').classList.remove('hidden');
};

window.closeViewModal    = function () { document.getElementById('view-modal').classList.add('hidden'); };
window.editFromView      = function () { closeViewModal(); openEditor(editingId); };
window.summarizeFromView = function () {
  closeViewModal();
  openEditor(editingId);
  setTimeout(() => generateSummary(), 250);
};

// ── API KEY MODAL ─────────────────────────────────
window.saveApiKey = function () {
  const key = document.getElementById('api-key-input').value.trim();
  if (!key.startsWith('sk-ant-')) {
    showToast('Key must start with sk-ant-', 'error'); return;
  }
  storeApiKey(key);   // sessionStorage only — defined in utils.js
  document.getElementById('api-modal').classList.add('hidden');
  showToast('API key saved ✓', 'success');
};

window.closeApiModal = function () {
  document.getElementById('api-modal').classList.add('hidden');
};

function requireApiKey(cb) {
  const key = getApiKey();
  if (key) { cb(key); return; }
  document.getElementById('api-key-input').value = '';
  document.getElementById('api-modal').classList.remove('hidden');
}

// ── CLAUDE API ────────────────────────────────────
async function callClaude(systemPrompt, userMsg, apiKey) {
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({
      model:      'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system:     systemPrompt,
      messages:   [{ role: 'user', content: userMsg }]
    })
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${resp.status}`);
  }
  const data = await resp.json();
  return data.content.map(b => b.text || '').join('');
}

// ── DETECT EMOTION ────────────────────────────────
window.detectEmotion = function () {
  const content = document.getElementById('entry-content').value.trim();
  if (!content) { showToast('Write an entry first ✍️', 'error'); return; }

  requireApiKey(async apiKey => {
    const btn = document.getElementById('btn-detect-emotion');
    btn.innerHTML = '<span class="spinner"></span><span>Analyzing…</span>';
    btn.classList.add('loading');

    try {
      const sys = `You are an empathetic emotion analyst. Analyze the emotional tone of the journal entry and respond ONLY with a JSON object:
{"primary":"Happy","secondary":["Grateful"],"confidence":92,"note":"One warm sentence."}
Emotions: Happy, Sad, Anxious, Angry, Calm, Excited, Melancholic, Reflective, Hopeful, Fearful, Grateful, Frustrated, Tired, Lonely, Nostalgic, Content.`;

      const raw  = await callClaude(sys, `Journal entry:\n\n${content}`, apiKey);
      const json = JSON.parse(raw.replace(/```json|```/g, '').trim());

      // Persist emotion back to Firestore
      if (editingId) {
        const emotionStr = `${emojiFor(json.primary)} ${json.primary}`;
        await updateDoc(
          doc(db, 'users', currentUser.uid, 'entries', editingId),
          { emotion: emotionStr, updatedAt: serverTimestamp() }
        );
      }

      showAiPanel('🧠 Emotion Detection', `
        <div class="emotion-result">${emojiFor(json.primary)} ${json.primary}</div>
        ${json.secondary?.length
          ? `<div style="margin:.5rem 0;font-size:.82rem;color:var(--text-sec)">Also: ${json.secondary.join(', ')}</div>`
          : ''}
        <div style="margin-top:.5rem;font-size:.85rem">${escHtml(json.note || '')}</div>
        <div style="margin-top:.5rem;font-size:.75rem;color:var(--text-dim)">Confidence: ${json.confidence}%</div>
      `, false);

    } catch (err) {
      showToast(`AI error: ${err.message}`, 'error');
    } finally {
      btn.innerHTML = '<i class="fas fa-brain"></i><span>Detect Emotion</span>';
      btn.classList.remove('loading');
    }
  });
};

function emojiFor(e) {
  const map = {
    Happy:'😊', Sad:'😢', Anxious:'😰', Angry:'😤', Calm:'😌', Excited:'🤩',
    Melancholic:'🌧️', Reflective:'🤔', Hopeful:'🌅', Fearful:'😨',
    Grateful:'🙏', Frustrated:'😣', Tired:'😴', Lonely:'🌑',
    Nostalgic:'📸', Content:'☕'
  };
  return map[e] || '💭';
}

// ── GENERATE SUMMARY ──────────────────────────────
window.generateSummary = function () {
  const content = document.getElementById('entry-content').value.trim();
  if (!content) { showToast('Write an entry first ✍️', 'error'); return; }

  requireApiKey(async apiKey => {
    const btn = document.getElementById('btn-summarize');
    btn.innerHTML = '<span class="spinner"></span><span>Summarizing…</span>';
    btn.classList.add('loading');

    try {
      const sys = `You are a thoughtful journal assistant. Summarize the diary entry in 2–3 sentences.
Write in third person, warmly and eloquently. Suitable for sharing on social media.
Start with an evocative phrase. Output ONLY the summary — no preamble.`;

      aiSummaryText = await callClaude(sys, `Diary entry:\n\n${content}`, apiKey);
      showAiPanel('✨ AI Summary', `<p>${escHtml(aiSummaryText)}</p>`, true);

    } catch (err) {
      showToast(`AI error: ${err.message}`, 'error');
    } finally {
      btn.innerHTML = '<i class="fas fa-magic"></i><span>AI Summary</span>';
      btn.classList.remove('loading');
    }
  });
};

// ── AI PANEL ─────────────────────────────────────
function showAiPanel(title, html, showShare) {
  document.getElementById('ai-panel-title').textContent = title;
  document.getElementById('ai-panel-content').innerHTML = html;
  document.getElementById('ai-panel').classList.remove('hidden');
  const row = document.getElementById('ai-share-row');
  showShare ? row.classList.remove('hidden') : row.classList.add('hidden');
}

window.closeAiPanel = function () {
  document.getElementById('ai-panel').classList.add('hidden');
};

// ── SHARING ───────────────────────────────────────
window.shareOn = function (platform) {
  const text = encodeURIComponent(aiSummaryText || '');
  const urls = {
    Twitter:  `https://twitter.com/intent/tweet?text=${text}`,
    Facebook: `https://www.facebook.com/sharer/sharer.php?u=https://goldenhourjournal.app&quote=${text}`,
    WhatsApp: `https://api.whatsapp.com/send?text=${text}`
  };
  if (urls[platform]) window.open(urls[platform], '_blank', 'width=600,height=400');
};

window.copySummary = function () {
  navigator.clipboard.writeText(aiSummaryText)
    .then(()  => showToast('Summary copied ✓', 'success'))
    .catch(()  => showToast('Could not copy — please copy manually', 'error'));
};

// ── KEYBOARD SHORTCUTS ────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!document.getElementById('editor-modal').classList.contains('hidden')) closeEditor();
    if (!document.getElementById('view-modal').classList.contains('hidden'))   closeViewModal();
    if (!document.getElementById('api-modal').classList.contains('hidden'))    closeApiModal();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    if (!document.getElementById('editor-modal').classList.contains('hidden')) {
      e.preventDefault();
      saveEntry();
    }
  }
});
