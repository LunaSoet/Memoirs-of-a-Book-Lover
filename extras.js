const extraEscape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function extraColour(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
}

function setContentColours(element, item) {
  element.style.setProperty("--content-bg", extraColour(item.backgroundColor, "#f1d9dd"));
  element.style.setProperty("--content-accent", extraColour(item.accentColor, "#d9e0d1"));
}

function videoEmbed(value) {
  try {
    const url = new URL(value);
    if (url.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed/${url.pathname.slice(1)}`;
    if (url.hostname === "youtube.com" || url.hostname === "www.youtube.com") {
      const id = url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).pop();
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : "";
    }
    if (url.hostname === "vimeo.com" || url.hostname === "www.vimeo.com") {
      const id = url.pathname.split("/").filter(Boolean).pop();
      return id ? `https://player.vimeo.com/video/${id}` : "";
    }
  } catch {}
  return "";
}
function safeExtraLink(value) {
  try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; }
}
function safeMedia(value) {
  const path = String(value || "");
  if (/^(images|videos)\/[a-z0-9_./-]+$/i.test(path)) return path;
  try {
    const url = new URL(path);
    return url.protocol === "https:" && url.hostname === "jorlgssaaqdfecbgqdrc.supabase.co" ? url.href : "";
  } catch { return ""; }
}

async function renderFeature(file, target, kind) {
  const box = document.querySelector(target);
  if (!box) return;
  try {
    const type = kind === "recipes" ? "recipe" : kind === "videos" ? "video" : "project";
    const entries = window.readBlogContent ? await window.readBlogContent(type) : await fetch(file).then((response) => response.json());
    if (!entries.length) {
      box.innerHTML = `<p class="empty">Nothing here yet. Check back soon for ${kind}.</p>`;
      return;
    }
    box.innerHTML = entries.map((item) => {
      const title = extraEscape(item.title);
      const description = extraEscape(item.description || item.summary || "");
      const image = item.image ? `<img src="${extraEscape(safeMedia(item.image))}" alt="${extraEscape(item.title || "")}">` : "";
      if (kind === "videos") {
        const url = safeExtraLink(item.url || "");
        const embed = videoEmbed(item.url || "");
        const player = embed
          ? `<iframe src="${extraEscape(embed)}" title="${title}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`
          : item.url && /\.(mp4|webm)(\?|$)/i.test(item.url)
            ? `<video controls preload="metadata"${item.image ? ` poster="${extraEscape(safeMedia(item.image))}"` : ""}><source src="${extraEscape(safeMedia(item.url))}"></video>`
            : image;
        return `<article class="feature-card"><div class="video-frame">${player || ""}</div><div class="feature-copy"><h2>${title}</h2><p>${description}</p>${url ? `<a class="text-link" href="${extraEscape(url)}" target="_blank" rel="noopener noreferrer">Watch video ↗</a>` : ""}</div></article>`;
      }
      const content = kind === "recipes" ? `<details><summary>See recipe</summary><h3>Ingredients</h3><p>${extraEscape(item.ingredients || "").replace(/\n/g, "<br>")}</p><h3>Method</h3><p>${extraEscape(item.instructions || "").replace(/\n/g, "<br>")}</p></details>` : "";
      const link = safeExtraLink(item.url || "");
      return `<article class="feature-card">${image}<div class="feature-copy"><p class="eyebrow">${extraEscape(kind)}</p><h2>${title}</h2><p>${description}</p>${content}${link ? `<a class="text-link" href="${extraEscape(link)}" target="_blank" rel="noopener noreferrer">Learn more ↗</a>` : ""}</div></article>`;
    }).join("");
    box.querySelectorAll(".feature-card").forEach((card, index) => setContentColours(card, entries[index]));
  } catch {
    box.innerHTML = '<p class="empty">This section could not load. Please try again later.</p>';
  }
}

async function renderHomeFeatures() {
  for (const type of ["video", "recipe", "project"]) {
    const card = document.querySelector(`[data-feature-card="${type}"]`);
    if (!card || !window.readBlogContent) continue;
    const item = (await window.readBlogContent(type))[0];
    if (!item) continue;
    setContentColours(card, item);
    const heading = card.querySelector(".extra-card-info b");
    const text = card.querySelector(".extra-card-info span");
    if (heading && item.title) heading.textContent = item.title;
    if (text && (item.description || item.summary)) text.textContent = item.description || item.summary;
    const preview = card.querySelector(".extra-preview");
    if (type === "video" && item.url) {
      const embed = videoEmbed(item.url);
      if (embed && preview?.tagName !== "IFRAME") {
        const frame = document.createElement("iframe"); frame.className = "extra-preview"; frame.title = item.title || "Featured video"; frame.loading = "lazy"; frame.allowFullscreen = true; frame.src = embed; preview?.replaceWith(frame);
      } else if (/\.(mp4|webm)(\?|$)/i.test(item.url) && preview?.tagName === "VIDEO") {
        preview.replaceChildren(); const source = document.createElement("source"); source.src = safeMedia(item.url); preview.append(source); preview.load();
      }
    } else if (preview?.tagName === "IMG" && item.image) preview.src = safeMedia(item.image);
  }
}

