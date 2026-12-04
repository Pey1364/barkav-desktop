# فهرست ماژول‌ها (BARKAV Field)

FD-26: `frontend/tests/documents-list.test.tsx`، آزمون دکمهٔ ویزارد فهرست سندها و انتخاب سند برای FD-07.

FD-07: سند در دست بررسی از فهرست سندها با ویزارد مشترک FD-07s باز می‌شود؛ ویرایش پیش از تصمیم از مسیر پاکت‌های موجود ارسال می‌شود.

FD-25: `frontend/tests/review-screen.test.tsx`، آزمون تعامل فهرست پروژه، ارسال تصمیم و خطاهای اتصال برای FD-24.

FD-23: `frontend/src/sync/review.ts`، دریافت فهرست و ارسال تصمیم رمزگذاری‌شده؛ آزمون `review.test.ts`.
FD-24: `frontend/src/review/ReviewScreen.tsx`، رابط بازبینی پروژه و ویرایش تصمیم.

FD-24 و FD-07s: مبلغ اختیاری مورد بازبینی را در فرم و تصمیم نگه می‌دارند؛ دریافت آن در دسکتاپ هنوز تأیید نشده است.

FD-07 و FD-07s: نمایش فیلدهای پرشده در خلاصهٔ تصمیم و راهنمای فشردن طولانی دکمه‌ها؛ پوشش گزینه‌های انتخابگر و آزمون دستگاه هنوز باقی است.

FD-07s: فیلدهای بازبینی سه شاخهٔ هزینهٔ نقدی، حقوق مدیر پروژه و خرید زمین به صورت افزایشی نگهداری می‌شوند؛ همسانی کامل ویزارد تأیید نشده است.

FD-07s: انتخاب دوبارهٔ عنوان تراکنش، زیرنوع فعلی را نگه می‌دارد و تغییر عنوان آن را پاک می‌کند.

شناسه‌ها ثابت‌اند. اگر ماژولی حذف شود، شناسه‌اش کنار گذاشته می‌شود و دوباره استفاده نمی‌شود.

