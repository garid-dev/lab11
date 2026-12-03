// Аппын DOM хэсгийг гарын үйлдлээр шалгах smoke тест.
import { runSuite } from "./run-browser.js";

const frame = document.getElementById("app");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const XSS = '<img src=x onerror="window.__xss=1">';

let doc;
let win;

function load(search = "") {
  return new Promise((resolve) => {
    frame.addEventListener("load", async () => {
      doc = frame.contentDocument;
      win = frame.contentWindow;
      for (let i = 0; i < 50 && !doc.querySelector(".card"); i += 1) await wait(20);
      resolve();
    }, { once: true });
    frame.src = `../index.html${search}`;
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function key(target, name) {
  target.dispatchEvent(new win.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
}

const $ = (selector) => doc.querySelector(selector);
const cards = () => doc.querySelectorAll(".card").length;
const active = () => doc.activeElement;

const cases = [
  ["Апп ачаалагдаж 9 зураг харагдана", async () => {
    await load();
    assert(cards() === 9, `карт: ${cards()}`);
    assert($("#search-echo").textContent.includes("9"), "echo-д тоо");
  }],

  ["Tabs: сум/Home/End-ээр солигдож, focus дагана (roving tabindex)", () => {
    const all = $("#tab-all");
    all.focus();
    key(all, "ArrowRight");
    assert(active() === $("#tab-nature"), "focus Байгаль дээр");
    assert($("#tab-nature").getAttribute("aria-selected") === "true", "aria-selected");
    assert($("#tab-nature").tabIndex === 0 && all.tabIndex === -1, "roving tabindex");
    assert(cards() === 4, `байгаль: ${cards()}`);
    assert($("#gallery-panel").getAttribute("aria-labelledby") === "tab-nature", "panel label");
    key(active(), "End");
    assert(active() === $("#tab-night") && cards() === 3, "End → Шөнө");
    key(active(), "ArrowRight");
    assert(active() === all && cards() === 9, "сүүлчээс эхэнд эргэнэ");
    key(active(), "ArrowLeft");
    assert(active() === $("#tab-night"), "эхнээс сүүлд эргэнэ");
    key(active(), "Home");
    assert(active() === all && cards() === 9, "Home → Бүгд");
  }],

  ["Like: toggle, тоо өөрчлөгдөж, render-ийн дараа focus буцна", () => {
    const before = $('[data-like="3"]');
    before.focus();
    before.click(); // Enter/Space нь button дээр click үүсгэнэ
    const after = active();
    assert(!before.isConnected, "хуучин товч дахин render-ээр солигдсон");
    assert(after?.dataset.like === "3", "focus шинэ like товч дээр буцсан");
    assert(after.getAttribute("aria-pressed") === "true", "aria-pressed=true");
    assert(after.querySelector(".like__count").textContent === "16", "15 → 16");
    assert($("#like-total").textContent === "1", "нийт таалагдсан 1");
    after.click();
    const again = active();
    assert(again?.dataset.like === "3" && again.getAttribute("aria-pressed") === "false", "буцааж toggle");
    assert(again.querySelector(".like__count").textContent === "15", "16 → 15");
    assert($("#like-total").textContent === "0", "нийт 0");
  }],

  ["Lightbox: нээгдэж, сумаар шилжиж, хаахад focus буцна", () => {
    const dialog = $("#lightbox");
    const opener = $('[data-open="2"]');
    opener.focus();
    opener.click();
    assert(dialog.open, "dialog нээгдсэн");
    assert(active() === $("[data-lightbox-close]"), "focus dialog дотор");
    const caption = () => $("#lightbox-caption").textContent;
    assert(caption().startsWith("2 / 9 — Алтайн"), caption());
    key(dialog, "ArrowRight");
    assert(caption().startsWith("3 / 9"), caption());
    key(dialog, "ArrowLeft");
    key(dialog, "ArrowLeft");
    key(dialog, "ArrowLeft");
    assert(caption().startsWith("9 / 9"), `эхнээс сүүлд эргэнэ: ${caption()}`);
    assert($("[data-lightbox-img]").getAttribute("src") === "images/lights.svg", "зураг солигдсон");
    $("[data-lightbox-close]").click();
    assert(!dialog.open, "хаагдсан");
    assert(active() === opener, "focus нээсэн товч руу буцсан");
  }],

  ["Lightbox: шүүсэн tab доторх зургуудаар л шилжинэ", async () => {
    $("#tab-night").click();
    try {
      const opener = $('[data-open="7"]');
      opener.click(); // focus нь tab дээр байхад нээсэн ч хаахад зураг руу буцах ёстой
      assert($("#lightbox-caption").textContent.startsWith("2 / 3 — Сүүн зам"), $("#lightbox-caption").textContent);
      key($("#lightbox"), "ArrowRight");
      assert($("#lightbox-caption").textContent.startsWith("3 / 3 — Хотын гэрэл"), "зөвхөн шөнийн зургууд");
      $("#lightbox").close(); // Esc-тэй ижил "close" event (асинхрон ирнэ)
      await wait(0);
      assert(active() === opener, "focus буцсан");
    } finally {
      $("#tab-all").click();
    }
  }],

  ["Хайлт: debounce хийгдэж, XSS payload текст болж харагдана", async () => {
    const input = $("#search-input");
    input.focus();
    input.value = "нуур";
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    assert(cards() === 9, "debounce: шууд шүүгдэхгүй");
    await wait(350);
    assert(cards() === 1, `нуур: ${cards()}`);
    assert($(".card__title mark")?.textContent === "нуур", "mark тодруулга");

    input.value = XSS;
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    await wait(350);
    const echo = $("#search-echo");
    assert(!echo.querySelector("img"), "echo дотор <img> үүсээгүй");
    assert(echo.textContent.includes(XSS), "payload текстээр харагдсан");
    assert(cards() === 0 && !$("#empty").hidden, "илэрцгүй мессеж");
    assert(new URL(win.location.href).searchParams.get("q") === XSS, "URL-д q хадгалагдсан");
    await wait(100);
    assert(win.__xss === undefined, "код ажиллаагүй");
  }],

  ["Хайлт: ?q= URL-аар ирсэн XSS ажиллахгүй", async () => {
    await load(`?q=${encodeURIComponent(XSS)}`);
    assert($("#search-input").value === XSS, "input-д утга орсон");
    assert(!$("#search-echo").querySelector("img"), "<img> үүсээгүй");
    assert(!doc.querySelector("main img[src='x']"), "хуудсанд x зураг үүсээгүй");
    await wait(100);
    assert(win.__xss === undefined, "код ажиллаагүй");
  }],

  ["Enter дарвал хүлээлгүй хайна", async () => {
    await load();
    const input = $("#search-input");
    input.value = "Тэрэлж";
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    $("#search-form").requestSubmit();
    assert(cards() === 2, `шууд: ${cards()}`);
  }],
];

runSuite(cases);
