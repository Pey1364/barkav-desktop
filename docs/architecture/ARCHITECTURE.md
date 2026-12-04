# نقشه‌ی معماری BARKAV Field

BARKAV Field پروژه‌ی جدا برای ثبت رسید و گزارش روزانه از گوشی است. داده‌ها از گوشی به یک پوشه‌ی ابری رمزشده می‌روند و برنامه‌ی دسکتاپ (وقتی باز شود) آن‌ها را می‌خواند و در دیتابیس خودش ذخیره می‌کند. دیتابیس ۱۹.۱.۱ در این پروژه نیست و هیچ تغییری در ۱۹.۱.۱ انجام نمی‌شود.

در فرم گزارش روزانه، راهنمای قابل مشاهده برای انتخاب فاز و آب‌وهوا و شرط ثبت شرح نمایش داده می‌شود؛ دکمه‌های آب‌وهوا توضیح دسترس‌پذیر نیز دارند.

فهرست کامل ماژول‌ها: [MODULE_REGISTRY.md](MODULE_REGISTRY.md). قرارداد فایل رمزشده: [FIELD_ENVELOPE_V1.md](../contracts/FIELD_ENVELOPE_V1.md). تصمیم‌ها: [پوشه‌ی decisions](../decisions/).

## جریان داده

```mermaid
flowchart LR
  subgraph Phone["گوشی (PWA، مرحله‌ی بعد)"]
    P["FD-07 صفحه‌ی ثبت رسید و گزارش"]
  end
  subgraph Cloud["Google Drive (پوشه‌ی خصوصی)"]
    D[("فایل‌های رمزشده، یک فایل برای هر ورودی")]
  end
  subgraph Desktop["برنامه‌ی دسکتاپ"]
    A["FD-06 آداپتور Drive"] --> R["FD-05 خواننده‌ی ورودی"]
    R -->|"باز کردن رمز با عبارت عبور"| E["FD-01 پاکت رمزنگاری"]
    R --> S[("FD-02 دیتابیس محلی")]
    API["FD-03/04 API محلی"] --> S
    UI["FD-07 وب دسکتاپ"] --> API
  end
  P -->|"رمزنگاری روی گوشی"| D
  D --> A
```

## لایه‌ها

| لایه | ماژول‌ها | قاعده‌ی وابستگی |
|---|---|---|
| رمزنگاری | FD-01 | فقط کتابخانه‌ی `cryptography`؛ بدون شبکه و دیتابیس |
| ذخیره‌سازی | FD-02 | فقط SQLite و پوشه‌ی تصاویر؛ بدون Drive و بدون API |
| کاربرد | FD-05 | فقط پورت `RemoteInbox`، FD-01 و FD-02 |
| پورت | FD-05 (`RemoteInbox`) | بدون وابستگی؛ توصیف رفتار |
| آداپتور | FD-06 | وابسته به Google Drive؛ تنها ماژول که شبکه‌ی Google را می‌شناسد |
| انتقال (HTTP) | FD-03، FD-04 | فقط FD-02 |
| رابط کاربری | FD-07 | فقط API محلی و (برای گوشی) PWA |

تست‌ها قواعد را بررسی می‌کنند: ماژول‌های هسته به Drive یا Google وابسته نیستند، و FD-05 فقط پورت را می‌شناسد.

## قواعد

1. هیچ داده‌ی مالی در این پروژه ساخته نمی‌شود. رسید و گزارش فقط ورودی‌اند تا وقتی برنامه‌ی ۱۹.۱.۱ (در مرحله‌ی بعد و با تأیید) آن‌ها را بخواند.
2. همه‌ی داده‌ای که از گوشی به Drive می‌رود با عبارت عبور رمزنگاری می‌شود. Google فقط متن رمزشده را می‌بیند.
3. عبارت عبور در هیچ فایل پروژه، Git یا لاگی نوشته نمی‌شود. روی هر رایانه فقط در مخزن رمز ویندوز (FD-11) نگه داشته می‌شود، یا از متغیر محیطی و ورودی دستی خوانده می‌شود ([ADR-0005](../decisions/ADR-0005-passphrase-on-device.md)).
4. تست‌ها فقط روی پوشه‌ی موقت اجرا می‌شوند. داده‌ی واقعی در مخزن نیست.
5. هر تغییر در ماژول‌ها، فهرست و مستندات را در همان کامیت به‌روز می‌کند.

