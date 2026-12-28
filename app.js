// The search and the menu. In the one-page preview it also swaps the pages, because there every
// page of the wiki lives inside one document.
{
  const one = document.body.hasAttribute("data-one");
  const box = document.getElementById("find");
  const hits = document.getElementById("hits");
  const side = document.getElementById("side");
  const menu = document.getElementById("menu");
  const href = (slug) => (one ? "#" + slug : "/" + slug);
  let list = null;
  let chosen = 0;

  // Loads all pages once: for the search, and in the preview also to show them.
  const load = () => (list ??= fetch(one ? "pages.json" : "/pages.json").then((r) => {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).catch(() => { list = null; return []; }));

  const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "");

  // Best first: the title is it, starts with it, has a word that starts with it, has it anywhere.
  function score(page, words) {
    const title = plain(page.title), rest = plain(page.about + " " + page.words + " " + page.kind);
    let total = 0;
    for (const w of words) {
      if (title === w) total += 100;
      else if (title.startsWith(w)) total += 60;
      else if (title.split(" ").some((t) => t.startsWith(w))) total += 40;
      else if (title.includes(w)) total += 20;
      else if (rest.split(" ").some((t) => t.startsWith(w))) total += 8;
      else return 0;
    }
    return total + (page.kind === "Guide" || page.kind === "Island" || page.kind === "Boss" ? 6 : 0) - title.length / 100;
  }

  async function search() {
    const words = plain(box.value).split(" ").filter(Boolean);
    if (!words.length) return close();
    const pages = await load();
    const found = pages.map((p) => [score(p, words), p]).filter((r) => r[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 12);
    hits.replaceChildren(...found.map(([, p], n) => {
      const a = document.createElement("a"), small = document.createElement("span");
      a.href = href(p.slug);
      a.id = "hit" + n;
      a.setAttribute("role", "option");
      a.textContent = p.title;
      small.textContent = p.kind + ". " + p.about;
      a.append(small);
      return a;
    }));
    if (!found.length) {
      const nothing = document.createElement("p");
      nothing.textContent = pages.length ? "Nothing found. Try one word, such as iron or spider." : "The search could not load. Try again in a moment.";
      hits.append(nothing);
    }
    hits.hidden = false;
    box.setAttribute("aria-expanded", "true");
    choose(0);
  }

  function choose(n) {
    const all = [...hits.querySelectorAll("a")];
    if (!all.length) return box.removeAttribute("aria-activedescendant");
    chosen = (n + all.length) % all.length;
    all.forEach((a, i) => a.setAttribute("aria-selected", i === chosen));
    all[chosen].scrollIntoView({ block: "nearest" });
    box.setAttribute("aria-activedescendant", all[chosen].id);
  }

  function close() {
    hits.hidden = true;
    box.setAttribute("aria-expanded", "false");
    box.removeAttribute("aria-activedescendant");
  }

  box.addEventListener("input", search);
  box.addEventListener("focus", () => { load(); if (box.value) search(); });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); choose(chosen + (e.key === "ArrowDown" ? 1 : -1)); }
    if (e.key === "Enter") { e.preventDefault(); hits.querySelectorAll("a")[chosen]?.click(); }
    if (e.key === "Escape") close();
  });
  hits.addEventListener("click", (e) => { if (e.target.closest("a")) { close(); box.value = ""; box.blur(); } });
  document.addEventListener("click", (e) => { if (!e.target.closest(".find")) close(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); box.focus(); }
  });

  const open = (yes) => { side.classList.toggle("open", yes); menu.setAttribute("aria-expanded", yes); menu.textContent = yes ? "Close" : "Menu"; };
  menu.addEventListener("click", () => open(!side.classList.contains("open")));
  side.addEventListener("click", (e) => { if (e.target.closest("a")) open(false); });

  if (one) {
    const main = document.getElementById("main"), home = main.innerHTML, name = document.title;
    let now = "home";
    // "#coal" is a page. "#recipes--potions" is a heading on a page.
    const show = async () => {
      const [slug, part] = (location.hash.slice(1) || "home").split("--");
      if (slug !== now) {
        const page = slug === "home" ? null : (await load()).find((p) => p.slug === slug);
        if (!page && slug !== "home") return;
        now = slug;
        main.innerHTML = page ? page.html : home;
        document.title = page ? page.title + " | " + name : name;
        side.querySelectorAll("a").forEach((a) => a.toggleAttribute("aria-current", a.hash === "#" + (page?.nav || slug)));
        scrollTo(0, 0);
      }
      if (part) document.getElementById(part)?.scrollIntoView();
    };
    addEventListener("hashchange", show);
    show();
  }
}
