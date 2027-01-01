const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx2AhPSSEUcjpFqpuwkShoe4m6IpzeTa396ApvOWYRudYs7UyshjK1afyhEDcDDxeoHKA/exec";
const FORMSUBMIT_URL = "https://formsubmit.co/ajax/piixshop03@gmail.com";
const PINTEREST_URL = "https://pin.it/6ITYiS98H";

const firebaseConfig = {
  apiKey: "AIzaSyBnMHC0yrLvuX8dUkzOtD5w8xWzpKVdTK8",
  authDomain: "piixshop.firebaseapp.com",
  projectId: "piixshop",
  storageBucket: "piixshop.firebasestorage.app",
  messagingSenderId: "1090921361728",
  appId: "1:1090921361728:web:d27c77fe8bb41798fb8aa5",
  measurementId: "G-L82TLJ2BVM"
};

let db = null;
let auth = null;
let isSubmitting = false;
let approvalUnsub = null;
let activeCategoryFilter = "";
let offerTimer = null;

try {
  if (typeof firebase !== "undefined" && firebaseConfig.apiKey && firebaseConfig.apiKey !== "YOUR_API_KEY") {
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    auth = firebase.auth();
  }
} catch (e) {
  console.error("FIREBASE_INIT_ERR:", e);
}

const INDIAN_LANGUAGES = [
  { code: "en", label: "English", dir: "ltr" }, { code: "hi", label: "हिन्दी (Hindi)", dir: "ltr" }, { code: "ur", label: "اردو (Urdu)", dir: "rtl" },
  { code: "bn", label: "বাংলা (Bengali)", dir: "ltr" }, { code: "mr", label: "मराठी (Marathi)", dir: "ltr" }, { code: "te", label: "తెలుగు (Telugu)", dir: "ltr" },
  { code: "ta", label: "தமிழ் (Tamil)", dir: "ltr" }, { code: "gu", label: "ગુજરાતી (Gujarati)", dir: "ltr" }, { code: "kn", label: "ಕನ್ನಡ (Kannada)", dir: "ltr" },
  { code: "or", label: "ଓଡ଼ିଆ (Odia)", dir: "ltr" }, { code: "ml", label: "മലയാളം (Malayalam)", dir: "ltr" }, { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)", dir: "ltr" },
  { code: "as", label: "অসমীয়া (Assamese)", dir: "ltr" }, { code: "mai", label: "मैथिली (Maithili)", dir: "ltr" }, { code: "sa", label: "संस्कृतम् (Sanskrit)", dir: "ltr" },
  { code: "kok", label: "कोंकणी (Konkani)", dir: "ltr" }, { code: "doi", label: "डोगरी (Dogri)", dir: "ltr" }, { code: "mni", label: "মৈতৈলোন্ (Manipuri)", dir: "ltr" },
  { code: "ne", label: "नेपाली (Nepali)", dir: "ltr" }, { code: "brx", label: "बड़ो (Bodo)", dir: "ltr" }, { code: "sat", label: "ᱥᱟᱱᱛᱟᱲᱤ (Santali)", dir: "ltr" },
  { code: "sd", label: "سنڌي (Sindhi)", dir: "rtl" }, { code: "ks", label: "कॉशुर / کٲشُر (Kashmiri)", dir: "rtl" }
];

function byId(id) { return document.getElementById(id); }
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function safeJsonParse(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch { return fallback; }
}
function normalizeCategory(raw) { return (raw || "").trim().replace(/\s+/g, " "); }
function isValidPhone(val) { return /^\+?[0-9]{10,15}$/.test((val || "").replace(/[\s-]/g, "")); }

let state = {
  projects: safeJsonParse("piix_projects_cache", []),
  offers: safeJsonParse("piix_offers_cache", []),
  customCategories: safeJsonParse("piix_custom_cats", []),
  cart: safeJsonParse("piix_cart", []),
  notifications: safeJsonParse("piix_notifs", []),
  account: safeJsonParse("piix_account", { uid: "", status: "approved", shopName: "", email: "", whatsapp: "", rulesAccepted: true }),
  notifPref: localStorage.getItem("piix_notif_pref"),
  lang: localStorage.getItem("piix_lang") || "en"
};

