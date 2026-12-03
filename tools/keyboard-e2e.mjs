// Хулгана огт ашиглахгүй e2e тест: хөтөчид ЖИНХЭНЭ гарын event (CDP) илгээнэ.
// Synthetic event-ээс ялгаатай нь Tab-ын дараалал, Enter/Space-ийн товч идэвхжүүлэлт,
// <dialog>-ийн Esc зэрэг хөтчийн өөрийн үйлдлүүдийг шалгана.
import puppeteer from "puppeteer-core";
import { startServer } from "./serve.mjs";
import { findBrowser } from "./browser.mjs";

const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}/`;
const XSS = '<img src=x onerror="window.__xss=1">';

const server = await startServer(PORT);
const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });

const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push([true, name]);
  } catch (error) {
    results.push([false, `${name} — ${error.message}`]);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const press = (key) => page.keyboard.press(key);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Focus-тэй элементийн товч тайлбар: "#id", "[data-open=1]" г.м. */
const focused = () =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return "body";
    if (el.dataset.open) return `open:${el.dataset.open}`;
    if (el.dataset.like) return `like:${el.dataset.like}`;
    if (el.hasAttribute("data-lightbox-close")) return "lightbox-close";
    return el.id ? `#${el.id}` : el.className;
  });
const text = (selector) => page.$eval(selector, (el) => el.textContent.trim());
const count = () => page.$$eval(".card", (els) => els.length);

await page.goto(BASE, { waitUntil: "networkidle0" });

await step("Tab #1 → skip link, Enter → main", async () => {
  await press("Tab");
  assert((await focused()) === "skip-link", await focused());
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineWidth);
  assert(outline === "3px", `focus outline: ${outline}`);
  await press("Enter");
  assert((await focused()) === "#main", await focused());
});

await step("Tab дараалал: хайлт → идэвхтэй tab → эхний зураг → like", async () => {
  await press("Tab");
  assert((await focused()) === "#search-input", await focused());
  await press("Tab");
  assert((await focused()) === "#tab-all", await focused());
  await press("Tab");
  assert((await focused()) === "open:1", `roving tabindex: бусад tab алгасагдах ёстой, ${await focused()}`);
  await press("Tab");
  assert((await focused()) === "like:1", await focused());
  await page.keyboard.down("Shift");
  await press("Tab");
  await press("Tab");
  await page.keyboard.up("Shift");
  assert((await focused()) === "#tab-all", `Shift+Tab: ${await focused()}`);
});

await step("Tab: → End Home ←", async () => {
  // Сум хуудсыг гүйлгэхгүй байх = keydown-ийн default үйлдэл цуцлагдсан байх
  await page.evaluate(() => {
    window.__prevented = [];
    window.addEventListener("keydown", (e) => window.__prevented.push(e.defaultPrevented));
  });
  await press("ArrowRight");
  assert((await focused()) === "#tab-nature" && (await count()) === 4, `→ ${await focused()}`);
  await press("End");
  assert((await focused()) === "#tab-night" && (await count()) === 3, "End");
  await press("ArrowRight");
  assert((await focused()) === "#tab-all" && (await count()) === 9, "→ эргэлт");
  await press("ArrowLeft");
  assert((await focused()) === "#tab-night", "← эргэлт");
  const prevented = await page.evaluate(() => window.__prevented);
  assert(prevented.length === 4 && prevented.every(Boolean), `preventDefault: ${prevented}`);
  await press("Home");
  assert((await focused()) === "#tab-all", "Home");
});

await step("Like: Space ба Enter, render-ийн дараа focus хэвээр", async () => {
  await press("Tab"); // open:1
  await press("Tab"); // like:1
  await press("Space");
  assert((await focused()) === "like:1", `Space-ийн дараа: ${await focused()}`);
  assert((await page.$eval('[data-like="1"]', (b) => b.getAttribute("aria-pressed"))) === "true", "pressed");
  assert((await text('[data-like="1"] .like__count')) === "13", "12 → 13");
  assert((await text("#like-total")) === "1", "нийт 1");
  await press("Enter");
  assert((await focused()) === "like:1", `Enter-ийн дараа: ${await focused()}`);
  assert((await text('[data-like="1"] .like__count')) === "12", "13 → 12");
});

await step("Lightbox: Enter нээнэ, ← → шилжинэ, Esc хааж focus буцна", async () => {
  await page.keyboard.down("Shift");
  await press("Tab"); // open:1
  await page.keyboard.up("Shift");
  await press("Tab"); // like:1
  await press("Tab"); // open:2
  assert((await focused()) === "open:2", await focused());
  await press("Enter");
  assert(await page.$eval("#lightbox", (d) => d.open), "нээгдсэн");
  assert((await focused()) === "lightbox-close", await focused());
  assert((await text("#lightbox-caption")).startsWith("2 / 9"), await text("#lightbox-caption"));
  await press("ArrowRight");
  assert((await text("#lightbox-caption")).startsWith("3 / 9"), "→");
  await press("ArrowLeft");
  await press("ArrowLeft");
  await press("ArrowLeft");
  assert((await text("#lightbox-caption")).startsWith("9 / 9"), `← эргэлт: ${await text("#lightbox-caption")}`);
  // Focus trap: Tab dialog-оос гарахгүй
  for (let i = 0; i < 4; i += 1) await press("Tab");
  const inside = await page.evaluate(() => document.getElementById("lightbox").contains(document.activeElement));
  assert(inside, "Tab dialog-оос гарсан");
  await press("Escape");
  await sleep(50);
  assert(!(await page.$eval("#lightbox", (d) => d.open)), "Esc хаасангүй");
  assert((await focused()) === "open:2", `Esc-ийн дараах focus: ${await focused()}`);
});

await step("Lightbox: ✕ товчийг Enter-ээр хаахад focus буцна", async () => {
  await press("Enter");
  await press("Enter"); // focus ✕ дээр
  await sleep(50);
  assert(!(await page.$eval("#lightbox", (d) => d.open)), "хаагдаагүй");
  assert((await focused()) === "open:2", await focused());
});

await step("Хайлт: бичих → debounce → шүүх, XSS текст болно", async () => {
  await page.focus("#search-input");
  await page.keyboard.type("нуур");
  assert((await count()) === 9, "debounce: шууд шүүгдэхгүй");
  await sleep(400);
  assert((await count()) === 1, `нуур: ${await count()}`);
  await page.$eval("#search-input", (el) => { el.value = ""; });
  await page.keyboard.type(XSS);
  await sleep(400);
  assert(!(await page.$("#search-echo img")), "<img> үүссэн");
  assert((await text("#search-echo")).includes(XSS), "payload текстээр харагдах");
  assert((await page.evaluate(() => window.__xss)) === undefined, "код ажилласан!");
});

await step("?q= URL-аар ирсэн XSS ажиллахгүй", async () => {
  await page.goto(`${BASE}?q=${encodeURIComponent(XSS)}`, { waitUntil: "networkidle0" });
  assert(!(await page.$('main img[src="x"]')), "<img src=x> үүссэн");
  assert((await page.evaluate(() => window.__xss)) === undefined, "код ажилласан!");
});

await step("Console алдаагүй", async () => {
  assert(errors.length === 0, errors.join(" | "));
});

await browser.close();
server.close();

for (const [ok, name] of results) console.log(`${ok ? "✔" : "✘"} ${name}`);
const failed = results.filter(([ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} амжилттай`);
process.exitCode = failed ? 1 : 0;
