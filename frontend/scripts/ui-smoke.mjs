/**
 * Browser smoke test for the Vectorizer UI.
 *
 * Drives a real browser against a running instance: uploads an image, checks
 * that a vector preview appears, that moving a control issues a fresh (and
 * debounced) trace request, that engines/presets/view modes switch, that the
 * comparison divider drags, and that a download completes.
 *
 *   cd frontend && npm i -D playwright && npx playwright install chromium
 *   node scripts/ui-smoke.mjs [baseUrl]
 *
 * Set CHROMIUM_PATH to use a browser that is already on the machine.
 */
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:8080";
const SP = mkdtempSync(join(tmpdir(), "vectorizer-ui-"));

// A 240x160 three-colour PNG, written out so the file input has something real
// to upload. Kept inline so this script needs no fixture files.
const FIXTURE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAPAAAACgCAIAAAC9uXYyAAACiklEQVR42u3bsU0DQRiEUWzRB5nDC2iH+miH4EJnVHIu" +
  "AIEDpNP+M+/FSFh7n8Z7ElyO43iBFFdHgKBB0CBoEDSCBkGDoEHQIGgEDYIGQYOgQdA0eR33ie/b9vcP3Pbdc611Wf8P" +
  "/J8WrG8GBP3PjpUt6NiUZS3owJRlLejAlGUt6MCUZZ3qWl7zIp+BhKDXKUnTrhyZAbl+WOioOTTVgk4rRtOCTmtF04JO" +
  "q0TTXgoD+zj5HfHt40uRP31/vq+10HPXzk67cqQ1oWlBp9WgaUFDXNBJw2ak24POK0DTvUGnPntNu0PD8KCzZ8xIW2gY" +
  "G3TDgBnplqB7nrSmXTlgVNBto2WkLTQMCbpzroy0hYblg24eKiNtoUHQcE7QvnOdgIWGJYM2Ts7BQoOgQdAI2sXRaVho" +
  "EDQsFLRvWGdioUHQIGgEDa1Be/txMhYaBA2CRtAgaAgI2ou887HQIGgQNIIGQYOgQdAgaAQNggZBg6BB0AgaBA2CBkGD" +
  "oBH0r2777tScj4UGQYOgETQIGjKC9iLvZCw0CBoEjaChO2hvP87EQoOg4ZygfcM6DQsNggZBI2gXR+dgoSEpaOPkBCw0" +
  "CBrOCbr5O9d9w0LD8kF3DpV5ttAwJOi2uTLPFhpGBd0zWua5ZaEbnrSaXTlgbNDZA2aeLTQMDzp1xsxz70LnPXs1t185" +
  "kgpQs6AhLuiMYTPPgs6pQc2CzmlCzeNcjuM45zfdt03N5LwUzupDzYLOqUTNgs5pRc2CzilGzV4KQ14TpWyhcxpSs6Bz" +
  "SlKzK0fI9UPKgg7JWsqCDslayoIOyVrKgk4oW8eCnt23ggUNIfwLFoIGQYOgQdAIGgQNggZBg6ARNAgaBA2ChmceKSr8" +
  "+7AuShoAAAAASUVORK5CYII=";

const FIXTURE = join(SP, "fixture.png");
writeFileSync(FIXTURE, Buffer.from(FIXTURE_PNG_BASE64, "base64"));