function saveLocalState() {
  try {
    localStorage.setItem("piix_projects_cache", JSON.stringify(state.projects.slice(0, 40)));
    localStorage.setItem("piix_offers_cache", JSON.stringify(state.offers.slice(0, 15)));
    localStorage.setItem("piix_custom_cats", JSON.stringify(state.customCategories));
    localStorage.setItem("piix_cart", JSON.stringify(state.cart));
    localStorage.setItem("piix_notifs", JSON.stringify(state.notifications.slice(0, 50)));
    localStorage.setItem("piix_account", JSON.stringify(state.account));
    localStorage.setItem("piix_lang", state.lang);
  } catch (e) {
    console.warn("LOCAL_STORAGE_LIMIT:", e.message);
  }
}

function runSplashOnce() {
  if (sessionStorage.getItem("piix_splash_seen") === "1") return;
  sessionStorage.setItem("piix_splash_seen", "1");
  const splash = byId("splashScreen");
  if (!splash) return;
  splash.classList.remove("hidden");
  setTimeout(() => splash.classList.add("hidden"), 2000);
}

function renderLanguageList() {
  const box = byId("indianLangList");
  if (!box) return;
  box.innerHTML = INDIAN_LANGUAGES.map(l =>
    `<button type="button" class="btn-outline lang-btn ${state.lang === l.code ? "active" : ""}" onclick="setLanguage('${l.code}')">${escapeHtml(l.label)}</button>`
  ).join("");
}
function applyLanguage() {
  const found = INDIAN_LANGUAGES.find(l => l.code === state.lang) || INDIAN_LANGUAGES[0];
  document.documentElement.lang = found.code;
  document.documentElement.dir = found.dir;
  renderLanguageList();
}
function setLanguage(code) {
  state.lang = code;
  saveLocalState();
  applyLanguage();
  const found = INDIAN_LANGUAGES.find(l => l.code === code);
  showTopAlert(`Language set: ${found ? found.label : code}`);
}

function navigateTo(page, param = null) {
  const nextHash = param ? `#${page}/${encodeURIComponent(param)}` : `#${page}`;
  if (window.location.hash !== nextHash) window.location.hash = nextHash;
  else renderRoute();
}
function renderRoute() {
  if (!window.location.hash) history.replaceState(null, "", "#home");
  const rawHash = (window.location.hash || "#home").slice(1);
  const [page, param] = rawHash.split("/");
  const decodedParam = param ? decodeURIComponent(param) : null;
  document.querySelectorAll(".page-view").forEach(el => el.classList.add("hidden"));
  (byId(`page-${page}`) || byId("page-home"))?.classList.remove("hidden");
  if (page === "home" || !page) renderHome();
  if (page === "product" && decodedParam) renderProductDetail(decodedParam);
  if (page === "shop" && decodedParam) renderShopPage(decodedParam);
  if (page === "account") renderAccountStep();
  if (page === "cart") renderCart();
  if (page === "notifications") renderNotifications();
  if (page === "categories") renderCategoriesGrid("allCategoriesPageGrid");
  if (page === "language") renderLanguageList();
  updateBadges();
}
window.addEventListener("hashchange", renderRoute);

document.addEventListener("DOMContentLoaded", () => {
  runSplashOnce();
  applyLanguage();
  restorePublishDraft();
  bindPublishDraftListeners();
  renderAllCategoriesUI();
  if (localStorage.getItem("piix_drawer_open") === "1") toggleDrawer(true);
  if (state.notifPref === null) byId("notifPromptModal")?.classList.remove("hidden");

  if (auth) {
    auth.onAuthStateChanged(user => {
      if (user) {
        state.account.uid = user.uid;
        state.account.email = user.email || state.account.email;
        state.account.status = "approved";
        if (!state.account.shopName && user.email) state.account.shopName = user.email.split("@")[0];
        saveLocalState();
        listenAccountApproval(user.uid);
      } else {
        state.account.uid = "";
        saveLocalState();
      }
      if ((window.location.hash || "").startsWith("#account")) renderAccountStep();
    });
  }
  listenLiveProjects();
  listenLiveOffers();
  startOfferAutoScroll();
  renderRoute();
});

