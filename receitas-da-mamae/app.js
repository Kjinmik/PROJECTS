/* ============ Receitas da Mamãe ============ */

/* ---------- utilidades básicas ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => "r" + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const brl = v => Number(v || 0).toLocaleString("pt-BR", {style:"currency", currency:"BRL"});
const FRAC = [[0,""],[1/8,"⅛"],[1/4,"¼"],[1/3,"⅓"],[3/8,"⅜"],[1/2,"½"],[5/8,"⅝"],[2/3,"⅔"],[3/4,"¾"],[7/8,"⅞"]];
function fmt(x){
  if (!isFinite(x) || x <= 0) return "0";
  const whole = Math.floor(x), frac = x - whole;
  let best = FRAC[0], diff = Infinity;
  for (const f of FRAC){ const d = Math.abs(frac - f[0]); if (d < diff){ diff = d; best = f; } }
  if (best[0] === 0) return whole ? String(whole) : "0";
  if (best[0] === 1) return String(whole + 1);
  return (whole ? whole + " " : "") + best[1];
}
function parseQty(s){
  s = String(s).trim().replace(",", ".");
  let m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (m) return +m[1] + (+m[2]/+m[3]);
  m = s.match(/^(\d+)\/(\d+)$/); if (m) return +m[1]/+m[2];
  const n = parseFloat(s); return isNaN(n) ? NaN : n;
}
/* valor em reais: aceita "12,50", "12.50", "R$ 1.250,00". Vazio ou inválido vira null */
function parseMoney(s){
  s = String(s ?? "").trim().replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(s);
  return isNaN(n) || n < 0 ? null : n;
}
function icons(){ if (window.lucide) lucide.createIcons(); }
function toast(msg){
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2200);
}
function setIcon(el, name){ el.innerHTML = `<i data-lucide="${name}"></i>`; }
document.querySelectorAll("[data-icon]").forEach(el => setIcon(el, el.dataset.icon));
function download(name, text){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type:"application/json"}));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function copyPlain(text, ok){
  try{ await navigator.clipboard.writeText(text); toast(ok); }
  catch{
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position="fixed"; ta.style.opacity="0";
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); toast(ok); }catch{ toast("Não foi possível copiar"); }
    ta.remove();
  }
}

/* ---------- armazenamento ---------- */
const KEY = "receitas-da-mamae-v1";
const CHECKS_KEY = "receitas-checks-v1";
const MAX_PHOTOS = 2;
const SEED = [{
  id: "seed-cenoura", title: "Bolo de cenoura", category: "Bolos", base: 4, notes: "", photos: [], fav: false,
  ingredients: [
    {q:3,u:"unid.",n:"cenouras médias",c:null},{q:3,u:"unid.",n:"ovos",c:null},{q:1,u:"xíc.",n:"de óleo",c:null},
    {q:2,u:"xíc.",n:"de açúcar",c:null},{q:2,u:"xíc.",n:"de farinha de trigo",c:null},{q:1,u:"colh. (chá)",n:"de fermento em pó",c:null}],
  steps: ["Bata os ovos com o açúcar até ficar claro e cremoso.",
    "Junte a cenoura batida no liquidificador com o óleo e misture bem.",
    "Peneire a farinha com o fermento e incorpore delicadamente.",
    "Asse em forma untada a 180 °C por cerca de 40 minutos, até o palito sair seco."]
}];
/* deixa qualquer receita (nova, antiga ou de backup) no mesmo formato */
function normRecipe(r){
  return {
    id: String(r.id || uid()),
    title: String(r.title || ""),
    category: String(r.category || "").trim(),
    base: Math.max(1, +r.base || 4),
    fav: !!r.fav,
    photos: (r.photos || []).slice(0, MAX_PHOTOS),
    notes: String(r.notes || ""),
    steps: (r.steps || []).map(String),
    ingredients: (r.ingredients || []).map(i => ({
      q: +i.q || 0,
      u: String(i.u ?? ""),
      n: String(i.n ?? ""),
      ...normPrice(i)
    }))
  };
}
function loadAll(){
  try{ const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d)) return d.map(normRecipe); }catch{}
  return SEED.map(normRecipe);
}
let recipes = loadAll();
function saveAll(){
  try{ localStorage.setItem(KEY, JSON.stringify(recipes)); return true; }
  catch{ toast("Sem espaço neste aparelho. Remova fotos ou exporte um backup."); return false; }
}
const find = id => recipes.find(r => r.id === id);

/* checklist de ingredientes marcados (por receita) */
function loadChecks(){
  try{ const o = JSON.parse(localStorage.getItem(CHECKS_KEY)); return o && typeof o === "object" ? o : {}; }
  catch{ return {}; }
}
let checks = loadChecks();
function saveChecks(){ try{ localStorage.setItem(CHECKS_KEY, JSON.stringify(checks)); }catch{} }

/* custos */
/* preço: "500 g farinha R$ 7,00" (compra) ou "R$ 3,50" (valor usado na receita) */
function numOrNull(v){ return v === null || v === undefined || v === "" || isNaN(+v) ? null : +v; }
function normPrice(i){ return {c: numOrNull(i.c), pq: numOrNull(i.pq), pu: String(i.pu ?? ""), pp: numOrNull(i.pp)}; }
const UNIT_ALIAS = {grama:"g", gramas:"g", quilo:"kg", quilos:"kg", mililitro:"ml", mililitros:"ml", litro:"l", litros:"l",
  un:"unid", unidade:"unid", unidades:"unid", ovo:"unid", ovos:"unid"};
const MASS = {g:1, kg:1000}, VOL = {ml:1, l:1000};
function normU(u){ const s = norm(String(u || "")).replace(/\./g, "").trim(); return UNIT_ALIAS[s] || s; }
/* converte uma quantidade entre unidades compatíveis; null se não der */
function convert(q, fromU, toU){
  const f = normU(fromU), t = normU(toU);
  if (!t || f === t) return q;
  if (f in MASS && t in MASS) return q * MASS[f] / MASS[t];
  if (f in VOL && t in VOL) return q * VOL[f] / VOL[t];
  return null;
}
function ingCost(i){
  if (i.pp != null && i.pq){
    const q = convert(i.q, i.u, i.pu);
    return q === null ? null : i.pp * q / i.pq;
  }
  return i.c ?? null;
}
const recipeCost = r => r.ingredients.reduce((s, i) => s + (ingCost(i) ?? 0), 0);
const missingCost = r => r.ingredients.filter(i => ingCost(i) == null).length;
/* "500 g R$ 7,00" -> {pq, pu, pp}; "R$ 3,50" ou "3,50" -> {c}; vazio -> null; errado -> "invalid" */
function parsePrice(str){
  const s = String(str ?? "").trim();
  if (!s) return null;
  const m = s.match(/R\$\s*([\d.,]+)/i);
  if (!m){
    if (!/^[\d.,]+$/.test(s)) return "invalid";
    const v = parseMoney(s); return v === null ? "invalid" : {c: v};
  }
  const pp = parseMoney(m[1]);
  if (pp === null) return "invalid";
  const rest = s.replace(m[0], "").replace(/\s+/g, " ").trim();
  const q = rest.match(/^(\d+(?:[.,]\d+)?)\s*([^\s\d]+)?/);
  if (!q) return {c: pp};
  const pq = parseFloat(q[1].replace(",", "."));
  if (!(pq > 0)) return "invalid";
  return {pq, pu: (q[2] || "").trim(), pp};
}
function setPrice(ing, pr){
  ing.c = null; ing.pq = null; ing.pu = ""; ing.pp = null;
  if (!pr) return;
  if (pr.pp != null){ ing.pq = pr.pq; ing.pu = pr.pu; ing.pp = pr.pp; }
  else ing.c = pr.c;
}
function priceText(i){
  if (i.pp != null && i.pq) return `${fmt(i.pq)} ${i.pu || ""} R$ ${i.pp.toFixed(2).replace(".", ",")}`.replace(/\s+/g, " ").trim();
  return i.c != null ? `R$ ${i.c.toFixed(2).replace(".", ",")}` : "";
}

