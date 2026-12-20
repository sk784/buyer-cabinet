import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import type { Order } from "../src/domain";
const raw: Order = JSON.parse(
  readFileSync("public/materials/order.json", "utf-8"),
);
test("исходная заявка: все поля и PDF", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Заявка №853933" }),
  ).toBeVisible();
  await expect(page.getByText("Не оплачено", { exact: true })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  for (const item of raw.items) {
    const row = page.locator("tbody tr").nth(item.id - 1);
    await expect(row).toContainText(item.clientName);
    if (item.supplierName) await expect(row).toContainText(item.supplierName);
    await expect(row).toContainText(`${item.quantity} ${item.unit}`);
    if (item.shippingEta) await expect(row).toContainText(item.shippingEta);
    if (item.unitPriceKopecks !== null) {
      const format = (v: number) =>
        new Intl.NumberFormat("ru-RU", {
          style: "currency",
          currency: "RUB",
          maximumFractionDigits: 0,
        }).format(v / 100);
      await expect(row.locator("td").nth(2)).toHaveText(
        format(item.unitPriceKopecks),
      );
      await expect(row.locator("td").nth(3)).toHaveText(
        format(item.lineTotalKopecks!),
      );
    }
  }
  await expect(page.locator(".grand-total")).toContainText(/131\s786/);
  await expect(page.locator("tbody tr").last()).toContainText(
    "Ожидает подбора",
  );
  for (const k of ["name", "inn", "kpp", "address", "email"] as const)
    await expect(page.locator(".requisites")).toContainText(raw.payer[k]);
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать счёт (PDF)" }).click();
  const d = await event;
  expect(d.suggestedFilename()).toBe("invoice-demo.pdf");
  expect(await readFile((await d.path())!)).toEqual(
    await readFile("public/materials/invoice-demo.pdf"),
  );
});
test("пять сценариев и фильтр не изменяют оригинал", async ({ page }) => {
  await page.goto("/");
  const select = page.getByLabel("Демо-сценарий");
  await expect(select).toHaveValue("1");
  await page.getByRole("button", { name: "Ожидают 1" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator(".grand-total")).toContainText(/131\s786/);
  await select.selectOption("0");
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await expect(
    page.getByRole("button", { name: "Скачать счёт (PDF)" }),
  ).toHaveCount(0);
  await expect(page.locator(".grand-total")).toHaveText("Уточняется");
  await page.getByRole("button", { name: "Подобраны 0" }).click();
  await expect(
    page.getByText("Нет позиций с выбранным статусом."),
  ).toBeVisible();
  for (const i of ["2", "3", "4"]) {
    await select.selectOption(i);
    await expect(page.locator(".demo-notice")).toBeVisible();
    await expect(page.locator("li[aria-current=step]")).toHaveCount(1);
    await expect(page.locator(".grand-total")).toContainText(/131\s786/);
  }
  await expect(
    page.getByText("Условно оплачено", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Вернуться к исходной заявке" })
    .click();
  await expect(page.getByText("Не оплачено", { exact: true })).toBeVisible();
});
test("адаптивность без горизонтального скролла", async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.locator("tbody tr")).toHaveCount(10);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(
      page.getByRole("button", { name: "Скачать счёт (PDF)" }),
    ).toBeVisible();
  }
});
test("ошибка загрузки заявки и повторная попытка", async ({ page }) => {
  await page.route("**/materials/order.json", (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Не удалось загрузить заявку",
  );
  await page.unroute("**/materials/order.json");
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(
    page.getByRole("heading", { name: "Заявка №853933" }),
  ).toBeVisible();
});
test("ошибка PDF и повторная попытка", async ({ page }) => {
  await page.route("**/materials/invoice-demo.pdf", (route) =>
    route.fulfill({ status: 200, body: "not a pdf" }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Скачать счёт (PDF)" }).click();
  await expect(page.locator(".document").getByRole("alert")).toContainText(
    "Не удалось скачать PDF",
  );
  await page.unroute("**/materials/invoice-demo.pdf");
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать счёт (PDF)" }).click();
  await event;
});
