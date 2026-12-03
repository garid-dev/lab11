// Бүх хэсгийг холбох үндсэн файл.
import { photos } from "./data.js";
import { createCounter, toggleInSet } from "./counter.js";
import { filterByTab, initTabs } from "./tabs.js";
import { initLightbox } from "./lightbox.js";
import { highlight, initEcho, renderEcho, searchPhotos } from "./echo.js";

const grid = document.getElementById("gallery");
const empty = document.getElementById("empty");
const echoOutput = document.getElementById("search-echo");
const likeTotal = document.getElementById("like-total");

// ---------- Төлөв ----------
const state = {
  tab: "all",
  query: "",
  liked: new Set(), // зөвхөн toggleInSet-ээр солигдоно (immutable)
};
// Зураг бүрт өөрийн closure тоолуур.
const counters = new Map(photos.map((photo) => [photo.id, createCounter(photo.likes)]));

const visiblePhotos = () => searchPhotos(filterByTab(photos, state.tab), state.query);

// ---------- Render ----------
function createCard(photo, index) {
  const liked = state.liked.has(photo.id);
  const count = counters.get(photo.id).value();

  const item = document.createElement("li");
  item.className = "card";

  const open = document.createElement("button");
  open.type = "button";
  open.className = "card__open";
  open.dataset.open = String(photo.id);
  open.dataset.index = String(index);

  const img = document.createElement("img");
  img.src = photo.src;
  img.alt = photo.alt;
  img.width = 1200;
  img.height = 800;
  img.decoding = "async";
  if (index > 2) img.loading = "lazy";

  const openLabel = document.createElement("span");
  openLabel.className = "visually-hidden";
  openLabel.textContent = `${photo.title} — томруулж харах`;
  open.append(img, openLabel);

  const body = document.createElement("div");
  body.className = "card__body";

  const title = document.createElement("h3");
  title.className = "card__title";
  title.innerHTML = highlight(photo.title, state.query); // highlight дотор escapeHtml хийгдсэн

  const place = document.createElement("p");
  place.className = "card__place";
  place.innerHTML = highlight(photo.place, state.query);

  const like = document.createElement("button");
  like.type = "button";
  like.className = "like";
  like.dataset.like = String(photo.id);
  like.setAttribute("aria-pressed", String(liked));
  const heart = document.createElement("span");
  heart.className = "like__icon";
  heart.setAttribute("aria-hidden", "true");
  heart.textContent = liked ? "♥" : "♡";
  const likeLabel = document.createElement("span");
  likeLabel.className = "visually-hidden";
  likeLabel.textContent = `Таалагдсан: ${photo.title}, нийт`;
  const likeCount = document.createElement("span");
  likeCount.className = "like__count";
  likeCount.textContent = String(count);
  like.append(heart, " ", likeLabel, " ", likeCount);

  body.append(title, place, like);
  item.append(open, body);
  return item;
}

/**
 * Галерейг бүхэлд нь дахин зурна. Хуучин товчнууд DOM-оос устах тул
 * focusSelector өгвөл render-ийн ДАРАА ижил товч руу focus-ийг буцаана.
 */
function render({ focusSelector } = {}) {
  const items = visiblePhotos();
  grid.replaceChildren(...items.map(createCard));
  empty.hidden = items.length > 0;
  renderEcho(echoOutput, state.query, items.length);
  likeTotal.textContent = String(state.liked.size);

  if (focusSelector) {
    grid.querySelector(focusSelector)?.focus();
  }
}

// ---------- Like ----------
function toggleLike(id) {
  const counter = counters.get(id);
  if (state.liked.has(id)) counter.decrement();
  else counter.increment();
  state.liked = toggleInSet(state.liked, id);
  render({ focusSelector: `[data-like="${id}"]` });
}

// ---------- Lightbox ----------
const lightbox = initLightbox(document.getElementById("lightbox"), {
  getItems: visiblePhotos,
});

// Event delegation: render бүрт listener нэмэх шаардлагагүй.
grid.addEventListener("click", (event) => {
  const likeButton = event.target.closest("[data-like]");
  if (likeButton) {
    toggleLike(Number(likeButton.dataset.like));
    return;
  }
  const openButton = event.target.closest("[data-open]");
  if (openButton) {
    lightbox.open(Number(openButton.dataset.index), openButton);
  }
});

// ---------- Хайлт ----------
state.query = initEcho({
  form: document.getElementById("search-form"),
  input: document.getElementById("search-input"),
  onSearch(query) {
    state.query = query;
    render();
  },
});

// ---------- Tabs ---------- (initTabs эхний render-ийг хийнэ)
initTabs(document.querySelector('[role="tablist"]'), {
  onChange(tab) {
    state.tab = tab;
    render();
  },
});
