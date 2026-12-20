// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import raw from "../public/materials/order.json";
import App from "./App";

const normalize = (s: string | null) => s?.replace(/\s/g, " ");
beforeEach(() =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(raw), { status: 200 })),
  ),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function open() {
  render(<App />);
  await screen.findByRole("heading", { name: "Заявка №853933" });
}
describe("Кабинет в DOM", () => {
  it("показывает все строки, исходные реквизиты и итог в рублях", async () => {
    await open();
    const table = screen.getByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(10);
    for (const [index, item] of raw.items.entries()) {
      expect(rows[index].textContent).toContain(item.clientName);
      if (item.supplierName)
        expect(rows[index].textContent).toContain(item.supplierName);
      if (item.shippingEta)
        expect(rows[index].textContent).toContain(item.shippingEta);
      expect(rows[index].textContent).toContain(
        `${item.quantity} ${item.unit}`,
      );
      if (item.lineTotalKopecks !== null)
        expect(
          normalize(within(rows[index]).getAllByRole("cell")[3].textContent),
        ).toBe(
          normalize(
            new Intl.NumberFormat("ru-RU", {
              style: "currency",
              currency: "RUB",
              maximumFractionDigits: 0,
            }).format(item.lineTotalKopecks / 100),
          ),
        );
    }
    expect(
      normalize(document.querySelector(".grand-total")?.textContent ?? null),
    ).toBe("131 786 ₽");
    expect(screen.getByText("Не оплачено", { exact: true })).toBeTruthy();
    expect(screen.getByText(raw.payer.inn, { exact: true })).toBeTruthy();
    expect(screen.getByText(raw.payer.kpp, { exact: true })).toBeTruthy();
    expect(screen.getByText(raw.payer.address, { exact: true })).toBeTruthy();
    expect(screen.getByText(raw.payer.email, { exact: true })).toBeTruthy();
  });
  it("фильтрует позиции без изменения итога и переключает все этапы", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Ожидают 1" }));
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(
      2,
    );
    expect(
      normalize(document.querySelector(".grand-total")?.textContent ?? null),
    ).toBe("131 786 ₽");
    const selector = screen.getByLabelText("Демо-сценарий");
    fireEvent.change(selector, { target: { value: "0" } });
    expect(
      screen.queryByRole("button", { name: "Скачать счёт (PDF)" }),
    ).toBeNull();
    expect(document.querySelector(".grand-total")?.textContent).toBe(
      "Уточняется",
    );
    for (const value of ["2", "3", "4"]) {
      fireEvent.change(selector, { target: { value } });
      expect(document.querySelectorAll("[aria-current=step]")).toHaveLength(1);
      expect(
        screen.getByRole("button", { name: "Вернуться к исходной заявке" }),
      ).toBeTruthy();
    }
    expect(screen.getByText("Условно оплачено", { exact: true })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Вернуться к исходной заявке" }),
    );
    expect(screen.getByText("Не оплачено", { exact: true })).toBeTruthy();
  });
  it("повторяет загрузку после ошибки", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("", { status: 500 }));
    render(<App />);
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Повторить" }));
    await screen.findByRole("heading", { name: "Заявка №853933" });
  });
  it("не скачивает неожиданный HTML вместо счёта", async () => {
    await open();
    for (const [name, area] of [
      [/^Скачать PDF$/, ".payment"],
      [/^Скачать счёт \(PDF\)$/, ".document"],
    ] as const) {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response("<html/>", { status: 200 }),
      );
      fireEvent.click(screen.getByRole("button", { name }));
      await waitFor(() => {
        const alert = screen.getByRole("alert");
        expect(alert.textContent).toContain("Не удалось скачать PDF");
        expect(alert.closest(area)).not.toBeNull();
      });
    }
  });
});
