# Лаб 11 — DOM ба Event: tab, lightbox, like, аюулгүй хайлт

"Монголын өнгө" зургийн галерей. Бүх үйлдэл **зөвхөн гараар** ажиллана.

## Ажиллуулах

ES module ашигладаг тул `file://`-ээр биш, локал серверээр нээнэ:

```bash
npm install            # зөвхөн test:keyboard ба lighthouse-д хэрэгтэй
npm start              # http://localhost:8000/  (эсвэл python -m http.server 8000 / Live Server)
npm test               # цэвэр функцуудын 15 тест (node --test)
npm run test:keyboard  # хулганагүй e2e: жинхэнэ гарын event, 9 шалгалт
npm run lighthouse     # mobile + desktop, тайлан reports/ руу
```

`test:keyboard` ба `lighthouse` нь суусан Chrome эсвэл Edge-ийг ашиглана (өөр байршилд бол `CHROME_PATH`).

| Хуудас | Зорилго |
|---|---|
| `index.html` | Галерей |
| `tests/index.html` | Цэвэр функцуудын 15 тест (хөтөч дээр) |
| `tests/dom-smoke.html` | DOM-ын 8 smoke тест (iframe дотор аппыг synthetic event-ээр удирдана) |

## Файлын бүтэц

```
index.html          семантик HTML, CSP, <dialog>
css/style.css       :focus-visible, skip link, responsive grid
js/data.js          9 зургийн өгөгдөл
js/counter.js       createCounter, toggleInSet            (Даалгавар 1)
js/tabs.js          wrapIndex, tabIndexFromKey, filterByTab + initTabs   (Даалгавар 2)
js/lightbox.js      stepIndex, captionText + initLightbox (Даалгавар 3)
js/utils.js         escapeHtml, debounce                  (Даалгавар 4)
js/echo.js          засагдсан хайлт: normalizeQuery, searchPhotos, highlight, echoHtml
js/app.js           төлөв, render, event delegation
tests/              cases.js (нийтлэг тест), Node ба хөтчийн runner, DOM smoke
tools/              serve.mjs (статик сервер), keyboard-e2e.mjs, lighthouse.mjs
reports/            Lighthouse-ийн HTML тайлан ба оноо
```

## 1. createCounter, toggleInSet, like

- `createCounter(start, { min })` нь `count`-ийг closure дотор нууж, `increment / decrement / value / reset` буцаана. Зураг бүр өөрийн тоолууртай (`Map<id, counter>`), 0-ээс доош орохгүй.
- `toggleInSet(set, value)` анхны Set-ийг өөрчлөхгүй, **шинэ** Set буцаана. `state.liked` зөвхөн үүгээр солигдоно.
- Like товч: `aria-pressed`, ♡/♥, тоо. Дарахад бүх галерей дахин render болж хуучин товч DOM-оос устдаг. Тиймээс `render({ focusSelector: '[data-like="3"]' })` нь **render-ийн дараа** шинэ товчийг олж focus-ийг буцаана. Үгүй бол focus `<body>` руу үсэрч, гарын хэрэглэгч байраа алдана.
- Толгойн "Таалагдсан: N" нь `aria-live="polite"` тул дэлгэц уншигч зарлана.

## 2. Tab

- `wrapIndex(i, n)`: `((i % n) + n) % n`, -1 → n-1, n → 0. Хоосон жагсаалтад -1.
- `tabIndexFromKey(key, current, n)`: →/↓ дараах, ←/↑ өмнөх (эргэлдэнэ), Home → 0, End → n-1, бусад товчинд `null`.
- `filterByTab(items, tab)`: `"all"` бол хуулбар, бусад үед `category`-аар шүүнэ.
- `initTabs`: WAI-ARIA tabs загвар. `role="tablist/tab/tabpanel"`, `aria-selected`, `aria-controls`, panel-ийн `aria-labelledby` шинэчлэгдэнэ. **Roving tabindex**: сонгосон tab `tabIndex=0`, бусад нь `-1`, тиймээс Tab товч tablist-д ганц удаа зогсоно. Сумаар шилжихэд автоматаар идэвхжинэ. `preventDefault()` хуудас гүйлгэхээс сэргийлнэ.