| شناسه | لایه | فایل | کار | وابستگی | تست | وضعیت |
|---|---|---|---|---|---|---|
| FD-01 | رمزنگاری | `backend/barkav_field/envelope.py` | رمزنگاری و بازکردن پاکت AES-GCM با کلید scrypt | cryptography | `test_envelope.py` | انجام شده |
| FD-02 | ذخیره‌سازی | `backend/barkav_field/store.py` | دیتابیس SQLite، تصاویر، ورودی‌های دیده‌شده | — | `test_store.py` | انجام شده |
| FD-03 | انتقال (HTTP) | `backend/barkav_field/api.py` | API محلی: سلامت، فهرست رسیدها | FD-02 | `test_api.py` | انجام شده |
| FD-04 | انتقال (HTTP) | `backend/barkav_field/api.py` | API محلی: گزارش‌های روزانه | FD-02 | `test_api.py` | انجام شده |
| FD-05 | کاربرد | `backend/barkav_field/intake.py` | خواندن ورودی‌های جدید از یک `RemoteInbox`، بازکردن، ذخیره، ایدمپوتنسی | FD-01، FD-02، پورت | `test_intake.py`، `test_drive.py` | انجام شده |
| FD-06 | آداپتور | `backend/barkav_field/drive.py` | پیاده‌سازی `RemoteInbox` روی Google Drive، پیدا کردن یا ساختن پوشه‌ی ورودی، آپلود یک فایل رمزشده و انتقال آن به سطل زباله (برای آزمایش) | httpx، FD-05 | `test_drive.py` (با Drive ساختگی) | انجام شده؛ رفت‌وبرگشت دسکتاپ با Drive واقعی انجام شد؛ دیده‌شدن فایل گوشی روی دسکتاپ مانده |
| FD-06a | ورود Google | `backend/barkav_field/oauth.py` | ورود دسکتاپ با PKCE و مسیر محلی، ذخیره‌ی refresh token در فایل جدا | httpx | `test_drive.py` | انجام شده؛ ورود واقعی مانده |
| FD-07 | رابط کاربری | `frontend/` | PWA گوشی: صفحه‌ی اصلی، ثبت سند، گزارش روزانه، تکمیل ثبت سریع، تأیید یا رد از گوشی، ارسال و خواندن از Drive با رمزنگاری در مرورگر (`src/crypto`، `src/drive`، `src/sync`) | React، Vite، Vazirmatn، @noble/hashes | `npm test` (۲۷ تست)، `npm run build` | ارسال، خواندن، فهرست سندها با فیلتر، پنجره‌ی تأیید پس از ثبت، تقویم شمسی راست‌چین، و جداکننده‌ی سه‌رقمی ساخته شد و با Drive ساختگی تست شد؛ ورود واقعی Google و تست روی گوشی مانده. آدرس GitHub Pages فعال است. صفحه‌ی دسکتاپ محلی (`desktop.html`، ADR-0009) ساخته شد |
| FD-08 | اتصال | (در ۱۹.۱.۱، بعداً) | خواندن FD-02 توسط برنامه‌ی ۱۹.۱.۱ هنگام باز شدن، با تأیید | FD-02 | — | برنامه‌ریزی شده؛ ۱۹.۱.۱ فعلاً تغییر نمی‌کند |
| FD-09 | فرمان | `backend/barkav_field/pull.py` | `signin` برای ورود یک‌باره، `set-passphrase` برای ذخیره‌ی عبارت عبور روی این رایانه، و `pull` برای خواندن ورودی‌های جدید | FD-05، FD-06، FD-06a، FD-11 | `test_drive.py`، `test_passphrase.py` | انجام شده |
| FD-11 | نگهداری عبارت عبور | `backend/barkav_field/passphrase.py` | ذخیره و خواندن عبارت عبور در مخزن رمز ویندوز (سرویس `BARKAV Field`)؛ بدون فایل و بدون Git | keyring | `test_passphrase.py` (با مخزن ساختگی) | انجام شده؛ ذخیره‌ی واقعی روی رایانه با کاربر |
| FD-12 | صف بازبینی (با انتشار نتیجه‌ی دسکتاپ به گوشی از طریق `outbox.py`) | `store.py` (بخش صف)، `intake.py` (پاکت `review_decision`)، `api.py` (مسیرهای `review-items`) | صف «در دست بررسی»: دسته‌بندی (عنوان، نوع تراکنش، نوع سند)، تأیید یا رد، تصمیم اول برنده؛ بدون ردیف مالی | FD-02، FD-05 | `test_review.py` | انجام شده (بک‌اند)؛ تصمیم از گوشی و نمایش آن در گوشی در FD-07 |
| FD-13 | ثبت سند | `backend/barkav_field/store.py` (documents)، `intake.py` (kind document)، `frontend/src/capture/` (فقط گزارش روزانه؛ ثبت و ویرایش تراکنش در FD-07s) | سند با چند عکس و شرح، دو حالت ثبت (سریع، با جزئیات)، مراحل ویزارد، گزارش روزانه با فاز و آب‌وهوا | FD-12، FD-07 | `test_documents.py`؛ رابط: ساخت و ساز | بک‌اند انجام شد؛ رابط نمایشی ساخته شد؛ فهرست عنوان‌ها از ۱۹.۱.۱ هنوز کپی نشده |
| FD-14 | حساب کاربری | `frontend/src/settings/` | عبارت عبور در نشست مرورگر یا مخزن رمزگذاری‌شدهٔ اندروید و مهاجرت مقدار قدیمی | FD-07، FD-11، FD-14a | `passphrase.test.ts` | آزمون دستگاه مانده |
| FD-10 | ابزار توسعه | `backend/tools/send_test_entry.py` | آزمایش رفت‌وبرگشت با Drive واقعی: یک ورودی آزمایشی رمزشده می‌سازد، آپلود می‌کند، با همان مسیر `pull` در دیتابیس موقت می‌خواند و فایل را به سطل زباله می‌برد. دیتابیس واقعی و عبارت عبور واقعی استفاده نمی‌شوند | FD-01، FD-05، FD-06 | دستی؛ انجام شده | انجام شده |

## قاعده‌ی شماره‌گذاری

- شناسه‌ی جدید = پیشوند `FD-` و شماره‌ی بعدی (یا پسوند حرفی برای بخشی از یک ماژول، مثل `FD-06a`).
- شناسه در سرآیند فایل و در پیام کامیت می‌آید.
- هر تغییر این فهرست و `ARCHITECTURE.md` را به‌روز می‌کند.