function getVisibleProjects() { return state.projects.filter(p => !p.hidden); }

function toggleSearchBar(forceState = null) {
  const panel = byId("searchBarPanel");
  if (!panel) return;
  const shouldOpen = forceState !== null ? forceState : panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !shouldOpen);
  if (shouldOpen) byId("globalSearchInput")?.focus();
}
function runSearchQuery(q) {
  const box = byId("searchResultsBox");
  if (!box) return;
  const query = (q || "").trim().toLowerCase();
  if (!query) { box.classList.add("hidden"); box.innerHTML = ""; return; }
  const matches = getVisibleProjects().filter(p =>
    (p.title || "").toLowerCase().includes(query) ||
    (p.shop || "").toLowerCase().includes(query) ||
    (p.category || "").toLowerCase().includes(query)
  );
  box.innerHTML = matches.length
    ? matches.map(p => `<div class="search-result-item" onclick="selectSearchedProject('${escapeHtml(p.id)}')"><span>${escapeHtml(p.title)}</span><strong>₹${Number(p.price || 0)}</strong></div>`).join("")
    : `<div class="search-result-item">No matching projects</div>`;
  box.classList.remove("hidden");
}
function selectSearchedProject(id) {
  const input = byId("globalSearchInput");
  if (input) input.value = "";
  byId("searchResultsBox")?.classList.add("hidden");
  toggleSearchBar(false);
  navigateTo("product", id);
}

function getAllCategories() {
  const map = new Map();
  [...state.customCategories, ...getVisibleProjects().map(p => p.category)].forEach(raw => {
    const clean = normalizeCategory(raw);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!map.has(key)) map.set(key, clean);
  });
  return [...map.values()];
}
function makeCatArt(name) { return `https://via.placeholder.com/120/4a0e17/ffffff?text=${encodeURIComponent((name || "Item").slice(0, 8))}`; }
function renderAllCategoriesUI() {
  renderCategoriesGrid("drawerCategoriesGrid");
  renderCategoriesGrid("allCategoriesPageGrid");
  renderCategoryStrip("homeCategoryStrip");
  renderCategoryStrip("detailCategoryStrip");
}
function renderCategoriesGrid(id) {
  const el = byId(id);
  if (!el) return;
  const cats = getAllCategories();
  el.innerHTML = cats.length
    ? cats.map(c => `<div class="cat-square-item" onclick="filterByCategory('${encodeURIComponent(c)}')"><img src="${makeCatArt(c)}" alt="${escapeHtml(c)}" loading="lazy" /><span>${escapeHtml(c)}</span></div>`).join("")
    : `<div style="grid-column:1/-1;font-size:0.8rem;color:#666;">No categories yet</div>`;
}
function renderCategoryStrip(id) {
  const el = byId(id);
  if (!el) return;
  const cats = getAllCategories().slice(0, 14);
  el.innerHTML = cats.map(c => `<div class="cat-square-item" onclick="filterByCategory('${encodeURIComponent(c)}')"><img src="${makeCatArt(c)}" alt="${escapeHtml(c)}" loading="lazy" /><span>${escapeHtml(c)}</span></div>`).join("");
}
function filterByCategory(encodedCat) {
  activeCategoryFilter = decodeURIComponent(encodedCat).trim().toLowerCase();
  navigateTo("home");
}

function listenLiveProjects() {
  if (!db) return;
  db.collection("projects").orderBy("createdAt", "desc").onSnapshot(snap => {
    state.projects = snap.docs.map(doc => {
      const data = doc.data() || {};
      return { ...data, id: doc.id, hidden: Boolean(data.hidden), stock: data.stock || "in_stock" };
    });
    saveLocalState();
    renderAllCategoriesUI();
    renderRoute();
  }, err => console.error("PROJECTS_SNAP_ERR:", err));
}
function listenLiveOffers() {
  if (!db) return;
  db.collection("offers").orderBy("expiresAt", "desc").onSnapshot(snap => {
    const now = Date.now();
    state.offers = snap.docs.map(doc => ({ ...(doc.data() || {}), id: doc.id })).filter(o => o.expiresAt > now);
    saveLocalState();
    renderOffers();
  }, err => console.error("OFFERS_SNAP_ERR:", err));
}

