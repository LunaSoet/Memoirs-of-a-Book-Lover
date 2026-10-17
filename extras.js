const extraEscape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
async function renderFeature(file, target, kind) {
  const box = document.querySelector(target);
  if (!box) return;
  try {
    const response = await fetch(file);
    const entries = await response.json();
    if (!entries.length) {
      box.innerHTML = `<p class="empty">Nothing here yet. Check back soon for ${kind}.</p>`;
      return;
    }
    box.innerHTML = entries
      .map((item) => {
        const image = item.image
          ? `<img src="${extraEscape(item.image)}" alt="">`
          : "";
        const title = extraEscape(item.title);
        const description = extraEscape(item.description || item.summary || "");
        if (kind === "videos") {
          const url = extraEscape(item.url || "");
          return `<article class="feature-card"><div class="video-frame"><iframe src="${extraEscape(videoEmbed(item.url))}" title="${title}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div><div class="feature-copy"><h2>${title}</h2><p>${description}</p><a class="text-link" href="${url}" target="_blank" rel="noopener">Watch video ↗</a></div></article>`;
        }
        const content =
          kind === "recipes"
            ? `<details><summary>See recipe</summary><h3>Ingredients</h3><p>${extraEscape(item.ingredients || "").replace(/\n/g, "<br>")}</p><h3>Method</h3><p>${extraEscape(item.instructions || "").replace(/\n/g, "<br>")}</p></details>`
            : "";
        return `<article class="feature-card">${image}<div class="feature-copy"><p class="eyebrow">${extraEscape(kind)}</p><h2>${title}</h2><p>${description}</p>${content}${item.url ? `<a class="text-link" href="${extraEscape(item.url)}" target="_blank" rel="noopener">Learn more ↗</a>` : ""}</div></article>`;
      })
      .join("");
  } catch {
    box.innerHTML =
      '<p class="empty">This section could not load. Please try again later.</p>';
  }
}
function videoEmbed(value) {
  try {
    const u = new URL(value);
    if (u.hostname.includes("youtu.be"))
      return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (u.hostname.includes("youtube.com")) {
      const id =
        u.searchParams.get("v") || u.pathname.split("/").filter(Boolean).pop();
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (u.hostname.includes("vimeo.com"))
      return `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean).pop()}`;
  } catch {}
  return "";
}
document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("#contact-form");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    let recipient = "hello@example.com";
    try {
      const response = await fetch("site-settings.json", { cache: "no-store" });
      if (response.ok) recipient = (await response.json()).email || recipient;
    } catch {}
    const subject = `Message from ${values.name}`;
    const body = `From: ${values.name} <${values.sender}>\n\n${values.message}`;
    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
});