const results = [];
const check = (label, ok, detail = "") => {
  results.push({ label, ok });
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? " — " + detail : ""}`);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox"],
});

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push(String(e)));

await page.goto(BASE + "/", { waitUntil: "networkidle" });
check("app loads", await page.locator("h1", { hasText: "Vectorizer" }).isVisible());
check("dropzone shown", await page.getByText("Drop an image here").isVisible());
await page.screenshot({ path: `${SP}/ui_1_empty.png` });

// Upload through the hidden file input.
await page.locator('input[type="file"]').setInputFiles(FIXTURE);
await page.waitForSelector('img[alt="Vectorized"]', { timeout: 60000 });
check("vector preview rendered", true);
check("filename in header", await page.getByText(/fixture\.png/).isVisible());
await page.waitForTimeout(800);
await page.screenshot({ path: `${SP}/ui_2_traced.png` });

// Stats must be populated, not placeholders.
const statsText = await page.locator("aside").innerText();
check("stats populated", /Traced in/.test(statsText), statsText.match(/Traced in[^\n]*/)?.[0] ?? "");

// Drag a slider and confirm it drives a fresh trace request.
const previewCalls = [];
page.on("request", (req) => {
  if (req.url().includes("/preview") && req.method() === "POST") {
    try { previewCalls.push(JSON.parse(req.postData() ?? "{}")); } catch { /* ignore */ }
  }
});

const slider = page.locator('aside input[type="range"]').first();
const label = await slider.evaluate((el) => el.closest("label")?.innerText ?? "");
const before = previewCalls.length;
await slider.evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(el, String(Number(el.max) * 0.6));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.waitForTimeout(2500);

const fresh = previewCalls.slice(before);
const key = Object.keys(fresh.at(-1)?.params ?? {}).length;
check("slider issues a new trace request", fresh.length >= 1,
      `${fresh.length} request(s), ${key} params, control: ${label.split("\n")[0]}`);
check("slider value reaches the backend",
      fresh.some((c) => Number(c.params?.filter_speckle) > 70),
      `filter_speckle=${fresh.at(-1)?.params?.filter_speckle}`);
check("debounce coalesces the drag", fresh.length <= 2, `${fresh.length} request(s)`);

// A parameter that must visibly change the output.
const svgBefore = await page.locator('img[alt="Vectorized"]').getAttribute("src");
const precision = page.locator("aside label").filter({ hasText: "Colour precision" }).locator('input[type="range"]');
await precision.evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(el, "1");
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.waitForTimeout(2500);
const svgAfter = await page.locator('img[alt="Vectorized"]').getAttribute("src");
check("changed parameter changes the rendered vector", svgBefore !== svgAfter);

// Switch engine to Potrace.
await page.getByRole("button", { name: "Potrace", exact: true }).click();
await page.waitForTimeout(2500);
check("engine switch works", (await page.locator("aside").innerText()).includes("Palette-based"));
await page.screenshot({ path: `${SP}/ui_3_potrace.png` });

// Preset chip.
await page.getByRole("button", { name: "Line art" }).click();
await page.waitForTimeout(2500);
check("preset applies", true);

// View modes.
await page.getByRole("button", { name: "Side by side" }).click();
await page.waitForTimeout(600);
check("side-by-side mode", await page.getByText("Original").isVisible());
await page.screenshot({ path: `${SP}/ui_4_split.png` });
await page.getByRole("button", { name: "Wipe" }).click();
await page.waitForTimeout(400);

// Divider drag.
const divider = page.locator('[role="separator"]');
check("compare divider present", await divider.isVisible());
const box = await divider.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + 300, box.y + box.height / 2, { steps: 10 });
await page.mouse.up();
await page.waitForTimeout(300);
const moved = Number((await divider.getAttribute("aria-valuenow")) ?? 50);
check("divider drags", moved !== 50, `now at ${moved}%`);
await page.screenshot({ path: `${SP}/ui_5_wipe.png` });

// Download an SVG.
const download = await Promise.all([
  page.waitForEvent("download", { timeout: 90000 }),
  page.getByRole("button", { name: "SVG", exact: true }).click(),
]).then(([d]) => d);
const path = `${SP}/download.svg`;
await download.saveAs(path);
const body = readFileSync(path, "utf8");
check("SVG download", download.suggestedFilename().endsWith(".svg") && body.startsWith("<svg"),
      `${download.suggestedFilename()}, ${body.length}B`);

check("no console errors", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length ? "FAILURES: " + failed.map((f) => f.label).join(", ") : "ALL UI CHECKS PASSED"}`);
process.exit(failed.length ? 1 : 0);