/* ---------- fotos: reduz para caber no aparelho ---------- */
function compressImage(file){
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1000, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(); };
    img.src = url;
  });
}

/* ---------- navegação entre telas ---------- */
const VIEWS = {list:"viewList", book:"viewBook", calc:"viewCalc", shop:"viewShop", detail:"viewDetail", editor:"viewEditor"};
let current = null, scale = null, draftPhotos = [], mapView = "list";
function show(view){
  mapView = view;
  Object.entries(VIEWS).forEach(([k, id]) => $(id).hidden = k !== view);
  document.querySelectorAll(".dock [data-go]").forEach(b => b.toggleAttribute("aria-current", b.dataset.go === view));
  window.scrollTo({top:0, behavior:"instant"});
  icons();
}
function redraw(){
  if (mapView === "list") renderList();
  else if (mapView === "detail") renderDetail();
  else if (mapView === "book") renderBook();
}
function goList(){ current = null; renderList(); show("list"); }
function goBook(){ renderBook(); show("book"); }
function goCalc(){ renderCalc(); show("calc"); }
function goShop(){ renderShop(); show("shop"); }
function goDetail(id){
  const r = find(id); if (!r) return goList();
  current = id; scale = r.base; renderDetail(); show("detail");
}
function goEditor(id){
  current = id || null;
  const r = id ? find(id) : {title:"", base:4, category:"", ingredients:[], steps:[], notes:"", photos:[]};
  draftPhotos = [...(r.photos || [])];
  $("fTitle").value = r.title; $("fBase").value = r.base; $("fCat").value = r.category || "";
  renderCatOptions();
  $("fIng").innerHTML = "";
  (r.ingredients.length ? r.ingredients : [{q:"",u:"",n:"",c:null}]).forEach(addRow);
  $("fSteps").value = r.steps.join("\n"); $("fNotes").value = r.notes || "";
  $("delBtn").hidden = !id;
  renderSlots();
  show("editor");
}
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => {
  const v = b.dataset.go;
  if (v === "list") goList(); else if (v === "book") goBook(); else if (v === "calc") goCalc(); else if (v === "shop") goShop();
}));
$("newBtn").onclick = () => goEditor();
$("home").onclick = goList;

/* ---------- favoritos ---------- */
function toggleFav(id){
  const r = find(id); if (!r) return;
  r.fav = !r.fav;
  if (saveAll()){ toast(r.fav ? "Adicionada aos favoritos" : "Removida dos favoritos"); redraw(); }
}

/* ---------- biblioteca: classes, busca, filtros e organização ---------- */
const FAV = "__fav";
let filterCat = "", organizing = false, query = "";
let catOrder = (() => {
  try{ const a = JSON.parse(localStorage.getItem("receitas-cat-order-v1")); return Array.isArray(a) ? a : []; }
  catch{ return []; }
})();
function saveCatOrder(){ try{ localStorage.setItem("receitas-cat-order-v1", JSON.stringify(catOrder)); }catch{} }
const allCats = () => {
  const present = [...new Set(recipes.map(r => (r.category || "").trim()).filter(Boolean))];
  const ordered = catOrder.filter(c => present.includes(c));
  const rest = present.filter(c => !ordered.includes(c)).sort((a,b) => a.localeCompare(b, "pt-BR"));
  return [...ordered, ...rest];
};
function moveCat(name, dir){
  const cats = allCats(), i = cats.indexOf(name), j = i + dir;
  if (i < 0 || j < 0 || j >= cats.length) return;
  [cats[i], cats[j]] = [cats[j], cats[i]];
  catOrder = cats; saveCatOrder(); renderList();
}
const matchesQuery = (r, q) => {
  if (!q) return true;
  const hay = norm([r.title, r.category, ...r.ingredients.map(i => i.n)].join(" "));
  return q.split(" ").every(t => hay.includes(t));
};
const visibleRecipes = () => recipes.filter(r =>
  (filterCat === FAV ? r.fav : filterCat ? (r.category || "") === filterCat : true) && matchesQuery(r, query));
