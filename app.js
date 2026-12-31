const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx2AhPSSEUcjpFqpuwkShoe4m6IpzeTa396ApvOWYRudYs7UyshjK1afyhEDcDDxeoHKA/exec";
const FORMSUBMIT_URL = "https://formsubmit.co/ajax/piixshop03@gmail.com";
const firebaseConfig = { apiKey: "YOUR_API_KEY", authDomain: "YOUR_PROJECT.firebaseapp.com", projectId: "YOUR_PROJECT_ID", storageBucket: "YOUR_PROJECT.appspot.com", messagingSenderId: "YOUR_SENDER_ID", appId: "YOUR_APP_ID" };
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

const I18N = {
  en: { navHome: "Home", navCategories: "Categories", navPublish: "Post/Offer", navAbout: "About", menuAccount: "Create Account / Publish", menuAbout: "About", menuPrivacy: "Policy & Privacy", menuLanguage: "Language", menuCategories: "Categories", allCategories: "All Categories", emptyTitle: "No projects uploaded yet", emptySub: "Click the account icon to publish a project or offer." },
  hi: { navHome: "होम", navCategories: "कैटेगरी", navPublish: "ऑफर/पोस्ट", navAbout: "About", menuAccount: "अकाउंट बनाएं / पब्लिश करें", menuAbout: "About (हमारे बारे में)", menuPrivacy: "पॉलिसी और प्राइवेसी", menuLanguage: "लैंग्वेज", menuCategories: "कैटेगरी", allCategories: "सभी कैटेगरी", emptyTitle: "अभी कोई प्रोजेक्ट अपलोड नहीं हुआ है", emptySub: "नया प्रोजेक्ट या ऑफर पोस्ट जोड़ने के लिए अकाउंट आइकॉन पर क्लिक करें।" },
  ur: { navHome: "ہوم", navCategories: "کیٹیگریز", navPublish: "پوسٹ/آفر", navAbout: "About", menuAccount: "اکاؤنٹ بنائیں / پبلش کریں", menuAbout: "ہمارے بارے میں", menuPrivacy: "پالیسی اور پرائیویسی", menuLanguage: "زبان", menuCategories: "کیٹیگریز", allCategories: "تمام کیٹیگریز", emptyTitle: "ابھی کوئی پروجیکٹ اپلوڈ نہیں ہوا ہے", emptySub: "پروجیکٹ یا آفر شامل کرنے کے لیے اکاؤنٹ آئیکن پر کلک کریں۔" }
};

let state = {
  projects: [],
  offers: [],
  customCategories: JSON.parse(localStorage.getItem("piix_custom_cats") || "[]"),
  cart: JSON.parse(localStorage.getItem("piix_cart") || "[]"),
  notifications: JSON.parse(localStorage.getItem("piix_notifs") || "[]"),
  account: JSON.parse(localStorage.getItem("piix_account") || '{"status":"new","shopName":""}'),
  notifPref: localStorage.getItem("piix_notif_pref"),
  lang: localStorage.getItem("piix_lang") || "en"
};

function saveLocalState() {
  localStorage.setItem("piix_custom_cats", JSON.stringify(state.customCategories));
  localStorage.setItem("piix_cart", JSON.stringify(state.cart));
  localStorage.setItem("piix_notifs", JSON.stringify(state.notifications));
  localStorage.setItem("piix_account", JSON.stringify(state.account));
  localStorage.setItem("piix_lang", state.lang);
}

function applyLanguage() {
  const dict = I18N[state.lang] || I18N.en;
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ur" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) el.textContent = dict[key];
  });
}

function setLanguage(lang) {
  state.lang = lang;
  saveLocalState();
  applyLanguage();
  showTopAlert(`Language updated: ${lang.toUpperCase()}`);
}

function navigateTo(page, param = null) {
  const nextHash = param ? `#${page}/${encodeURIComponent(param)}` : `#${page}`;
  if (window.location.hash !== nextHash) window.location.hash = nextHash;
  renderRoute();
}

function renderRoute() {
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
  updateBadges();
}

window.addEventListener("hashchange", renderRoute);

document.addEventListener("DOMContentLoaded", () => {
  applyLanguage();
  restorePublishDraft();
  bindPublishDraftListeners();
  renderAllCategoriesUI();
  if (state.notifPref === null) document.getElementById("notifPromptModal").classList.remove("hidden");
  listenLiveProjects();
  listenLiveOffers();
  renderRoute();
});

function getAllCategories() {
  const fromProjects = state.projects.map(p => (p.category || "").trim()).filter(Boolean);
  return [...new Set([...state.customCategories, ...fromProjects])];
}

function makeCatArt(name) {
  const label = encodeURIComponent(name.slice(0, 8));
  return `https://via.placeholder.com/100/4a0e17/ffffff?text=${label}`;
}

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
  const cats = getAllCategories();
  el.innerHTML = cats.map(c => `<div class="cat-square-item" onclick="filterByCategory('${encodeURIComponent(c)}')"><img src="${makeCatArt(c)}" alt="${c}" /><span>${c}</span></div>`).join("");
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

function toggleDrawer() {
  document.getElementById("sideDrawer").classList.toggle("open");
  document.getElementById("drawerBackdrop").classList.toggle("hidden");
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
  if (state.account.status === "pending") document.getElementById("accountThankYouStep").classList.remove("hidden");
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

  try {
    await fetch(FORMSUBMIT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ _subject: "New PIIXSHOP Account Request", shopName, email, whatsapp })
    });
  } catch {}

  state.account = { status: "pending", shopName, email, whatsapp };
  saveLocalState();
  pushNotification(`Account submitted: ${shopName}`);
  renderAccountStep();
}

function approveAccountLocally() { state.account.status = "approved"; saveLocalState(); renderAccountStep(); }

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
  DRAFT_FIELDS.forEach(id => {
    const el = document.getElementById(id);
    if (el && draft[id] !== undefined) el.value = draft[id];
  });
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
