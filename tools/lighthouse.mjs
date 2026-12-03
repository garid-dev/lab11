// Lighthouse-ийг mobile ба desktop горимд ажиллуулж, reports/ руу HTML тайлан бичнэ.
import { mkdir, writeFile } from "node:fs/promises";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import puppeteer from "puppeteer-core";
import { startServer } from "./serve.mjs";
import { findBrowser } from "./browser.mjs";

const PORT = 8124;
const URL_TO_TEST = `http://localhost:${PORT}/`;
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];

const server = await startServer(PORT);
const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true });
await mkdir(new URL("../reports/", import.meta.url), { recursive: true });

const summary = {};
for (const [name, config] of [["mobile", undefined], ["desktop", desktopConfig]]) {
  const page = await browser.newPage();
  const result = await lighthouse(
    URL_TO_TEST,
    { output: "html", onlyCategories: CATEGORIES, logLevel: "error" },
    config,
    page,
  );
  await page.close();
  await writeFile(new URL(`../reports/lighthouse-${name}.html`, import.meta.url), result.report);

  const { categories, audits } = result.lhr;
  summary[name] = Object.fromEntries(CATEGORIES.map((id) => [categories[id].title, Math.round(categories[id].score * 100)]));
  const failing = Object.values(audits).filter(
    (a) => a.score !== null && a.score < 1 && a.scoreDisplayMode === "binary",
  );
  if (failing.length) {
    console.log(`[${name}] анхаарах audit:`, failing.map((a) => a.id).join(", "));
  }
  console.log(`[${name}] FCP ${audits["first-contentful-paint"].displayValue}, LCP ${audits["largest-contentful-paint"].displayValue}, CLS ${audits["cumulative-layout-shift"].displayValue}, TBT ${audits["total-blocking-time"].displayValue}`);
}

await browser.close();
server.close();
console.table(summary);
await writeFile(new URL("../reports/lighthouse-summary.json", import.meta.url), JSON.stringify(summary, null, 2) + "\n");
