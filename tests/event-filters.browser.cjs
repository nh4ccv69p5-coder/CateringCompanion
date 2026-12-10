const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./fixtures/shopping-import.json");

function dateIn(days) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map(part => String(part).padStart(2, "0")).join("-");
}

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://cdn.jsdelivr.net/**", route => route.abort());
    await page.goto(process.env.CC_URL || "http://localhost:8000");
    await page.locator("#stats .stat").first().waitFor();

    const event = fixture.e[0];
    const state = { ...fixture, e: [
      { ...event, id: "a", n: "Probe A", date: dateIn(2) },
      { ...event, id: "b", n: "Probe B", date: dateIn(2) },
      { ...event, id: "archive", n: "Probe Archiv", date: dateIn(-3) },
      { ...event, id: "future", n: "Probe Später", date: dateIn(20) }
    ] };
    await page.locator("nav [data-p=more]").click();
    await page.locator('[data-s=backup]').click();
    await page.locator("#importFile").setInputFiles({
      name: "test.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(state))
    });
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();

    const events = page.locator("nav [data-p=events]");
    const card = name => page.locator("#eventCards .mini").filter({ hasText: name });
    const open = async (name, label) => {
      await events.click();
      await card(name).getByRole("button", { name: label, exact: true }).click();
    };
    const production = page.locator("#productionOut");
    const shopping = page.locator("#shoppingOut");
    const checkbox = shopping.getByRole("checkbox");
    const qty = shopping.locator(".shopqty b");

    await open("Probe A", "Produktion");
    assert.equal(await page.locator("#prodEvent").inputValue(), "a");
    assert.equal(await page.locator("#prodRange").isDisabled(), true);
    assert.match(await production.innerText(), /Probe A/);
    assert.doesNotMatch(await production.innerText(), /Probe B/);
    await production.getByRole("checkbox").first().check();
    await open("Probe B", "Produktion");
    assert.equal(await production.getByRole("checkbox").first().isChecked(), false);
    await page.locator("#prodEvent").selectOption("a");
    assert.equal(await production.getByRole("checkbox").first().isChecked(), true);

    await open("Probe A", "Einkauf");
    assert.equal(await page.locator("#shopRange").isDisabled(), true);
    assert.equal(await qty.innerText(), "30 kg");
    await checkbox.check();
    await page.locator("#shopEvent").selectOption("b");
    assert.equal(await qty.innerText(), "30 kg");
    assert.equal(await checkbox.isChecked(), false);
    await page.locator("#shopEvent").selectOption("");
    assert.equal(await page.locator("#shopRange").isEnabled(), true);
    assert.equal(await qty.innerText(), "50 kg");
    assert.equal(await checkbox.isChecked(), false);
    await checkbox.check();

    await open("Probe Später", "Einkauf");
    assert.equal(await qty.innerText(), "30 kg");
    await events.click();
    await page.locator("#eventView").selectOption("archived");
    await card("Probe Archiv").getByRole("button", { name: "Produktion", exact: true }).click();
    assert.match(await production.innerText(), /Probe Archiv/);

    await page.reload();
    await page.locator("#stats .stat").first().waitFor();
    await page.locator("nav [data-p=shopping]").click();
    assert.equal(await checkbox.isChecked(), true);
    await page.locator("#shopEvent").selectOption("a");
    assert.equal(await checkbox.isChecked(), true);
    await page.locator("#shopEvent").selectOption("b");
    assert.equal(await checkbox.isChecked(), false);
    await events.click();
    page.once("dialog", dialog => dialog.accept());
    await card("Probe B").getByRole("button", { name: "Löschen", exact: true }).click();
    await card("Probe B").waitFor({ state: "detached" });
    await page.locator("nav [data-p=shopping]").click();
    assert.equal(await page.locator("#shopEvent").inputValue(), "");
    assert.equal(await qty.innerText(), "30 kg");
    assert.deepEqual(errors, []);
    console.log("Event filters passed: mobile layout, dates, quantities and saved checkboxes.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
