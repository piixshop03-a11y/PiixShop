const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx2AhPSSEUcjpFqpuwkShoe4m6IpzeTa396ApvOWYRudYs7UyshjK1afyhEDcDDxeoHKA/exec";
const FORMSUBMIT_URL = "https://formsubmit.co/ajax/piixshop03@gmail.com";
const firebaseConfig = { apiKey: "YOUR_API_KEY", authDomain: "YOUR_PROJECT.firebaseapp.com", projectId: "YOUR_PROJECT_ID", storageBucket: "YOUR_PROJECT.appspot.com", messagingSenderId: "YOUR_SENDER_ID", appId: "YOUR_APP_ID" };
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

const INDIAN_LANGUAGES = [
  { code: "en", label: "English", dir: "ltr" },
  { code: "hi", label: "हिन्दी (Hindi)", dir: "ltr" },
  { code: "ur", label: "اردو (Urdu)", dir: "rtl" },
  { code: "bn", label: "বাংলা (Bengali)", dir: "ltr" },
  { code: "mr", label: "मराठी (Marathi)", dir: "ltr" },
  { code: "te", label: "తెలుగు (Telugu)", dir: "ltr" },
  { code: "ta", label: "தமிழ் (Tamil)", dir: "ltr" },
  { code: "gu", label: "ગુજરાતી (Gujarati)", dir: "ltr" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)", dir: "ltr" },
  { code: "or", label: "ଓଡ଼ିଆ (Odia)", dir: "ltr" },
  { code: "ml", label: "മലയാളം (Malayalam)", dir: "ltr" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)", dir: "ltr" },
  { code: "as", label: "অসমীয়া (Assamese)", dir: "ltr" },
  { code: "mai", label: "मैथिली (Maithili)", dir: "ltr" },
  { code: "sa", label: "संस्कृतम् (Sanskrit)", dir: "ltr" },
  { code: "kok", label: "कोंकणी (Konkani)", dir: "ltr" },
  { code: "doi", label: "डोगरी (Dogri)", dir: "ltr" },
  { code: "mni", label: "মৈতৈলোন্ (Manipuri)", dir: "ltr" },
  { code: "ne", label: "नेपाली (Nepali)", dir: "ltr" },
  { code: "brx", label: "बड़ो (Bodo)", dir: "ltr" },
  { code: "sat", label: "ᱥᱟᱱᱛᱟᱲᱤ (Santali)", dir: "ltr" },
  { code: "sd", label: "سنڌي (Sindhi)", dir: "rtl" },
  { code: "ks", label: "कॉशुर / کٲشُر (Kashmiri)", dir: "rtl" }
];

let state = {
  projects: [],
  offers: [],
  customCategories: JSON.parse(localStorage.getItem("piix_custom_cats") || "[]"),
  cart: JSON.parse(localStorage.getItem("piix_cart") || "[]"),
  notifications: JSON.parse(localStorage.getItem("piix_notifs") || "[]"),
  account: JSON.parse(localStorage.getItem("piix_account") || '{"status":"new","shopName":"","email":"","whatsapp":""}'),
  notifPref: localStorage.getItem("piix_notif_pref"),
  lang: localStorage.getItem("piix_lang") || "en"
};

let approvalUnsub = null;

function saveLocalState() {
  localStorage.setItem("piix_custom_cats", JSON.stringify(state.customCategories));
  localStorage.setItem("piix_cart", JSON.stringify(state.cart));
  localStorage.setItem("piix_notifs", JSON.stringify(state.notifications));
  localStorage.setItem("piix_account", JSON.stringify(state.account));
  localStorage.setItem("piix_lang", state.lang);
}

function renderLanguageList() {
  const box = document.getElementById("indianLangList");
  if (!box) return;
  box.innerHTML = INDIAN_LANGUAGES.map(l => `
    <button type="button" class="btn-outline lang-btn ${state.lang === l.code ? "active" : ""}" onclick="setLanguage('${l.code}')">${l.label}</button>
  `).join("");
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
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash;
  } else {
    renderRoute();
  }
}

function renderRoute() {
  if (!window.location.hash) {
    history.replaceState(null, "", "#home");
  }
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
  if (state.account.email) listenAccountApproval(state.account.email);
  listenLiveProjects();
  listenLiveOffers();
  renderRoute();
});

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
  const matches = state.projects.filter(p =>
    (p.title || "").toLowerCase().includes(query) ||
    (p.shop || "").toLowerCase().includes(query) ||
    (p.category || "").toLowerCase().includes(query)
  );
  box.innerHTML = matches.length
    ? matches.map(p => `<div class="search-result-item" onclick="selectSearchedProject('${p.id}')"><span>${p.title}</span><strong>₹${p.price}</strong></div>`).join("")
    : `<div class="search-result-item">No matching projects</div>`;
  box.classList.remove("hidden");
}

