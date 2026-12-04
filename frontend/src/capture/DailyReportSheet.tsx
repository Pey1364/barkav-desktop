import { useState } from "react";
import { CONSTRUCTION_PHASES, WEATHER_OPTIONS } from "../data/taxonomy";
import { CloseIcon } from "../icons";
import { formatJalali, todayJalali } from "../lib/jalali";
import { persianLongDate } from "../lib/persianDate";
import { JalaliDatePicker } from "../ui/JalaliDatePicker";

export interface DailyReport {
  id: string;
  reportDate: string;
  phase: string;
  weather: string;
  temperature: string;
  body: string;
}

interface Props {
  busy: boolean;
  onClose: () => void;
  onSave: (report: DailyReport) => void;
}

export function DailyReportSheet({ busy, onClose, onSave }: Props) {
  const [reportDate, setReportDate] = useState(formatJalali(todayJalali()));
  const [phase, setPhase] = useState("");
  const [weather, setWeather] = useState("");
  const [temperature, setTemperature] = useState("");
  const [body, setBody] = useState("");

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="گزارش روزانه">
      <div className="sheet">
        <div className="sheet-head">
          <h3>گزارش روزانه</h3>
          <button className="icon-btn" type="button" aria-label="بستن" title="بستن گزارش روزانه" aria-description="بستن گزارش روزانه" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <p className="step-label">{persianLongDate()}</p>

        <div className="field">
          <label htmlFor="report-date">تاریخ شمسی</label>
          <JalaliDatePicker id="report-date" value={reportDate} onChange={setReportDate} />
          <small>پیش‌فرض: تاریخ امروز.</small>
        </div>

        <div className="field">
          <label htmlFor="report-phase">فاز ساخت</label>
          <select id="report-phase" className="select" value={phase} onChange={(event) => setPhase(event.target.value)}>
            <option value="">انتخاب کنید</option>
            {CONSTRUCTION_PHASES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <small>فاز مربوط به فعالیت امروز را انتخاب کنید.</small>
        </div>

        <div className="field">
          <span>آب‌وهوا</span>
          <div className="chips" role="radiogroup" aria-label="آب‌وهوا">
            {WEATHER_OPTIONS.map((item) => (
              <button
                key={item}
                type="button"
                role="radio"
                title={`انتخاب آب‌وهوای ${item}`}
                aria-description={`انتخاب آب‌وهوای ${item}`}
                aria-checked={weather === item}
                className={`chip${weather === item ? " on" : ""}`}
                onClick={() => setWeather(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <small>وضعیت آب‌وهوای امروز را انتخاب کنید.</small>
        </div>

        <div className="field">
          <label htmlFor="report-temp">دما (درجه‌ی سانتی‌گراد)</label>
          <input id="report-temp" className="input" inputMode="numeric" value={temperature} onChange={(event) => setTemperature(event.target.value)} placeholder="اختیاری" />
        </div>

        <div className="field">
          <label htmlFor="report-body">شرح گزارش روزانه</label>
          <textarea id="report-body" className="textarea" value={body} onChange={(event) => setBody(event.target.value)} />
        </div>

        <div className="actions">
          <button
            className="btn-primary"
            type="button"
            title="ارسال گزارش روزانه برای بررسی"
            aria-description="ارسال گزارش روزانه برای بررسی"
            disabled={!body.trim() || busy}
            onClick={() =>
              onSave({
                id: `report-${Date.now()}`,
                reportDate: reportDate.trim(),
                phase,
                weather,
                temperature: temperature.trim(),
                body: body.trim(),
              })
            }
          >
            {busy ? "در حال ارسال…" : "ثبت گزارش"}
          </button>
          <small>برای ثبت، شرح گزارش را وارد کنید.</small>
        </div>
      </div>
    </div>
  );
}
