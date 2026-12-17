// ひとよみ（Web公開版）— 閲覧記録（localStorage）と言語設定
// 閲覧記録 = このブラウザで本文ページが開かれた回数。読者本人の履歴であり
// 全読者の人気ではないため、「人気順」の並び替えや閲覧数の表示には使わない
// （ux-improvement-plan.md 2.2）。実集計の導入が決まったら人気順を復活させる。
// 記録自体は将来の既読マーク（第3弾）等のために保持する。
const VIEW_KEY = "hitoyomi_views_v2";   // { workId: [timestamp, ...] }
const LANG_KEY = "hitoyomi_lang";
const LATER_KEY = "hitoyomi_later_v1";     // 「あとで読む」保存作品IDの配列（3-1）
const READSET_KEY = "hitoyomi_reading_v1"; // 読書設定 { fs, theme }（3-3）
const POS_KEY = "hitoyomi_pos_v1";         // 読書位置 { workId: ratio }（3-4）
const DAY30 = 30 * 24 * 60 * 60 * 1000;

// localStorage の読み書きは必ず try/catch で囲む（3-1）。プライベートモードや
// 容量超過で失敗しても例外を投げず、読書自体は継続できるようにする
function storageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
}
function storageJSON(key, fallback) {
  try {
    const v = JSON.parse(storageGet(key) || "null");
    return v == null ? fallback : v;
  } catch (e) { return fallback; }
}
function storageSetJSON(key, value) { return storageSet(key, JSON.stringify(value)); }

const LANGS = [
  { code: "ja", label: "日本語" },
  { code: "en", label: "English" },
  { code: "it", label: "Italiano" },
  { code: "zh", label: "中文" },
  { code: "es", label: "Español" },
  { code: "ko", label: "한국어" },
  { code: "th", label: "ไทย" },
];