function selectSearchedProject(id) {
  document.getElementById("globalSearchInput").value = "";
  document.getElementById("searchResultsBox").classList.add("hidden");
  toggleSearchBar(false);
  navigateTo("product", id);
}

function getAllCategories() {
  const fromProjects = state.projects.map(p => (p.category || "").trim()).filter(Boolean);
  return [...new Set([...state.customCategories, ...fromProjects])];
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
  el.innerHTML = cats.length ? cats.map(c => `<div class="cat-square-item" onclick="filterByCategory('${encodeURIComponent(c)}')"><img src="${makeCatArt(c)}" alt="${c}" /><span>${c}</span></div>`).join("") : `<div style="grid-column:1/-1;font-size:0.8rem;color:#666;">No categories yet</div>`;
}
function renderCategoryStrip(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = getAllCategories().map(c => `<div class="cat-square-item" onclick="filterByCategory('${encodeURIComponent(c)}')"><img src="${makeCatArt(c)}" alt="${c}" /><span>${c}</span></div>`).join("");
}
function filterByCategory(encodedCat) {
  const cat = decodeURIComponent(encodedCat);
  navigateTo("home");
  const list = state.projects.filter(p => (p.category || "").toLowerCase() === cat.toLowerCase());
  document.getElementById("homeGridTop").innerHTML = list.length ? list.map(p => `<div class="product-card" onclick="navigateTo('product','${p.id}')"><img src="${p.images[0]}" /><div class="product-title">${p.title}</div><div class="product-price">₹${p.price}</div></div>`).join("") : `<div class="empty-state" style="grid-column:1/-1;">No projects in "${cat}".</div>`;
}

function listenLiveProjects() {
  db.collection("projects").orderBy("createdAt", "desc").onSnapshot(snap => {
    state.projects = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    renderAllCategoriesUI();
    renderRoute();
  });
}
function listenLiveOffers() {
  db.collection("offers").orderBy("expiresAt", "desc").onSnapshot(snap => {
    const now = Date.now();
    state.offers = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).filter(o => o.expiresAt > now);
    renderOffers();
  });
}

function setNotificationPref(allow) {
  state.notifPref = allow ? "on" : "off";
  localStorage.setItem("piix_notif_pref", state.notifPref);
  document.getElementById("notifPromptModal").classList.add("hidden");
  if (allow && "Notification" in window) Notification.requestPermission();
}
function showTopAlert(msg) {
  const b = document.getElementById("topAlertBanner");
  document.getElementById("topAlertText").textContent = msg;
  b.classList.remove("hidden");
  setTimeout(() => b.classList.add("hidden"), 5000);
}
function closeTopAlert() { document.getElementById("topAlertBanner").classList.add("hidden"); }
function pushNotification(text) {
  state.notifications.unshift({ text, time: new Date().toLocaleString() });
  saveLocalState();
  updateBadges();
  if (state.notifPref === "on") showTopAlert(text);
}
function updateBadges() {
  document.getElementById("cartBadge").textContent = state.cart.length;
  const nBadge = document.getElementById("notifBadge");
  nBadge.textContent = state.notifications.length;
  nBadge.classList.toggle("hidden", state.notifications.length === 0);
}
function toggleDrawer(forceState = null) {
  const drawer = document.getElementById("sideDrawer");
  const open = forceState !== null ? forceState : !drawer.classList.contains("open");
  drawer.classList.toggle("open", open);
  document.getElementById("drawerBackdrop").classList.toggle("hidden", !open);
  localStorage.setItem("piix_drawer_open", open ? "1" : "0");
}

