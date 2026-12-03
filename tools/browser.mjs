// Chrome эсвэл Edge-ийн байршлыг олно. CHROME_PATH орчны хувьсагчаар солиж болно.
import { existsSync } from "node:fs";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

export function findBrowser() {
  const found = CANDIDATES.find((path) => path && existsSync(path));
  if (!found) throw new Error("Chrome/Edge олдсонгүй. CHROME_PATH-ийг тохируулна уу.");
  return found;
}
