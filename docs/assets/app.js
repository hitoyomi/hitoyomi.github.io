// ひとよみ（Web公開版）— 閲覧数カウント（localStorage）と言語設定
// 閲覧数 = 本文ページが開かれた回数。人気順は「直近30日の閲覧数」を基本とする。
// 公開版では localStorage で再現し、本番集計基盤（Workers+KV/D1等）への置換を予定。
const VIEW_KEY = "hitoyomi_views_v2";   // { workId: [timestamp, ...] }
const LANG_KEY = "hitoyomi_lang";
const DAY30 = 30 * 24 * 60 * 60 * 1000;

const LANGS = [
  { code: "ja", label: "日本語" },
  { code: "en", label: "English" },
  { code: "it", label: "Italiano" },
  { code: "zh", label: "中文" },
  { code: "es", label: "Español" },
  { code: "ko", label: "한국어" },
  { code: "th", label: "ไทย" },
];

function loadViewEvents() {
  try { return JSON.parse(localStorage.getItem(VIEW_KEY) || "{}"); }
  catch (e) { return {}; }
}
function recordView(id) {
  const v = loadViewEvents();
  v[id] = v[id] || [];
  v[id].push(Date.now());
  localStorage.setItem(VIEW_KEY, JSON.stringify(v));
}
// 表示用閲覧数（直近30日）= 初期値（seed）+ 直近30日にこのブラウザで開かれた回数
function viewCount(work) {
  const ev = (loadViewEvents()[work.id] || []).filter(t => Date.now() - t <= DAY30);
  return (work.seedViews || 0) + ev.length;
}
function totalViews(work) {
  return (work.seedViews || 0) + (loadViewEvents()[work.id] || []).length;
}
function genreOf(key) { return GENRES.find(g => g.key === key); }
function workById(id) { return WORKS.find(w => w.id === id); }
function minutesOf(work) { return Math.max(1, Math.round(work.chars / 600)); }
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function getLang() { return localStorage.getItem(LANG_KEY) || "ja"; }
function setLang(code) { localStorage.setItem(LANG_KEY, code); }

// 表紙ビジュアル：全作品ともジャンル色グラデーション＋縦書きタイポグラフィに統一
// （表紙にマンガのイラストは使わない — 2026-12-11 千里の指示）
function coverHTML(work, sizeClass) {
  const g = genreOf(work.genre);
  return `<div class="cover cover-typo ${sizeClass}" style="--g1:${g.c1};--g2:${g.c2}">
    <span class="cover-genre">${esc(g.name)}</span>
    <span class="cover-title">${esc(work.title)}</span>
    <span class="cover-brand">ひとよみ</span>
  </div>`;
}
function workCard(work, rank) {
  const g = genreOf(work.genre);
  const badge = rank ? `<span class="rank-badge">${rank}</span>` : "";
  const mangaTag = work.manga && work.manga.status === "script" ? `<span class="tag tag-manga">マンガ脚本あり</span>` : "";
  const enTag = work.bodyEn ? `<span class="tag tag-en">English版あり</span>` : "";
  return `<article class="work-card" style="--g1:${g.c1};--g2:${g.c2}">
    <a class="cover-link" href="work.html?id=${work.id}">${coverHTML(work, "cover-card")}</a>
    <div class="work-info">
      <div class="title">${badge}<a href="work.html?id=${work.id}">${esc(work.title)}</a></div>
      <div class="syn">${esc(work.synopsis)}</div>
      <div class="meta"><span class="gname">${esc(g.name)}</span><span>約${minutesOf(work)}分</span><span>${esc(work.date)}掲載</span><span>閲覧 ${viewCount(work).toLocaleString()}</span>${mangaTag}${enTag}</div>
    </div>
  </article>`;
}
// ヘッダーの言語セレクタを初期化（全ページ共通）
function initLangSelect() {
  const sel = document.getElementById("lang-select");
  if (!sel) return;
  sel.innerHTML = LANGS.map(l => `<option value="${l.code}">${l.label}</option>`).join("");
  sel.value = getLang();
  sel.onchange = () => { setLang(sel.value); location.reload(); };
}
document.addEventListener("DOMContentLoaded", initLangSelect);
