const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx2AhPSSEUcjpFqpuwkShoe4m6IpzeTa396ApvOWYRudYs7UyshjK1afyhEDcDDxeoHKA/exec";
const FORMSUBMIT_URL = "https://formsubmit.co/ajax/piixshop03@gmail.com";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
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

try {
  if (typeof firebase !== "undefined" && firebaseConfig.apiKey && firebaseConfig.apiKey !== "YOUR_API_KEY") {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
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

let state = {
  projects: JSON.parse(localStorage.getItem("piix_projects_cache") || "[]"),
  offers: JSON.parse(localStorage.getItem("piix_offers_cache") || "[]"),
  customCategories: JSON.parse(localStorage.getItem("piix_custom_cats") || "[]"),
  cart: JSON.parse(localStorage.getItem("piix_cart") || "[]"),
  notifications: JSON.parse(localStorage.getItem("piix_notifs") || "[]"),
  account: JSON.parse(localStorage.getItem("piix_account") || '{"uid":"","status":"new","shopName":"","email":"","whatsapp":"","rulesAccepted":false}'),
  notifPref: localStorage.getItem("piix_notif_pref"),
  lang: localStorage.getItem("piix_lang") || "en"
};

let approvalUnsub = null;

function normalizeCategory(raw) {
  return (raw || "").trim().replace(/\s+/g, " ");
}
function isValidPhone(val) {
  return /^\+?[0-9]{10,15}$/.test((val || "").replace(/[\s-]/g, ""));
}

function saveLocalState() {
  localStorage.setItem("piix_projects_cache", JSON.stringify(state.projects));
  localStorage.setItem("piix_offers_cache", JSON.stringify(state.offers));
  localStorage.setItem("piix_custom_cats", JSON.stringify(state.customCategories));
  localStorage.setItem("piix_cart", JSON.stringify(state.cart));
  localStorage.setItem("piix_notifs", JSON.stringify(state.notifications));
  localStorage.setItem("piix_account", JSON.stringify(state.account));
  localStorage.setItem("piix_lang", state.lang);
}

function renderLanguageList() {
  const box = document.getElementById("indianLangList");
  if (!box) return;
  box.innerHTML = INDIAN_LANGUAGES.map(l => `<button type="button" class="btn-outline lang-btn ${state.lang === l.code ? "active" : ""}" onclick="setLanguage('${l.code}')">${l.label}</button>`).join("");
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
  (document.getElementById(`page-${page}`) || document.getElementById("page-home")).classList.remove("hidden");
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
  applyLanguage();
  restorePublishDraft();
  bindPublishDraftListeners();
  renderAllCategoriesUI();
  if (localStorage.getItem("piix_drawer_open") === "1") toggleDrawer(true);
  if (state.notifPref === null) document.getElementById("notifPromptModal").classList.remove("hidden");
  if (auth) {
    auth.onAuthStateChanged(user => {
      if (user) {
        state.account.uid = user.uid;
        state.account.email = user.email || state.account.email;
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
  renderRoute();
});

function getVisibleProjects() { return state.projects.filter(p => !p.hidden); }

function toggleSearchBar(forceState = null) {
  const panel = document.getElementById("searchBarPanel");
  const shouldOpen = forceState !== null ? forceState : panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !shouldOpen);
  if (shouldOpen) document.getElementById("globalSearchInput").focus();
}
function runSearchQuery(q) {
  const box = document.getElementById("searchResultsBox");
  const query = (q || "").trim().toLowerCase();
  if (!query) { box.classList.add("hidden"); box.innerHTML = ""; return; }
  const matches = getVisibleProjects().filter(p => (p.title || "").toLowerCase().includes(query) || (p.shop || "").toLowerCase().includes(query) || (p.category || "").toLowerCase().includes(query));
  box.innerHTML = matches.length ? matches.map(p => `<div class="search-result-item" onclick="selectSearchedProject('${p.id}')"><span>${p.title}</span><strong>₹${p.price}</strong></div>`).join("") : `<div class="search-result-item">No matching projects</div>`;
  box.classList.remove("hidden");
}
function selectSearchedProject(id) {
  document.getElementById("globalSearchInput").value = "";
  document.getElementById("searchResultsBox").classList.add("hidden");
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
function makeCatArt(name) { return `https://via.placeholder.com/100/4a0e17/ffffff?text=${encodeURIComponent(name.slice(0, 8))}`; }
function renderAllCategoriesUI() {
  renderCategoriesGrid("drawerCategoriesGrid");
  renderCategoriesGrid("allCategoriesPageGrid");
  renderCategoryStrip("homeCategoryStrip");
  renderCategoryStrip("detailCategoryStrip");
}
function renderCategoriesGrid(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const cats = getAllCategories();
  el.innerHTML = cats.length ? cats.map(c => `<div class="cat-square-item" onclick="filterByCategory('${encodeURIComponent(c)}')"><img src="${makeCatArt(c)}" alt="${c}" loading="lazy" /><span>${c}</span></div>`).join("") : `<div style="grid-column:1/-1;font-size:0.8rem;color:#666;">No categories yet</div>`;
}
function renderCategoryStrip(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = getAllCategories().map(c => `<div class="cat-square-item" onclick="filterByCategory('${encodeURIComponent(c)}')"><img src="${makeCatArt(c)}" alt="${c}" loading="lazy" /><span>${c}</span></div>`).join("");
}
function filterByCategory(encodedCat) {
  const cat = decodeURIComponent(encodedCat).toLowerCase();
  navigateTo("home");
  const list = getVisibleProjects().filter(p => normalizeCategory(p.category).toLowerCase() === cat);
  document.getElementById("homeGridTop").innerHTML = list.length ? list.map(renderProjectCard).join("") : `<div class="empty-state" style="grid-column:1/-1;">No projects in this category.</div>`;
}

function listenLiveProjects() {
  if (!db) return;
  db.collection("projects").orderBy("createdAt", "desc").onSnapshot(snap => {
    state.projects = snap.docs.map(doc => ({ hidden: false, stock: "in_stock", ...doc.data(), id: doc.id }));
    saveLocalState();
    renderAllCategoriesUI();
    renderRoute();
  });
}
function listenLiveOffers() {
  if (!db) return;
  db.collection("offers").orderBy("expiresAt", "desc").onSnapshot(snap => {
    const now = Date.now();
    state.offers = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(o => o.expiresAt > now);
    saveLocalState();
    renderOffers();
  });
}

function setNotificationPref(allow) {
  state.notifPref = allow ? "on" : "off";
  localStorage.setItem("piix_notif_pref", state.notifPref);
  document.getElementById("notifPromptModal").classList.add("hidden");
  if (allow && "Notification" in window) Notification.requestPermission();
}
function showTopAlert(msg) { const b = document.getElementById("topAlertBanner"); document.getElementById("topAlertText").textContent = msg; b.classList.remove("hidden"); setTimeout(() => b.classList.add("hidden"), 5000); }
function closeTopAlert() { document.getElementById("topAlertBanner").classList.add("hidden"); }
function pushNotification(text) { state.notifications.unshift({ text, time: new Date().toLocaleString() }); saveLocalState(); updateBadges(); if (state.notifPref === "on") showTopAlert(text); }
function updateBadges() { document.getElementById("cartBadge").textContent = state.cart.length; const nBadge = document.getElementById("notifBadge"); nBadge.textContent = state.notifications.length; nBadge.classList.toggle("hidden", state.notifications.length === 0); }
function toggleDrawer(forceState = null) { const drawer = document.getElementById("sideDrawer"); const open = forceState !== null ? forceState : !drawer.classList.contains("open"); drawer.classList.toggle("open", open); document.getElementById("drawerBackdrop").classList.toggle("hidden", !open); localStorage.setItem("piix_drawer_open", open ? "1" : "0"); }

function renderOffers() {
  const track = document.getElementById("offerTrack");
  if (!state.offers.length) { track.innerHTML = `<div class="empty-state" style="width:100%;padding:16px;">No active offer posts.</div>`; return; }
  track.innerHTML = state.offers.map((o, i) => `<div class="offer-card"><img src="${o.image}" alt="${o.title || 'Offer'}" loading="lazy" /><div class="offer-meta">Day ${i + 1} • ${o.duration}h</div></div>`).join("");
}
function renderProjectCard(p) {
  const stock = p.stock === "sold" ? "sold" : "in_stock";
  return `<div class="product-card" onclick="navigateTo('product','${p.id}')"><img src="${p.images[0]}" alt="${p.title}" loading="lazy" /><span class="stock-tag ${stock}">${stock === "sold" ? "Sold" : "In Stock"}</span><div class="product-title">${p.title}</div><div class="product-price">₹${p.price}</div></div>`;
}
function renderHome() {
  renderOffers();
  const visible = getVisibleProjects();
  const topCount = window.innerWidth >= 900 ? 28 : 12;
  const topGrid = document.getElementById("homeGridTop");
  const bottomGrid = document.getElementById("homeGridBottom");
  const emptyNotice = document.getElementById("emptyProjectsNotice");
  if (!visible.length) { topGrid.innerHTML = ""; bottomGrid.innerHTML = ""; emptyNotice.classList.remove("hidden"); return; }
  emptyNotice.classList.add("hidden");
  topGrid.innerHTML = visible.slice(0, topCount).map(renderProjectCard).join("");
  bottomGrid.innerHTML = visible.slice(topCount).map(renderProjectCard).join("");
}
function renderProductDetail(id) {
  const p = state.projects.find(x => x.id === id);
  const c = document.getElementById("productDetailContainer");
  if (!p) { c.innerHTML = "<p>Project not found.</p>"; return; }
  c.innerHTML = `<div class="detail-images-slider">${p.images.map(src => `<img src="${src}" loading="lazy" />`).join("")}</div><h2>${p.title}</h2><span class="stock-tag ${p.stock === "sold" ? "sold" : "in_stock"}">${p.stock === "sold" ? "Sold" : "In Stock"}</span><p>${p.details}</p><div style="font-size:1.3rem;font-weight:bold;color:#4a0e17;">₹${p.price}</div><div class="detail-actions-row"><div class="action-group-left"><button type="button" class="action-btn" onclick="addToCart('${p.id}')">Cart</button><button type="button" class="action-btn" onclick="openShareModal('${p.title}')">Share</button><a class="action-btn" href="https://wa.me/${(p.whatsapp || "").replace(/\D/g,'')}" target="_blank" rel="noopener">WhatsApp</a></div><div class="star-rating" id="starBox">${[1,2,3,4,5].map(n => `<span onclick="rateProject('${p.id}',${n})"><i class="fa-solid fa-star"></i></span>`).join("")}</div></div><div class="shop-center-link" onclick="navigateTo('shop','${encodeURIComponent(p.shop)}')">${p.shop}</div>`;
}
function addToCart(id) { const p = state.projects.find(x => x.id === id); if (p && !state.cart.some(c => c.id === id)) { state.cart.push(p); saveLocalState(); updateBadges(); showTopAlert("Added to cart."); } }
function rateProject(id, stars) { document.querySelectorAll("#starBox span").forEach((el, i) => el.classList.toggle("active", i < stars)); showTopAlert(`Rated ${stars} stars.`); }
function openShareModal(title) { const u = encodeURIComponent(location.href), t = encodeURIComponent(title); document.getElementById("shareButtonsContainer").innerHTML = `<a href="https://wa.me/?text=${t}%20${u}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i></a><a href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener"><i class="fa-brands fa-facebook"></i></a><a href="https://t.me/share/url?url=${u}&text=${t}" target="_blank" rel="noopener"><i class="fa-brands fa-telegram"></i></a><a href="https://twitter.com/intent/tweet?text=${t}&url=${u}" target="_blank" rel="noopener"><i class="fa-brands fa-x-twitter"></i></a>`; document.getElementById("shareModal").classList.remove("hidden"); }
function closeShareModal() { document.getElementById("shareModal").classList.add("hidden"); }

function canManageProject(project) {
  const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
  return state.account.status === "approved" && uid && project.ownerUid === uid;
}
function renderShopPage(shopName) {
  document.getElementById("shopPageTitle").textContent = `${shopName} Projects`;
  const list = state.projects.filter(p => p.shop === shopName && (canManageProject(p) || !p.hidden));
  document.getElementById("shopProjectsGrid").innerHTML = list.length
    ? list.map(p => `<div class="shop-mini-row ${p.hidden ? "is-hidden" : ""}"><img class="shop-mini-thumb" src="${p.images[0]}" alt="${p.title}" loading="lazy" onclick="navigateTo('product','${p.id}')" /><div class="shop-mini-info" onclick="navigateTo('product','${p.id}')"><div class="shop-mini-title">${p.title}</div><div class="shop-mini-meta">₹${p.price} • ${p.stock === "sold" ? "Sold" : "In Stock"} • ${p.hidden ? "Hidden" : "Live"}</div></div>${canManageProject(p) ? `<div class="shop-mini-actions"><button type="button" class="mini-btn" onclick="editPriceAndStock('${p.id}')">Edit Price/Stock</button><button type="button" class="mini-btn" onclick="toggleProjectHidden('${p.id}', ${!p.hidden})">${p.hidden ? "Unhide" : "Hide"}</button><button type="button" class="mini-btn danger" onclick="removeProjectPost('${p.id}')">Remove</button></div>` : ""}</div>`).join("")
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
  const toggleStock = confirm(`Current stock: ${target.stock === "sold" ? "Sold" : "In Stock"}. Switch to ${nextStock === "sold" ? "Sold" : "In Stock"}?`);
  const stockVal = toggleStock ? nextStock : (target.stock || "in_stock");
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
  showTopAlert(nextHidden ? "Post hidden from home page." : "Post visible on home page.");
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
  document.getElementById("tabLoginBtn").classList.toggle("active", tab === "login");
  document.getElementById("tabSignupBtn").classList.toggle("active", tab === "signup");
  document.getElementById("authLoginForm").classList.toggle("hidden", tab !== "login");
  document.getElementById("authSignupForm").classList.toggle("hidden", tab !== "signup");
}
async function handleAuthLogin(e) {
  e.preventDefault();
  if (!auth) return alert("Configure Firebase Auth first.");
  const btn = document.getElementById("loginBtn");
  btn.disabled = true;
  try {
    const cred = await auth.signInWithEmailAndPassword(loginEmail.value.trim(), loginPassword.value);
    state.account.uid = cred.user.uid;
    state.account.email = cred.user.email;
    saveLocalState();
    listenAccountApproval(cred.user.uid);
    renderAccountStep();
  } catch (err) { alert(err.message); }
  finally { btn.disabled = false; }
}
async function handleAuthSignup(e) {
  e.preventDefault();
  if (!auth) return alert("Configure Firebase Auth first.");
  const shopName = signupShopName.value.trim(), email = signupEmail.value.trim(), whatsapp = signupWhatsapp.value.trim(), pass = signupPassword.value;
  if (!isValidPhone(whatsapp)) return alert("Enter a valid WhatsApp number (10-15 digits).");
  const btn = document.getElementById("signupBtn");
  btn.disabled = true;
  try {
    const cred = await auth.createUserWithEmailAndPassword(email, pass);
    state.account = { uid: cred.user.uid, status: "pending", shopName, email, whatsapp, rulesAccepted: false };
    if (db) await db.collection("retailers").doc(cred.user.uid).set({ shopName, email, whatsapp, status: "pending", createdAt: Date.now() }, { merge: true });
    saveLocalState();
    listenAccountApproval(cred.user.uid);
    renderAccountStep();
  } catch (err) { alert(err.message); }
  finally { btn.disabled = false; }
}
async function handleLogout() {
  if (auth) await auth.signOut();
  state.account = { uid: "", status: "new", shopName: "", email: "", whatsapp: "", rulesAccepted: false };
  saveLocalState();
  renderAccountStep();
}

function handleAccountClick() { navigateTo("account"); }
function renderAccountStep() {
  ["accountAuthStep","accountRulesStep","accountFormStep","accountThankYouStep","accountPublishStep"].forEach(id => document.getElementById(id).classList.add("hidden"));
  const loggedIn = auth ? Boolean(auth.currentUser) : Boolean(state.account.uid);
  if (!loggedIn) { document.getElementById("accountAuthStep").classList.remove("hidden"); return; }
  if (!state.account.rulesAccepted && state.account.status === "new") { document.getElementById("accountRulesStep").classList.remove("hidden"); return; }
  if (!state.account.shopName) {
    document.getElementById("accountFormStep").classList.remove("hidden");
    document.getElementById("regEmail").value = state.account.email || "";
    return;
  }
  if (state.account.status === "approved") {
    document.getElementById("accountPublishStep").classList.remove("hidden");
    document.getElementById("activeAccountInfo").textContent = `${state.account.shopName} (${state.account.email})`;
    if (!document.getElementById("pubShop").value) document.getElementById("pubShop").value = state.account.shopName;
    if (!document.getElementById("pubWhatsapp").value) document.getElementById("pubWhatsapp").value = state.account.whatsapp || "";
    return;
  }
  document.getElementById("accountThankYouStep").classList.remove("hidden");
  document.getElementById("approvalStatusLabel").textContent = state.account.status || "pending";
}
function proceedToAccountForm() {
  if (!document.getElementById("acceptRulesChk").checked) return alert("Please accept the rules first.");
  state.account.rulesAccepted = true;
  saveLocalState();
  renderAccountStep();
}

function listenAccountApproval(uid) {
  if (approvalUnsub) approvalUnsub();
  if (!db || !uid) return;
  approvalUnsub = db.collection("retailers").doc(uid).onSnapshot(doc => {
    if (!doc.exists) return;
    const data = doc.data();
    state.account.status = data.status || "pending";
    state.account.shopName = data.shopName || state.account.shopName;
    state.account.whatsapp = data.whatsapp || state.account.whatsapp;
    saveLocalState();
    if (data.status === "approved") pushNotification("Admin approved your account. Publish form unlocked.");
    if ((window.location.hash || "").startsWith("#account")) renderAccountStep();
  });
}
async function checkApprovalNow() {
  const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
  if (!db || !uid) return;
  const doc = await db.collection("retailers").doc(uid).get();
  if (doc.exists) { state.account.status = doc.data().status || "pending"; saveLocalState(); renderAccountStep(); }
}

async function submitRetailerForm(e) {
  e.preventDefault();
  if (isSubmitting) return;
  const shopName = regShopName.value.trim(), email = regEmail.value.trim(), whatsapp = regWhatsapp.value.trim();
  if (!isValidPhone(whatsapp)) return alert("Enter a valid WhatsApp number (10-15 digits).");
  isSubmitting = true;
  const btn = document.getElementById("regSubmitBtn");
  btn.disabled = true;
  const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
  const fd = new FormData(); fd.append("shopName", shopName); fd.append("email", email); fd.append("whatsapp", whatsapp);
  try { await fetch(GOOGLE_SCRIPT_URL, { method: "POST", mode: "no-cors", body: fd }); } catch {}
  try { await fetch(FORMSUBMIT_URL, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify({ _subject: "New PIIXSHOP Account Request", shopName, email, whatsapp }) }); } catch {}
  if (db && uid) await db.collection("retailers").doc(uid).set({ shopName, email, whatsapp, status: "pending", createdAt: Date.now() }, { merge: true });
  state.account = { ...state.account, status: "pending", shopName, email, whatsapp };
  saveLocalState();
  pushNotification(`Account submitted: ${shopName}`);
  isSubmitting = false;
  btn.disabled = false;
  renderAccountStep();
}

function switchPublishTab(tab) {
  document.getElementById("tabProjectBtn").classList.toggle("active", tab === "project");
  document.getElementById("tabOfferBtn").classList.toggle("active", tab === "offer");
  document.getElementById("publishProjectForm").classList.toggle("hidden", tab !== "project");
  document.getElementById("publishOfferForm").classList.toggle("hidden", tab !== "offer");
}
const DRAFT_FIELDS = ["pubShop", "pubTitle", "pubPrice", "pubCategory", "pubDetails", "pubWhatsapp", "pubLocation", "offerTitle"];
function bindPublishDraftListeners() { DRAFT_FIELDS.forEach(id => { const el = document.getElementById(id); if (!el) return; el.addEventListener("input", () => { const d = JSON.parse(localStorage.getItem("piix_pub_draft") || "{}"); d[id] = el.value; localStorage.setItem("piix_pub_draft", JSON.stringify(d)); }); }); }
function restorePublishDraft() { const d = JSON.parse(localStorage.getItem("piix_pub_draft") || "{}"); DRAFT_FIELDS.forEach(id => { const el = document.getElementById(id); if (el && d[id] !== undefined) el.value = d[id]; }); }
function clearPublishDraft() { localStorage.removeItem("piix_pub_draft"); }

function limitFiles(input, max) { if (input.files.length > max) { alert(`Max ${max} images allowed.`); input.value = ""; } }
function compressImageFile(file, maxWidth = 800, quality = 0.78) {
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
  const whatsapp = pubWhatsapp.value.trim();
  if (!isValidPhone(whatsapp)) return alert("Enter a valid WhatsApp number (10-15 digits).");
  isSubmitting = true;
  const btn = document.getElementById("publishProjectBtn");
  btn.disabled = true;
  try {
    const cat = normalizeCategory(pubCategory.value);
    if (cat && !state.customCategories.some(c => c.toLowerCase() === cat.toLowerCase())) state.customCategories.push(cat);
    const files = [...pubImages.files].slice(0, 3);
    const imgs = files.length ? await Promise.all(files.map(f => compressImageFile(f, 800, 0.78))) : [makeCatArt(cat || "Item")];
    const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
    const project = { id: "p_" + Date.now(), ownerUid: uid, ownerEmail: (state.account.email || "").toLowerCase(), shop: pubShop.value.trim(), title: pubTitle.value.trim(), price: Number(pubPrice.value), category: cat, stock: pubStock.value, details: pubDetails.value.trim(), whatsapp, location: pubLocation.value.trim(), images: imgs, hidden: false, createdAt: Date.now() };
    if (db) await db.collection("projects").add(project);
    else state.projects.unshift(project);
    saveLocalState();
    clearPublishDraft();
    renderAllCategoriesUI();
    pushNotification(`New project live: ${project.title}`);
    e.target.reset();
    navigateTo("home");
  } finally { isSubmitting = false; btn.disabled = false; }
}

async function publishOffer(e) {
  e.preventDefault();
  if (isSubmitting) return;
  isSubmitting = true;
  const btn = document.getElementById("publishOfferBtn");
  btn.disabled = true;
  try {
    const img = await compressImageFile(offerImage.files[0], 800, 0.8);
    const dur = Number(offerDuration.value);
    const uid = auth && auth.currentUser ? auth.currentUser.uid : state.account.uid;
    const offer = { id: "o_" + Date.now(), ownerUid: uid, image: img, title: offerTitle.value.trim(), duration: dur, expiresAt: Date.now() + dur * 3600 * 1000 };
    if (db) await db.collection("offers").add(offer);
    else state.offers.unshift(offer);
    saveLocalState();
    clearPublishDraft();
    pushNotification(`New offer live (${dur}h)`);
    e.target.reset();
    navigateTo("home");
  } finally { isSubmitting = false; btn.disabled = false; }
}

function renderCart() { document.getElementById("cartItemsList").innerHTML = state.cart.length ? state.cart.map(p => `<div>${p.title} - ₹${p.price}</div>`).join("") : "<p>Cart is empty.</p>"; }
function renderNotifications() { document.getElementById("notificationsList").innerHTML = state.notifications.length ? state.notifications.map(n => `<div>${n.text} <small>(${n.time})</small></div>`).join("") : "<p>No notifications yet.</p>"; }
