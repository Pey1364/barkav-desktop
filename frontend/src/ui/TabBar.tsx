// FD-36: Bottom tab bar with exactly three tabs. DOM order is the RTL order: first = right.
import type { ReactElement } from "react";
import { CheckListIcon, HomeIcon, ListIcon } from "../icons";
import { hint } from "./hint";

export type Tab = "home" | "data" | "registered";
export const TABS: { id: Tab; label: string; hint: string; icon: () => ReactElement }[] = [
  { id: "data", label: "ثبت دیتا", hint: "فهرست تراکنش‌های در دست بررسی مثل جدول ثبت دیتای دسکتاپ", icon: ListIcon },
  { id: "home", label: "خانه", hint: "صفحهٔ اصلی: ثبت سند جدید و فهرست سندها", icon: HomeIcon },
  { id: "registered", label: "ثبت شده", hint: "تراکنش‌های تأییدشده، ردشده و پنهان‌شده", icon: CheckListIcon },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="tabs" aria-label="بخش‌های برنامه">
      <div className="glass tabs-inner">
        {TABS.map(({ id, label, hint: text, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} {...hint(text)} className={tab === id ? "on" : ""} onClick={() => onChange(id)}>
            <Icon />{label}
          </button>
        ))}
      </div>
    </nav>
  );
}