## وضعیت

- FD-07: فهرست گوشی بدون دادهٔ نمایشی آغاز می‌شود؛ سندهای واقعی و صف موجود همچنان از مسیرهای قبلی بارگذاری می‌شوند.
- FD-07s دریافت اشتراک اندروید، صفحهٔ تأیید و ارسال از صف را دارد؛ آزمون دستگاه مانده است.
- FD-07p فهرست پروژه، انتخابگر و ترتیب انتخاب‌های اخیر را فراهم می‌کند؛ آزمون Drive واقعی مانده است.

- FD-01 تا FD-05 و FD-03/FD-04 ساخته شده و با تست پوشش داده شده‌اند.
- FD-06 و FD-06a (Google Drive و ورود) ساخته و با Drive ساختگی تست شده‌اند. ورود واقعی با حساب تست انجام شد و یک رفت‌وبرگشت واقعی (آپلود، خواندن، رمزگشایی، ذخیره) با FD-10 تأیید شد. هنوز تست گوشی به دسکتاپ مانده است.
- FD-09 فرمان `signin`، `set-passphrase` و `pull` را دارد. عبارت عبور روی این رایانه در مخزن رمز ویندوز است (FD-11، ADR-0005).
- FD-12 صف «در دست بررسی» را دارد: دسته‌بندی، تأیید یا رد، و تصمیم اول برنده (ADR-0006). تصمیم از گوشی از طریق پاکت `review_decision` می‌آید. ردیف مالی ساخته نمی‌شود.
- تصمیم یک کلاینت OAuth برای هر دو در ADR-0004 ثبت شده است.
- FD-07 (PWA گوشی) ارسال سند، گزارش و تصمیم را به Drive و خواندن فهرست را با رمزنگاری در مرورگر دارد (ADR-0008). ورود واقعی Google و تست روی گوشی و صفحه‌ی وب دسکتاپ مانده‌اند.
- اتصال به ۱۹.۱.۱ (FD-08) در مرحله‌ی سوم است و با تأیید جداگانه انجام می‌شود.

- FD-21: Android native Google sign-in and Drive authorization; see ADR-0012 and Android setup instructions. Device verification pending.
قرارداد سند و فهرست پروژه‌ها در [FIELD_ENVELOPE_V2.md](../contracts/FIELD_ENVELOPE_V2.md) و انتشار پروژه‌ها در FD-15 تعریف شده است. FD-17 رابط انتقال و FD-18 صف پاکت‌های رمزشده را فراهم می‌کنند.

برای ثبت آفلاین، سند جدید پیش از ورود Google به `sendDocument` سپرده می‌شود. فهرست هنگام آغاز برنامه بارگذاری و وضعیت ردیف‌ها با رویداد `barkav-outbox-change` به‌روز می‌شود. صف فقط بایت پاکت و فرادادهٔ تلاش را نگه می‌دارد؛ عبارت عبور در آن ذخیره نمی‌شود. عبارت عبور در اندروید با کلید Android Keystore رمزگذاری و در مرورگر فقط در نشست نگهداری می‌شود؛ مقدار قدیمی پس از انتقال موفق از localStorage حذف می‌شود.
اگر نتیجهٔ آپلود نامشخص باشد و همان سند در Drive و صف دیده شود، فهرست یک ردیف با وضعیت صف نشان می‌دهد تا تلاش مجدد به پایان برسد.