function startOfferAutoScroll() {
  if (offerTimer) clearInterval(offerTimer);
  offerTimer = setInterval(() => {
    const track = byId("offerTrack");
    if (!track || track.scrollWidth <= track.clientWidth) return;
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) track.scrollLeft = 0;
    else track.scrollLeft += track.clientWidth * 0.5;
  }, 4500);
}

function setNotificationPref(allow) {
  state.notifPref = allow ? "on" : "off";
  localStorage.setItem("piix_notif_pref", state.notifPref);
  byId("notifPromptModal")?.classList.add("hidden");
  if (allow && "Notification" in window) Notification.requestPermission();
}
function showTopAlert(msg) {
  const b = byId("topAlertBanner");
  const t = byId("topAlertText");
  if (!b || !t) return;
  t.textContent = msg;
  b.classList.remove("hidden");
  setTimeout(() => b.classList.add("hidden"), 4500);
}
function closeTopAlert() { byId("topAlertBanner")?.classList.add("hidden"); }
function pushNotification(text) {
  state.notifications.unshift({ text, time: new Date().toLocaleString() });
  saveLocalState();
  updateBadges();
  if (state.notifPref === "on") showTopAlert(text);
}
function updateBadges() {
  const cBadge = byId("cartBadge");
  const nBadge = byId("notifBadge");
  if (cBadge) cBadge.textContent = state.cart.length;
  if (nBadge) {
    nBadge.textContent = state.notifications.length;
    nBadge.classList.toggle("hidden", state.notifications.length === 0);
  }
}
function toggleDrawer(forceState = null) {
  const drawer = byId("sideDrawer");
  if (!drawer) return;
  const open = forceState !== null ? forceState : !drawer.classList.contains("open");
  drawer.classList.toggle("open", open);
  byId("drawerBackdrop")?.classList.toggle("hidden", !open);
  localStorage.setItem("piix_drawer_open", open ? "1" : "0");
}

