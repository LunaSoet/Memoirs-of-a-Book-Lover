const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

const dateText = (value) => {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? escapeHtml(value)
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
};

const starsFor = (rating) => {
  const count = Math.max(0, Math.min(5, Number(rating) || 0));
  return "★".repeat(count) + "☆".repeat(5 - count);
};

function safeExternalUrl(value, allowedHost) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    const host = url.hostname.toLowerCase();
    if (
      allowedHost === "amazon" &&
      (host === "amzn.to" || /(^|\.)amazon\.[a-z.]+$/.test(host))
    )
      return url.href;
    if (
      allowedHost === "goodreads" &&
      (host === "goodreads.com" || host.endsWith(".goodreads.com"))
    )
      return url.href;
  } catch {
    /* An invalid optional link is simply hidden. */
  }
  return "";
}

function coverPath(value) {
  const cover = String(value || "");
  if (cover.startsWith("data:image/")) return cover;
  if (/^[a-z0-9_./-]+$/i.test(cover)) return cover;
  try {
    const url = new URL(cover);
    if (url.protocol === "https:" && url.hostname === "jorlgssaaqdfecbgqdrc.supabase.co")
      return url.href;
  } catch {}
  return "";
}

function paragraphs(text) {
  return String(text || "")
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p>${escapeHtml(paragraph)
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

function safeColour(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
}

function reviewCard(book) {
  const cover = coverPath(book.cover);
  const coverBg = safeColour(book.coverColor, "#e8dfe7");
  const coverAccent = safeColour(book.coverAccentColor, "#9b788e");
  const coverStyle = 'style="--review-card-bg:' + coverBg + ';--review-card-accent:' + coverAccent + (cover ? ';background-image:url(&quot;' + escapeHtml(cover) + '&quot;)' : '') + '"';
  const reviewUrl = `review.html?book=${encodeURIComponent(book.slug)}`;
  return `<article class="review-card">
    <a class="cover-link ${cover ? "has-cover" : ""}" ${coverStyle} href="${reviewUrl}" aria-label="Read review of ${escapeHtml(book.title)}">
      <span class="cover-art">${escapeHtml(book.title)}<small>${escapeHtml(book.author)}</small></span>
      <span class="genre-label">${escapeHtml(book.genre)}</span>
    </a>
    <div class="review-meta">${escapeHtml(book.genre)} · ${dateText(book.date)}</div>
    <h3><a href="${reviewUrl}">${escapeHtml(book.title)}</a></h3>
    <div class="stars" aria-label="${Number(book.rating)} out of 5 stars">${starsFor(book.rating)}</div>
    <p>${escapeHtml(book.summary)}</p>
  </article>`;
}

let publicSupabasePromise;
async function getPublicSupabase() {
  if (!publicSupabasePromise) {
    publicSupabasePromise = (async () => {
      if (!window.supabase?.createClient) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
          script.onload = resolve;
          script.onerror = () => reject(new Error("Supabase library could not load"));
          document.head.append(script);
        });
      }
      const response = await fetch("backend-config.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Supabase settings could not load");
      const config = await response.json();
      return window.supabase.createClient(config.supabaseUrl, config.publishableKey);
    })();
  }
  return publicSupabasePromise;
}
async function readBooks() {
  try {
    const supabase = await getPublicSupabase();
    const { data, error } = await supabase
      .from("book_reviews")
      .select("*")
      .in("status", ["published", "scheduled"])
      .order("date", { ascending: false });
    if (error) throw error;
    return data.map((row) => ({
      slug: row.slug, title: row.title, author: row.author, genre: row.genre,
      date: row.date, rating: row.rating, summary: row.summary, cover: row.cover,
      body: row.body, publicationDate: row.publication_date,
      publisher: row.publisher, contentWarnings: row.content_warnings,
      disclosure: row.disclosure, tropes: row.tropes,
      bookDescription: row.book_description, amazonUrl: row.amazon_url,
      amazonAffiliate: row.amazon_affiliate, goodreadsUrl: row.goodreads_url,
      coverColor: row.cover_color, coverAccentColor: row.cover_accent_color,
    }));
  } catch (databaseError) {
    const response = await fetch("posts.json", { cache: "no-store" });
    if (!response.ok) throw databaseError;
    return (await response.json()).sort((a, b) => b.date.localeCompare(a.date));
  }
}

