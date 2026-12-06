
// Живе доповнення каталогу: підтягує репозиторії, яких ще немає у статичному зліпку.
(() => {
  const API = "https://api.github.com/users/Fil-m/repos?per_page=100&sort=updated";
  const SELF = "fil-m.github.io";
  const COLORS = {games:["#7c9cff","Ігри"], community:["#4fd1a5","Спільнота"],
                  kids:["#ffb454","Анімація й діти"], creative:["#e07bff","Творчість"],
                  tools:["#5ec8e5","Інструменти"], code:["#8b93a7","Без сторінки"]};
  const grid = document.getElementById("grid"), empty = document.getElementById("empty");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const clean = s => String(s || "").replace(/\s+/g, " ").trim();

  function addCard(r, pages, meta) {
    const hasPages = pages && pages.length;
    const cat = (r.has_pages || hasPages) ? "tools" : "code";
    const [color, name] = COLORS[cat] || COLORS.tools;
    const title = clean(meta && meta.title) || r.name;
    const desc = clean(meta && meta.desc) || r.description || "Новий репозиторій";
    const repoUrl = `https://github.com/Fil-m/${r.name}`;
    const url = hasPages ? pages[0].url : (r.has_pages ? `https://fil-m.github.io/${r.name}/` : (r.homepage || repoUrl));
    const art = document.createElement("article");
    art.className = "card";
    art.dataset.cat = cat;
    art.dataset.search = (title + " " + desc + " " + r.name + " " + (pages || []).map(p => p.path).join(" ")).toLowerCase();
    let pagesHtml = "";
    if (hasPages) {
      pagesHtml = '<div class="pages"><span class="plabel">сторінки:</span> ' +
        pages.slice(0, 8).map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.path)}</a>`).join(" ") + "</div>";
    }
    art.innerHTML =
      `<div class="top"><span class="dot" style="--c:${color}"></span>` +
      `<span class="cat" style="color:${color}">${esc(name)}</span>` +
      `<span class="badge">нове в GitHub</span><span class="upd">щойно</span></div>` +
      `<h2>${esc(title)}</h2><p>${esc(desc)}</p>${pagesHtml}` +
      `<div class="links"><a class="open" href="${esc(url)}" target="_blank" rel="noopener">` +
      `${hasPages || r.has_pages ? "Відкрити →" : "Репозиторій →"}</a>` +
      `<a class="gh" href="${repoUrl}" target="_blank" rel="noopener" title="Репозиторій">git</a></div>`;
    grid.insertBefore(art, grid.firstChild);
    return art;
  }

  async function pagesOf(name) {
    try {
      const r = await fetch(`https://api.github.com/repos/Fil-m/${name}/git/trees/HEAD?recursive=1`,
        {headers: {Accept: "application/vnd.github+json"}, cache: "no-store"});
      if (!r.ok) return [];
      const t = await r.json();
      return (t.tree || []).filter(x => x.type === "blob" && /\.html$/i.test(x.path) &&
          !/(^|\/)(node_modules|build|dist|vendor|Pods)(\/|$)/.test(x.path))
        .map(x => ({path: x.path, url: `https://fil-m.github.io/${name}/` + x.path.replace(/index\.html$/i, "")}));
    } catch (e) { return []; }
  }

  async function metaOf(name, pages) {
    const urls = [`https://fil-m.github.io/${name}/`, ...pages.slice(0, 1).map(p => p.url)];
    for (const u of urls) {
      try {
        const r = await fetch(u, {cache: "no-store"});
        if (!r.ok) continue;
        const html = await r.text();
        const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const d = html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i);
        if (t || d) return {title: t ? t[1] : "", desc: d ? d[1] : ""};
      } catch (e) {}
    }
    return {title: "", desc: ""};
  }

  function isFresh(r, snap, gen) {
    if (r.name === SELF) return false;
    const s = snap.get(r.name);
    if (!s) return true;                        // нового репо ще немає у зліпку
    if ("status" in s) return false;            // картка вже намальована
    const pushed = Date.parse(r.pushed_at || r.updated_at || 0) || 0;
    return !!(r.has_pages || r.homepage) && pushed > gen;   // був «без сторінки», а тепер має
  }

  async function run() {
    let state;
    try { state = await fetch("pages.json", {cache: "no-store"}).then(r => r.json()); }
    catch (e) { return; }
    const gen = Date.parse(state.generated_at || 0) || 0;
    const snap = new Map([...(state.live || []), ...(state.dead || [])].map(x => [x.name, x]));
    let repos = null;
    try {
      const r = await fetch(API, {headers: {Accept: "application/vnd.github+json"}, cache: "no-store"});
      if (r.ok) {
        repos = await r.json();
        sessionStorage.setItem("hub_live_v2", JSON.stringify({t: Date.now(), d: repos}));
      }
    } catch (e) {}
    if (!repos) {
      try { const c = JSON.parse(sessionStorage.getItem("hub_live_v2") || "null"); repos = c && c.d; } catch (e) {}
    }
    if (!repos) return;
    const fresh = repos.filter(r => isFresh(r, snap, gen)).slice(0, 8);
    for (const r of fresh) {
      const pages = r.has_pages ? await pagesOf(r.name) : [];
      const meta = await metaOf(r.name, pages);
      addCard(r, pages, meta);
    }
    if (fresh.length) document.getElementById("q").dispatchEvent(new Event("input"));
    window.__hubAdded = fresh.length;
  }

  window.__hubMerge = (list) => Promise.all(list.slice(0, 8).map(async r => addCard(r, [], {title: "", desc: ""})));
  run();
})();
