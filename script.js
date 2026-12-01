import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, query, where, getDocs, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

/* ===== 1. PASTE YOUR FIREBASE CONFIG HERE (see README.md) ===== */
const firebaseConfig = {
  apiKey: "AIzaSyBCnBTZYnLGzgsH5qR5GrO79jUSRqT-hPM",
  authDomain: "exposed-b725a.firebaseapp.com",
  projectId: "exposed-b725a",
  storageBucket: "exposed-b725a.firebasestorage.app",
  messagingSenderId: "970868215638",
  appId: "1:970868215638:web:1685dd42676c67902fd0f7",
  measurementId: "G-7TCX43LT74"
};
/* true = Firebase Storage (needs Blaze plan). false = compressed photo saved inside Firestore (free Spark plan). */
const USE_STORAGE = true;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const fmt = d => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
let db, auth, storage, uid = null, file = null, entries = [];

const busy = on => $("loader").classList.toggle("on", on);
function toast(m, err) { const t = $("toast"); t.textContent = m; t.className = "toast on" + (err ? " err" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = "toast", 3800); }

/* ---------- fictional data generator ---------- */
const FIRST = "Nusrat Tasnim Farhana Sadia Mim Anika Tania Rumana Shirin Nabila Lamia Jannat Sumaiya Ritu Mahi Puja Samira Tahmina Rafia Orpita Ishrat Nadia Sharmin Afsana Mouri Priya Sabrina Tithi Zarin Rima Sraboni Fariha Labiba Maliha Nowshin Moushumi Aysha Bristy Dola Eshita".split(" ");
const LAST = "Akter Rahman Khatun Islam Chowdhury Sultana Begum Hossain Jahan Haque Ahmed Siddique Parvin Karim Mondal Sarker Tabassum Biswas Das Roy".split(" ");
function generate() {
  const n = Math.min(60, Math.max(10, +$("count").value || 55));
  const span = +$("range").value * 365 * 864e5, used = new Set(), out = [];
  while (out.length < n) {
    const nm = pick(FIRST) + " " + pick(LAST);
    if (used.has(nm)) continue; used.add(nm);
    out.push({ n: nm, d: new Date(Date.now() - Math.random() * span).toISOString().slice(0, 10) });
  }
  entries = out.sort((a, b) => b.d.localeCompare(a.d)); renderPreview();
}
function renderPreview() {
  $("list").innerHTML = entries.map((e, i) => `<div><span>${esc(e.n)} · ${fmt(e.d)}</span><button type="button" data-rm="${i}" aria-label="Remove">×</button></div>`).join("");
}
$("list").onclick = e => { const i = e.target.dataset.rm; if (i !== undefined) { entries.splice(+i, 1); renderPreview(); } };
$("shuffle").onclick = generate;
$("count").onchange = $("range").onchange = generate;

/* ---------- photo ---------- */
function resize(f, max, q) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); c.toBlob(b => b ? res(b) : rej(new Error("Image error")), "image/jpeg", q);
    };
    img.onerror = () => rej(new Error("Could not read that image"));
    img.src = URL.createObjectURL(f);
  });
}
const toDataURL = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
$("photo").onchange = e => {
  const f = e.target.files[0]; file = null;
  if (!f) { $("prev").textContent = "No photo selected"; return; }
  if (!f.type.startsWith("image/")) { toast("Please choose an image file", true); e.target.value = ""; return; }
  if (f.size > 15e6) { toast("Image too large (max 15 MB)", true); e.target.value = ""; return; }
  file = f; $("prev").innerHTML = `<img alt="Preview" src="${URL.createObjectURL(f)}">`;
};

/* ---------- create ---------- */
const link = id => location.origin + location.pathname + "#/expose/" + id;
$("form").onsubmit = async ev => {
  ev.preventDefault();
  if (!uid) return toast("Not connected to Firebase yet", true);
  if (!file) return toast("Please add a photo", true);
  if (!$("c1").checked || !$("c2").checked) return toast("Both confirmations are required", true);
  if (!entries.length) generate();
  const btn = ev.submitter; btn.disabled = true; busy(true);
  try {
    const name = $("name").value.trim(), nick = $("nick").value.trim();
    const slug = (nick || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "file";
    const id = slug + "-" + Math.random().toString(36).slice(2, 7);
    let photoURL = "", photoPath = "", photoData = "";
    if (USE_STORAGE) {
      photoPath = `photos/${uid}/${id}.jpg`; const r = ref(storage, photoPath);
      await uploadBytes(r, await resize(file, 900, .82), { contentType: "image/jpeg" });
      photoURL = await getDownloadURL(r);
    } else photoData = await toDataURL(await resize(file, 420, .6));
    const days = +$("expiry").value;
    await setDoc(doc(db, "profiles", id), {
      ownerId: uid, name, nickname: nick, note: $("note").value.trim(),
      title: document.querySelector('input[name=title]:checked').value, accent: $("accent").value,
      entries, photoURL, photoPath, photoData, published: true, consent: true,
      createdAt: Timestamp.now(), expiresAt: days ? Timestamp.fromMillis(Date.now() + days * 864e5) : null
    });
    toast("Expose published ✓"); $("form").reset(); file = null; $("prev").textContent = "No photo selected"; generate();
    await loadMine(); location.hash = "#/expose/" + id;
  } catch (e) { console.error(e); toast("Failed: " + (e.code || e.message), true); }
  btn.disabled = false; busy(false);
};

/* ---------- my files ---------- */
async function loadMine() {
  const box = $("mine");
  if (!uid) { box.innerHTML = '<p class="muted">Not connected.</p>'; return; }
  try {
    const snap = await getDocs(query(collection(db, "profiles"), where("ownerId", "==", uid)));
    const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);
    if (!rows.length) { box.innerHTML = '<p class="muted">No files yet. Create your first one above.</p>'; return; }
    box.innerHTML = rows.map(r => {
      const exp = r.expiresAt ? (r.expiresAt.toMillis() < Date.now() ? "EXPIRED" : "expires " + r.expiresAt.toDate().toLocaleDateString()) : "no expiry";
      return `<div class="mine-row"><b>${esc(r.title)} — ${esc(r.name)}</b><small>${esc(link(r.id))} · ${exp}</small>
      <div class="acts" data-id="${esc(r.id)}" data-path="${esc(r.photoPath)}" data-name="${esc(r.name)}">
      <button data-a="open">Open</button><button data-a="copy">Copy link</button><button data-a="wa">WhatsApp</button><button data-a="share">Share</button><button data-a="del" class="del">Delete</button></div></div>`;
    }).join("");
  } catch (e) { box.innerHTML = `<p class="muted">Could not load files (${esc(e.code || e.message)}).</p>`; }
}
$("mine").onclick = async e => {
  const a = e.target.dataset.a, p = e.target.parentElement; if (!a) return;
  const id = p.dataset.id, url = link(id), msg = "Open this fictional joke file: " + url;
  if (a === "open") location.hash = "#/expose/" + id;
  if (a === "copy") { try { await navigator.clipboard.writeText(url); toast("Link copied ✓"); } catch { prompt("Copy this link:", url); } }
  if (a === "wa") window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank");
  if (a === "share") navigator.share ? navigator.share({ title: "EXPOSED", text: "Fictional joke file", url }).catch(() => { }) : toast("Sharing not supported — use Copy link", true);
  if (a === "del") {
    if (!confirm(`Delete the file for ${p.dataset.name}? The link will stop working.`)) return;
    busy(true);
    try {
      await deleteDoc(doc(db, "profiles", id));
      if (p.dataset.path) await deleteObject(ref(storage, p.dataset.path)).catch(() => { });
      toast("Deleted"); await loadMine();
    } catch (err) { toast("Delete failed: " + (err.code || err.message), true); }
    busy(false);
  }
};