function loadViewEvents() { return storageJSON(VIEW_KEY, {}); }
function recordView(id) {
  const v = loadViewEvents();
  v[id] = v[id] || [];
  v[id].push(Date.now());
  storageSetJSON(VIEW_KEY, v);
}
// 既読マーク（3-2）：このブラウザで作品ページを開いたことがある作品
function isRead(id) { return (loadViewEvents()[id] || []).length > 0; }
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
function minutesOf(work) {
  // 生成時に算出された readingMinutes を正とする（なければ chars から算出）
  return work.readingMinutes || Math.max(1, Math.round(work.chars / 600));
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function getLang() { return storageGet(LANG_KEY) || "ja"; }
function setLang(code) { storageSet(LANG_KEY, code); }

// 表紙ビジュアル：表紙イラストがある作品（works.js の cover）は画像表紙、
// ない作品はジャンル色グラデーション＋縦書きタイポグラフィで代替表示する
// （表紙仕様 spec-v1-final-20261216.md：タイトルは画像に入れずHTMLで表示し、
// カードでは表紙の隣の作品情報、作品ページでは見出しとして表示される）
// 長い題名は縦書きが表紙に収まらず崩れるため、横書きレイアウトに切り替える（1-3）
function coverHTML(work, sizeClass) {
  const g = genreOf(work.genre);
  if (work.cover) {
    return `<div class="cover cover-img ${sizeClass}"><img src="${esc(work.cover)}" alt="『${esc(work.title)}』の表紙イラスト" loading="lazy"></div>`;
  }
  const longCls = work.title.length > 12 ? " cover-h" : "";
  return `<div class="cover cover-typo ${sizeClass}${longCls}" style="--g1:${g.c1};--g2:${g.c2}">
    <span class="cover-genre">${esc(g.name)}</span>
    <span class="cover-title">${esc(work.title)}</span>
    <span class="cover-brand">ひとよみ</span>
  </div>`;
}
const TRANS_LABELS = { en: "English", ko: "한국어", zh: "中文" };
function workCard(work, rank, reason) {
  const g = genreOf(work.genre);
  const badge = rank ? `<span class="rank-badge">${rank}</span>` : "";
  // バッジはマンガ公開済みの作品だけに出す（未完成の作品に導線を出さない — 2-2）
  const mangaTag = work.manga && work.manga.status === "published" ? `<span class="tag tag-manga">マンガ版あり</span>` : "";
  const transTags = (work.translations || []).map(c => `<span class="tag tag-en">${TRANS_LABELS[c] || c}版あり</span>`).join("");
  const readTag = isRead(work.id) ? `<span class="tag tag-read">既読</span>` : "";
  const reasonHtml = reason ? `<div class="pick-reason">編集部のおすすめ：${esc(reason)}</div>` : "";
  return `<article class="work-card" style="--g1:${g.c1};--g2:${g.c2}">
    <a class="cover-link" href="work.html?id=${work.id}">${coverHTML(work, "cover-card")}</a>
    <div class="work-info">
      <div class="title">${badge}<a href="work.html?id=${work.id}">${esc(work.title)}</a></div>
      <div class="syn">${esc(work.synopsis)}</div>
      ${reasonHtml}
      <div class="meta"><span class="gname">${esc(g.name)}</span><span>読了 約${minutesOf(work)}分</span><span>${esc(work.date)}掲載</span>${readTag}${mangaTag}${transTags}</div>
      <div class="card-actions">${laterButtonHTML(work)}</div>
    </div>
  </article>`;
}
// 言語切替UIは作品ページの言語バーに一本化した（2-4）。ヘッダーのプルダウンは
// 選んでも画面が変わらず作品側と二重管理になるため廃止（ux-improvement-plan.md 2.5）。
// getLang/setLang は作品ページの言語バーが使う。

// ===== 検索（2-1）：タイトル・あらすじ・カテゴリ・タグを対象に横断検索 =====
// NFKC正規化で全角・半角の揺れを吸収し、ひらがなはカタカナへ寄せて
// ひらがな／カタカナの表記揺れも吸収する。本文全文は対象にしない。
function normSearch(s) {
  return String(s || "").normalize("NFKC").toLowerCase()
    .replace(/[ぁ-ん]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/\s+/g, "");
}
function searchHaystack(work) {
  const g = genreOf(work.genre);
  return normSearch([work.title, work.synopsis, g ? g.name : "", (work.tags || []).join(" ")].join(" "));
}
// 複数キーワードは AND（スペース区切りの全キーワードを含む作品だけがヒット）
function matchSearch(work, query) {
  const keys = String(query || "").normalize("NFKC").split(/\s+/).map(normSearch).filter(Boolean);
  if (!keys.length) return true;
  const h = searchHaystack(work);
  return keys.every(k => h.includes(k));
}

// ===== 戻る操作時の状態復元（2-5）=====
// 一覧系ページから作品ページへ遷移する直前に、スクロール位置と絞り込み条件を
// sessionStorage へ保存し、戻ってきたときに一度だけ復元する。
function savePageState(key, extra) {
  try {
    sessionStorage.setItem("hitoyomi_state_" + key,
      JSON.stringify(Object.assign({ scrollY: window.scrollY }, extra || {})));
  } catch (e) { /* 保存できなくても閲覧は継続できる */ }
}
function takePageState(key) {
  try {
    const raw = sessionStorage.getItem("hitoyomi_state_" + key);
    if (!raw) return null;
    sessionStorage.removeItem("hitoyomi_state_" + key);
    return JSON.parse(raw);
  } catch (e) { return null; }
}
// 作品リンクのクリックを横取りして状態を保存する（一覧系ページ共通）
function watchWorkLinks(key, extraFn) {
  document.addEventListener("click", e => {
    const a = e.target.closest ? e.target.closest('a[href^="work.html"]') : null;
    if (a) savePageState(key, extraFn ? extraFn() : null);
  });
}

// ===== 「あとで読む」（3-1）：localStorage に作品IDのみを保存する =====
// 保存先はこの端末のこのブラウザのみで、別の端末には引き継がれない。
// その旨は保存一覧ページ（later.html）に明記する。削除・改名された作品のIDは
// 表示時に workById で実在確認して除外する（later.html 側）。
function loadLater() {
  const v = storageJSON(LATER_KEY, []);
  return Array.isArray(v) ? v.filter(x => typeof x === "string") : [];
}
function isLater(id) { return loadLater().indexOf(id) >= 0; }
function laterButtonHTML(work) {
  const on = isLater(work.id);
  return `<button type="button" class="later-btn${on ? " on" : ""}" data-later="${work.id}" aria-pressed="${on}">${on ? "✓ あとで読む（登録済み）" : "＋ あとで読む"}</button>`;
}
function syncLaterButtons(id) {
  const on = isLater(id);
  document.querySelectorAll('[data-later="' + id + '"]').forEach(b => {
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
    b.textContent = on ? "✓ あとで読む（登録済み）" : "＋ あとで読む";
  });
}
function toggleLater(id) {
  let list = loadLater();
  const has = list.indexOf(id) >= 0;
  // 新しく保存した作品を先頭にする（一覧は保存した順に新しいものから表示）
  list = has ? list.filter(x => x !== id) : [id].concat(list);
  storageSetJSON(LATER_KEY, list);
  syncLaterButtons(id);
  try {
    document.dispatchEvent(new CustomEvent("hitoyomi:later-changed", { detail: { id: id, saved: !has } }));
  } catch (e) { /* 通知できなくても保存自体は完了している */ }
  return !has;
}
// 「あとで読む」ボタンのクリックは全ページ共通でここで受ける
document.addEventListener("click", e => {
  const b = e.target.closest ? e.target.closest("[data-later]") : null;
  if (b) toggleLater(b.getAttribute("data-later"));
});

// ===== 読書設定の保存（3-3）：文字サイズとテーマを次作品にも引き継ぐ =====
function loadReadingSettings() {
  const s = storageJSON(READSET_KEY, {});
  return {
    fs: ["fs-s", "", "fs-l"].indexOf(s.fs) >= 0 ? s.fs : "",
    theme: ["auto", "light", "dark"].indexOf(s.theme) >= 0 ? s.theme : "auto",
  };
}
function saveReadingSettings(patch) {
  const s = Object.assign(loadReadingSettings(), patch || {});
  storageSetJSON(READSET_KEY, s);
  applyTheme();
  return s;
}
function effectiveTheme() {
  const t = loadReadingSettings().theme;
  if (t === "dark" || t === "light") return t;
  try { return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; }
  catch (e) { return "light"; }
}
function applyTheme() {
  if (document.body) document.body.classList.toggle("dark", effectiveTheme() === "dark");
}
applyTheme();
try {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
} catch (e) { /* OS連動が使えない環境では手動切替のみで運用する */ }

// ===== 読書位置の保存（3-4）：作品ごとに本文の読み進み具合（割合）を保存する =====
function loadPositions() {
  const v = storageJSON(POS_KEY, {});
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}
function getPosition(id) {
  const r = Number(loadPositions()[id]);
  return isFinite(r) && r > 0 ? r : 0;
}
function setPosition(id, ratio) {
  const pos = loadPositions();
  // 読み始め直後と読了後は「途中」として残さない
  if (ratio > 0.02 && ratio < 0.97) pos[id] = Math.round(ratio * 1000) / 1000;
  else delete pos[id];
  storageSetJSON(POS_KEY, pos);
}

// ===== 気分タグでの探し方（3-5）：カテゴリと作品タグから「今の気分」の入口を作る =====
const MOODS = [
  { key: "laugh",   label: "笑いたい",             genres: ["comedy"] },
  { key: "cry",     label: "泣きたい",             genres: ["tearjerker"] },
  { key: "warm",    label: "心が温まる",           genres: ["drama", "family", "daily"], tags: ["ほのぼの"] },
  { key: "thrill",  label: "ドキドキしたい",       genres: ["suspense", "mystery", "horror"] },
  { key: "wonder",  label: "不思議な話が読みたい", genres: ["fantasy", "sf"] },
  { key: "short10", label: "10分以内で読める",     maxMinutes: 10 },
];
function moodOf(key) { return MOODS.find(m => m.key === key); }
function matchMood(work, key) {
  const m = moodOf(key);
  if (!m) return true;
  if (m.maxMinutes) return minutesOf(work) <= m.maxMinutes;
  if ((m.genres || []).indexOf(work.genre) >= 0) return true;
  return (m.tags || []).some(t => (work.tags || []).indexOf(t) >= 0);
}
