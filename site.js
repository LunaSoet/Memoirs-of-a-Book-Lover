const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const dateText = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
function reviewCard(book) {
  const cover = book.cover
    ? `style="background-image:url('${escapeHtml(book.cover)}')"`
    : "";
  const stars =
    "★".repeat(Math.max(0, Math.min(5, Number(book.rating) || 0))) +
    "☆".repeat(5 - Math.max(0, Math.min(5, Number(book.rating) || 0)));
  return `<article class="review-card"><a class="cover-link ${book.cover ? "has-cover" : ""}" ${cover} href="review.html?book=${encodeURIComponent(book.slug)}" aria-label="Read review of ${escapeHtml(book.title)}"><span class="cover-art">${escapeHtml(book.title)}<small>${escapeHtml(book.author)}</small></span><span class="genre-label">${escapeHtml(book.genre)}</span></a><div class="review-meta">${escapeHtml(book.genre)} · ${dateText(book.date)}</div><h3><a href="review.html?book=${encodeURIComponent(book.slug)}">${escapeHtml(book.title)}</a></h3><div class="stars" aria-label="${Number(book.rating)} out of 5 stars">${stars}</div><p>${escapeHtml(book.summary)}</p></article>`;
}
async function readBooks() {
  const response = await fetch("posts.json");
  if (!response.ok) throw Error("Unable to load reviews");
  return (await response.json()).sort((a, b) => b.date.localeCompare(a.date));
}
document.addEventListener("DOMContentLoaded", async () => {
  document
    .querySelectorAll("[data-year]")
    .forEach((x) => (x.textContent = new Date().getFullYear()));
  const toggle = document.querySelector(".menu-toggle"),
    nav = document.querySelector("#main-nav");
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
      const search = document.querySelector("#review-search"),
        select = document.querySelector("#genre-select"),
        empty = document.querySelector("#no-reviews");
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
        ...new Set([...fixedGenres, ...books.map((b) => b.genre)]),
      ].sort();
      genres.forEach((g) =>
        select.insertAdjacentHTML(
          "beforeend",
          `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`,
        ),
      );
      const requested = new URLSearchParams(location.search).get("category");
      if (requested) {
        const matching =
          genres.find((g) => g.toLowerCase() === requested.toLowerCase()) ||
          genres.find((g) => g.toLowerCase().includes(requested.toLowerCase()));
        if (matching) select.value = matching;
      }
      const draw = () => {
        const term = search.value.trim().toLowerCase(),
          chosen = select.value;
        const visible = books.filter(
          (b) =>
            (chosen === "*" ||
              b.genre.toLowerCase().includes(chosen.toLowerCase())) &&
            `${b.title} ${b.author} ${b.genre} ${b.summary}`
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
      const slug = new URLSearchParams(location.search).get("book"),
        book = books.find((b) => b.slug === slug);
      if (!book) {
        detail.innerHTML =
          '<p class="eyebrow">BOOK REVIEW</p><h1>We could not find that review.</h1><a class="text-link" href="reviews.html">Back to the bookshelf →</a>';
      } else {
        document.title = `${book.title} by ${book.author} — Between the Pages`;
        document.querySelector('meta[name="description"]').content =
          book.summary;
        const stars =
          "★".repeat(Number(book.rating)) + "☆".repeat(5 - Number(book.rating));
        const paragraphs = book.body
          .split(/\n\s*\n/)
          .map(
            (p) =>
              `<p>${escapeHtml(p)
                .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
                .replace(/\n/g, "<br>")}</p>`,
          )
          .join("");
        detail.innerHTML = `<a class="text-link" href="reviews.html">← All reviews</a><p class="eyebrow" style="margin-top:2rem">${escapeHtml(book.genre)} · ${dateText(book.date)}</p><h1>${escapeHtml(book.title)}</h1><p class="review-author">by ${escapeHtml(book.author)}</p><div class="stars" aria-label="${Number(book.rating)} out of 5 stars">${stars}</div><p class="review-summary">${escapeHtml(book.summary)}</p>${book.cover ? `<img class="review-cover" src="${escapeHtml(book.cover)}" alt="Cover of ${escapeHtml(book.title)}">` : ""}<div class="review-body">${paragraphs}</div><a class="text-link" href="reviews.html">← Find another book</a>`;
      }
    }
  } catch (error) {
    document
      .querySelectorAll("#latest-reviews,#all-reviews")
      .forEach(
        (el) =>
          (el.innerHTML =
            '<p class="loading">Reviews are not available right now. Please try again later.</p>'),
      );
  }
});