/* ---------- public expose page ---------- */
async function showExpose(id) {
  const el = $("expose"); el.innerHTML = '<p class="state">Retrieving file…</p>'; busy(true);
  try {
    const s = await getDoc(doc(db, "profiles", id));
    if (!s.exists()) throw new Error("missing");
    const p = s.data(), acc = /^#[0-9a-f]{6}$/i.test(p.accent) ? p.accent : "#c1121f", src = p.photoURL || p.photoData;
    el.innerHTML = `<div class="banner">⚠ FICTIONAL SATIRE — every name and date on this page is randomly generated. None of it is real.</div>
    <article class="file" style="--accent:${acc}">
      <div class="meta"><span>FILE NO. ${esc(id.toUpperCase())}</span><span>CLASSIFIED*</span></div>
      <div class="photo" id="ph">${src ? `<img alt="Profile photo" src="${esc(src)}">` : "PHOTO UNAVAILABLE"}</div>
      <div class="stamp">${esc(p.title)}</div>
      <h1>${esc(p.name)}</h1>${p.nickname ? `<p class="nick">a.k.a. “${esc(p.nickname)}”</p>` : ""}
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}
      <h3>Index of fictional entries · ${p.entries.length}</h3>
      <ol class="list">${p.entries.map((x, i) => `<li style="--i:${Math.min(i, 20)}"><b>${String(i + 1).padStart(3, "0")}</b><span>${esc(x.n)}</span><time>${fmt(x.d)}</time></li>`).join("")}</ol>
      <p class="disc">*Joke created by a friend. Names are randomly generated and any resemblance to real people is coincidence. Not evidence, not fact.</p>
    </article><a href="#/"><button>Make your own joke file</button></a>`;
    const img = el.querySelector(".photo img"); if (img) img.onerror = () => $("ph").textContent = "PHOTO UNAVAILABLE";
    document.title = p.title + " — " + p.name + " | EXPOSED";
  } catch (e) {
    el.innerHTML = `<div class="state"><h2>File not found</h2><p>This link is invalid, has expired, or was deleted by its creator.</p><a href="#/"><button>Back to home</button></a></div>`;
  }
  busy(false);
}

/* ---------- router & init ---------- */
function route() {
  const h = location.hash, m = h.match(/^#\/expose\/([a-z0-9-]{3,60})$/i);
  window.scrollTo(0, 0);
  if (m) { $("home").hidden = true; $("expose").hidden = false; showExpose(m[1]); }
  else if (h.startsWith("#/expose")) { $("home").hidden = true; $("expose").hidden = false; $("expose").innerHTML = '<div class="state"><h2>Invalid link</h2><p>That address isn’t a valid file link.</p><a href="#/"><button>Back to home</button></a></div>'; }
  else { $("home").hidden = false; $("expose").hidden = true; document.title = "EXPOSED — Archive of Fiction"; if (h === "#my") $("my").scrollIntoView(); }
}
async function init() {
  generate();
  if (firebaseConfig.apiKey.startsWith("YOUR")) { toast("Add your Firebase config in script.js (see README)", true); $("mine").innerHTML = '<p class="muted">Firebase not configured.</p>'; if (location.hash.startsWith("#/expose")) route(); return; }
  const app = initializeApp(firebaseConfig); auth = getAuth(app); db = getFirestore(app); if (USE_STORAGE) storage = getStorage(app);
  busy(true);
  try { uid = (await signInAnonymously(auth)).user.uid; } catch (e) { toast("Sign-in failed — enable Anonymous auth in Firebase", true); }
  busy(false); route(); loadMine();
}
window.addEventListener("hashchange", () => { route(); if (location.hash === "#/" || !location.hash) loadMine(); });
init();