| FD-07s | دریافت اشتراک و ویزارد تراکنش (ثبت جدید و ویرایش؛ `CaptureFlow` حذف شد) | `frontend/src/share/ShareConfirm.tsx`، `frontend/src/share/useShare.ts`، `frontend/android/app/src/main/java/ir/barkav/field/SharePlugin.java`، `frontend/tests/share-confirm.test.tsx` | دریافت و تأیید اشتراک | FD-07 | `share-draft.test.ts`، `share-confirm.test.tsx` | متصل به F1؛ آزمون دستگاه باقی است |
| FD-07p | پروژه | `frontend/src/projects/ProjectPicker.tsx`، `frontend/src/projects/projects.ts` | انتخاب پروژه، کد هشت‌رقمی، افزودن و حذف محلی و ادغام با Drive | FD-07 | `projects.test.ts`، `share-confirm.test.tsx` | آزمون دستگاه و Drive واقعی باقی است |
| FD-19 | تصمیم | `docs/decisions/ADR-0011-share-project.md` | تصمیم دریافت و انتخاب پروژه | FD-07 | — | پذیرفته‌شده |
| FD-15 | انتشار پروژه | `backend/barkav_field/projects.py` | انتشار فهرست پروژه‌های رمزشده | FD-01 | `test_projects.py` | انجام شده |
| FD-16 | قرارداد | `docs/contracts/FIELD_ENVELOPE_V2.md` | قرارداد سند و پروژه‌ها | FD-01 | — | انجام شده |
| FD-17 | انتقال | `frontend/src/transport/transport.ts` | رابط انتقال و آداپتور Drive | FD-07 | `frontend/tests/transport.test.ts` | آداپتور و آزمون ساخته شد |
| FD-18 | صف | `frontend/src/queue/outbox.ts` | صف پایدار پاکت‌های رمزشده | FD-17 | `frontend/tests/outbox.test.ts` | متصل به رابط F2؛ آزمون دستگاه مانده |
| FD-14a | نگهداری امن | `frontend/android/app/src/main/java/ir/barkav/field/PassphrasePlugin.java`، `frontend/tests/passphrase.test.ts` | رمزگذاری عبارت عبور با Android Keystore و مهاجرت | FD-14 | `passphrase.test.ts`؛ آزمون دستگاه مانده | ساخته شد |
| FD-20 | آزمون یکپارچه | `frontend/tests/share-outbox-integration.test.tsx` | تأیید مسیر اشتراک تا صف و رویداد وضعیت | FD-07s، FD-18 | `share-outbox-integration.test.tsx` | با وابستگی‌های ساختگی؛ آزمون دستگاه مانده |
| FD-21 | Android Google sign-in | `frontend/src/native/googleAuth.ts`, `frontend/android/app/src/main/java/ir/barkav/field/GoogleAuthPlugin.java`, `frontend/tests/googleAuth.test.ts`, `docs/decisions/ADR-0012-native-google-signin.md`, `docs/plans/ANDROID_GOOGLE_SIGNIN_SETUP.md` | Native sign-in and Drive authorization | Credential Manager, AuthorizationClient | googleAuth.test.ts | Device verification pending |

FD-07p: published phases may omit subphases; the phone treats the missing list as empty without inventing entries. FD-07s: the phone share and manual flow uses a transaction wizard and writes additive entry fields; project review reads sealed lists and sends decisions; device verification remains pending.
| FD-22 | Contract | `docs/contracts/FIELD_REVIEW_V1.md` | Sealed review feed and decisions | FD-01, FD-07, FD-23, FD-24 | `review.test.ts`, `review-screen.test.tsx` | Phone implemented; desktop publisher and consumer and device verification pending |

FD-07s: Published or canonical 32 phase choices; the fallback subphase catalog remains incomplete.

FD-24 and FD-07s preserve the pending date in the editable decision; desktop consumption remains unverified.

FD-07s, FD-23, FD-24: preserve additive wizard answers for selected note and outflow review branches. Other desktop branches and desktop consumption remain unverified.

FD-07s: review additionally preserves loan field answers; desktop loan calculations, validation and step parity remain incomplete.

FD-07s: رد مورد بازبینی با متن رسید خالی مجاز است؛ تأیید همچنان متن می‌خواهد. دکمه‌های پیمایش اصلی FD-07 توضیح دسترس‌پذیر دارند.

FD-07 و FD-07s: اطلاعات تراکنش و پروژه در فهرست و ویرایش سند نگهداری می‌شوند؛ آزمون در `sync.test.ts`.



FD-07s: Review captures additional cheque and income branch answers; desktop step order, calculations and dependent choices remain incomplete.
FD-07: Long-press hints also cover radio and checkbox roles; native select options and device verification remain incomplete.
