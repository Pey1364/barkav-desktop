import { useState } from "react";
import { labelOf, type FieldItem } from "../data/sample";
import { toFa } from "../lib/digits";
import { formatAmount } from "../lib/format";
import { timeOf } from "../lib/persianDate";

type Filter = "all" | "pending" | "review" | "decided";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "همه" },
  { value: "pending", label: "پندینگ" },
  { value: "review", label: "در دست بررسی" },
  { value: "decided", label: "تصمیم گرفته شد" },
];

interface Props {
  items: FieldItem[];
  busy: boolean;
  onEdit: (item: FieldItem) => void;
  onDelete: (item: FieldItem) => void;
  onWizard: (item: FieldItem) => void;
}

/** The registered documents, filtered by where they are. Each item can be edited, deleted or decided. */
export function DocumentsList({ items, busy, onEdit, onDelete, onWizard }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const matches = (item: FieldItem, value: Filter) => value === "all" || item.status === value;
  const shown = items.filter((item) => matches(item, filter));

  return (
    <section className="doc-list">
      <div className="chips" role="radiogroup" aria-label="فیلتر سندها">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            title={`نمایش سندهای ${option.label}`} aria-description={`نمایش سندهای ${option.label}`}
            aria-checked={filter === option.value}
            className={`chip${filter === option.value ? " on" : ""}`}
            onClick={() => setFilter(option.value)}
          >
            {option.label} {toFa(items.filter((item) => matches(item, option.value)).length)}
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className="empty">سندی در این بخش نیست.</p>}

      <ul className="list">
        {shown.map((item) => (
          <li className="glass item doc-item" key={item.id}>
            <div className="item-body">
              <strong>{item.caption || "بدون شرح"}</strong>
              <small>
                {toFa(timeOf(item.receivedAt))} · {labelOf(item)} · {toFa(item.photos)} عکس
              </small>
              {item.queueStatus && <small>{item.queueStatus === "waiting" ? "در صف ارسال" : "ارسال نشد، دوباره تلاش می‌شود"}</small>}
              {item.review && (
                <small>
                  {item.review.title}
                  {item.review.method ? ` · ${item.review.method}` : ""}
                  {item.review.phase ? ` · ${item.review.phase}` : ""}
                  {item.review.amount ? ` · ${formatAmount(item.review.amount)} ریال` : ""}
                  {item.review.kind ? ` · ${item.review.kind === "financial" ? "سند مالی" : "سند غیرمالی"}` : ""}
                </small>
              )}
                <div className="actions doc-actions">
                  {item.status === "review" && (
                    <button className="btn-primary" type="button" title="باز کردن ویزارد ثبت و تصمیم" aria-description="باز کردن ویزارد ثبت و تصمیم" disabled={busy} onClick={() => onWizard(item)}>
                      ویزارد ثبت
                    </button>
                  )}
                  <button className="btn-ghost" type="button" title="ویرایش یا تکمیل این سند" aria-description="ویرایش یا تکمیل این سند" disabled={busy} onClick={() => onEdit(item)}>
                    {item.status === "pending" ? "تکمیل" : "ویرایش"}
                  </button>
                  <button className="btn-ghost danger" type="button" title="حذف این سند" aria-description="حذف این سند" disabled={busy} onClick={() => onDelete(item)}>
                    حذف
                  </button>
                </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
