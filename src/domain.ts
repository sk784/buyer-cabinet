export interface Item {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: "matched" | "pending";
}
export interface Order {
  number: string;
  paymentStatus: "unpaid";
  processedCount: number;
  totalCount: number;
  currency: "RUB";
  totalKopecks: number;
  payer: {
    name: string;
    inn: string;
    kpp: string;
    address: string;
    email: string;
    isFictional: boolean;
    note: string;
  };
  invoice: {
    number: string;
    filename: string;
    url: string;
    isTraining: boolean;
    note: string;
  };
  items: Item[];
  processingNote: string;
}
export const money = (kopecks: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: kopecks % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(kopecks / 100);
export function summarize(items: Item[]) {
  return items.reduce(
    (a, i) => ({
      matched: a.matched + Number(i.status === "matched"),
      total: a.total + (i.lineTotalKopecks ?? 0),
      pending: a.pending + Number(i.status === "pending"),
    }),
    { matched: 0, total: 0, pending: 0 },
  );
}
const str = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;
const int = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export function validateOrder(raw: unknown): Order {
  const fail = () => {
    throw new Error("Некорректные данные заявки");
  };
  if (!obj(raw)) throw new Error("Некорректные данные заявки");
  if (
    !str(raw.number) ||
    raw.currency !== "RUB" ||
    raw.paymentStatus !== "unpaid" ||
    !int(raw.totalKopecks) ||
    !int(raw.processedCount) ||
    !int(raw.totalCount) ||
    !obj(raw.payer) ||
    !obj(raw.invoice) ||
    !Array.isArray(raw.items)
  )
    return fail();
  const p = raw.payer,
    inv = raw.invoice;
  if (
    !["name", "inn", "kpp", "address", "email", "note"].every((k) =>
      str(p[k]),
    ) ||
    p.isFictional !== true ||
    !["number", "filename", "url", "note"].every((k) => str(inv[k])) ||
    inv.isTraining !== true ||
    inv.filename !== "invoice-demo.pdf" ||
    inv.url !== "/materials/invoice-demo.pdf"
  )
    return fail();
  const ids = new Set<number>();
  for (const i of raw.items) {
    if (
      !obj(i) ||
      !int(i.id) ||
      ids.has(i.id) ||
      !str(i.clientName) ||
      !str(i.unit) ||
      !int(i.quantity) ||
      i.quantity === 0
    )
      return fail();
    ids.add(i.id);
    if (i.status === "matched") {
      if (
        !str(i.supplierName) ||
        !str(i.supplierSku) ||
        !int(i.unitPriceKopecks) ||
        !int(i.lineTotalKopecks) ||
        i.quantity * i.unitPriceKopecks !== i.lineTotalKopecks ||
        !(i.shippingEta === null || str(i.shippingEta))
      )
        return fail();
    } else if (i.status === "pending") {
      if (
        ![
          i.supplierName,
          i.supplierSku,
          i.unitPriceKopecks,
          i.lineTotalKopecks,
          i.shippingEta,
        ].every((v) => v === null)
      )
        return fail();
    } else return fail();
  }
  const result = raw as unknown as Order,
    totals = summarize(result.items);
  if (
    result.items.length !== result.totalCount ||
    totals.matched !== result.processedCount ||
    totals.total !== result.totalKopecks ||
    !Number.isSafeInteger(totals.total)
  )
    return fail();
  return result;
}
export const stages = [
  "Заявка получена",
  "Подбор товаров",
  "Предложение готово",
  "Подготовка к отгрузке",
  "Часть отгружена",
] as const;
export type Stage = 0 | 1 | 2 | 3 | 4;
export const defaultStage: Stage = 1;
export const stageInfo = [
  {
    heading: "Заявка зарегистрирована",
    detail: "Специалисты проверят заявку и начнут подбор товаров.",
    action: "От вас пока ничего не требуется.",
    payment: "Счёт не сформирован",
    paid: false,
    invoice: false,
  },
  {
    heading: "Подбираем товары для вас",
    detail:
      "Уже есть предложения по части заявки. Продолжаем подбор оставшихся позиций.",
    action:
      "Дождитесь завершения подбора. Учебный счёт на подобранные позиции доступен уже сейчас.",
    payment: "Не оплачено",
    paid: false,
    invoice: true,
  },
  {
    heading: "Предложение по подобранным товарам готово",
    detail:
      "В этом сценарии покупателю предложено согласовать только 9 подобранных позиций. Оставшаяся позиция не включена в предложение.",
    action:
      "Ознакомьтесь с составом и учебным счётом. Реальная оплата не требуется.",
    payment: "Не оплачено",
    paid: false,
    invoice: true,
  },
  {
    heading: "Готовим согласованные товары к отгрузке",
    detail:
      "В демонстрационном сценарии 9 позиций согласованы и условно оплачены. Десятая остаётся вне поставки.",
    action: "Ожидайте отгрузки согласованной части заявки.",
    payment: "Условно оплачено",
    paid: true,
    invoice: true,
  },
  {
    heading: "Согласованные товары отгружены",
    detail:
      "В демонстрационном сценарии отгружены 9 согласованных позиций. Десятая остаётся вне поставки и требует отдельного согласования.",
    action: "По согласованной части дополнительных действий не требуется.",
    payment: "Условно оплачено",
    paid: true,
    invoice: true,
  },
] as const;
export function itemsForStage(items: Item[], stage: Stage): Item[] {
  return stage === 0
    ? items.map((i) => ({
        ...i,
        supplierName: null,
        supplierSku: null,
        unitPriceKopecks: null,
        lineTotalKopecks: null,
        shippingEta: null,
        status: "pending",
      }))
    : items;
}
export function materialUrl(filename: "order.json" | "invoice-demo.pdf") {
  return new URL(
    import.meta.env.BASE_URL + "materials/" + filename,
    document.baseURI,
  ).href;
}