function renderCatOptions(){
  $("catList").innerHTML = allCats().map(c => `<option value="${esc(c)}"></option>`).join("");
}
function renderFilters(){
  const cats = allCats();
  if (filterCat && filterCat !== FAV && !cats.includes(filterCat)) filterCat = "";
  const chip = (v, l) => `<button class="chip" data-cat="${esc(v)}" aria-pressed="${filterCat === v}">${esc(l)}</button>`;
  const catItem = (c, i) => {
    if (!organizing) return chip(c, c);
    const n = esc(c), last = cats.length - 1;
    return `<span class="cmv">
      <button class="cm" data-cmove="-1" data-cname="${n}" aria-label="Mover ${n} para a esquerda" ${i === 0 ? "disabled" : ""}><i data-lucide="chevron-left"></i></button>
      ${chip(c, c)}
      <button class="cm" data-cmove="1" data-cname="${n}" aria-label="Mover ${n} para a direita" ${i === last ? "disabled" : ""}><i data-lucide="chevron-right"></i></button>
      <button class="cm cdel" data-cdel="${n}" aria-label="Segure por 2 segundos para excluir a classe ${n}"><i data-lucide="trash-2"></i></button>
    </span>`;
  };
  $("filters").innerHTML = chip("", "Todas") + chip(FAV, "♥ Favoritas") + cats.map(catItem).join("");
  $("orgSlot").innerHTML = `<button class="chip org" id="orgBtn" aria-pressed="${organizing}">${organizing ? "Pronto" : "Organizar"}</button>`;
  renderCatOptions();
}
function renderList(){
  renderFilters();
  const g = $("grid"), list = visibleRecipes();
  if (!list.length){
    const msg = !recipes.length ? "Nenhuma receita ainda."
      : query ? "Nenhuma receita encontrada para essa busca."
      : filterCat === FAV ? "Nenhuma favorita ainda. Toque no coração de uma receita."
      : "Nenhuma receita nesta classe.";
    g.innerHTML = `<div class="empty">${msg}</div>`;
    return;
  }
  g.innerHTML = list.map((r,i) => `
    <div class="card${organizing ? " org" : ""}" data-id="${r.id}" style="animation-delay:${i*50}ms${organizing ? ";animation:none" : ""}" tabindex="0" role="button">
      ${r.photos[0] ? `<img class="thumb" src="${r.photos[0]}" alt="">` : ""}
      ${organizing ? "" : `<button class="heart${r.fav ? " on" : ""}" data-fav="${r.id}" aria-pressed="${r.fav}" aria-label="${r.fav ? "Tirar dos favoritos" : "Adicionar aos favoritos"}"><i data-lucide="heart"></i></button>`}
      <div class="body">
        <h3>${esc(r.title)}</h3>
        <small>${plural(r.ingredients.length, "ingrediente", "ingredientes")} · rende ${r.base}${r.category ? " · " + esc(r.category) : ""}</small>
      </div>
      ${organizing ? `<div class="mvs">
        <button class="mv" data-dir="-1" data-id="${r.id}" aria-label="Mover para antes" ${i === 0 ? "disabled" : ""}><i data-lucide="chevron-left"></i></button>
        <button class="mv" data-dir="1" data-id="${r.id}" aria-label="Mover para depois" ${i === list.length - 1 ? "disabled" : ""}><i data-lucide="chevron-right"></i></button>
      </div>` : ""}
    </div>`).join("");
  icons();
}
function moveRecipe(id, dir){
  const list = visibleRecipes(), i = list.findIndex(r => r.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const a = recipes.indexOf(list[i]), b = recipes.indexOf(list[j]);
  [recipes[a], recipes[b]] = [recipes[b], recipes[a]];
  if (saveAll()) renderList();
}
$("grid").addEventListener("click", e => {
  const mv = e.target.closest(".mv");
  if (mv){ moveRecipe(mv.dataset.id, +mv.dataset.dir); return; }
  const h = e.target.closest("[data-fav]");
  if (h){ toggleFav(h.dataset.fav); return; }
  const c = e.target.closest(".card"); if (c && !organizing) goDetail(c.dataset.id);
});
$("grid").addEventListener("keydown", e => {
  if (e.key === "Enter" && !organizing){ const c = e.target.closest(".card"); if (c) goDetail(c.dataset.id); }
});
$("orgSlot").addEventListener("click", e => {
  if (e.target.closest("#orgBtn")){ organizing = !organizing; renderList(); }
});
$("filters").addEventListener("click", e => {
  const m = e.target.closest("[data-cmove]");
  if (m){ moveCat(m.dataset.cname, +m.dataset.cmove); return; }
  const c = e.target.closest("[data-cat]");
  if (c){
    filterCat = c.dataset.cat; renderList();
    const sel = $("filters").querySelector('[aria-pressed="true"]');
    if (sel) sel.scrollIntoView({inline:"nearest", block:"nearest", behavior:"smooth"});
  }
});
function onSearch(){
  const raw = $("search").value;
  query = norm(raw);
  $("searchClear").hidden = !raw;
  renderList();
  $("searchInfo").textContent = query
    ? plural(visibleRecipes().length, "receita encontrada", "receitas encontradas")
    : "Busque por nome, classe ou ingrediente";
}
$("search").addEventListener("input", onSearch);
$("searchClear").onclick = () => { $("search").value = ""; onSearch(); $("search").focus(); };

/* excluir classe: segurar 2 segundos. As receitas da classe ficam sem classe. */
function deleteCat(name){
  recipes.forEach(r => { if ((r.category || "").trim() === name) r.category = ""; });
  catOrder = catOrder.filter(c => c !== name);
  if (filterCat === name) filterCat = "";
  saveCatOrder();
  if (saveAll()){ toast("Classe excluída"); renderList(); }
}
let catHold = null;
function catHoldStop(){
  if (!catHold) return;
  cancelAnimationFrame(catHold.raf);
  catHold.btn.style.removeProperty("--p");
  catHold = null;
}
$("filters").addEventListener("pointerdown", e => {
  const b = e.target.closest("[data-cdel]");
  if (!b || catHold) return;
  e.preventDefault();
  const name = b.dataset.cdel, start = performance.now();
  catHold = {btn: b, raf: 0};
  const tick = now => {
    const p = Math.min(1, (now - start) / 2000);
    b.style.setProperty("--p", p);
    if (p >= 1){ catHoldStop(); deleteCat(name); return; }
    catHold.raf = requestAnimationFrame(tick);
  };
  catHold.raf = requestAnimationFrame(tick);
});
["pointerup", "pointercancel"].forEach(ev => document.addEventListener(ev, catHoldStop));
document.addEventListener("pointermove", e => {
  if (!catHold) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || !catHold.btn.contains(el)) catHoldStop();
});
const scrollChips = dx => $("filters").scrollBy({left: dx, behavior: "smooth"});
$("carPrev").onclick = () => scrollChips(-160);
$("carNext").onclick = () => scrollChips(160);
$("filters").addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const btns = [...$("filters").querySelectorAll("button")];
  const i = btns.indexOf(document.activeElement);
  if (i < 0) return;
  const next = btns[Math.min(btns.length - 1, Math.max(0, i + (e.key === "ArrowRight" ? 1 : -1)))];
  next.focus();
  next.scrollIntoView({inline:"nearest", block:"nearest", behavior:"smooth"});
  e.preventDefault();
});

/* ---------- modo livro (caderno digital) ---------- */
function renderBook(){
  if (!recipes.length){
    $("bookPages").innerHTML = `<div class="empty">Seu caderno está vazio. Toque em + para criar a primeira receita.</div>`;
    return;
  }
  const groups = allCats().map(name => ({name, list: recipes.filter(r => r.category === name)}));
  const none = recipes.filter(r => !r.category);
  if (none.length) groups.push({name: "Sem classe", list: none});
  let page = 0;
  $("bookPages").innerHTML = groups.map((g, gi) => `
    <section class="chapter">
      <header class="chapter-head"><span class="eyebrow">Capítulo ${gi + 1}</span><h2>${esc(g.name)}</h2></header>
      <div class="bcards">${g.list.map(r => { page++; return `
        <article class="bcard" data-id="${r.id}" tabindex="0" role="button" aria-label="Abrir ${esc(r.title)}">
          <div class="bthumb">${r.photos[0] ? `<img src="${r.photos[0]}" alt="">` : `<span class="initial">${esc(r.title.charAt(0).toUpperCase())}</span>`}</div>
          <div class="bbody">
            <small>Página ${page}</small>
            <h3>${esc(r.title)}</h3>
            <small>${plural(r.ingredients.length, "ingrediente", "ingredientes")} · rende ${r.base}</small>
          </div>
          ${r.fav ? `<span class="bfav" aria-label="Favorita"><i data-lucide="heart"></i></span>` : ""}
        </article>`; }).join("")}</div>
    </section>`).join("");
  icons();
}
$("bookPages").addEventListener("click", e => {
  const c = e.target.closest(".bcard"); if (c) goDetail(c.dataset.id);
});
$("bookPages").addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  const c = e.target.closest(".bcard"); if (c) goDetail(c.dataset.id);
});

