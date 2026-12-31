const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx2AhPSSEUcjpFqpuwkShoe4m6IpzeTa396ApvOWYRudYs7UyshjK1afyhEDcDDxeoHKA/exec";
const firebaseConfig = { apiKey: "YOUR_API_KEY", authDomain: "YOUR_PROJECT.firebaseapp.com", projectId: "YOUR_PROJECT_ID", storageBucket: "YOUR_PROJECT.appspot.com", messagingSenderId: "YOUR_SENDER_ID", appId: "YOUR_APP_ID" };
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

const CATEGORIES = [
  { id: "electronics", name: "इलेक्ट्रॉनिक्स", img: "https://via.placeholder.com/100/4a0e17/ffffff?text=Elec" },
  { id: "fashion", name: "फैशन", img: "https://via.placeholder.com/100/a84d5a/ffffff?text=Fash" },
  { id: "home", name: "होम", img: "https://via.placeholder.com/100/6e1623/ffffff?text=Home" },
  { id: "beauty", name: "ब्यूटी", img: "https://via.placeholder.com/100/333333/ffffff?text=Beau" },
  { id: "books", name: "बुक्स", img: "https://via.placeholder.com/100/555555/ffffff?text=Book" },
  { id: "sports", name: "स्पोर्ट्स", img: "https://via.placeholder.com/100/4a0e17/ffffff?text=Sprt" },
  { id: "grocery", name: "ग्रोसरी", img: "https://via.placeholder.com/100/a84d5a/ffffff?text=Groc" },
  { id: "digital", name: "डिजिटल", img: "https://via.placeholder.com/100/111111/ffffff?text=Digi" }
];

let state = {
  projects: [],
  offers: [],
  cart: JSON.parse(localStorage.getItem("piix_cart") || "[]"),
  notifications: JSON.parse(localStorage.getItem("piix_notifs") || "[]"),
  account: JSON.parse(localStorage.getItem("piix_account") || '{"status":"new","shopName":""}'),
  notifPref: localStorage.getItem("piix_notif_pref")
};

function saveLocalState() {
  localStorage.setItem("piix_cart", JSON.stringify(state.cart));
  localStorage.setItem("piix_notifs", JSON.stringify(state.notifications));
  localStorage.setItem("piix_account", JSON.stringify(state.account));
}

function navigateTo(page, param = null) {
  window.location.hash = param ? `#${page}/${encodeURIComponent(param)}` : `#${page}`;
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
  populateCategorySelect();
  renderCategoriesGrid("drawerCategoriesGrid");
  renderCategoryStrip("homeCategoryStrip");
  renderCategoryStrip("detailCategoryStrip");
  if (state.notifPref === null) document.getElementById("notifPromptModal").classList.remove("hidden");
  listenLiveProjects();
  listenLiveOffers();
  renderRoute();
});

