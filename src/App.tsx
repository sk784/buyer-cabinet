import { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  FileText,
  Info,
  Layers3,
  PackageCheck,
  RefreshCw,
  SlidersHorizontal,
  Timer,
  Truck,
} from "lucide-react";
import {
  defaultStage,
  itemsForStage,
  materialUrl,
  money,
  stageInfo,
  stages,
  summarize,
  validateOrder,
  type Item,
  type Order,
  type Stage,
} from "./domain";

type Filter = "all" | "matched" | "pending";
const icons = [ClipboardList, Layers3, FileText, PackageCheck, Truck];
function Stepper({ stage }: { stage: Stage }) {
  return (
    <ol className="steps" aria-label="Этапы обработки заявки">
      {stages.map((name, i) => {
        const Icon = icons[i];
        return (
          <li
            key={name}
            className={i < stage ? "done" : i === stage ? "current" : "future"}
            aria-current={i === stage ? "step" : undefined}
          >
            <span className="step-icon">
              {i < stage ? <Check size={19} /> : <Icon size={19} />}
            </span>
            <span>
              <strong>{name}</strong>
              <small>
                {i < stage
                  ? "Пройден"
                  : i === stage
                    ? "Текущий этап"
                    : i === stage + 1
                      ? "Следующий этап"
                      : "Ожидается"}
              </small>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
function ItemTable({ items, stage }: { items: Item[]; stage: Stage }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Позиция / предложение поставщика</th>
            <th scope="col">Количество</th>
            <th scope="col">Цена за ед.</th>
            <th scope="col">Сумма</th>
            <th scope="col">Отгрузка</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr
              key={i.id}
              className={i.status === "pending" ? "pending-row" : ""}
            >
              <td data-label="Позиция">
                <div className="item-name">
                  <span className="item-id">
                    {String(i.id).padStart(2, "0")}
                  </span>
                  <div>
                    <span className="field-label">Ваш запрос</span>
                    <strong>{i.clientName}</strong>
                    <div className="supplier">
                      {i.status === "matched" ? (
                        <>
                          <ArrowRight size={15} />
                          <div>
                            <span className="field-label">
                              Предложение поставщика
                            </span>
                            <span>{i.supplierName}</span>
                            <small>Арт. {i.supplierSku}</small>
                          </div>
                        </>
                      ) : (
                        <span className="pending-label">
                          <Timer size={15} />
                          {stage >= 2
                            ? "Ожидает отдельного подбора"
                            : "Ожидает подбора"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </td>
              <td data-label="Количество" className="quantity">
                {i.quantity} {i.unit}
              </td>
              <td data-label="Цена за ед." className="numeric">
                {i.unitPriceKopecks === null ? (
                  <span className="muted">Уточняется</span>
                ) : (
                  money(i.unitPriceKopecks)
                )}
              </td>
              <td data-label="Сумма" className="numeric line-total">
                {i.lineTotalKopecks === null ? (
                  <span className="muted">—</span>
                ) : (
                  money(i.lineTotalKopecks)
                )}
              </td>
              <td data-label="Отгрузка" className="eta">
                {i.shippingEta ?? "Уточняется"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {items.length === 0 && (
        <p className="empty">Нет позиций с выбранным статусом.</p>
      )}
    </div>
  );
}
function Buyer({ order }: { order: Order }) {
  const [stage, setStage] = useState<Stage>(defaultStage);
  const [filter, setFilter] = useState<Filter>("all");
  const [downloadState, setDownloadState] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const [downloadSource, setDownloadSource] = useState<"payment" | "document">(
    "payment",
  );
  const info = stageInfo[stage],
    items = itemsForStage(order.items, stage),
    totals = summarize(items);
  const visible = items.filter((i) => filter === "all" || i.status === filter);
  const demo = stage !== defaultStage;
  async function downloadInvoice(source: "payment" | "document") {
    setDownloadSource(source);
    setDownloadState("loading");
    try {
      const response = await fetch(materialUrl("invoice-demo.pdf"));
      if (!response.ok) throw new Error("HTTP");
      const blob = await response.blob();
      if ((await blob.slice(0, 5).text()) !== "%PDF-") throw new Error("PDF");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = order.invoice.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloadState("idle");
    } catch {
      setDownloadState("error");
    }
  }
  return (
    <>
      <header className="topbar">
        <div className="top-inner">
          <div className="brand">
            <span className="brand-mark">
              <Layers3 size={24} />
            </span>
            <span>
              Кабинет покупателя<small>Торговые заявки</small>
            </span>
          </div>
          <div className="account">
            <Building2 size={19} />
            <span>{order.payer.name}</span>
          </div>
        </div>
      </header>
      <main className="container">
        <div className="demo-bar">
          <div>
            <SlidersHorizontal size={17} />
            <label htmlFor="scenario">Демо-сценарий</label>
            <span className="demo-hint">Только для проверки интерфейса</span>
          </div>
          <select
            id="scenario"
            value={stage}
            onChange={(e) => {
              setStage(Number(e.target.value) as Stage);
              setFilter("all");
            }}
          >
            {stages.map((s, i) => (
              <option value={i} key={s}>
                {s}
                {i === defaultStage ? " · исходная" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="page-title">
          <div>
            <p className="eyebrow">Заявка покупателя</p>
            <h1>Заявка №{order.number}</h1>
          </div>
          <span className="training">
            <Info size={15} /> Учебные данные
          </span>
        </div>
        {demo && (
          <div className="demo-notice" role="status">
            <Info size={17} /> Выбран условный сценарий. Исходные данные не
            изменены.{" "}
            <button
              onClick={() => {
                setStage(defaultStage);
                setFilter("all");
              }}
            >
              Вернуться к исходной заявке
            </button>
          </div>
        )}
        <section className="panel tracking" aria-labelledby="tracking-title">
          <div className="section-head">
            <h2 id="tracking-title">Обработка заявки</h2>
            <span className="badge active">
              <span className="dot" />
              {stages[stage]}
            </span>
          </div>
          <Stepper stage={stage} />
          <div className="current-summary">
            <div className="summary-icon">
              <Timer size={23} />
            </div>
            <div>
              <h3>{info.heading}</h3>
              <p>
                {stage === defaultStage
                  ? `Подобрано ${totals.matched} из ${items.length} позиций. Продолжаем поиск оставшегося товара.`
                  : info.detail}
              </p>
            </div>
          </div>
          <div className="next-action">
            <CheckCircle2 size={19} />
            <div>
              <strong>Что делать дальше</strong>
              <p>{info.action}</p>
            </div>
          </div>
        </section>
        <div className="overview">
          <section className="panel selection">
            <h2>Подбор товаров</h2>
            <div className="big-number">
              {totals.matched}
              <span> / {items.length}</span>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-label="Подобрано позиций"
              aria-valuemin={0}
              aria-valuemax={items.length || 1}
              aria-valuenow={totals.matched}
            >
              <span
                style={{
                  width: items.length
                    ? `${(totals.matched / items.length) * 100}%`
                    : "0%",
                }}
              />
            </div>
            <p className="muted">
              {totals.pending}{" "}
              {totals.pending === 1
                ? "позиция ожидает подбора"
                : "позиций без предложения"}
            </p>
          </section>
          <section className="panel cost">
            <h2>
              {stage >= 2
                ? "Стоимость подобранной части"
                : "Предварительная стоимость"}
            </h2>
            <div className="big-number">
              {totals.matched ? money(totals.total) : "Уточняется"}
            </div>
            <p className="muted">
              {totals.matched
                ? `Оценено ${totals.matched} из ${items.length} позиций`
                : "Цены появятся после подбора"}
            </p>
            {totals.pending > 0 && (
              <p className="cost-note">
                <CircleAlert size={16} /> Итог может измениться: неоценённые
                позиции не включены.
              </p>
            )}
          </section>
          <section className="panel payment">
            <h2>Оплата</h2>
            <span
              className={
                "badge " +
                (info.paid ? "success" : info.invoice ? "warning" : "neutral")
              }
            >
              <span className="dot" />
              {info.payment}
            </span>
            <p className="muted">
              {info.invoice
                ? "Счёт на 9 подобранных позиций"
                : "Счёт появится после подбора"}
            </p>
            <p className="payment-note">
              Учебный документ. Не для реальных платежей.
            </p>
            {info.invoice &&
              downloadState === "error" &&
              downloadSource === "payment" && (
                <p className="error" role="alert">
                  Не удалось скачать PDF. Повторите попытку.
                </p>
              )}
            {info.invoice && (
              <button
                className="primary compact"
                onClick={() => downloadInvoice("payment")}
                disabled={downloadState === "loading"}
              >
                <ArrowDownToLine size={16} />
                {downloadState === "loading" ? "Загрузка…" : "Скачать PDF"}
              </button>
            )}
          </section>
        </div>
        <section className="panel items-section" aria-labelledby="items-title">
          <div className="section-head items-head">
            <div>
              <h2 id="items-title">Товары в заявке</h2>
              <p className="muted">Исходные позиции и предложения поставщика</p>
            </div>
            <div className="filters" role="group" aria-label="Фильтр товаров">
              {(
                [
                  ["all", "Все", items.length],
                  ["matched", "Подобраны", totals.matched],
                  ["pending", "Ожидают", totals.pending],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  aria-pressed={filter === key}
                  className={filter === key ? "selected" : ""}
                  onClick={() => setFilter(key)}
                >
                  {label} <span>{count}</span>
                </button>
              ))}
            </div>
          </div>
          <ItemTable items={visible} stage={stage} />
          <div className="total-footer">
            <div>
              <strong>Итог по оценённым позициям</strong>
              <p>
                {totals.pending > 0
                  ? "Позиции без цены не входят в сумму."
                  : "Все позиции оценены."}
              </p>
            </div>
            <strong className="grand-total">
              {totals.matched ? money(totals.total) : "Уточняется"}
            </strong>
          </div>
        </section>
        <div className="details-grid">
          <section className="panel document" aria-labelledby="invoice-title">
            <h2 id="invoice-title">Счёт</h2>
            {info.invoice ? (
              <>
                <div className="document-file">
                  <div className="pdf-icon">
                    <FileText size={26} />
                    <small>PDF</small>
                  </div>
                  <div>
                    <strong>Счёт {order.invoice.number}</strong>
                    <p>PDF · 9 позиций · {money(order.totalKopecks)}</p>
                  </div>
                </div>
                <button
                  className="primary"
                  onClick={() => downloadInvoice("document")}
                  disabled={downloadState === "loading"}
                >
                  <ArrowDownToLine size={19} />
                  {downloadState === "loading"
                    ? "Загрузка…"
                    : "Скачать счёт (PDF)"}
                </button>
                {downloadState === "error" && downloadSource === "document" && (
                  <p className="error" role="alert">
                    Не удалось скачать PDF. Повторите попытку.
                  </p>
                )}
                <p className="muted">
                  Документ содержит только подобранные позиции. Не предназначен
                  для оплаты.
                  {info.paid &&
                    " PDF отражает исходный статус «не оплачено», а не условную оплату в демо."}
                </p>
              </>
            ) : (
              <p className="muted">
                Счёт ещё не сформирован. Он будет доступен после подбора
                товаров.
              </p>
            )}
          </section>
          <section className="panel requisites" aria-labelledby="payer-title">
            <h2 id="payer-title">Покупатель и плательщик</h2>
            <strong>{order.payer.name}</strong>
            <dl>
              <div>
                <dt>ИНН</dt>
                <dd>{order.payer.inn}</dd>
              </div>
              <div>
                <dt>КПП</dt>
                <dd>{order.payer.kpp}</dd>
              </div>
              <div>
                <dt>Адрес</dt>
                <dd>{order.payer.address}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{order.payer.email}</dd>
              </div>
            </dl>
            <p className="muted">{order.payer.note}</p>
          </section>
        </div>
        <footer>
          Кабинет покупателя · Учебный прототип · Данные вымышлены
        </footer>
      </main>
    </>
  );
}
export default function App() {
  const [order, setOrder] = useState<Order | null>(null),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    fetch(materialUrl("order.json"), { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error("HTTP");
        return r.json();
      })
      .then(validateOrder)
      .then((o) => {
        if (!controller.signal.aborted) setOrder(o);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  if (error)
    return (
      <main className="load-state" role="alert">
        <CircleAlert size={32} />
        <h1>Не удалось загрузить заявку</h1>
        <p>Проверьте соединение или попробуйте ещё раз.</p>
        <button className="primary" onClick={() => setAttempt((v) => v + 1)}>
          <RefreshCw size={18} /> Повторить
        </button>
      </main>
    );
  if (!order)
    return (
      <main className="load-state" role="status">
        <div className="spinner" />
        <h1>Загружаем заявку…</h1>
      </main>
    );
  return <Buyer order={order} />;
}