function renderOffers() {
  const track = document.getElementById("offerTrack");
  if (!state.offers.length) { track.innerHTML = `<div class="empty-state" style="width:100%;padding:16px;">No active offer posts.</div>`; return; }
  track.innerHTML = state.offers.map((o, i) => `<div class="offer-card"><img src="${o.image}" alt="${o.title || 'Offer'}" /><div class="offer-meta">Day ${i + 1} • ${o.duration}h</div></div>`).join("");
}
function renderHome() {
  renderOffers();
  const topCount = window.innerWidth >= 900 ? 28 : 12;
  const topGrid = document.getElementById("homeGridTop");
  const bottomGrid = document.getElementById("homeGridBottom");
  const emptyNotice = document.getElementById("emptyProjectsNotice");
  if (!state.projects.length) { topGrid.innerHTML = ""; bottomGrid.innerHTML = ""; emptyNotice.classList.remove("hidden"); return; }
  emptyNotice.classList.add("hidden");
  const card = p => `<div class="product-card" onclick="navigateTo('product','${p.id}')"><img src="${p.images[0]}" alt="${p.title}" /><div class="product-title">${p.title}</div><div class="product-price">₹${p.price}</div></div>`;
  topGrid.innerHTML = state.projects.slice(0, topCount).map(card).join("");
  bottomGrid.innerHTML = state.projects.slice(topCount).map(card).join("");
}
function renderProductDetail(id) {
  const p = state.projects.find(x => x.id === id);
  const c = document.getElementById("productDetailContainer");
  if (!p) { c.innerHTML = "<p>Project not found.</p>"; return; }
  c.innerHTML = `<div class="detail-images-slider">${p.images.map(src => `<img src="${src}" />`).join("")}</div><h2>${p.title}</h2><p>${p.details}</p><div style="font-size:1.3rem;font-weight:bold;color:#4a0e17;">₹${p.price}</div><div class="detail-actions-row"><div class="action-group-left"><button type="button" class="action-btn" onclick="addToCart('${p.id}')">Cart</button><button type="button" class="action-btn" onclick="openShareModal('${p.title}')">Share</button><a class="action-btn" href="https://wa.me/${p.whatsapp.replace(/\D/g,'')}" target="_blank" rel="noopener">WhatsApp</a></div><div class="star-rating" id="starBox">${[1,2,3,4,5].map(n => `<span onclick="rateProject('${p.id}',${n})"><i class="fa-solid fa-star"></i></span>`).join("")}</div></div><div class="shop-center-link" onclick="navigateTo('shop','${encodeURIComponent(p.shop)}')">${p.shop}</div>`;
}
function addToCart(id) { const p = state.projects.find(x => x.id === id); if (p && !state.cart.some(c => c.id === id)) { state.cart.push(p); saveLocalState(); updateBadges(); showTopAlert("Added to cart."); } }
function rateProject(id, stars) { document.querySelectorAll("#starBox span").forEach((el, i) => el.classList.toggle("active", i < stars)); showTopAlert(`Rated ${stars} stars.`); }
function openShareModal(title) { const u = encodeURIComponent(location.href), t = encodeURIComponent(title); document.getElementById("shareButtonsContainer").innerHTML = `<a href="https://wa.me/?text=${t}%20${u}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i></a><a href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener"><i class="fa-brands fa-facebook"></i></a><a href="https://t.me/share/url?url=${u}&text=${t}" target="_blank" rel="noopener"><i class="fa-brands fa-telegram"></i></a><a href="https://twitter.com/intent/tweet?text=${t}&url=${u}" target="_blank" rel="noopener"><i class="fa-brands fa-x-twitter"></i></a>`; document.getElementById("shareModal").classList.remove("hidden"); }
function closeShareModal() { document.getElementById("shareModal").classList.add("hidden"); }
function renderShopPage(shopName) { document.getElementById("shopPageTitle").textContent = `${shopName} Projects`; document.getElementById("shopProjectsGrid").innerHTML = state.projects.filter(p => p.shop === shopName).map(p => `<div class="product-card" onclick="navigateTo('product','${p.id}')"><img src="${p.images[0]}" /><div class="product-title">${p.title}</div><div class="product-price">₹${p.price}</div></div>`).join(""); }

function handleAccountClick() { navigateTo("account"); }
function renderAccountStep() {
  ["accountRulesStep","accountFormStep","accountThankYouStep","accountPublishStep"].forEach(id => document.getElementById(id).classList.add("hidden"));
  if (state.account.status === "new") document.getElementById("accountRulesStep").classList.remove("hidden");
  if (state.account.status === "pending") {
    document.getElementById("accountThankYouStep").classList.remove("hidden");
    document.getElementById("approvalStatusLabel").textContent = "pending";
  }
  if (state.account.status === "approved") {
    document.getElementById("accountPublishStep").classList.remove("hidden");
    if (!document.getElementById("pubShop").value) document.getElementById("pubShop").value = state.account.shopName || "";
  }
}
function proceedToAccountForm() {
  if (!document.getElementById("acceptRulesChk").checked) return alert("Please accept the rules first.");
  document.getElementById("accountRulesStep").classList.add("hidden");
  document.getElementById("accountFormStep").classList.remove("hidden");
}

function listenAccountApproval(email) {
  if (approvalUnsub) approvalUnsub();
  if (!email) return;
  approvalUnsub = db.collection("retailers").doc(email.toLowerCase()).onSnapshot(doc => {
    if (!doc.exists) return;
    const data = doc.data();
    if (data.status === "approved" && state.account.status !== "approved") {
      state.account.status = "approved";
      state.account.shopName = data.shopName || state.account.shopName;
      saveLocalState();
      pushNotification("Admin approved your account. Publish form is now unlocked.");
      if ((window.location.hash || "").startsWith("#account")) renderAccountStep();
    }
  });
}

