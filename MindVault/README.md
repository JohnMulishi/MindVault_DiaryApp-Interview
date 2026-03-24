# 🌅 MindVault Journal

A mobile-friendly diary web app — Firebase Auth + Firestore backend, AI-powered emotion detection and summary via Anthropic Claude.

---

## Core Requirements:
---
I have managed to make an app that support some of the feautures but not all :

✅ User Registration and Logins
❌ Social media registration ( managed to use Google)
✅ Diary Entry Management
⌛ LLM - Powered Summary Sharing
⌛ Emotion Detection

---

## 📃 Assumptions Made
----
- Users have a modern web browser (Chrome, Edge, Firefox).
- Internet connection is available .
- Basic authentication (login/signup) is implemented or planned.
- Data storage is either: Backend database (firebase).
- The app is designed for personal use, not multi-user enterprise scale (unless extended).
- the user is having access to claude Ai, so he?she can generate key to access the AI version of the app. 

----

## 📁 Project wirefranes
-----
wireframes sketch that roughly hsow the screen designs for the MindVault diary app ( images of wireframes are attached)
  1. Screen 1----- SignIn page
  2. Screen 2----- Registering page
  3. Screen 3----- Home Screen without an entry
  4. Screen 4----- Hone Screen with an entry
  5. Screen 5----- An entry screen
  
------

## 📁 Project Structure

```
/
├── index.html              ← Authentication page (login / register)
├── app.html                ← Journal entries page
├──
│   ├── base.css            ← Shared variables, reset, buttons, inputs, modals, toast
│   ├── auth.css            ← Auth page styles
│   └── app.css             ← Entries page styles
└──
    ├── firebase-config.js  ← YOUR credentials go here (ES module)
    ├── utils.js            ← Shared UI helpers (toast, canvas, dates, escHtml)
    ├── auth.js             ← Firebase Auth logic (ES module)
    └── app.js              ← Firestore CRUD + AI logic (ES module)
```

---


## 🚀 Running the App

```bash
# Option A — npx serve (recommended)
npx serve .

# Option B — Python
python3 -m http.server 8080

# Option C — VS Code Live Server extension
# Right-click index.html → Open with Live Server
```

---

## 🏗 Architecture Notes

| Concern | Solution |
|---|---|
| Authentication | Firebase Auth — email/password + Google + Facebook OAuth |
| Data storage | Firestore — subcollection `users/{uid}/entries/{entryId}` |
| Real-time sync | `onSnapshot` listener — entries update instantly across tabs |
| Session management | Firebase Auth's built-in persistence (no localStorage needed) |
| AI key storage | `sessionStorage` only — never persisted or sent to any server |
| Module system | ES Modules (`type="module"`) — Firebase SDK loaded from CDN |

### Firestore data model
```
users/
  {uid}/
    entries/
      {entryId}/
        title:     string
        content:   string
        mood:      string   ("😊 Happy")
        emotion:   string   ("😊 Happy" — AI detected)
        createdAt: Timestamp
        updatedAt: Timestamp
```

### Security
- Firestore rules enforce that users can only read/write their own entries
- Passwords are managed entirely by Firebase Auth (never stored by the app)
- The Anthropic API key lives in `sessionStorage` and is tab-scoped

### Can Be Extended
- use of Backend (Django)
- Multi -user aunthentication
- smooth AI mood tracking
- Searching and tagging