در بررسی گوشی، FD-07s پاسخ‌های شاخهٔ تسهیلات را نیز به صورت `wizard_fields` حفظ می‌کند. ترتیب مراحل، محاسبات و اعتبارسنجی دسکتاپ در این شاخه هنوز پیاده‌سازی نشده‌اند.
تاریخ مشترک و تاریخ اختصاصی یادداشت در شاخه‌های دارای تاریخ هنگام ویرایش همگام می‌شوند.
اگر تلاش مجدد چند فایل با `client_id` یکسان در Drive بسازد، فهرست گوشی آن‌ها را یک سند نشان می‌دهد؛ دریافت دسکتاپ نیز شناسهٔ تکراری را نادیده می‌گیرد.

FD-07s uses a shared phone transaction wizard for manual and shared submissions. The additive `entry` payload is documented in FIELD_ENVELOPE_V2. FD-23 and FD-24 read the project review feed and send sealed decisions as described in FIELD_REVIEW_V1; desktop publishing and decision consumption are future work. A failed decision keeps the editor open for retry, and stale project responses are discarded.

FD-07s preserves review phase names when a published item has no matching catalog ID; matching names are resolved to project phase IDs. Device and live Drive verification remain outstanding.

FD-07p confirms explicit project selections and additions. FD-07s permits an empty subphase. Android launcher and Share labels use the Persian product names.
FD-21 attempts silent Android authorization first and caches the access token in memory for at most 45 minutes because the native result does not provide an expiry; interactive authorization is reserved for missing consent.
FD-07s offers the 19.2.0 wizard transaction subtype lists and sends an optional additive `entry.sub_type`.

FD-07s uses published phase choices when available and the 32 canonical phase names otherwise. The fallback currently has no subphase catalog; desktop subphases are project-budget driven.

FD-24 carries the optional pending amount into the review editor and decision entry; desktop consumption remains unverified.

FD-07s preserves the selected subtype when the user taps the same transaction title again; changing the title clears the subtype.

FD-24 carries the pending date into the editable decision entry; calendar interpretation and desktop consumption remain unverified.

FD-07s: انتخاب فاز و زیر فاز اختیاری در ویزارد ثبت، راهنمای متنی و دسترس‌پذیر دارد؛ راهنمای کل برنامه هنوز به بازبینی نیاز دارد.


FD-07s: فیلدهای بازبینی سه شاخهٔ هزینهٔ نقدی، حقوق مدیر پروژه و خرید زمین به صورت افزایشی در `wizard_fields` نگهداری می‌شوند؛ همسانی محاسبات و گزینه‌های دسکتاپ هنوز تأیید نشده است.

FD-07s اجازه می‌دهد مورد بازبینی بدون متن رسید رد شود؛ تأیید همچنان به متن نیاز دارد. دکمه‌های پیمایش اصلی FD-07 توضیح دسترس‌پذیر دارند.

FD-07 و FD-07s اطلاعات تراکنش و پروژهٔ سند را هنگام خواندن و بازکردن ویرایش حفظ می‌کنند؛ ویرایش بعدی شرح نیز اطلاعات ویزارد قبلی را حذف نمی‌کند.
FD-07p در انتخاب و افزودن پروژه راهنمای متنی قابل مشاهده و توضیح دسترس‌پذیر نمایش می‌دهد.

FD-07 خلاصهٔ تصمیم را با نوع، تاریخ، مبلغ و فیلدهای پرشده نشان می‌دهد. برای دکمه‌های لمسی، نگه‌داشتن دکمه راهنمای آن را نمایش می‌دهد و از اجرای همان فشار جلوگیری می‌کند؛ راهنمای همهٔ گزینه‌های انتخابگر و آزمون گوشی هنوز تکمیل نشده است.



FD-07s: Review captures additional cheque and income branch answers; desktop step order, calculations and dependent choices remain incomplete.
FD-07: Long-press hints also cover radio and checkbox roles; native select options and device verification remain incomplete.

FD-07: دکمهٔ ویزارد ثبت در فهرست سندها همان فرم تصمیم FD-07s را باز می‌کند. ابتدا ویرایش و سپس تصمیم با پاکت‌های موجود ارسال می‌شوند؛ در صورت خطای تصمیم، فرم برای تلاش دوباره باز می‌ماند.
