// Цэвэр функцуудын тест. Node (lab11.test.mjs) болон хөтөч (tests/index.html) хоёулаа ашиглана.
import { createCounter, toggleInSet } from "../js/counter.js";
import { filterByTab, tabIndexFromKey, wrapIndex } from "../js/tabs.js";
import { captionText, stepIndex } from "../js/lightbox.js";
import { debounce, escapeHtml } from "../js/utils.js";
import { echoHtml, highlight, normalizeQuery, searchPhotos } from "../js/echo.js";
import { photos } from "../js/data.js";

function equal(actual, expected, message = "") {
  if (!Object.is(actual, expected)) {
    throw new Error(`${message} хүлээсэн ${JSON.stringify(expected)}, гарсан ${JSON.stringify(actual)}`);
  }
}

function deepEqual(actual, expected, message = "") {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${message} хүлээсэн ${b}, гарсан ${a}`);
}

const ok = (value, message = "") => equal(Boolean(value), true, message);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const XSS = '<img src=x onerror="alert(1)">';

export const cases = [
  ["createCounter: increment, decrement, reset", () => {
    const c = createCounter(5);
    equal(c.increment(), 6);
    equal(c.increment(), 7);
    equal(c.decrement(), 6);
    equal(c.value(), 6);
    equal(c.reset(), 5);
  }],

  ["createCounter: 0-ээс доош орохгүй", () => {
    const c = createCounter(0);
    equal(c.decrement(), 0);
    equal(createCounter(-3).value(), 0);
  }],

  ["createCounter: closure — тоолуур бүр бие даасан", () => {
    const a = createCounter(1);
    const b = createCounter(1);
    a.increment();
    a.increment();
    equal(a.value(), 3);
    equal(b.value(), 1);
    equal("count" in a, false, "count гаднаас харагдах ёсгүй");
  }],

  ["toggleInSet: шинэ Set буцааж, хуучныг өөрчлөхгүй", () => {
    const original = new Set([1, 2]);
    const added = toggleInSet(original, 3);
    const removed = toggleInSet(original, 1);
    deepEqual([...original], [1, 2], "анхны Set");
    deepEqual([...added], [1, 2, 3]);
    deepEqual([...removed], [2]);
    ok(added !== original && removed !== original, "шинэ объект байх");
    deepEqual([...toggleInSet(toggleInSet(original, 9), 9)], [1, 2], "2 удаа toggle");
  }],

  ["wrapIndex: хоёр талдаа эргэлдэнэ", () => {
    equal(wrapIndex(0, 4), 0);
    equal(wrapIndex(4, 4), 0);
    equal(wrapIndex(-1, 4), 3);
    equal(wrapIndex(-5, 4), 3);
    equal(wrapIndex(9, 4), 1);
    equal(wrapIndex(2, 0), -1, "хоосон жагсаалт");
  }],

  ["tabIndexFromKey: сум, Home, End", () => {
    equal(tabIndexFromKey("ArrowRight", 3, 4), 0);
    equal(tabIndexFromKey("ArrowLeft", 0, 4), 3);
    equal(tabIndexFromKey("ArrowDown", 1, 4), 2);
    equal(tabIndexFromKey("ArrowUp", 1, 4), 0);
    equal(tabIndexFromKey("Home", 2, 4), 0);
    equal(tabIndexFromKey("End", 0, 4), 3);
    equal(tabIndexFromKey("a", 1, 4), null);
    equal(tabIndexFromKey("Enter", 1, 4), null);
    equal(tabIndexFromKey("ArrowRight", 0, 0), null);
  }],

  ["filterByTab: ангиллаар шүүж, шинэ массив буцаана", () => {
    const all = filterByTab(photos, "all");
    equal(all.length, photos.length);
    ok(all !== photos, "шинэ массив");
    ok(filterByTab(photos, "night").every((p) => p.category === "night"));
    equal(filterByTab(photos, "nature").length, 4);
    equal(filterByTab(photos, "unknown").length, 0);
    equal(filterByTab([], "city").length, 0);
  }],

  ["stepIndex: lightbox-д эргэлдэж шилжинэ", () => {
    equal(stepIndex(0, 1, 3), 1);
    equal(stepIndex(2, 1, 3), 0);
    equal(stepIndex(0, -1, 3), 2);
    equal(stepIndex(1, -1, 3), 0);
  }],

  ["captionText: дугаар, нэр, байршил", () => {
    equal(captionText(photos[1], 1, 9), "2 / 9 — Алтайн оргилууд (Баян-Өлгий)");
    equal(captionText({ title: "Нэргүй" }, 0, 1), "1 / 1 — Нэргүй");
    equal(captionText(undefined, 0, 0), "");
  }],

  ["escapeHtml: 5 тусгай тэмдэгт", () => {
    equal(escapeHtml(`<a href="x" title='y'>&</a>`),
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;");
    equal(escapeHtml("&lt;"), "&amp;lt;", "давхар escape нь зөв");
    equal(escapeHtml(null), "");
    equal(escapeHtml(42), "42");
    equal(escapeHtml(XSS).includes("<"), false);
  }],

  ["highlight: <mark> нэмж, бусдыг escape хийнэ", () => {
    equal(highlight("Хөвсгөл нуур", "НУУР"), "Хөвсгөл <mark>нуур</mark>");
    equal(highlight("a<b>", ""), "a&lt;b&gt;");
    equal(highlight("1+1 (x)", "(x)"), "1+1 <mark>(x)</mark>", "regex тэмдэгт");
    const html = highlight(`Зураг ${XSS}`, XSS);
    equal(html.includes("<img"), false);
    ok(html.startsWith("Зураг <mark>&lt;img"));
  }],

  ["echoHtml: XSS payload текст болно", () => {
    const html = echoHtml(XSS, 0);
    equal(html.includes("<img"), false);
    ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"));
    equal(echoHtml("  ", 9), "Нийт <strong>9</strong> зураг");
  }],

  ["normalizeQuery ба searchPhotos", () => {
    equal(normalizeQuery("  нуур  "), "нуур");
    equal(normalizeQuery("x".repeat(500)).length, 100);
    equal(normalizeQuery(null), "");
    equal(searchPhotos(photos, "   ").length, photos.length);
    deepEqual(searchPhotos(photos, "тэрэлж").map((p) => p.id), [7, 8]);
    deepEqual(searchPhotos(photos, "ГОВ").map((p) => p.id), [3]);
    equal(searchPhotos(photos, XSS).length, 0);
  }],

  ["debounce: зөвхөн сүүлийн дуудлага ажиллана", async () => {
    const calls = [];
    const fn = debounce((value) => calls.push(value), 30);
    fn("а");
    fn("аб");
    fn("абв");
    equal(calls.length, 0, "шууд ажиллахгүй");
    await wait(60);
    deepEqual(calls, ["абв"]);
  }],

  ["debounce: cancel ба flush", async () => {
    const calls = [];
    const fn = debounce((value) => calls.push(value), 30);
    fn(1);
    fn.cancel();
    await wait(50);
    equal(calls.length, 0, "cancel");
    fn(2);
    fn.flush();
    deepEqual(calls, [2], "flush шууд");
    await wait(50);
    deepEqual(calls, [2], "flush-ийн дараа дахин ажиллахгүй");
  }],
];