function renderOffers() {
  const track = byId("offerTrack");
  if (!track) return;
  if (!state.offers.length) { track.innerHTML = `<div class="empty-state" style="width:100%;padding:14px;">No active offer posts.</div>`; return; }
  track.innerHTML = state.offers.map((o, i) =>
    `<div class="offer-card"><img src="${escapeHtml(o.image)}" alt="${escapeHtml(o.title || "Offer")}" loading="lazy" /><div class="offer-meta">Day ${i + 1} • ${Number(o.duration || 24)}h</div></div>`
  ).join("");
}
function renderProjectCard(p) {
  const stock = p.stock === "sold" ? "sold" : "in_stock";
  const thumb = (p.images && p.images[0]) || makeCatArt(p.category || "Item");
  return `<div class="product-card" onclick="navigateTo('product','${escapeHtml(p.id)}')">
    <img src="${escapeHtml(thumb)}" alt="${escapeHtml(p.title)}" loading="lazy" />
    <span class="stock-tag ${stock}">${stock === "sold" ? "Sold" : "In Stock"}</span>
    <div class="product-title">${escapeHtml(p.title)}</div>
    <div class="product-price">₹${Number(p.price || 0)}</div>
  </div>`;
}
function renderHome() {
  renderOffers();
  const baseList = getVisibleProjects();
  const visible = activeCategoryFilter
    ? baseList.filter(p => normalizeCategory(p.category).toLowerCase() === activeCategoryFilter)
    : baseList;
  const topCount = window.innerWidth >= 900 ? 20 : 8;
  const topGrid = byId("homeGridTop");
  const bottomGrid = byId("homeGridBottom");
  const emptyNotice = byId("emptyProjectsNotice");
  if (!topGrid || !bottomGrid) return;
  if (!visible.length) { topGrid.innerHTML = ""; bottomGrid.innerHTML = ""; emptyNotice?.classList.remove("hidden"); return; }
  emptyNotice?.classList.add("hidden");
  topGrid.innerHTML = visible.slice(0, topCount).map(renderProjectCard).join("");
  bottomGrid.innerHTML = visible.slice(topCount).map(renderProjectCard).join("");
}
function renderProductDetail(id) {
  const p = state.projects.find(x => x.id === id);
  const c = byId("productDetailContainer");
  if (!c) return;
  if (!p) { c.innerHTML = "<p>Project not found.</p>"; return; }
  const imgs = p.images && p.images.length ? p.images : [makeCatArt(p.category || "Item")];
  const waDigits = (p.whatsapp || "").replace(/\D/g, "");
  c.innerHTML = `
    <div class="detail-images-slider">${imgs.map(src => `<img src="${escapeHtml(src)}" loading="lazy" />`).join("")}</div>
    <h2>${escapeHtml(p.title)}</h2>
    <span class="stock-tag ${p.stock === "sold" ? "sold" : "in_stock"}">${p.stock === "sold" ? "Sold" : "In Stock"}</span>
    <p>${escapeHtml(p.details)}</p>
    <div style="font-size:1.3rem;font-weight:bold;color:#4a0e17;">₹${Number(p.price || 0)}</div>
    <div class="detail-actions-row">
      <div class="action-group-left">
        <button type="button" class="action-btn" onclick="addToCart('${escapeHtml(p.id)}')">Cart</button>
        <button type="button" class="action-btn" onclick="openShareModal('${escapeHtml(p.title)}')">Share</button>
        <a class="action-btn" href="https://wa.me/${encodeURIComponent(waDigits)}" target="_blank" rel="noopener">WhatsApp</a>
      </div>
      <div class="star-rating" id="starBox">${[1,2,3,4,5].map(n => `<span onclick="rateProject('${escapeHtml(p.id)}',${n})"><i class="fa-solid fa-star"></i></span>`).join("")}</div>
    </div>
    <div class="shop-center-link" onclick="navigateTo('shop','${encodeURIComponent(p.shop || "")}')">${escapeHtml(p.shop)}</div>
  `;
}
function addToCart(id) {
  const p = state.projects.find(x => x.id === id);
  if (p && !state.cart.some(c => c.id === id)) { state.cart.push(p); saveLocalState(); updateBadges(); showTopAlert("Added to cart."); }
}
function rateProject(id, stars) {
  document.querySelectorAll("#starBox span").forEach((el, i) => el.classList.toggle("active", i < stars));
  showTopAlert(`Rated ${stars} stars.`);
}
function openShareModal(title) {
  const u = encodeURIComponent(location.href);
  const t = encodeURIComponent(title);
  const box = byId("shareButtonsContainer");
  if (box) {
    box.innerHTML = `
      <a href="https://wa.me/?text=${t}%20${u}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i></a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener"><i class="fa-brands fa-facebook"></i></a>
      <a href="${PINTEREST_URL}" target="_blank" rel="noopener"><i class="fa-brands fa-pinterest"></i></a>
      <a href="https://t.me/share/url?url=${u}&text=${t}" target="_blank" rel="noopener"><i class="fa-brands fa-telegram"></i></a>
      <a href="https://twitter.com/intent/tweet?text=${t}&url=${u}" target="_blank" rel="noopener"><i class="fa-brands fa-x-twitter"></i></a>
    `;
  }
  byId("shareModal")?.classList.remove("hidden");
}
function closeShareModal() { byId("shareModal")?.classList.add("hidden"); }

function canManageProject(project) {
  const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
  return Boolean(uid && project.ownerUid === uid);
}
function renderShopPage(shopName) {
  const titleEl = byId("shopPageTitle");
  const gridEl = byId("shopProjectsGrid");
  if (titleEl) titleEl.textContent = `${shopName} Projects`;
  if (!gridEl) return;
  const list = state.projects.filter(p => p.shop === shopName && (canManageProject(p) || !p.hidden));
  gridEl.innerHTML = list.length
    ? list.map(p => `<div class="shop-mini-row">
        <img class="shop-mini-thumb" src="${escapeHtml((p.images && p.images[0]) || makeCatArt(p.category || "Item"))}" alt="${escapeHtml(p.title)}" loading="lazy" onclick="navigateTo('product','${escapeHtml(p.id)}')" />
        <div class="shop-mini-info" onclick="navigateTo('product','${escapeHtml(p.id)}')">
          <div><strong>${escapeHtml(p.title)}</strong></div>
          <div>₹${Number(p.price || 0)} • ${p.stock === "sold" ? "Sold" : "In Stock"} • ${p.hidden ? "Hidden" : "Live"}</div>
        </div>
        ${canManageProject(p) ? `<div class="shop-mini-actions">
          <button type="button" class="mini-btn" onclick="editPriceAndStock('${escapeHtml(p.id)}')">Edit Price/Stock</button>
          <button type="button" class="mini-btn" onclick="toggleProjectHidden('${escapeHtml(p.id)}', ${!p.hidden})">${p.hidden ? "Unhide" : "Hide"}</button>
          <button type="button" class="mini-btn danger" onclick="removeProjectPost('${escapeHtml(p.id)}')">Remove</button>
        </div>` : ""}
      </div>`).join("")
    : `<p style="padding:12px;">No posts found for this shop.</p>`;
}