function detailLink(label, href, className = "review-action") {
  return `<a class="${className}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
}

function renderReviewDetail(book, detail) {
  const cover = coverPath(book.cover);
  const amazonUrl = safeExternalUrl(book.amazonUrl, "amazon");
  const goodreadsUrl = safeExternalUrl(book.goodreadsUrl, "goodreads");
  const tropes = String(book.tropes || "")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
  const metadata = [
    book.publicationDate &&
      `<div><dt>Publishing date</dt><dd>${escapeHtml(book.publicationDate)}</dd></div>`,
    book.publisher &&
      `<div><dt>Publisher</dt><dd>${escapeHtml(book.publisher)}</dd></div>`,
    book.genre &&
      `<div><dt>Genres</dt><dd>${escapeHtml(book.genre)}</dd></div>`,
  ]
    .filter(Boolean)
    .join("");

  document.title = `${book.title} by ${book.author} — Your Book Blog`;
  const description = document.querySelector('meta[name="description"]');
  if (description)
    description.content =
      book.summary || `A book review of ${book.title} by ${book.author}.`;

  detail.style.setProperty("--review-card-bg", safeColour(book.coverColor, "#e8dfe7"));
  detail.style.setProperty("--review-card-accent", safeColour(book.coverAccentColor, "#9b788e"));
  detail.innerHTML = `
    <a class="text-link review-back" href="reviews.html">← All reviews</a>
    <article class="review-article">
      <header class="review-title-block">
        <p class="eyebrow">${escapeHtml(book.genre || "BOOK REVIEW")} · ${dateText(book.date)}</p>
        <h1>Book Review: ${escapeHtml(book.title)} by ${escapeHtml(book.author)}</h1>
        <p class="review-byline">A review from Your Book Blog</p>
        <div class="review-actions">
          ${goodreadsUrl ? detailLink("Add to Goodreads", goodreadsUrl) : ""}
          ${amazonUrl ? detailLink(book.amazonAffiliate ? "View this book on Amazon · affiliate link" : "View this book on Amazon", amazonUrl, "review-action amazon-action") : ""}
        </div>
      </header>

      <div class="review-overview">
        ${cover ? `<figure class="review-cover-frame"><img class="review-cover" src="${escapeHtml(cover)}" alt="Cover of ${escapeHtml(book.title)}" /><figcaption>${escapeHtml(book.title)} by ${escapeHtml(book.author)}</figcaption></figure>` : ""}
        <div class="review-facts">
          ${book.contentWarnings ? `<section class="review-fact"><h2>Content warnings</h2><p>${escapeHtml(book.contentWarnings).replace(/\n/g, "<br>")}</p></section>` : ""}
          ${metadata ? `<dl class="review-metadata">${metadata}</dl>` : ""}
          ${book.summary ? `<section class="quick-thoughts"><h2>Quick thoughts</h2><p>${escapeHtml(book.summary)}</p></section>` : ""}
          <section class="rating-panel"><h2>Rating</h2><p class="stars" aria-label="${Number(book.rating)} out of 5 stars">${starsFor(book.rating)}</p></section>
          ${book.disclosure ? `<p class="review-disclosure">${escapeHtml(book.disclosure)}</p>` : ""}
          ${amazonUrl && book.amazonAffiliate ? `<p class="affiliate-disclosure">This post contains an Amazon affiliate link. As an Amazon Associate I earn from qualifying purchases.</p>` : ""}
        </div>
      </div>

      ${tropes.length ? `<section class="trope-guide"><p class="eyebrow">LITERARY TROPE GUIDE</p><ul>${tropes.map((trope) => `<li>${escapeHtml(trope)}</li>`).join("")}</ul></section>` : ""}
      ${book.bookDescription ? `<section class="review-prose about-book"><p class="eyebrow">ABOUT THIS BOOK</p>${paragraphs(book.bookDescription)}</section>` : ""}
      <section class="review-prose my-review"><p class="eyebrow">MY REVIEW</p>${paragraphs(book.body)}</section>
      <section class="review-end-rating"><p class="eyebrow">MY RATING</p><p class="stars" aria-label="${Number(book.rating)} out of 5 stars">${starsFor(book.rating)}</p></section>
      <a class="text-link review-back-bottom" href="reviews.html">← Find another book</a>
    </article>`;
}

async function applyDesignColors() {
  try {
    const response = await fetch("site-settings.json", { cache: "no-store" });
    if (!response.ok) return;
    const colors = (await response.json()).designColors || {};
    const variables = {
      "--review-bg-1": colors.reviewBg1, "--review-cover-1": colors.reviewCover1,
      "--review-bg-2": colors.reviewBg2, "--review-cover-2": colors.reviewCover2,
      "--review-bg-3": colors.reviewBg3, "--review-cover-3": colors.reviewCover3,
      "--bookshelf-gradient-start": colors.bookshelfStart,
      "--bookshelf-gradient-end": colors.bookshelfEnd,
      "--community-gradient-start": colors.communityStart,
      "--community-gradient-end": colors.communityEnd,
    };
    for (const [name, value] of Object.entries(variables)) {
      if (/^#[0-9a-f]{6}$/i.test(value || ""))
        document.documentElement.style.setProperty(name, value);
    }
  } catch {}
}
document.addEventListener("DOMContentLoaded", async () => {
  applyDesignColors();
  document
    .querySelectorAll("[data-year]")
    .forEach((element) => (element.textContent = new Date().getFullYear()));
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#main-nav");
  if (toggle && nav)
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });

  try {
    const books = await readBooks();
    const latest = document.querySelector("#latest-reviews");
    if (latest) latest.innerHTML = books.slice(0, 3).map(reviewCard).join("");

    const all = document.querySelector("#all-reviews");
    if (all) {
      const search = document.querySelector("#review-search");
      const select = document.querySelector("#genre-select");
      const empty = document.querySelector("#no-reviews");
      const fixedGenres = [
        "Adult Fiction",
        "Fantasy",
        "Fiction",
        "Historical Fiction",
        "Mystery",
        "Nonfiction",
        "Paranormal",
        "Romance",
        "Thriller",
        "Young Adult",
        "Young Adult Mystery",
        "Young Adult Reviews",
      ];
      const genres = [
        ...new Set([...fixedGenres, ...books.map((book) => book.genre)]),
      ].sort();
      genres.forEach((genre) =>
        select.insertAdjacentHTML(
          "beforeend",
          `<option value="${escapeHtml(genre)}">${escapeHtml(genre)}</option>`,
        ),
      );
      const requested = new URLSearchParams(location.search).get("category");
      if (requested) {
        const matching =
          genres.find(
            (genre) => genre.toLowerCase() === requested.toLowerCase(),
          ) ||
          genres.find((genre) =>
            genre.toLowerCase().includes(requested.toLowerCase()),
          );
        if (matching) select.value = matching;
      }
      const draw = () => {
        const term = search.value.trim().toLowerCase();
        const chosen = select.value;
        const visible = books.filter(
          (book) =>
            (chosen === "*" ||
              book.genre.toLowerCase().includes(chosen.toLowerCase())) &&
            `${book.title} ${book.author} ${book.genre} ${book.summary}`
              .toLowerCase()
              .includes(term),
        );
        all.innerHTML = visible.map(reviewCard).join("");
        empty.hidden = visible.length > 0;
      };
      search.addEventListener("input", draw);
      select.addEventListener("change", draw);
      draw();
    }

    const detail = document.querySelector("#review-detail");
    if (detail) {
      const slug = new URLSearchParams(location.search).get("book");
      const book = books.find((item) => item.slug === slug);
      if (book) renderReviewDetail(book, detail);
      else
        detail.innerHTML =
          '<p class="eyebrow">BOOK REVIEW</p><h1>We could not find that review.</h1><a class="text-link" href="reviews.html">Back to the bookshelf →</a>';
    }
  } catch {
    document
      .querySelectorAll("#latest-reviews,#all-reviews")
      .forEach((element) => {
        element.innerHTML =
          '<p class="loading">Reviews are not available right now. Please try again later.</p>';
      });
    const detail = document.querySelector("#review-detail");
    if (detail)
      detail.innerHTML =
        '<p class="loading">This review could not be loaded. Please refresh the page and try again.</p>';
  }
});
