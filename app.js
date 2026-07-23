const SEARCH_API = "https://api.tvmaze.com/search/shows";
const RESOLVER_URL = "https://jx.xmflv.cc/?url=";

const fallbackTitles = [
  { title: "繁花", type: "电视剧", year: "2023", score: "8.7", description: "爷叔、阿宝与沪上旧梦，在一座城市的潮起潮落中交汇。", poster: "", color: "#c97158" },
  { title: "漫长的季节", type: "电视剧", year: "2023", score: "9.4", description: "一桩旧案牵出跨越十余年的命运回声，平静生活下暗潮涌动。", poster: "", color: "#5a746b" },
  { title: "庆余年", type: "电视剧", year: "2019", score: "8.0", description: "一个年轻人从海边小城出发，走进京都的权力与谜局。", poster: "", color: "#b68c55" },
  { title: "黑暗荣耀", type: "电视剧", year: "2022", score: "8.9", description: "漫长的等待之后，她带着精心设计的计划回到那些人面前。", poster: "", color: "#4e5669" },
  { title: "请回答1988", type: "电视剧", year: "2015", score: "9.7", description: "双门洞的五个家庭，把青春和邻里日常写成了一封长信。", poster: "", color: "#be6c56" },
  { title: "流浪地球2", type: "电影", year: "2023", score: "8.3", description: "太阳即将毁灭，人类为地球寻找新的家园与未来。", poster: "", color: "#46657b" },
  { title: "年会不能停！", type: "电影", year: "2023", score: "8.1", description: "一次阴差阳错的调岗，让普通职员撞见了职场的真实切面。", poster: "", color: "#8b765a" },
  { title: "我的阿勒泰", type: "电视剧", year: "2024", score: "8.9", description: "走进北疆辽阔的风里，重新认识生活、家人与自己。", poster: "", color: "#68838a" }
];

const providers = [
  ["爱奇艺", title => `https://so.iqiyi.com/so/q_${encodeURIComponent(title)}`],
  ["腾讯视频", title => `https://v.qq.com/x/search/?q=${encodeURIComponent(title)}`],
  ["优酷", title => `https://so.youku.tv/search_video/q_${encodeURIComponent(title)}`],
  ["哔哩哔哩", title => `https://search.bilibili.com/all?keyword=${encodeURIComponent(title)}`]
];

const state = { items: fallbackTitles, filter: "all", searched: false, controller: null };
const els = {};

document.addEventListener("DOMContentLoaded", () => {
  els.searchForm = document.querySelector("#search-form");
  els.searchInput = document.querySelector("#search-input");
  els.searchState = document.querySelector("#search-state");
  els.resultsGrid = document.querySelector("#results-grid");
  els.resultCount = document.querySelector("#result-count");
  els.resolverForm = document.querySelector("#resolver-form");
  els.resolverInput = document.querySelector("#resolver-input");
  els.resolverMessage = document.querySelector("#resolver-message");

  document.querySelectorAll(".quick-chip").forEach(button => {
    button.addEventListener("click", () => runSearch(button.dataset.query));
  });
  document.querySelectorAll(".filter-button").forEach(button => {
    button.addEventListener("click", () => {
      state.filter = button.dataset.filter;
      document.querySelectorAll(".filter-button").forEach(item => item.classList.toggle("is-active", item === button));
      renderResults();
    });
  });
  els.searchForm.addEventListener("submit", event => {
    event.preventDefault();
    runSearch(els.searchInput.value);
  });
  els.resolverForm.addEventListener("submit", openResolver);
  renderResults();
});

async function runSearch(rawQuery) {
  const query = rawQuery.trim();
  if (!query) {
    setSearchState("先输入片名，再开始搜索。", true);
    els.searchInput.focus();
    return;
  }

  els.searchInput.value = query;
  state.searched = true;
  state.filter = "all";
  document.querySelectorAll(".filter-button").forEach(item => item.classList.toggle("is-active", item.dataset.filter === "all"));
  setSearchState(`正在查找“${query}”...`);
  if (state.controller) state.controller.abort();
  state.controller = new AbortController();
  const timer = setTimeout(() => state.controller.abort(), 8000);

  try {
    const response = await fetch(`${SEARCH_API}?q=${encodeURIComponent(query)}`, { signal: state.controller.signal });
    if (!response.ok) throw new Error("search failed");
    const payload = await response.json();
    const items = normalizeResults(payload, query);
    const localMatches = fallbackTitles.filter(item => item.title.includes(query));
    state.items = items.length ? items : localMatches.length ? localMatches : [createSearchCard(query)];
    saveRecent(query);
    setSearchState(items.length ? `找到 ${items.length} 个相关结果` : `没有公共资料，已生成“${query}”的平台搜索入口`);
  } catch (error) {
    const localMatches = fallbackTitles.filter(item => item.title.includes(query));
    state.items = localMatches.length ? localMatches : [createSearchCard(query)];
    saveRecent(query);
    setSearchState(localMatches.length ? "在线资料暂时不可用，先展示本地匹配结果" : `在线资料暂时不可用，已生成“${query}”的平台搜索入口`);
  } finally {
    clearTimeout(timer);
    renderResults();
  }
}