async function editPriceAndStock(id) {
  const target = state.projects.find(p => p.id === id);
  if (!target || !canManageProject(target)) return;
  const newPriceStr = prompt("Enter new price (₹):", target.price);
  if (newPriceStr === null) return;
  const newPrice = Number(newPriceStr);
  if (!newPrice || newPrice <= 0) return alert("Invalid price.");
  const nextStock = target.stock === "sold" ? "in_stock" : "sold";
  const stockVal = confirm(`Switch stock to ${nextStock === "sold" ? "Sold" : "In Stock"}?`) ? nextStock : (target.stock || "in_stock");
  target.price = newPrice;
  target.stock = stockVal;
  if (db) await db.collection("projects").doc(id).update({ price: newPrice, stock: stockVal });
  saveLocalState();
  renderRoute();
  showTopAlert("Updated price/stock.");
}
async function toggleProjectHidden(id, nextHidden) {
  const target = state.projects.find(p => p.id === id);
  if (!target || !canManageProject(target)) return;
  target.hidden = nextHidden;
  if (db) await db.collection("projects").doc(id).update({ hidden: nextHidden });
  saveLocalState();
  renderAllCategoriesUI();
  renderRoute();
  showTopAlert(nextHidden ? "Post hidden." : "Post visible.");
}
async function removeProjectPost(id) {
  const target = state.projects.find(p => p.id === id);
  if (!target || !canManageProject(target)) return;
  if (!confirm("Remove this post permanently?")) return;
  state.projects = state.projects.filter(p => p.id !== id);
  if (db) await db.collection("projects").doc(id).delete();
  saveLocalState();
  renderAllCategoriesUI();
  renderRoute();
  showTopAlert("Post removed.");
}

