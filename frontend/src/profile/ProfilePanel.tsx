// FD-36: Profile panel: Google email, name, passphrase, theme switch, settings, close app and sign out.
import { useState } from "react";
import { CloseIcon, GearIcon, UserIcon } from "../icons";
import { hint } from "../ui/hint";
import type { Profile } from "../settings/profile";
import type { Theme } from "../settings/theme";
import { isNativeApp } from "../native/camera";

interface Props {
  profile: Profile;
  passphrase: string | null;
  connected: boolean;
  theme: Theme;
  busy: boolean;
  onTheme: (theme: Theme) => void;
  onSaveProfile: (profile: Profile) => void;
  onSavePassphrase: (value: string) => void;
  onSignIn: () => void;
  onRefresh: () => void;
  onForgetPassphrase: () => void;
  onExitApp: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function ProfilePanel(props: Props) {
  const { profile, passphrase, connected, theme, busy } = props;
  const [email, setEmail] = useState(profile.email);
  const [name, setName] = useState(profile.name);
  const [pass, setPass] = useState(passphrase ?? "");
  const [show, setShow] = useState(false);
  const [settings, setSettings] = useState(false);
  const dark = theme === "dark";
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="نمایه">
      <div className="sheet profile" dir="rtl">
        <div className="sheet-head">
          <h3><UserIcon /> نمایه</h3>
          <button className="icon-btn" type="button" aria-label="بستن" {...hint("بستن نمایه")} onClick={props.onClose}><CloseIcon /></button>
        </div>

        <div className="field">
          <label htmlFor="profile-email">ایمیل Google</label>
          <input id="profile-email" className="input" type="email" dir="ltr" autoComplete="off" value={email} onChange={event => setEmail(event.target.value)} />
          <label htmlFor="profile-name">نام نمایشی</label>
          <input id="profile-name" className="input" autoComplete="off" value={name} onChange={event => setName(event.target.value)} />
          <button className="btn-ghost" type="button" {...hint("ذخیرهٔ ایمیل و نام روی همین گوشی")} onClick={() => props.onSaveProfile({ email, name })}>ذخیرهٔ ایمیل و نام</button>
        </div>

        <div className="field">
          <label htmlFor="profile-pass">عبارت عبور</label>
          <input id="profile-pass" className="input" dir="ltr" type={show ? "text" : "password"} autoComplete="off" value={pass} onChange={event => setPass(event.target.value)} />
          <small>{passphrase ? (isNativeApp() ? "روی همین گوشی رمزگذاری شده است." : "تا پایان نشست مرورگر نگهداری می‌شود.") : "عبارت عبور را وارد کن. اگر آن را گم کنی، سندهای رمزشده قابل خواندن نیستند."}</small>
          <div className="actions">
            <button className="btn-ghost" type="button" aria-pressed={show} {...hint(show ? "پنهان کردن عبارت عبور" : "نمایش عبارت عبور")} onClick={() => setShow(!show)}>{show ? "پنهان کردن" : "نمایش"}</button>
            <button className="btn-primary" type="button" {...hint("ذخیرهٔ عبارت عبور و رمزگذاری دوبارهٔ صف ارسال")} disabled={busy || !pass.trim() || pass === passphrase} onClick={() => props.onSavePassphrase(pass)}>{passphrase ? "تغییر عبارت عبور" : "ذخیرهٔ عبارت عبور"}</button>
          </div>
        </div>

        <div className="field theme-row">
          <span id="theme-label">پوسته: {dark ? "تیره" : "روشن"}</span>
          <button className={`switch${dark ? " on" : ""}`} type="button" role="switch" aria-checked={dark} aria-labelledby="theme-label" {...hint("جابه‌جایی بین پوستهٔ روشن (راست) و تیره (چپ)")} onClick={() => props.onTheme(dark ? "light" : "dark")}><i /></button>
        </div>

        <button className="btn-ghost" type="button" aria-expanded={settings} {...hint("باز یا بسته کردن تنظیمات")} onClick={() => setSettings(!settings)}><GearIcon /> تنظیمات</button>
        {settings && (
          <section className="glass settings-card">
            <strong>حساب Google</strong>
            <p>{connected ? "به Google Drive وصل است." : "هنوز وصل نیست. برای ارسال و خواندن سندها لازم است."}</p>
            <div className="actions">
              {!connected && <button className="btn-primary" type="button" {...hint("ورود با حساب Google برای اتصال به Drive")} onClick={props.onSignIn}>ورود با Google</button>}
              {connected && passphrase && <button className="btn-ghost" type="button" {...hint("دریافت دوبارهٔ فهرست سندها از Drive")} onClick={props.onRefresh}>به‌روزرسانی فهرست</button>}
              {passphrase && <button className="btn-ghost" type="button" {...hint("پاک کردن عبارت عبور از این گوشی")} onClick={props.onForgetPassphrase}>حذف عبارت عبور از این گوشی</button>}
            </div>
          </section>
        )}

        <div className="actions">
          <button className="btn-ghost" type="button" {...hint("بستن برنامه؛ دفعهٔ بعد همچنان وارد حساب هستی")} onClick={props.onExitApp}>بستن برنامه</button>
          <button className="btn-danger" type="button" {...hint("خروج از Google و فراموش کردن عبارت عبور؛ دفعهٔ بعد باید دوباره وارد شوی")} onClick={props.onSignOut}>خروج از حساب</button>
        </div>
      </div>
    </div>
  );
}