async function checkApprovalNow() {
  if (!state.account.email) return;
  const doc = await db.collection("retailers").doc(state.account.email.toLowerCase()).get();
  if (doc.exists && doc.data().status === "approved") {
    state.account.status = "approved";
    saveLocalState();
    pushNotification("Admin approved your account.");
    renderAccountStep();
  } else {
    showTopAlert("Still pending admin approval.");
  }
}

async function submitRetailerForm(e) {
  e.preventDefault();
  const shopName = regShopName.value.trim();
  const email = regEmail.value.trim();
  const whatsapp = regWhatsapp.value.trim();

  const fd = new FormData();
  fd.append("shopName", shopName);
  fd.append("email", email);
  fd.append("whatsapp", whatsapp);
  try { await fetch(GOOGLE_SCRIPT_URL, { method: "POST", mode: "no-cors", body: fd }); } catch {}
  try { await fetch(FORMSUBMIT_URL, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify({ _subject: "New PIIXSHOP Account Request", shopName, email, whatsapp }) }); } catch {}

  await db.collection("retailers").doc(email.toLowerCase()).set({ shopName, email, whatsapp, status: "pending", createdAt: Date.now() }, { merge: true });
  state.account = { status: "pending", shopName, email, whatsapp };
  saveLocalState();
  listenAccountApproval(email);
  pushNotification(`Account submitted: ${shopName}`);
  renderAccountStep();
}

function switchPublishTab(tab) {
  document.getElementById("publishProjectForm").classList.toggle("hidden", tab !== "project");
  document.getElementById("publishOfferForm").classList.toggle("hidden", tab !== "offer");
}

const DRAFT_FIELDS = ["pubShop", "pubTitle", "pubPrice", "pubCategory", "pubDetails", "pubWhatsapp", "pubLocation", "offerTitle"];
function bindPublishDraftListeners() {
  DRAFT_FIELDS.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const draft = JSON.parse(localStorage.getItem("piix_pub_draft") || "{}");
      draft[id] = el.value;
      localStorage.setItem("piix_pub_draft", JSON.stringify(draft));
    });
  });
}
function restorePublishDraft() {
  const draft = JSON.parse(localStorage.getItem("piix_pub_draft") || "{}");
  DRAFT_FIELDS.forEach(id => { const el = document.getElementById(id); if (el && draft[id] !== undefined) el.value = draft[id]; });
}
function clearPublishDraft() { localStorage.removeItem("piix_pub_draft"); }

function limitFiles(input, max) { if (input.files.length > max) { alert(`Max ${max} images allowed.`); input.value = ""; } }
function readFilesAsDataURLs(files) { return Promise.all([...files].map(f => new Promise(r => { const rd = new FileReader(); rd.onload = () => r(rd.result); rd.readAsDataURL(f); }))); }

async function publishProject(e) {
  e.preventDefault();
  const cat = pubCategory.value.trim();
  if (cat && !state.customCategories.includes(cat)) state.customCategories.push(cat);
  const imgs = pubImages.files.length ? await readFilesAsDataURLs(pubImages.files) : [makeCatArt(cat || "Item")];
  await db.collection("projects").add({ shop: pubShop.value.trim(), title: pubTitle.value.trim(), price: Number(pubPrice.value), category: cat, details: pubDetails.value.trim(), whatsapp: pubWhatsapp.value.trim(), location: pubLocation.value.trim(), images: imgs, createdAt: Date.now() });
  saveLocalState();
  clearPublishDraft();
  renderAllCategoriesUI();
  pushNotification(`New project live: ${pubTitle.value}`);
  e.target.reset();
  renderRoute();
}
async function publishOffer(e) {
  e.preventDefault();
  const [img] = await readFilesAsDataURLs([offerImage.files[0]]);
  const dur = Number(offerDuration.value);
  await db.collection("offers").add({ image: img, title: offerTitle.value.trim(), duration: dur, expiresAt: Date.now() + dur * 3600 * 1000 });
  clearPublishDraft();
  pushNotification(`New offer live (${dur}h)`);
  e.target.reset();
  renderRoute();
}

function renderCart() { document.getElementById("cartItemsList").innerHTML = state.cart.length ? state.cart.map(p => `<div>${p.title} - ₹${p.price}</div>`).join("") : "<p>Cart is empty.</p>"; }
function renderNotifications() { document.getElementById("notificationsList").innerHTML = state.notifications.length ? state.notifications.map(n => `<div>${n.text} <small>(${n.time})</small></div>`).join("") : "<p>No notifications yet.</p>"; }