/* ---------- calculadora: custos e vendas ---------- */
const calc = { tab: "custo", id: null, qty: null, price: null };
function renderCalc(){
  document.querySelectorAll("[data-ctab]").forEach(b => {
    const on = b.dataset.ctab === calc.tab;
    b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on));
  });
  if (!recipes.length){ $("calcBody").innerHTML = `<div class="empty">Crie uma receita para calcular custos e vendas.</div>`; return; }
  if (!find(calc.id)) calc.id = recipes[0].id;
  const r = find(calc.id);
  $("calcBody").innerHTML = pickerHtml(r) + (calc.tab === "custo" ? costHtml(r) : saleHtml(r));
  icons();
}
/* miniatura: foto da receita ou a inicial do nome */
const thumbHtml = r => `<span class="mini">${r.photos[0] ? `<img src="${r.photos[0]}" alt="">` : esc(r.title.charAt(0).toUpperCase())}</span>`;
const metaLine = r => `${esc(r.category || "Sem classe")} · ${plural(r.ingredients.length, "ingrediente", "ingredientes")}`;
function pickerHtml(r){
  return `<div class="dd" id="dd">
    <button type="button" class="dd-btn" id="ddBtn" aria-haspopup="listbox" aria-expanded="false" aria-controls="ddList">
      ${thumbHtml(r)}
      <span class="dd-text"><span class="eyebrow">Receita</span><strong>${esc(r.title)}</strong><small>${metaLine(r)}</small></span>
      <span class="dd-arrow"><i data-lucide="chevron-down"></i></span>
    </button>
    <ul class="dd-list" id="ddList" role="listbox" aria-label="Escolher receita" hidden>${recipes.map(x => `
      <li><button type="button" role="option" class="dd-opt" data-recipe="${x.id}" aria-selected="${x.id === r.id}">
        ${thumbHtml(x)}
        <span class="dd-text"><strong>${esc(x.title)}</strong><small>${metaLine(x)}</small></span>
        <span class="dd-mark"><i data-lucide="check"></i></span>
      </button></li>`).join("")}
    </ul>
  </div>`;
}
function ddToggle(open, refocus){
  const list = $("ddList"), btn = $("ddBtn"); if (!list) return;
  list.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
  if (open) (list.querySelector('[aria-selected="true"]') || list.querySelector(".dd-opt")).focus();
  else if (refocus) btn.focus();
}
document.addEventListener("click", e => {
  if ($("ddList") && !$("ddList").hidden && !e.target.closest("#dd")) ddToggle(false);
});
$("calcBody").addEventListener("click", e => {
  if (e.target.closest("#ddBtn")){ ddToggle($("ddList").hidden, true); return; }
  const o = e.target.closest("[data-recipe]");
  if (o){ calc.id = o.dataset.recipe; calc.qty = null; calc.price = null; renderCalc(); $("ddBtn").focus(); }
});
$("calcBody").addEventListener("keydown", e => {
  if (!e.target.closest("#dd")) return;
  const open = !$("ddList").hidden;
  if (e.key === "Escape" && open){ ddToggle(false, true); return; }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  if (!open){ ddToggle(true); return; }
  const opts = [...$("ddList").querySelectorAll(".dd-opt")];
  const i = opts.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1);
  opts[Math.min(opts.length - 1, Math.max(0, i))].focus();
});
function costHtml(r){
  const total = recipeCost(r);
  return `
    <div class="summary">
      <div class="stat"><span>Custo total</span><strong>${brl(total)}</strong></div>
      <div class="stat hi"><span>Custo por porção</span><strong>${brl(total / r.base)}</strong></div>
    </div>
    <ul class="costs">${r.ingredients.map((i, idx) => `
      <li>
        <span class="nm">${esc(i.n)} <small>${fmt(i.q)} ${esc(i.u)}</small></span>
        <label class="money"><input inputmode="text" data-cost="${idx}" value="${esc(priceText(i))}" placeholder="500 g R$ 7,00" aria-label="Preço de ${esc(i.n)}"></label>
      </li>`).join("")}
    </ul>`;
}
function saleHtml(r){
  const total = recipeCost(r), qty = calc.qty ?? r.base;
  const priceVal = calc.price == null ? "" : String(calc.price).replace(".", ",");
  return `
    <div class="sale-form">
      <label class="field"><span>Quantidade produzida</span><input id="sQty" type="number" min="1" step="1" inputmode="numeric" value="${qty}"></label>
      <label class="field"><span>Preço de venda por unidade (R$)</span><input id="sPrice" inputmode="decimal" placeholder="0,00" value="${priceVal}"></label>
    </div>
    <div id="saleOut">${saleResult(total, qty, calc.price)}</div>`;
}
function saleResult(total, qty, price){
  if (!qty || qty < 1) return `<div class="empty">Informe a quantidade produzida.</div>`;
  if (price == null) return "";
  const unit = total / qty, profitUnit = price - unit, margin = price > 0 ? profitUnit / price * 100 : 0, profit = profitUnit * qty;
  return `
    <div class="summary">
      <div class="stat"><span>Custo por unidade</span><strong>${brl(unit)}</strong></div>
      <div class="stat hi"><span>Margem de lucro</span><strong>${margin.toLocaleString("pt-BR", {maximumFractionDigits: 1})}%</strong></div>
      <div class="stat"><span>Lucro por unidade</span><strong>${brl(profitUnit)}</strong></div>
      <div class="stat"><span>Lucro estimado (${qty} un.)</span><strong>${brl(profit)}</strong></div>
    </div>`;
}
document.querySelectorAll("[data-ctab]").forEach(b => b.onclick = () => { calc.tab = b.dataset.ctab; renderCalc(); });
$("calcBody").addEventListener("change", e => {
  const inp = e.target.closest("[data-cost]");
  if (!inp) return;
  const r = find(calc.id), raw = inp.value.trim(), pr = parsePrice(raw);
  if (pr === "invalid"){ toast("Preço inválido. Ex.: 500 g R$ 7,00"); renderCalc(); return; }
  setPrice(r.ingredients[+inp.dataset.cost], pr);
  if (saveAll()){ toast("Custo salvo"); renderCalc(); }
});
$("calcBody").addEventListener("input", e => {
  if (!e.target.matches("#sQty, #sPrice")) return;
  const r = find(calc.id); if (!r) return;
  if (e.target.id === "sQty"){ const v = Math.floor(+e.target.value); calc.qty = v > 0 ? v : 0; }
  else calc.price = parseMoney(e.target.value);
  $("saleOut").innerHTML = saleResult(recipeCost(r), calc.qty ?? r.base, calc.price);
});