function normalizeResults(payload, query) {
  const list = Array.isArray(payload) ? payload : payload?.data || payload?.results || payload?.list || [];
  if (!Array.isArray(list)) return [];
  return list.slice(0, 20).map((item, index) => {
    const source = item.show || item;
    const sourceTitle = source.name || source.title || source.movieName || query || "未命名影视";
    const title = source.language === "Chinese" && query && !/[\u4e00-\u9fa5]/.test(sourceTitle) ? query : sourceTitle;
    return {
      title,
      type: source.type === "Movie" || source.type === "电影" ? "电影" : "电视剧",
      year: String(source.year || source.premiered || source.releaseDate || source.date || "").slice(0, 4),
      score: source.rating?.average || source.rate || source.score || "-",
      description: stripHtml(source.summary || source.description || source.plot || "暂无简介，点击平台入口继续查找。"),
      poster: source.image?.original || source.image?.medium || source.poster || source.posterUrl || source.cover || "",
      color: ["#c97158", "#5a746b", "#b68c55", "#4e5669"][index % 4]
    };
  }).filter(item => item.title);
}

function createSearchCard(query) {
  return {
    title: query,
    type: "搜索",
    year: "",
    score: "-",
    description: "公共资料暂时没有返回，已为你准备常用视频平台的站内搜索入口。",
    poster: "",
    color: "#536477"
  };
}

function renderResults() {
  const items = state.items.filter(item => state.filter === "all" || item.type === state.filter);
  els.resultsGrid.innerHTML = items.length ? items.map(renderCard).join("") : `<div class="empty-state">没有符合当前筛选条件的内容。</div>`;
  els.resultCount.textContent = state.searched ? `${items.length} RESULTS` : "精选内容";
  els.resultsGrid.querySelectorAll("img").forEach(image => {
    image.addEventListener("error", () => {
      image.hidden = true;
      image.nextElementSibling.hidden = false;
    });
  });
}

function renderCard(item) {
  const providersHtml = providers.map(([name, getUrl]) => `<a href="${getUrl(item.title)}" target="_blank" rel="noreferrer">${name}</a>`).join("");
  const poster = item.poster ? `<img src="${escapeHtml(item.poster)}" alt="${escapeHtml(item.title)} 海报" loading="lazy"><div class="poster-fallback" style="background:${item.color}" hidden>${escapeHtml(item.title)}</div>` : `<div class="poster-fallback" style="background:${item.color}">${escapeHtml(item.title)}</div>`;
  return `<article class="result-card">
    <div class="poster-wrap">${poster}<span class="card-badge">${escapeHtml(item.type)}</span></div>
    <div class="card-body">
      <div class="card-meta"><span>${escapeHtml(item.year || "检索")}</span><span>·</span><span>评分 ${escapeHtml(String(item.score || "-"))}</span></div>
      <h3 title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h3>
      <p class="card-description">${escapeHtml(item.description || "暂无简介")}</p>
      <div class="card-actions"><button class="card-action" type="button" data-title="${escapeHtml(item.title)}">复制片名</button><details class="platform-menu"><summary>去平台找</summary><div class="platform-options">${providersHtml}</div></details></div>
    </div>
  </article>`;
}

function openResolver(event) {
  event.preventDefault();
  const value = els.resolverInput.value.trim();
  let url;
  try { url = new URL(value); } catch { url = null; }
  if (!url || !["http:", "https:"].includes(url.protocol)) {
    setResolverMessage("请输入完整的视频网页链接。", true);
    return;
  }
  setResolverMessage("正在打开解析页面...");
  window.open(`${RESOLVER_URL}${encodeURIComponent(value)}`, "_blank", "noopener,noreferrer");
}

document.addEventListener("click", async event => {
  const copyButton = event.target.closest("[data-title]");
  if (!copyButton) return;
  const title = copyButton.dataset.title;
  try {
    await navigator.clipboard.writeText(title);
    copyButton.textContent = "已复制";
  } catch { copyButton.textContent = title; }
  setTimeout(() => { copyButton.textContent = "复制片名"; }, 1600);
});

function setSearchState(message, isError = false) {
  els.searchState.textContent = message;
  els.searchState.classList.toggle("is-error", isError);
}

function setResolverMessage(message, isError = false) {
  els.resolverMessage.textContent = message;
  els.resolverMessage.classList.toggle("is-error", isError);
}

function saveRecent(query) {
  try {
    const recent = JSON.parse(localStorage.getItem("watch-desk-recent") || "[]").filter(item => item !== query);
    localStorage.setItem("watch-desk-recent", JSON.stringify([query, ...recent].slice(0, 6)));
  } catch { /* private browsing can disable localStorage */ }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]));
}

function stripHtml(value) {
  return String(value).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}