function listenLiveProjects() {
  db.collection("projects").orderBy("createdAt", "desc").onSnapshot(snap => {
    state.projects = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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
  if (!state.offers.length) { track.innerHTML = `<div class="empty-state" style="width:100%;padding:16px;">कोई सक्रिय ऑफर पोस्ट नहीं है।</div>`; return; }
  track.innerHTML = state.offers.map((o, i) => `<div class="offer-card"><img src="${o.image}" alt="${o.title || 'Offer'}" /><div class="offer-meta">दिन ${i + 1} • ${o.duration}h</div></div>`).join("");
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

function populateCategorySelect() { document.getElementById("pubCategory").innerHTML = CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join(""); }
function renderCategoriesGrid(id) { const el = document.getElementById(id); if (el) el.innerHTML = CATEGORIES.map(c => `<div class="cat-square-item" onclick="filterByCategory('${c.id}')"><img src="${c.img}" alt="${c.name}" /><span>${c.name}</span></div>`).join(""); }
function renderCategoryStrip(id) { const el = document.getElementById(id); if (el) el.innerHTML = CATEGORIES.map(c => `<div class="cat-square-item" onclick="filterByCategory('${c.id}')"><img src="${c.img}" alt="${c.name}" /><span>${c.name}</span></div>`).join(""); }

function filterByCategory(catId) {
  navigateTo("home");
  const list = state.projects.filter(p => p.category === catId);
  document.getElementById("homeGridTop").innerHTML = list.length ? list.map(p => `<div class="product-card" onclick="navigateTo('product','${p.id}')"><img src="${p.images[0]}" /><div class="product-title">${p.title}</div><div class="product-price">₹${p.price}</div></div>`).join("") : `<div class="empty-state" style="grid-column:1/-1;">इस कैटेगरी में कोई प्रोजेक्ट नहीं है।</div>`;
}

function renderProductDetail(id) {
  const p = state.projects.find(x => x.id === id);
  const c = document.getElementById("productDetailContainer");
  if (!p) { c.innerHTML = "<p>प्रोजेक्ट नहीं मिला।</p>"; return; }
  c.innerHTML = `<div class="detail-images-slider">${p.images.map(src => `<img src="${src}" />`).join("")}</div><h2>${p.title}</h2><p>${p.details}</p><div style="font-size:1.3rem;font-weight:bold;color:#4a0e17;">₹${p.price}</div><div class="detail-actions-row"><div class="action-group-left"><button class="action-btn" onclick="addToCart('${p.id}')">कार्ट</button><button class="action-btn" onclick="openShareModal('${p.title}')">शेयर</button><a class="action-btn" href="https://wa.me/${p.whatsapp.replace(/\D/g,'')}" target="_blank">WhatsApp</a></div><div class="star-rating" id="starBox">${[1,2,3,4,5].map(n => `<span onclick="rateProject('${p.id}',${n})"><i class="fa-solid fa-star"></i></span>`).join("")}</div></div><div class="shop-center-link" onclick="navigateTo('shop','${p.shop}')">${p.shop}</div>`;
}

function addToCart(id) { const p = state.projects.find(x => x.id === id); if (p && !state.cart.some(c => c.id === id)) { state.cart.push(p); saveLocalState(); updateBadges(); showTopAlert("कार्ट में जोड़ा गया।"); } }
function rateProject(id, stars) { document.querySelectorAll("#starBox span").forEach((el, i) => el.classList.toggle("active", i < stars)); showTopAlert(`${stars} स्टार रेटिंग दी गई।`); }
function openShareModal(title) { const u = encodeURIComponent(location.href), t = encodeURIComponent(title); document.getElementById("shareButtonsContainer").innerHTML = `<a href="https://wa.me/?text=${t}%20${u}" target="_blank"><i class="fa-brands fa-whatsapp"></i></a><a href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank"><i class="fa-brands fa-facebook"></i></a><a href="https://t.me/share/url?url=${u}&text=${t}" target="_blank"><i class="fa-brands fa-telegram"></i></a><a href="https://twitter.com/intent/tweet?text=${t}&url=${u}" target="_blank"><i class="fa-brands fa-x-twitter"></i></a>`; document.getElementById("shareModal").classList.remove("hidden"); }
function closeShareModal() { document.getElementById("shareModal").classList.add("hidden"); }
function renderShopPage(shopName) { document.getElementById("shopPageTitle").textContent = `${shopName} के प्रोजेक्ट्स`; document.getElementById("shopProjectsGrid").innerHTML = state.projects.filter(p => p.shop === shopName).map(p => `<div class="product-card" onclick="navigateTo('product','${p.id}')"><img src="${p.images[0]}" /><div class="product-title">${p.title}</div><div class="product-price">₹${p.price}</div></div>`).join(""); }
function handleAccountClick() { navigateTo("account"); }
function renderAccountStep() { ["accountRulesStep","accountFormStep","accountThankYouStep","accountPublishStep"].forEach(id => document.getElementById(id).classList.add("hidden")); if (state.account.status === "new") document.getElementById("accountRulesStep").classList.remove("hidden"); if (state.account.status === "pending") document.getElementById("accountThankYouStep").classList.remove("hidden"); if (state.account.status === "approved") { document.getElementById("accountPublishStep").classList.remove("hidden"); document.getElementById("pubShop").value = state.account.shopName || ""; } }
function proceedToAccountForm() { if (!document.getElementById("acceptRulesChk").checked) return alert("नियम स्वीकार करें।"); document.getElementById("accountRulesStep").classList.add("hidden"); document.getElementById("accountFormStep").classList.remove("hidden"); }
async function submitRetailerForm(e) { e.preventDefault(); const fd = new FormData(); fd.append("shopName", regShopName.value); fd.append("email", regEmail.value); fd.append("whatsapp", regWhatsapp.value); try { await fetch(GOOGLE_SCRIPT_URL, { method: "POST", mode: "no-cors", body: fd }); } catch {} state.account = { status: "pending", shopName: regShopName.value }; saveLocalState(); pushNotification(`अकाउंट रिक्वेस्ट: ${regShopName.value}`); renderAccountStep(); }
function approveAccountLocally() { state.account.status = "approved"; saveLocalState(); renderAccountStep(); }
function switchPublishTab(tab) { document.getElementById("publishProjectForm").classList.toggle("hidden", tab !== "project"); document.getElementById("publishOfferForm").classList.toggle("hidden", tab !== "offer"); }
function limitFiles(input, max) { if (input.files.length > max) { alert(`अधिकतम ${max} इमेज।`); input.value = ""; } }
function readFilesAsDataURLs(files) { return Promise.all([...files].map(f => new Promise(r => { const rd = new FileReader(); rd.onload = () => r(rd.result); rd.readAsDataURL(f); }))); }
async function publishProject(e) { e.preventDefault(); const imgs = pubImages.files.length ? await readFilesAsDataURLs(pubImages.files) : ["https://via.placeholder.com/300"]; await db.collection("projects").add({ shop: pubShop.value.trim(), title: pubTitle.value.trim(), price: Number(pubPrice.value), category: pubCategory.value, details: pubDetails.value.trim(), whatsapp: pubWhatsapp.value.trim(), location: pubLocation.value.trim(), images: imgs, createdAt: Date.now() }); pushNotification(`नया प्रोजेक्ट लाइव: ${pubTitle.value}`); e.target.reset(); navigateTo("home"); }
async function publishOffer(e) { e.preventDefault(); const [img] = await readFilesAsDataURLs([offerImage.files[0]]); const dur = Number(offerDuration.value); await db.collection("offers").add({ image: img, title: offerTitle.value.trim(), duration: dur, expiresAt: Date.now() + dur * 3600 * 1000 }); pushNotification(`नया ऑफर लाइव (${dur}h)`); e.target.reset(); navigateTo("home"); }
function renderCart() { document.getElementById("cartItemsList").innerHTML = state.cart.length ? state.cart.map(p => `<div>${p.title} - ₹${p.price}</div>`).join("") : "<p>कार्ट खाली है।</p>"; }
function renderNotifications() { document.getElementById("notificationsList").innerHTML = state.notifications.length ? state.notifications.map(n => `<div>${n.text} <small>(${n.time})</small></div>`).join("") : "<p>कोई नोटिफिकेशन नहीं है।</p>"; }
function setLanguage(lang) { showTopAlert(`भाषा: ${lang.toUpperCase()}`); }
