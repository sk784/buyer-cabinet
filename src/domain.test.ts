import { describe, expect, it } from "vitest";
import raw from "../public/materials/order.json";
import {
  defaultStage,
  itemsForStage,
  money,
  stageInfo,
  summarize,
  validateOrder,
} from "./domain";
const order = validateOrder(raw);
describe("Домен заявки", () => {
  it("сохраняет исходные данные и сумму", () => {
    expect(order.number).toBe("853933");
    expect(summarize(order.items)).toEqual({
      matched: 9,
      total: 13178600,
      pending: 1,
    });
  });
  it("проверяет цену каждой строки", () => {
    for (const item of order.items)
      if (item.status === "matched")
        expect(item.lineTotalKopecks).toBe(
          item.quantity * item.unitPriceKopecks!,
        );
  });
  it("не заменяет отсутствующие значения нулями", () => {
    expect(order.items[9]).toMatchObject({
      status: "pending",
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      supplierName: null,
      shippingEta: null,
    });
  });
  it("отклоняет ошибочную сумму", () => {
    expect(() => validateOrder({ ...raw, totalKopecks: 0 })).toThrow();
  });
  it("отклоняет неверную цену", () => {
    const data = structuredClone(raw);
    data.items[0].lineTotalKopecks = 1;
    expect(() => validateOrder(data)).toThrow();
  });
  it("отклоняет дубли ID", () => {
    const data = structuredClone(raw);
    data.items[1].id = 1;
    expect(() => validateOrder(data)).toThrow();
  });
  it("отклоняет нулевую цену необработанной позиции", () => {
    const data = structuredClone(raw);
    data.items[9].unitPriceKopecks = 0;
    expect(() => validateOrder(data)).toThrow();
  });
  it("отклоняет недопустимый URL счёта", () => {
    expect(() =>
      validateOrder({
        ...raw,
        invoice: { ...raw.invoice, url: "https://example.org" },
      }),
    ).toThrow();
  });
  it("сохраняет полную точность копеек", () => {
    expect(money(123456).replace(/\s/g, " ")).toBe("1 234,56 ₽");
  });
  it("исходный сценарий сохраняет исходный счёт и статус оплаты", () => {
    expect(defaultStage).toBe(1);
    expect(stageInfo[defaultStage]).toMatchObject({
      invoice: true,
      paid: false,
      payment: "Не оплачено",
    });
    expect(itemsForStage(order.items, defaultStage)).toEqual(order.items);
  });
  it("ранний сценарий скрывает все предложения, не мутируя заявку", () => {
    expect(summarize(itemsForStage(order.items, 0))).toEqual({
      matched: 0,
      total: 0,
      pending: 10,
    });
    expect(order.items[0].supplierName).not.toBeNull();
    expect(stageInfo[0].invoice).toBe(false);
  });
  it("условная оплата не меняет исходный платёж или стоимость", () => {
    expect(stageInfo[3].paid).toBe(true);
    expect(stageInfo[4].paid).toBe(true);
    expect(order.paymentStatus).toBe("unpaid");
    expect(summarize(itemsForStage(order.items, 4)).total).toBe(13178600);
  });
});