/* ---------- lista de compras ---------- */
const shop = { sel: {}, done: {} };   /* sel: id da receita -> porções; done: ingrediente já comprado */
function consolidate(){
  const map = new Map();
  for (const r of recipes){
    const s = shop.sel[r.id]; if (!s) continue;
    const f = s / r.base;
    for (const i of r.ingredients){
      const key = norm(i.n) + "|" + norm(i.u);
      const cur = map.get(key) || {key, name: i.n.trim(), unit: i.u.trim(), qty: 0};
      cur.qty += (i.q || 0) * f;
      map.set(key, cur);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
function renderShop(){
  if (!recipes.length){ $("shopBody").innerHTML = `<div class="empty">Crie uma receita para montar a lista.</div>`; return; }
  Object.keys(shop.sel).forEach(id => { if (!find(id)) delete shop.sel[id]; });
  const picks = recipes.map(r => {
    const s = shop.sel[r.id];
    return `<div class="pick${s ? " on" : ""}">
      <button class="pick-main" data-pick="${r.id}" aria-pressed="${!!s}">
        ${thumbHtml(r)}
        <span class="pick-info"><strong>${esc(r.title)}</strong><small>${metaLine(r)}</small></span>
        <span class="ck" aria-hidden="true"><i data-lucide="check"></i></span>
      </button>
      ${s ? `<div class="scaler small">
        <button data-ps="-1" data-id="${r.id}" aria-label="Diminuir porções"><i data-lucide="minus"></i></button>
        <output>${String(s).padStart(2, "0")}</output>
        <button data-ps="1" data-id="${r.id}" aria-label="Aumentar porções"><i data-lucide="plus"></i></button>
      </div>` : ""}
    </div>`;
  }).join("");
  const items = consolidate();
  $("shopBody").innerHTML = `
    <h3 class="sec">Receitas</h3>
    <div class="picks">${picks}</div>
    <h3 class="sec" style="margin-top:34px">Ingredientes</h3>
    ${items.length ? `
      <ul class="shop">${items.map(it => `
        <li class="${shop.done[it.key] ? "done" : ""}">
          <button class="ck" data-shop="${esc(it.key)}" aria-pressed="${!!shop.done[it.key]}" aria-label="Marcar ${esc(it.name)}"><i data-lucide="check"></i></button>
          <span class="qty">${it.qty ? fmt(it.qty) : ""} ${esc(it.unit)}</span>
          <span class="nm">${esc(it.name)}</span>
        </li>`).join("")}
      </ul>
      <div class="actions"><button class="btn" id="shopCopy"><i data-lucide="copy"></i>Copiar lista</button><button class="btn ghost" id="shopClear">Limpar seleção</button></div>`
    : `<div class="empty">Escolha uma ou mais receitas acima para gerar a lista. As quantidades iguais são somadas.</div>`}`;
  icons();
}
$("shopBody").addEventListener("click", e => {
  const pk = e.target.closest("[data-pick]");
  if (pk){
    const id = pk.dataset.pick;
    if (shop.sel[id]) delete shop.sel[id]; else shop.sel[id] = find(id).base;
    renderShop(); return;
  }
  const ps = e.target.closest("[data-ps]");
  if (ps){
    const id = ps.dataset.id;
    shop.sel[id] = Math.min(50, Math.max(1, shop.sel[id] + +ps.dataset.ps));
    renderShop(); return;
  }
  const sh = e.target.closest("[data-shop]");
  if (sh){
    const k = sh.dataset.shop;
    if (shop.done[k]) delete shop.done[k]; else shop.done[k] = true;
    renderShop(); return;
  }
  if (e.target.closest("#shopCopy")){
    const text = "Lista de compras\n\n" + consolidate().map(it => `• ${it.qty ? fmt(it.qty) + " " : ""}${it.unit ? it.unit + " " : ""}${it.name}`.replace(/\s+/g, " ").trim()).join("\n");
    copyPlain(text, "Lista copiada");
    return;
  }
  if (e.target.closest("#shopClear")){ shop.sel = {}; shop.done = {}; renderShop(); }
});

/* ---------- detalhe ---------- */
function renderDetail(){
  const r = find(current); if (!r) return goList();
  const ratio = scale / r.base, done = checks[r.id] || [];
  const total = recipeCost(r), hasCost = r.ingredients.some(i => i.c != null);
  $("recipeCard").innerHTML = `
    ${r.photos.length ? `<div class="photos">${r.photos.map(p => `<img src="${p}" alt="">`).join("")}</div>` : ""}
    <div class="meta">
      <h2>${esc(r.title)}</h2>
      <div class="scaler" role="group" aria-label="Porções">
        <button id="less" aria-label="Diminuir porções"><i data-lucide="minus"></i></button>
        <output>${String(scale).padStart(2, "0")} ${scale === 1 ? "porção" : "porções"}</output>
        <button id="more" aria-label="Aumentar porções"><i data-lucide="plus"></i></button>
      </div>
    </div>
    ${hasCost ? `<p class="cost-line">Custo desta receita: <strong>${brl(total * ratio)}</strong> · por porção <strong>${brl(total / r.base)}</strong></p>` : ""}
    <h3 class="sec">Ingredientes</h3>
    <ul class="ing">${r.ingredients.map((i, idx) => {
      const ok = done.includes(i.n);
      return `<li class="${ok ? "done" : ""}">
        <button class="ck" data-ck="${idx}" aria-pressed="${ok}" aria-label="Marcar ${esc(i.n)} como usado"><i data-lucide="check"></i></button>
        <span class="qty"><span>${fmt(i.q * ratio)}</span><span class="unit">${esc(i.u)}</span></span>
        <span class="nm">${esc(i.n)}</span>
      </li>`;
    }).join("")}
    </ul>
    <div class="actions">
      <button class="btn" id="copy"><i data-lucide="copy"></i>Copiar lista</button>
      ${done.length ? `<button class="btn ghost" id="ckReset">Desmarcar tudo</button>` : ""}
    </div>
    <h3 class="sec" style="margin-top:40px">Modo de preparo</h3>
    <ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
    ${r.notes ? `<div class="notes">${esc(r.notes)}</div>` : ""}
  `;
  $("more").onclick = () => { scale = Math.min(50, scale + 1); renderDetail(); };
  $("less").onclick = () => { scale = Math.max(1, scale - 1); renderDetail(); };
  $("copy").onclick = () => copyText(r, scale);
  const fb = $("favBtn");
  fb.classList.toggle("on", r.fav);
  fb.setAttribute("aria-pressed", String(r.fav));
  fb.querySelector(".fav-label").textContent = r.fav ? "Favoritada" : "Favoritar";
  icons();
}
$("recipeCard").addEventListener("click", e => {
  const ck = e.target.closest("[data-ck]");
  if (ck){
    const r = find(current), name = r.ingredients[+ck.dataset.ck].n;
    const list = checks[r.id] || [];
    checks[r.id] = list.includes(name) ? list.filter(x => x !== name) : [...list, name];
    saveChecks(); renderDetail(); return;
  }
  if (e.target.closest("#ckReset")){ delete checks[current]; saveChecks(); renderDetail(); }
});
function copyText(r, s){
  const ratio = s / r.base;
  const text = `${r.title} (${s} porções)\n\n` + r.ingredients.map(i => `• ${fmt(i.q * ratio)} ${i.u} ${i.n}`.replace(/\s+/g, " ").trim()).join("\n");
  return copyPlain(text, "Lista copiada");
}
$("backBtn").onclick = goList;
$("editBtn").onclick = () => goEditor(current);
$("favBtn").onclick = () => toggleFav(current);
$("onePdf").onclick = () => savePdf([find(current)]);

/* ---------- editor ---------- */
function renderSlots(){
  const wrap = $("photoSlots");
  let html = draftPhotos.map((p, i) => `
    <div class="slot"><img src="${p}" alt="Foto ${i + 1}">
      <button type="button" class="rm" data-rm="${i}" aria-label="Remover foto"><span data-icon="x"></span></button></div>`).join("");
  if (draftPhotos.length < MAX_PHOTOS)
    html += `<label class="slot"><span data-icon="image-plus"></span><input type="file" accept="image/*" id="photoIn"></label>`;
  wrap.innerHTML = html;
  wrap.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { draftPhotos.splice(+b.dataset.rm, 1); renderSlots(); });
  const inp = $("photoIn");
  if (inp) inp.onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try{ draftPhotos.push(await compressImage(f)); renderSlots(); }
    catch{ toast("Não foi possível carregar a foto."); }
  };
  wrap.querySelectorAll("[data-icon]").forEach(el => setIcon(el, el.dataset.icon));
  icons();
}
function addRow(i){
  const row = document.createElement("div");
  row.className = "row4";
  row.innerHTML = `
    <input placeholder="Qtd." value="${i.q === "" ? "" : esc(fmt(i.q))}" inputmode="decimal" aria-label="Quantidade">
    <input placeholder="Unidade" value="${esc(i.u)}" aria-label="Unidade">
    <input placeholder="Ingrediente" value="${esc(i.n)}" aria-label="Ingrediente">
    <input placeholder="500 g R$ 7,00" value="${esc(priceText(i))}" inputmode="text" aria-label="Preço da compra">
    <button type="button" class="icon-btn" aria-label="Remover linha"><span data-icon="x"></span></button>`;
  row.querySelector(".icon-btn").onclick = () => row.remove();
  $("fIng").appendChild(row);
  setIcon(row.querySelector("[data-icon]"), "x"); icons();
}
$("addRow").onclick = () => addRow({q:"", u:"", n:"", c:null});
$("cancelBtn").onclick = () => current ? goDetail(current) : goList();

/* excluir receita: só apaga se o botão ficar pressionado por 2 segundos */
const delBtn = $("delBtn"), HOLD_MS = 2000;
let holdT = null, holdRaf = null, holdStart = 0;
function holdReset(){
  clearTimeout(holdT); cancelAnimationFrame(holdRaf); holdT = null;
  delBtn.classList.remove("holding");
  delBtn.querySelector(".fill").style.transform = "scaleX(0)";
}
function holdTick(){
  const p = Math.min(1, (Date.now() - holdStart) / HOLD_MS);
  delBtn.querySelector(".fill").style.transform = `scaleX(${p})`;
  if (p < 1) holdRaf = requestAnimationFrame(holdTick);
}
function deleteCurrent(){
  if (!current) return;
  delete checks[current]; saveChecks();
  recipes = recipes.filter(r => r.id !== current);
  if (saveAll()){ current = null; toast("Receita excluída"); goList(); }
}
delBtn.addEventListener("pointerdown", e => {
  if (!current || holdT) return;
  e.preventDefault();
  holdStart = Date.now();
  delBtn.classList.add("holding");
  holdRaf = requestAnimationFrame(holdTick);
  holdT = setTimeout(() => { holdReset(); deleteCurrent(); }, HOLD_MS);
});
["pointerup", "pointerleave", "pointercancel"].forEach(ev => delBtn.addEventListener(ev, () => { if (holdT) { holdReset(); toast("Continue segurando para excluir"); } }));
delBtn.addEventListener("contextmenu", e => e.preventDefault());
$("editForm").onsubmit = e => {
  e.preventDefault();
  const rows = [...$("fIng").querySelectorAll(".row4")].map(row => {
    const [q, u, n, c] = row.querySelectorAll("input");
    return {q: parseQty(q.value), u: u.value.trim(), n: n.value.trim(), pr: parsePrice(c.value)};
  });
  if (rows.some(i => i.pr === "invalid")){ toast("Preço inválido. Ex.: 500 g R$ 7,00"); return; }
  const ingredients = rows.filter(i => !isNaN(i.q) && i.n).map(i => { const ing = {q: i.q, u: i.u, n: i.n}; setPrice(ing, i.pr); return ing; });
  const data = {
    title: $("fTitle").value.trim(),
    category: $("fCat").value.trim(),
    base: Math.max(1, parseInt($("fBase").value, 10) || 4),
    ingredients,
    steps: $("fSteps").value.split("\n").map(s => s.trim()).filter(Boolean),
    notes: $("fNotes").value.trim(),
    photos: draftPhotos.slice(0, MAX_PHOTOS)
  };
  if (current) Object.assign(find(current), data);
  else { current = uid(); recipes.unshift(normRecipe({id: current, fav: false, ...data})); }
  if (saveAll()){ toast("Salvo"); goDetail(current); }
};

/* ---------- backup (fica nas Configurações) ---------- */
$("backupBtn").onclick = () => {
  const stamp = new Date().toISOString().slice(0, 10);
  download(`receitas-backup-${stamp}.json`, JSON.stringify({app:"receitas-da-mamae", version:2, exportedAt:new Date().toISOString(), recipes, catOrder: allCats()}, null, 2));
  toast("Backup baixado");
};
$("restoreBtn").onclick = () => $("restoreFile").click();
$("restoreFile").onchange = async e => {
  const file = e.target.files[0]; e.target.value = ""; if (!file) return;
  try{
    const data = JSON.parse(await file.text());
    const list = Array.isArray(data) ? data : data.recipes;
    if (!Array.isArray(list)) throw new Error();
    let added = 0, updated = 0;
    for (const raw of list){
      if (!raw || !raw.title) continue;
      const clean = normRecipe({...raw, id: raw.id || uid()});
      const idx = recipes.findIndex(x => x.id === clean.id);
      if (idx >= 0){ recipes[idx] = clean; updated++; } else { recipes.push(clean); added++; }
    }
    if (Array.isArray(data.catOrder)){ catOrder = data.catOrder.map(String); saveCatOrder(); }
    if (saveAll()){ renderList(); toast(`Restaurado: ${added} novas, ${updated} atualizadas`); }
  }catch{ toast("Arquivo de backup inválido."); }
};

/* ---------- PDF (baixado como arquivo, sem janela de impressão) ---------- */
const PDF_FRAC = {"⅛":"1/8","⅜":"3/8","⅝":"5/8","⅞":"7/8","⅓":"1/3","⅔":"2/3"};
const pdfText = s => String(s ?? "").replace(/[⅛⅜⅝⅞⅓⅔]/g, c => PDF_FRAC[c]);
async function savePdf(list){
  if (!list.length) return;
  if (!window.jspdf){ toast("O gerador de PDF ainda está carregando. Tente de novo."); return; }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({unit:"mm", format:"a5"});
  const W = 148, H = 210, M = 16, CW = W - 2*M;
  const GREEN=[47,93,69], RED=[185,67,47], DARK=[34,34,34], GREY=[110,110,110];
  let y = M;
  const newPage = () => { doc.addPage(); y = M; };
  const ensure = h => { if (y + h > H - M) newPage(); };
  const write = (text, size, style, color, lh) => {
    doc.setFont("helvetica", style || "normal"); doc.setFontSize(size); doc.setTextColor(...(color || DARK));
    const step = lh || size * 0.45;
    for (const ln of doc.splitTextToSize(pdfText(text), CW)){ ensure(step); doc.text(ln, M, y); y += step; }
  };
  if (list.length > 1){
    y = 70;
    doc.setFont("times", "italic"); doc.setFontSize(34); doc.setTextColor(...GREEN);
    doc.text("Receitas da Mamãe", W/2, y, {align:"center"});
    y += 12; doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(...GREY);
    doc.text(`${list.length} receitas · ${new Date().toLocaleDateString("pt-BR")}`, W/2, y, {align:"center"});
    newPage();
    write("Sumário", 20, "bold", DARK, 9); y += 4;
    list.forEach((r, i) => { ensure(8); doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(...DARK); doc.text(pdfText(`${i+1}. ${r.title}`), M, y); y += 7; });
  }
  for (const r of list){
    newPage();
    write(r.title, 20, "bold", DARK, 9);
    write(`Rende ${r.base} porção${r.base > 1 ? "es" : ""}`, 8.5, "bold", RED, 6);
    y += 2;
    if (r.photos && r.photos.length){
      const pw = r.photos.length === 1 ? CW : (CW - 4) / 2, ph = pw * 0.75;
      ensure(ph + 5);
      r.photos.forEach((p, i) => { try{ doc.addImage(p, "JPEG", M + i*(pw + 4), y, pw, ph); }catch{} });
      y += ph + 5;
    }
    write("Ingredientes", 12, "bold", GREEN, 7);
    r.ingredients.forEach(i => write(`${fmt(i.q)} ${i.u}   ${i.n}`, 10.5, "normal", DARK, 6));
    y += 3;
    write("Modo de preparo", 12, "bold", GREEN, 7);
    r.steps.forEach((s, idx) => write(`${idx+1}. ${s}`, 10.5, "normal", DARK, 5.6));
    if (r.notes){ y += 3; write(r.notes, 9.5, "italic", GREY, 5); }
  }
  const base = list.length === 1 ? list[0].title : "Receitas da Mamãe";
  doc.save(base.replace(/[\\/:*?"<>|]/g, "") + ".pdf");
  toast("PDF baixado");
}
$("bookPdfBtn").onclick = () => savePdf(recipes);

/* ---------- tema e paletas ---------- */
const root = document.documentElement;
try{ const t = localStorage.getItem("theme"); if (t) root.dataset.theme = t; }catch{}

const PALETTES = {
  normal:  {name:"Normal",  light:{bg:"#F5F1E9",surface:"#FBF8F2",ink:"#3A3F44",muted:"#7A7F84",forest:"#2F5D45",tomato:"#D24B36",line:"#E3DCCD",paper:"#FFFDF8"},
                            dark: {bg:"#1B2019",surface:"#232A21",ink:"#ECE7DC",muted:"#A3A89C",forest:"#8FBF9F",tomato:"#E8795F",line:"#333C31",paper:"#232A21"}},
  kawaii:  {name:"Kawaii",  light:{bg:"#FFF3F8",surface:"#FFFFFF",ink:"#5A2A44",muted:"#A0688A",forest:"#E0457F",tomato:"#FF8DB8",line:"#FFD3E4",paper:"#FFFFFF"},
                            dark: {bg:"#0E0B0D",surface:"#1B1519",ink:"#FFD9EA",muted:"#C48AA9",forest:"#FF7FB5",tomato:"#FFA6CB",line:"#3A2631",paper:"#1B1519"}},
  choco:   {name:"Choco",   light:{bg:"#E9D5C0",surface:"#F6E9DB",ink:"#2E1C14",muted:"#7A5E4E",forest:"#6B3620",tomato:"#C9742B",line:"#D4B79C",paper:"#FBF3E8"},
                            dark: {bg:"#1E1613",surface:"#2A1F1A",ink:"#F1E4DA",muted:"#B0998B",forest:"#C99A7A",tomato:"#E0875F",line:"#3D2E27",paper:"#2A1F1A"}},
  cupcake: {name:"Cupcake", light:{bg:"#FFE0EC",surface:"#FFF1F7",ink:"#4A2439",muted:"#8F5F7A",forest:"#E0558C",tomato:"#5FC4AE",line:"#F3BFD4",paper:"#FFFFFF"},
                            dark: {bg:"#241823",surface:"#2E202D",ink:"#F6E8F0",muted:"#B79DAE",forest:"#EE9BBE",tomato:"#F7B977",line:"#44303F",paper:"#2E202D"}},
  rose:    {name:"Rose",    light:{bg:"#F9ECEE",surface:"#FFF6F7",ink:"#4B2E35",muted:"#8C6D74",forest:"#B5566F",tomato:"#D98C8C",line:"#EFD5DA",paper:"#FFFBFC"},
                            dark: {bg:"#201417",surface:"#2B1D21",ink:"#F4E6E9",muted:"#B69CA3",forest:"#E79BAE",tomato:"#E9A2A2",line:"#3F2C32",paper:"#2B1D21"}},
  marine:  {name:"Marine",  light:{bg:"#EEF4F8",surface:"#F8FBFD",ink:"#1F3443",muted:"#6A8294",forest:"#1F6F8B",tomato:"#E3A23B",line:"#D3E1EA",paper:"#FFFFFF"},
                            dark: {bg:"#0F1C25",surface:"#162631",ink:"#E4EEF5",muted:"#93AABB",forest:"#6FBCD6",tomato:"#F0B75A",line:"#24394A",paper:"#162631"}},
  cha:     {name:"Chá",      light:{bg:"#E6ECD9",surface:"#F4F7EC",ink:"#26321F",muted:"#687A5E",forest:"#43703F",tomato:"#B07E2C",line:"#CFD9BE",paper:"#FAFCF5"},
                            dark: {bg:"#141B12",surface:"#1D2719",ink:"#E4ECD6",muted:"#9AAA8A",forest:"#9CC68F",tomato:"#D6AA5C",line:"#2B3826",paper:"#1D2719"}},
  napolitano: {name:"Napolitano", light:{bg:"#FFF1DC",surface:"#FFF9EE",ink:"#2B1A14",muted:"#8A6A5C",forest:"#2E7D4F",tomato:"#C8102E",line:"#EBD3AE",paper:"#FFFDF6"},
                            dark: {bg:"#1B120E",surface:"#261A14",ink:"#F5E7D3",muted:"#B39A86",forest:"#7CC497",tomato:"#EE5A4A",line:"#3A2A21",paper:"#261A14"}},
  uva:     {name:"Uva roxa", light:{bg:"#EFE6F3",surface:"#F8F2FA",ink:"#2E1B38",muted:"#7C6688",forest:"#6A3B86",tomato:"#B8A23A",line:"#DCCBE4",paper:"#FCF9FD"},
                            dark: {bg:"#1A1222",surface:"#241A2F",ink:"#EFE6F5",muted:"#A896B5",forest:"#B999D6",tomato:"#D6C25A",line:"#362844",paper:"#241A2F"}},
  morango: {name:"Morango", light:{bg:"#FCE7EA",surface:"#FFF4F5",ink:"#3F1A22",muted:"#8F5F68",forest:"#C2185B",tomato:"#E4572E",line:"#F2CBD2",paper:"#FFFBFC"},
                            dark: {bg:"#1F1114",surface:"#2A181D",ink:"#FBE9EC",muted:"#C0959E",forest:"#F28BB4",tomato:"#F08060",line:"#3F2329",paper:"#2A181D"}},
  iphone:  {name:"iPhone",  light:{bg:"#F2F2F2",surface:"#FFFFFF",ink:"#000000",muted:"#6E6E6E",forest:"#000000",tomato:"#3A3A3A",line:"#DADADA",paper:"#FFFFFF"},
                            dark: {bg:"#000000",surface:"#1C1C1E",ink:"#FFFFFF",muted:"#A0A0A0",forest:"#FFFFFF",tomato:"#D0D0D0",line:"#2C2C2E",paper:"#1C1C1E"}}
};
let palette = "normal";
try{ const p = localStorage.getItem("palette"); if (PALETTES[p]) palette = p; }catch{}
function applyPalette(){
  const p = PALETTES[palette][isDark() ? "dark" : "light"];
  for (const [k, v] of Object.entries(p)) root.style.setProperty(`--${k}`, v);
  root.dataset.pal = palette;
  document.querySelector('meta[name="theme-color"]').content = p.forest;
  document.querySelectorAll("#pals [data-p]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.p === palette)));
}
function setPalette(k){
  palette = k;
  try{ localStorage.setItem("palette", k); }catch{}
  applyPalette();
}
function isDark(){
  return root.dataset.theme === "dark" ||
    (root.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
}
function paintTheme(){ setIcon($("themeBtn"), isDark() ? "sun" : "moon"); applyPalette(); icons(); }
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", paintTheme);
$("themeBtn").onclick = () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try{ localStorage.setItem("theme", root.dataset.theme); }catch{}
  paintTheme();
};

/* ---------- física de mola ---------- */
const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
/* integra uma mola (rigidez k, amortecimento c) de `from` até `to`; `draw` recebe cada valor */
function spring(el, from, to, draw, k = 300, c = 20){
  if (REDUCE){ draw(to); el._s = to; return; }
  cancelAnimationFrame(el._raf);
  let x = from, v = 0, last = performance.now();
  const step = now => {
    const dt = Math.min(1/30, (now - last) / 1000); last = now;
    v += (-k * (x - to) - c * v) * dt;
    x += v * dt;
    draw(x); el._s = x;
    if (Math.abs(x - to) > .0005 || Math.abs(v) > .005) el._raf = requestAnimationFrame(step);
    else { draw(to); el._s = to; }
  };
  el._raf = requestAnimationFrame(step);
}
/* toque: encolhe com mola e volta com um pequeno repique, como no iPhone */
const pressables = ".dock button, .btn:not(.hold), .icon-btn";
let pressed = null;
function pressTarget(node){
  const b = node.closest && node.closest(pressables);
  if (!b) return null;
  return b.matches(".dock button") ? b.querySelector(".ic") : b;
}
document.addEventListener("pointerdown", e => {
  const el = pressTarget(e.target); if (!el) return;
  pressed = el;
  spring(el, el._s ?? 1, .78, v => el.style.transform = `scale(${v})`, 520, 22);
});
function release(){
  if (!pressed) return;
  const el = pressed; pressed = null;
  spring(el, el._s ?? .78, 1, v => el.style.transform = `scale(${v})`, 260, 7);
}
document.addEventListener("pointerup", release);
document.addEventListener("pointercancel", release);

/* ---------- configurações ---------- */
function markTheme(){
  const mode = root.dataset.theme || "auto";
  document.querySelectorAll(".seg [data-t]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.t === mode)));
}
function setTheme(mode){
  if (mode === "auto"){ delete root.dataset.theme; try{ localStorage.removeItem("theme"); }catch{} }
  else { root.dataset.theme = mode; try{ localStorage.setItem("theme", mode); }catch{} }
  paintTheme(); markTheme();
}
$("cfgBtn").onclick = () => {
  markTheme(); showInstall(); $("cfgSheet").hidden = false; icons();
  const s = document.querySelector(".sheet");
  spring(s, 90, 0, v => s.style.transform = `translateY(${v}px) scale(${1 - Math.abs(v) / 900})`, 260, 10);
};
$("cfgClose").onclick = () => { $("cfgSheet").hidden = true; };
$("cfgSheet").addEventListener("click", e => { if (e.target.id === "cfgSheet") $("cfgSheet").hidden = true; });
document.querySelectorAll(".seg [data-t]").forEach(b => b.onclick = () => setTheme(b.dataset.t));
addEventListener("keydown", e => { if (e.key === "Escape") $("cfgSheet").hidden = true; });
$("pals").innerHTML = Object.entries(PALETTES).map(([k, p]) =>
  `<button class="pal" data-p="${k}"><i style="background:linear-gradient(135deg, ${p.light.bg} 50%, ${p.light.forest} 50%)"></i>${p.name}</button>`).join("");
document.querySelectorAll("#pals [data-p]").forEach(b => b.onclick = () => setPalette(b.dataset.p));

/* ---------- instalar o app ---------- */
let deferredPrompt = null;
const installBtn = $("installBtn"), installHint = $("installHint");
const isStandalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
function showInstall(){
  if (isStandalone){ installBtn.hidden = true; installHint.hidden = false; installHint.textContent = "O app já está instalado neste aparelho."; return; }
  if (deferredPrompt){ installBtn.hidden = false; installHint.hidden = true; return; }
  installBtn.hidden = true; installHint.hidden = false;
  installHint.textContent = isIOS
    ? "No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”."
    : "No menu do navegador, escolha “Instalar app” ou “Adicionar à tela inicial”.";
}
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; showInstall(); });
addEventListener("appinstalled", () => { deferredPrompt = null; showInstall(); });
installBtn.onclick = async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null; showInstall();
};

/* ---------- conexão ---------- */
function paintNet(){
  const on = navigator.onLine;
  $("netDot").classList.toggle("off", !on);
  $("netText").textContent = on ? "Online" : "Offline";
}
addEventListener("online", paintNet); addEventListener("offline", paintNet); paintNet();

/* ---------- rodapé flutuante ---------- */
const dock = document.querySelector(".dock");
spring(dock, 160, 0, v => dock.style.transform = `translateY(${v}px)`, 220, 9);
/* a largura da barra acompanha a menor medida da tela em celular */
function fitDock(){
  const side = matchMedia("(pointer: coarse)").matches ? Math.min(innerWidth, innerHeight) : innerWidth;
  dock.style.zoom = "";
  dock.style.width = Math.min(560, side - 20) + "px";
}
addEventListener("resize", fitDock); fitDock();

/* ---------- elástico ao puxar a tela para baixo (no topo) ou para cima (no fim) ---------- */
let pullY0 = null, pullEl = null, pullDy = 0;
const activeView = () => document.querySelector("main.app:not([hidden])");
const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
addEventListener("touchstart", e => {
  if (e.touches.length !== 1 || e.target.closest?.(".sheet, .dd-list")){ pullY0 = null; return; }
  pullY0 = e.touches[0].clientY; pullEl = activeView(); pullDy = 0;
  if (pullEl){ cancelAnimationFrame(pullEl._raf); pullEl._s = 0; }
}, { passive: true });
addEventListener("touchmove", e => {
  if (pullY0 === null || !pullEl) return;
  const dy = e.touches[0].clientY - pullY0;
  const pulling = (dy > 0 && scrollY <= 0) || (dy < 0 && atBottom());
  if (!pulling){ pullEl.style.transform = ""; pullDy = 0; return; }
  /* resistência: quanto mais puxa, menos a tela acompanha, até um limite */
  pullDy = Math.sign(dy) * Math.min(160, Math.pow(Math.abs(dy), 0.75) * 2.2);
  pullEl.style.transform = `translateY(${pullDy}px)`;
}, { passive: true });
function pullRelease(){
  if (pullY0 === null) return;
  const el = pullEl, from = pullDy;
  pullY0 = null; pullEl = null; pullDy = 0;
  if (el && from) spring(el, from, 0, v => el.style.transform = `translateY(${v}px)`, 320, 14);
}
addEventListener("touchend", pullRelease);
addEventListener("touchcancel", pullRelease);

/* ---------- início ---------- */
renderList(); paintTheme(); show("list");
addEventListener("load", icons);
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
