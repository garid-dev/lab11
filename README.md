# Лаб 11 — DOM ба Event: tab, lightbox, like, аюулгүй хайлт

"Монголын өнгө" зургийн галерей. Бүх үйлдэл **зөвхөн гараар** ажиллана.

## Ажиллуулах

ES module ашигладаг тул `file://`-ээр биш, локал серверээр нээнэ:

```bash
python -m http.server 8000      # эсвэл VS Code Live Server
# http://localhost:8000/
```

| Хуудас | Зорилго |
|---|---|
| `index.html` | Галерей |
| `tests/index.html` | Цэвэр функцуудын 15 тест (хөтөч дээр) |
| `tests/dom-smoke.html` | DOM ба гарын 8 smoke тест (iframe дотор аппыг удирдана) |
| `node --test tests/` | Ижил 15 тестийг Node.js-ээр |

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

- `tests/index.html` — **15/15** (Edge headless дээр ажиллуулсан).
- `tests/dom-smoke.html` — **8/8**: tab-ын сум/Home/End ба roving tabindex, like-ийн дараах focus, lightbox-ын сум, эргэлт, хаасны дараах focus, шүүгдсэн tab доторх lightbox, debounce, XSS (input ба `?q=`), Enter.
- 360px өргөнд хэвтээ гүйлгэлт үүсэхгүй (`scrollWidth === clientWidth`).

## Lighthouse

Chrome/Edge DevTools → **Lighthouse** → Mode: Navigation, Device: Mobile ба Desktop → Analyze. `http://localhost:8000/`-ээс ажиллуулна (`file://` биш).

Оноо өндөр гарахаар хийсэн зүйлс:

- **Accessibility**: `lang="mn"`, бүх зурагт `alt`, товч бүр нэртэй (`aria-label` эсвэл visually-hidden текст), `label`-тэй input, зөв гарчгийн дараалал (h1 → h2 → h3), өнгөний ялгарал AA, ARIA tabs/dialog.
- **Performance**: framework-гүй, зургууд жижиг SVG, `width/height` (CLS байхгүй), эхний 3-аас бусад нь `loading="lazy"`, `decoding="async"`, module script defer-ээр ачаалагдана.
- **Best Practices**: CSP, console алдаагүй, HTTPS-ээс бусад нөөц байхгүй.
- **SEO**: `meta description`, `viewport`, `title`, уншигдах фонтын хэмжээ.

| Ангилал | Mobile | Desktop |
|---|---|---|
| Performance |  |  |
| Accessibility |  |  |
| Best Practices |  |  |
| SEO |  |  |

> Оноог өөрийн компьютер дээр Lighthouse ажиллуулж бөглөнө.