## 3. Lightbox

- `stepIndex(current, delta, n)` нь `wrapIndex` дээр тулгуурласан: сүүлчийнхээс → эхэнд, эхнийхээс ← сүүлд.
- `captionText(photo, i, n)` → `"2 / 9 — Алтайн оргилууд (Баян-Өлгий)"`. Figcaption-д `textContent`-оор (HTML биш) тавина, `aria-live` тул шилжих бүрт зарлагдана.
- `<dialog>` + `showModal()`: focus trap, `::backdrop`, inert арын хэсгийг хөтөч өөрөө хангана. ← → нь dialog-ийн `keydown`-оор, **Esc** нь dialog-ийн native `cancel → close`-оор ажиллана.
- **Focus буцаалт**: нээх үед товчийг (`opener`) хадгалж, `close` event дээр (Esc, ✕ товч, backdrop — аль ч замаар) түүн рүү focus буцаана. Товч дахин render-ээр солигдсон бол `data-open`-оор шинийг нь олно.
- Lightbox зөвхөн одоо харагдаж буй (tab + хайлтаар шүүгдсэн) зургуудаар шилжинэ.

## 4. echo.js — XSS нүх ба засвар

### Олдсон нүх

```js
const q = new URLSearchParams(location.search).get("q") || "";
output.innerHTML = 'Та "' + q + '" гэж хайлаа';                       // (1)
input.addEventListener("input", () => {
  output.innerHTML = 'Та "' + input.value + '" гэж хайлаа';           // (2)
  title.innerHTML = photo.title.replace(q, "<mark>" + q + "</mark>"); // (3)
});
```

Хэрэглэгчийн текст **шууд `innerHTML`**-д орж байсан. Хэн нэгэнд дараах холбоосыг явуулахад л код ажиллана (reflected / DOM-based XSS):

```
index.html?q=<img src=x onerror=alert(document.cookie)>
```

`<script>` tag `innerHTML`-ээр ажилладаггүй ч `onerror`, `onload` зэрэг event attribute ажилладаг. (2) нь self-XSS, (3) нь тодруулгаар дамжсан ижил нүх. Мөн input бүр дээр шүүлт хийж, урт хязгааргүй байсан.

### Засвар

1. `escapeHtml()`: `& < > " '` таван тэмдэгтийг entity болгоно. `innerHTML` руу орох **хэрэглэгчийн хэсэг бүр** үүгээр дамжина (`echoHtml`, `highlight`).
2. `highlight()` текстийг таарсан/таараагүй хэсэгт хувааж, хэсэг бүрийг escape хийгээд зөвхөн өөрсдийн `<mark>`-ийг нэмнэ. Хайлтын үгийн regex тусгай тэмдэгтүүдийг (`( ) + *`…) мөн escape хийнэ.
3. HTML шаардлагагүй газар `textContent` (картын бүтэц `createElement`-ээр, lightbox caption).
4. `normalizeQuery()`: trim, 100 тэмдэгтийн хязгаар (`maxlength="100"`-тай давхар).
5. `debounce(fn, 250)`: товч бүрт биш, бичиж дуусахад нэг удаа хайна. `cancel()` ба `flush()`-тэй. Enter дарвал хүлээлгүй шууд хайна.
6. Нэмэлт хамгаалалт: `Content-Security-Policy` (`script-src 'self'`) тул inline `onerror="..."` ямар ч байсан ажиллахгүй.

Шалгалт: `?q=<img src=x onerror="window.__xss=1">` нээхэд хуудсанд `<img>` үүсэхгүй, payload текстээр харагдаж, `window.__xss` тодорхойгүй хэвээр (`tests/dom-smoke.html`).

## 5. Хулганагүй ажиллагаа