function switchAuthTab(tab) {
  byId("tabLoginBtn")?.classList.toggle("active", tab === "login");
  byId("tabSignupBtn")?.classList.toggle("active", tab === "signup");
  byId("authLoginForm")?.classList.toggle("hidden", tab !== "login");
  byId("authSignupForm")?.classList.toggle("hidden", tab !== "signup");
}
async function handleAuthLogin(e) {
  e.preventDefault();
  if (!auth) return alert("Configure Firebase Auth first.");
  const btn = byId("loginBtn");
  const email = byId("loginEmail")?.value.trim() || "";
  const password = byId("loginPassword")?.value || "";
  if (btn) btn.disabled = true;
  try {
    const cred = await auth.signInWithEmailAndPassword(email, password);
    state.account.uid = cred.user.uid;
    state.account.email = cred.user.email || email;
    state.account.status = "approved";
    if (!state.account.shopName && cred.user.email) state.account.shopName = cred.user.email.split("@")[0];
    saveLocalState();
    listenAccountApproval(cred.user.uid);
    renderAccountStep();
  } catch (err) {
    console.error("LOGIN_ERR:", err);
    alert(err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}
async function handleAuthSignup(e) {
  e.preventDefault();
  if (!auth) return alert("Configure Firebase Auth first.");
  const shopName = byId("signupShopName")?.value.trim() || "";
  const email = byId("signupEmail")?.value.trim() || "";
  const whatsapp = byId("signupWhatsapp")?.value.trim() || "";
  const pass = byId("signupPassword")?.value || "";
  if (!isValidPhone(whatsapp)) return alert("Enter a valid WhatsApp number (10-15 digits).");
  const btn = byId("signupBtn");
  if (btn) btn.disabled = true;
  try {
    const cred = await auth.createUserWithEmailAndPassword(email, pass);
    state.account = { uid: cred.user.uid, status: "approved", shopName, email, whatsapp, rulesAccepted: true };
    if (db) await db.collection("retailers").doc(cred.user.uid).set({ shopName, email, whatsapp, status: "approved", createdAt: Date.now() }, { merge: true });
    const fd = new FormData();
    fd.append("shopName", shopName); fd.append("email", email); fd.append("whatsapp", whatsapp);
    try { await fetch(GOOGLE_SCRIPT_URL, { method: "POST", mode: "no-cors", body: fd }); } catch {}
    try { await fetch(FORMSUBMIT_URL, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify({ _subject: "New PIIXSHOP Account", shopName, email, whatsapp }) }); } catch {}
    saveLocalState();
    listenAccountApproval(cred.user.uid);
    renderAccountStep();
  } catch (err) {
    console.error("SIGNUP_ERR:", err);
    alert(err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}
async function handleLogout() {
  if (auth) await auth.signOut();
  if (approvalUnsub) { approvalUnsub(); approvalUnsub = null; }
  state.account = { uid: "", status: "approved", shopName: "", email: "", whatsapp: "", rulesAccepted: true };
  saveLocalState();
  renderAccountStep();
}

function renderAccountStep() {
  ["accountAuthStep","accountRulesStep","accountFormStep","accountThankYouStep","accountPublishStep"].forEach(id => byId(id)?.classList.add("hidden"));
  const loggedIn = auth ? Boolean(auth.currentUser) : Boolean(state.account.uid);
  if (!loggedIn) { byId("accountAuthStep")?.classList.remove("hidden"); return; }

  const email = (auth && auth.currentUser ? auth.currentUser.email : state.account.email) || "";
  const shopName = state.account.shopName || (email ? email.split("@")[0] : "Retailer");
  state.account.status = "approved";
  state.account.shopName = shopName;
  saveLocalState();

  byId("accountPublishStep")?.classList.remove("hidden");
  const info = byId("activeAccountInfo");
  if (info) info.textContent = `${shopName} (${email})`;
  const pubShop = byId("pubShop");
  const pubWa = byId("pubWhatsapp");
  if (pubShop && !pubShop.value) pubShop.value = shopName;
  if (pubWa && !pubWa.value) pubWa.value = state.account.whatsapp || "";
}
function listenAccountApproval(uid) {
  if (approvalUnsub) approvalUnsub();
  if (!db || !uid) return;
  approvalUnsub = db.collection("retailers").doc(uid).onSnapshot(doc => {
    if (doc.exists) {
      const data = doc.data() || {};
      state.account.shopName = data.shopName || state.account.shopName;
      state.account.whatsapp = data.whatsapp || state.account.whatsapp;
      saveLocalState();
    }
  }, err => console.error("RETAILER_SNAP_ERR:", err));
}

function switchPublishTab(tab) {
  byId("tabProjectBtn")?.classList.toggle("active", tab === "project");
  byId("tabOfferBtn")?.classList.toggle("active", tab === "offer");
  byId("publishProjectForm")?.classList.toggle("hidden", tab !== "project");
  byId("publishOfferForm")?.classList.toggle("hidden", tab !== "offer");
}
const DRAFT_FIELDS = ["pubShop", "pubTitle", "pubPrice", "pubCategory", "pubDetails", "pubWhatsapp", "pubLocation", "offerTitle"];
function bindPublishDraftListeners() {
  DRAFT_FIELDS.forEach(id => {
    const el = byId(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const d = safeJsonParse("piix_pub_draft", {});
      d[id] = el.value;
      localStorage.setItem("piix_pub_draft", JSON.stringify(d));
    });
  });
}
function restorePublishDraft() {
  const d = safeJsonParse("piix_pub_draft", {});
  DRAFT_FIELDS.forEach(id => { const el = byId(id); if (el && d[id] !== undefined) el.value = d[id]; });
}
function clearPublishDraft() { localStorage.removeItem("piix_pub_draft"); }

function limitFiles(input, max) { if (input.files.length > max) { alert(`Max ${max} images allowed.`); input.value = ""; } }
function compressImageFile(file, maxWidth = 560, quality = 0.65) {
  return new Promise(resolve => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => { img.src = reader.result; };
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    reader.readAsDataURL(file);
  });
}

async function publishProject(e) {
  e.preventDefault();
  if (isSubmitting) return;
  const whatsapp = byId("pubWhatsapp")?.value.trim() || "";
  if (!isValidPhone(whatsapp)) return alert("Enter a valid WhatsApp number (10-15 digits).");
  isSubmitting = true;
  const btn = byId("publishProjectBtn");
  if (btn) btn.disabled = true;
  try {
    const cat = normalizeCategory(byId("pubCategory")?.value || "");
    if (cat && !state.customCategories.some(c => c.toLowerCase() === cat.toLowerCase())) state.customCategories.push(cat);
    const files = [...(byId("pubImages")?.files || [])].slice(0, 3);
    const imgs = files.length ? await Promise.all(files.map(f => compressImageFile(f, 560, 0.65))) : [makeCatArt(cat || "Item")];
    const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
    const project = {
      ownerUid: uid,
      ownerEmail: (state.account.email || "").toLowerCase(),
      shop: byId("pubShop")?.value.trim() || "",
      title: byId("pubTitle")?.value.trim() || "",
      price: Number(byId("pubPrice")?.value || 0),
      category: cat,
      stock: byId("pubStock")?.value || "in_stock",
      details: byId("pubDetails")?.value.trim() || "",
      whatsapp,
      location: byId("pubLocation")?.value.trim() || "",
      images: imgs,
      hidden: false,
      createdAt: Date.now()
    };
    if (db) {
      const ref = await db.collection("projects").add(project);
      state.projects.unshift({ ...project, id: ref.id });
    } else {
      state.projects.unshift({ ...project, id: "p_" + Date.now() });
    }
    saveLocalState();
    clearPublishDraft();
    renderAllCategoriesUI();
    pushNotification(`New project live: ${project.title}`);
    e.target.reset();
    navigateTo("home");
  } catch (err) {
    console.error("PUBLISH_ERR:", err);
    alert("Publish failed: " + err.message);
  } finally {
    isSubmitting = false;
    if (btn) btn.disabled = false;
  }
}

async function publishOffer(e) {
  e.preventDefault();
  if (isSubmitting) return;
  isSubmitting = true;
  const btn = byId("publishOfferBtn");
  if (btn) btn.disabled = true;
  try {
    const file = byId("offerImage")?.files?.[0];
    const img = file ? await compressImageFile(file, 736, 0.72) : makeCatArt("Offer");
    const dur = Number(byId("offerDuration")?.value || 24);
    const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
    const offer = {
      ownerUid: uid,
      image: img,
      title: byId("offerTitle")?.value.trim() || "",
      duration: dur,
      expiresAt: Date.now() + dur * 3600 * 1000
    };
    if (db) {
      const ref = await db.collection("offers").add(offer);
      state.offers.unshift({ ...offer, id: ref.id });
    } else {
      state.offers.unshift({ ...offer, id: "o_" + Date.now() });
    }
    saveLocalState();
    clearPublishDraft();
    pushNotification(`New offer live (${dur}h)`);
    e.target.reset();
    navigateTo("home");
  } catch (err) {
    console.error("OFFER_ERR:", err);
    alert("Offer publish failed: " + err.message);
  } finally {
    isSubmitting = false;
    if (btn) btn.disabled = false;
  }
}

function renderCart() {
  const el = byId("cartItemsList");
  if (!el) return;
  el.innerHTML = state.cart.length
    ? state.cart.map(p => `<div class="shop-mini-row"><span>${escapeHtml(p.title)}</span><strong>₹${Number(p.price || 0)}</strong></div>`).join("")
    : "<p>Cart is empty.</p>";
}
function renderNotifications() {
  const el = byId("notificationsList");
  if (!el) return;
  el.innerHTML = state.notifications.length
    ? state.notifications.map(n => `<div class="shop-mini-row"><span>${escapeHtml(n.text)}</span><small>${escapeHtml(n.time)}</small></div>`).join("")
    : "<p>No notifications yet.</p>";
}