function getTileViewer() {
  let dialog = document.querySelector("#tile-viewer");
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.id = "tile-viewer";
  dialog.className = "tile-viewer";
  dialog.setAttribute("aria-label", "Expanded bookish tile");
  dialog.innerHTML = '<div class="tile-viewer-card"><button class="tile-viewer-close" type="button" aria-label="Close enlarged tile">×</button><div class="tile-viewer-content"></div></div>';
  document.body.append(dialog);
  dialog.querySelector(".tile-viewer-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  return dialog;
}

function openTileViewer(tile, settings, linkUrl) {
  const dialog = getTileViewer();
  const content = dialog.querySelector(".tile-viewer-content");
  content.replaceChildren();
  const media = document.createElement("div");
  const embed = videoEmbed(settings.videoUrl || "");
  const imageUrl = settings.mediaType === "video" ? "" : safeMedia(settings.image || "");
  if (settings.mediaType === "video" && embed) {
    media.className = "tile-viewer-media tile-viewer-video";
    const frame = document.createElement("iframe");
    frame.src = embed;
    frame.title = settings.caption || "Bookish video";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allowFullscreen = true;
    media.append(frame);
  } else if (imageUrl) {
    media.className = "tile-viewer-media";
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = settings.alt || settings.caption || "Expanded bookish photo";
    media.append(image);
  } else {
    media.className = "tile-viewer-media tile-viewer-placeholder";
    const clone = tile.cloneNode(true);
    clone.querySelector(".tile-view-button")?.remove();
    clone.removeAttribute("href");
    clone.removeAttribute("target");
    clone.removeAttribute("rel");
    media.append(clone);
  }
  media.style.setProperty("--tile-bg", extraColour(settings.backgroundColor, "#f1d9dd"));
  media.style.setProperty("--tile-accent", extraColour(settings.accentColor, "#d9e0d1"));
  const captionText = settings.caption || tile.querySelector("small")?.textContent || "";
  if (captionText) {
    const caption = document.createElement("p");
    caption.className = "tile-viewer-caption";
    caption.textContent = captionText;
    media.append(caption);
  }
  content.append(media);
  if (linkUrl) {
    const link = document.createElement("a");
    link.className = "tile-viewer-link";
    link.href = linkUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open related link ↗";
    content.append(link);
  }
  dialog.showModal();
}

async function renderBookishTiles() {
  const tiles = window.readBlogTiles ? await window.readBlogTiles() : {};
  document.querySelectorAll("[data-bookish-tile]").forEach((tile) => {
    const key = tile.dataset.bookishTile;
    const settings = tiles[key];
    if (!settings) return;
    const linkUrl = safeExtraLink(settings.link || "");
    tile.style.setProperty("--tile-bg", extraColour(settings.backgroundColor, "#f1d9dd"));
    tile.style.setProperty("--tile-accent", extraColour(settings.accentColor, "#d9e0d1"));
    const image = tile.querySelector("img");
    const caption = tile.querySelector("small");
    const embed = videoEmbed(settings.videoUrl || "");
    if (settings.mediaType === "video" && embed && image) {
      const frame = document.createElement("iframe");
      frame.src = embed;
      frame.title = settings.caption || "Bookish video";
      frame.loading = "lazy";
      frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allowFullscreen = true;
      frame.className = "social-tile-video";
      image.replaceWith(frame);
    } else if (image && settings.image) {
      image.src = safeMedia(settings.image);
      if (settings.caption || settings.alt) image.alt = settings.alt || settings.caption;
    }
    if (caption && settings.caption) caption.textContent = settings.caption;
    tile.classList.add("is-expandable-tile");
    const viewerButton = document.createElement("button");
    viewerButton.type = "button";
    viewerButton.className = "tile-view-button";
    viewerButton.setAttribute("aria-label", `View ${settings.caption || "bookish tile"} larger`);
    viewerButton.title = "View larger";
    viewerButton.addEventListener("click", () => openTileViewer(tile, settings, linkUrl));
    tile.append(viewerButton);
  });
}
async function renderHomepageQuote() {
  const band = document.querySelector(".quote-band");
  if (!band || !window.readBlogQuote) return;
  try {
    const quote = await window.readBlogQuote();
    if (!quote?.text) return;
    const text = band.querySelector("blockquote");
    const author = band.querySelector("p");
    if (text) text.textContent = quote.text;
    if (author) author.textContent = quote.author ? `— ${quote.author}` : "";
  } catch {}
}
document.addEventListener("DOMContentLoaded", () => {
  renderHomepageQuote();
  renderBookishTiles();
  renderFeature("recipes.json", "#recipe-list", "recipes");
  renderFeature("video.json", "#video-list", "videos");
  renderFeature("projects.json", "#project-list", "projects");
  renderHomeFeatures();
});