| Үйлдэл | Гар |
|---|---|
| Агуулга руу алгасах | Эхний `Tab` → "Үндсэн агуулга руу шилжих" |
| Хайх | `Tab` → бичих, `Enter` = шууд |
| Ангилал солих | `←` `→` `Home` `End` |
| Зураг томруулах / like | `Enter` эсвэл `Space` |
| Lightbox доторх шилжилт | `←` `→`, `Tab`-аар товчнууд |
| Хаах | `Esc` → focus нээсэн зураг руу буцна |

Бүх удирдлага нь жинхэнэ `<button>` / `<input>` тул гараар үндсэндээ хүрэгдэнэ. `:focus-visible` дээр 3px шар outline, like товч 44px-ээс багагүй өндөр.

## Тест

| Тест | Үр дүн | Юуг шалгана |
|---|---|---|
| `npm test` (Node 26) | **15/15** | createCounter, toggleInSet, wrapIndex, tabIndexFromKey, filterByTab, stepIndex, captionText, escapeHtml, highlight, echoHtml, searchPhotos, debounce |
| `tests/index.html` (Edge) | **15/15** | Ижил тестүүд хөтөч дээр |
| `npm run test:keyboard` | **9/9** | Жинхэнэ гарын event: Tab дараалал (skip link → хайлт → tab → зураг → like), Shift+Tab, сумнууд `preventDefault`-тай, Space/Enter-ээр like хийхэд focus хэвээр, Enter-ээр lightbox нээх, ← → ба эргэлт, focus trap, **Esc**-ээр хаахад focus буцах, ✕ товч, debounce, XSS (input ба `?q=`), console алдаагүй |
| `tests/dom-smoke.html` | **8/8** | DOM-ын ижил урсгал synthetic event-ээр |

360px өргөнд хэвтээ гүйлгэлт үүсэхгүй (`scrollWidth === clientWidth`).

## Lighthouse

`npm run lighthouse` (Lighthouse 12.8, headless Edge, `http://localhost`). Тайлан: [`reports/lighthouse-mobile.html`](reports/lighthouse-mobile.html), [`reports/lighthouse-desktop.html`](reports/lighthouse-desktop.html).

| Ангилал | Mobile | Desktop |
|---|---|---|
| Performance | **100** | **100** |
| Accessibility | **100** | **100** |
| Best Practices | **100** | **100** |
| SEO | **100** | **100** |

Mobile: FCP 1.1 s, LCP 1.4 s, CLS 0, TBT 0 ms. Desktop: FCP 0.3 s, LCP 0.4 s, CLS 0, TBT 0 ms.

**Засварласан асуудал:** эхний шалгалтаар Performance mobile 80 / desktop 92, **CLS 0.433** гарсан. Хуудас зурагдсаны дараа module script ажиллаж картуудыг нэмдэг тул доорх хэсэг доош үсэрч байв. `<link rel="modulepreload">` (6 module-ийг зэрэг татах) болон `<script type="module" blocking="render">` (галерей зурагдтал эхний paint-ийг хүлээх) нэмж CLS-ийг 0 болгов. `blocking="render"`-ийг дэмждэггүй хөтөч (Firefox) энгийн module шиг ачаалдаг тул ажиллагаа өөрчлөгдөхгүй.

Бусад оноонд нөлөөлсөн зүйлс:

- **Accessibility**: `lang="mn"`, бүх зурагт `alt`, товч бүр нэртэй (`aria-label` эсвэл visually-hidden текст), `label`-тэй input, гарчгийн зөв дараалал (h1 → h2 → h3), AA өнгөний ялгарал, ARIA tabs ба `<dialog>`.
- **Performance**: framework-гүй, зургууд жижиг SVG, `width/height` ба `aspect-ratio`, эхний 3-аас бусад нь `loading="lazy"`.
- **Best Practices**: CSP, console алдаагүй.
- **SEO**: `meta description`, `viewport`, `title`.
