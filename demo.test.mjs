import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
const app = readFileSync(new URL("./ambar_redesign/app.js", import.meta.url), "utf8");
const demoSource = app.slice(app.indexOf("const ambarDemo = "));
const { slots, totals, kyivClock } = new Function("AppState", demoSource + "\nreturn ambarDemo")({
  districts: { center: { minFree: 400, fee: 50 } },
});
test("Kyiv calendar and hours reject past, closing, and invalid times", () => {
  assert.equal(kyivClock(new Date("2026-12-03T22:01:00Z")).day, "2026-12-04");
  assert.deepEqual(slots("2026-12-03", 0, new Date("2026-12-03T20:00:00Z")), []);
  assert.deepEqual(slots("2026-12-32", 0, new Date("2026-12-03T20:00:00Z")), []);
  assert.equal(slots("2026-12-04", 45, new Date("2026-12-03T20:00:00Z"))[0], "10:00");
  assert.equal(slots("2026-12-03", 45, new Date("2026-12-03T16:00:00Z"))[0], "19:00");
});
test("Delivery pricing is calculated only for a recognised example zone", () => {
  const meal = [{ price: 200, quantity: 1 }];
  assert.equal(totals(meal, "delivery", "", "").total, null);
  assert.equal(totals(meal, "delivery", "outside", "").total, null);
  assert.equal(totals(meal, "delivery", "center", "AMBAR10").total, 230);
  assert.equal(totals([{ price: 200, quantity: 2 }], "delivery", "center", "").fee, 0);
  assert.equal(totals(meal, "pickup", "", "").total, 200);
});
test("Ukrainian and Russian search spelling produce the same key", () => {
  const normalizeSource = app.slice(app.indexOf("function normalizeMenuSearch"), app.indexOf("// 3. ВІДМАЛЬОВКА КАТАЛОГУ"));
  const normalize = new Function(normalizeSource + "\nreturn normalizeMenuSearch")();
  assert.equal(normalize("Піца"), normalize("Пицца"));
});
