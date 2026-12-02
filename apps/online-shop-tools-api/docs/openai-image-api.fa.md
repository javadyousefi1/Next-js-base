# OpenAI Image API: مرجع تحقیقی برای کاتالوگ

**تاریخ تحقیق:** ۲ دسامبر ۲۰۲۶ · **وضعیت:** فقط تحقیق؛ هیچ کدی به OpenAI وصل نشده است
(`AiGateway` هنوز stand-in با Sharp است).

این سند تمام چیزی است که برای وصل کردن مرحلهٔ ۱ (کاتالوگ: چند عکس لباس → یک تصویر آمادهٔ
لباس) به GPT لازم است: مدل‌ها، endpointها، پارامترها، شکل درخواست و پاسخ، خطاها،
ریت‌لیمیت، هزینه و محدودیت‌ها. طرح اجرایی جزئی در
[`catalog-openai-implementation.fa.md`](catalog-openai-implementation.fa.md) است (از GPT گرفته
شده). بررسی آن طرح در بخش ۱۲ همین سند آمده است.

## سطح اطمینان منابع

سایت مستندات OpenAI (`developers.openai.com`) از محیط این تحقیق در دسترس نبود. به جایش:

- ✅ **رسمی:** تعریف typeها و docstringهای **SDK رسمی Node** (`openai@7.68.0`، آخرین نسخهٔ
  npm در زمان تحقیق) که مستقیم از OpenAPI رسمی ساخته می‌شود. پارامترها، مقادیر مجاز،
  محدودیت هر مدل و شکل پاسخ در این سند از همین منبع است.
- ⚠️ **ثانویه:** قیمت، ریت‌لیمیت هر tier و latency از جستجوی وب و سایت‌های واسط است و با هم
  تناقض دارند. قبل از تصمیم مالی در پنل OpenAI (Settings → Limits و صفحهٔ Pricing) چک شود.

---

## ۱. هشدار حیاتی: ایران کشور پشتیبانی‌شده نیست

OpenAI ایران را در فهرست کشورهای پشتیبانی‌شدهٔ API ندارد. طبق راهنمای رسمی، استفاده یا
ارائهٔ API از کشور پشتیبانی‌نشده می‌تواند به **بسته شدن حساب** منجر شود. روش پرداخت از
کشور پشتیبانی‌نشده هم همین ریسک را دارد.

نتیجه برای این پروژه:

- **Worker که OpenAI را صدا می‌زند باید روی سرور خارج از ایران باشد** (یا از یک
  gateway در کشور مجاز عبور کند). سرور ایران ⇐ درخواست مستقیم به `api.openai.com` نه.
- اکانت و پرداخت OpenAI باید با هویت/کارت کشور مجاز باشد.
- معماری فعلی ما (RUN_MODE=api برای HTTP + worker جدا) این را ساده می‌کند: فقط worker
  نیاز به سرور خارج دارد؛ ولی worker به MinIO، PostgreSQL و RabbitMQ هم وصل است. یا
  همهٔ زیرساخت خارج باشد، یا یک سرویس کوچک «AI proxy» خارج از ایران بسازیم که فقط عکس
  بگیرد و تصویر برگرداند. این یک **تصمیم کسب‌وکاری/زیرساختی است که قبل از کدنویسی باید
  گرفته شود.**
- واسط‌های third-party (fal.ai، Runware، WaveSpeed و…) همین مدل‌ها را می‌فروشند؛ قیمت و
  شرایطشان فرق دارد و حریم داده جداست. اگر اکانت مستقیم OpenAI ممکن نیست، گزینهٔ جدی‌اند.

---

## ۲. مدل‌ها (✅ از SDK)

| Model ID | وضعیت | نکته |
|---|---|---|
| `gpt-image-2.6-sunburst` | جدیدترین (نوامبر ۲۰۲۶)؛ **پیش‌فرض ابزار image_generation در Responses API** | نسخهٔ «جزئیات‌محور» |
| `gpt-image-2.6-flare` | جدیدترین | نسخهٔ «سرعت‌محور» |
| `gpt-image-2.5-sunburst` / `-2026-09-08` | فعال | quality تا `xhigh` و `max` |
| `gpt-image-2.5-flare` / `-2026-09-08` | فعال | quality تا `xhigh` و `max`؛ پارامتر `markup` |
| `gpt-image-2` / `-2026-04-21` | فعال | `input_fidelity` نباید فرستاده شود |
| `gpt-image-1.5` | فعال | `input_fidelity`: `high`/`low` |
| `gpt-image-1-mini` | فعال | ارزان؛ `input_fidelity` فقط `low` |
| `chatgpt-image-latest` | alias متحرک | برای production مناسب نیست (رفتار بدون اطلاع عوض می‌شود) |
| `gpt-image-1` | ❌ ۲۳ اکتبر ۲۰۲۶ خاموش شد | |
| `dall-e-2`, `dall-e-3` | ❌ ۱۲ مه ۲۰۲۶ بازنشسته | |

- Sunburst در برابر Flare (⚠️ ثانویه): قیمت هر توکن یکسان گزارش شده؛ Sunburst دقیق‌تر و کندتر،
  Flare سریع‌تر. نسخهٔ 2.6 در کیفیت `low` حدود ۴ برابر 2.5 توکن خروجی مصرف می‌کند (گزارش ثانویه).
- **در production همیشه snapshot تاریخ‌دار را pin کنید** (مثلاً `gpt-image-2.5-flare-2026-09-08`)
  تا رفتار مدل زیر پایتان عوض نشود. برای 2.6 هنوز snapshot تاریخ‌داری در SDK نیست.

---

## ۳. دو مسیر API

### الف) Images API: `POST /v1/images/edits` ← **مناسب کاتالوگ**

تک‌مرحله‌ای، stateless، دقیقاً «چند عکس + prompt → یک عکس». کار worker ما همین است.

### ب) Responses API با ابزار `image_generation`

یک مدل متنی (مثلاً GPT-5.x) تصمیم می‌گیرد و ابزار تصویر را صدا می‌زند؛ چندمرحله‌ای (ادامهٔ
گفتگو، ویرایش پشت‌سرهم با `previous_response_id`). پارامترهای ابزار همان پارامترهای
Images API است به‌علاوهٔ `action` (`generate` | `edit` | `auto`) و `input_image_mask`.
هزینهٔ توکن مدل متنی هم اضافه می‌شود. **برای کاتالوگ لازم نیست**؛ شاید بعداً برای ویرایش
تعاملی کاربر («آستین را کوتاه‌تر کن») مفید باشد.

### ج) Batch API

SDK فهرست endpointهای Batch را `/v1/images/generations` و **`/v1/images/edits`** هم دارد
(✅). batch ارزان‌تر است (⚠️ گزارش ثانویه: نصف قیمت) اما پنجرهٔ تکمیل تا ۲۴ ساعت است؛
با سقف ۶۰ دقیقه‌ای ما (`JOB_MAX_WAIT_MINUTES`) جور نیست. فقط برای پردازش انبوه شبانه.

---

## ۴. پارامترهای `POST /v1/images/edits` (✅ از SDK)

درخواست `multipart/form-data` است؛ هر عکس با فیلد `image[]`.

| پارامتر | نوع / مقادیر | پیش‌فرض | نکته |
|---|---|---|---|
| `image` | یک یا آرایه‌ای از فایل | — | **تا ۱۶ عکس**؛ `png`/`webp`/`jpg`؛ هر کدام **کمتر از ۵۰MB** (برای مدل‌های GPT Image) |
| `prompt` | string | — | حداکثر **۳۲٬۰۰۰ کاراکتر** |
| `model` | Model ID | — | صریح بفرستید |
| `quality` | `low` · `medium` · `high` · (`xhigh` · `max` فقط 2.5) · `auto` | `auto` | هر پله: جزئیات، زمان و هزینهٔ بیشتر |
| `complexity` | `low` · `medium` · `high` | پیش‌فرض مدل | «فکر/برنامه‌ریزی» تصویر، مستقل از quality |
| `size` | `1024x1024` · `1536x1024` · `1024x1536` · `auto` | `auto` | gpt-image-2 و 2.5: هر `WxH` با ضلع مضرب ۱۶، نسبت ۱:۳ تا ۳:۱، بیش از `2560x1440` آزمایشی، حداکثر `3840x2160` |
| `background` | `transparent` · `opaque` · `auto` | `auto` | transparent فقط با `png`/`webp`؛ روی gpt-image-2 «preview» |
| `output_format` | `png` · `webp` · `jpeg` · (`gif` · `svg` برای مدل‌ها/دسترسی خاص) | `png` | ما `webp` ذخیره می‌کنیم |
| `output_compression` | 0–100 | 100 | فقط `webp`/`jpeg` |
| `n` | 1–10 | 1 | ما همیشه ۱ |
| `input_fidelity` | `high` · `low` | `low` | فقط `gpt-image-1.5` (هر دو) و `1-mini` (فقط low)؛ **برای gpt-image-2 نفرستید** |
| `mask` | PNG < 4MB، هم‌اندازهٔ عکس اول | — | فقط روی **عکس اول** اعمال می‌شود؛ نواحی alpha=0 ویرایش می‌شوند |
| `markup` | PNG شفاف روی عکس اول | — | فقط GPT Image 2.5؛ با `mask` ترکیب نمی‌شود |
| `stream` + `partial_images` | bool · 0–3 | false · 0 | رویدادهای `image_edit.partial_image` و `image_edit.completed` |
| `safety_identifier` | string | — | شناسهٔ پایدار کاربر نهایی (هش‌شده، نه شماره موبایل خام) برای مانیتورینگ سوءاستفاده؛ جایگزین `user` (deprecated) |
| `response_format` | — | — | ❌ برای GPT Image پشتیبانی نمی‌شود؛ **همیشه base64** برمی‌گردد |

- **`moderation` روی endpoint edits نیست** (فقط generations و ابزار Responses: `auto` یا `low`).
- ترتیب عکس‌ها مهم است: mask و markup به عکس اول می‌خورند؛ در prompt با شماره ارجاع دهید
  (`Image 1: front …`).

### نمونهٔ curl

```bash
curl --fail-with-body --max-time 300 https://api.openai.com/v1/images/edits \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -F model=gpt-image-2.6-flare \
  -F 'image[]=@front.webp;type=image/webp' \
  -F 'image[]=@back.webp;type=image/webp' \
  -F 'prompt=<prompt.txt' \
  -F quality=medium -F size=1536x1024 -F n=1 \
  -F output_format=webp -F output_compression=90 -F background=opaque \
  -F safety_identifier=<sha256-of-user-id>
```

### نمونه با SDK رسمی (Node)

```ts
import OpenAI, { toFile } from "openai";

const client = new OpenAI({ apiKey, maxRetries: 0, timeout: 300_000 });
const { data, usage, _request_id } = await client.images.edit({
  model: "gpt-image-2.6-flare",
  image: [
    await toFile(frontBuffer, "front.webp", { type: "image/webp" }),
    await toFile(backBuffer, "back.webp", { type: "image/webp" }),
  ],
  prompt,
  quality: "medium",
  size: "1536x1024",
  output_format: "webp",
  background: "opaque",
});
const result = Buffer.from(data![0]!.b64_json!, "base64");
```

---

## ۵. پاسخ (✅ از SDK)

```jsonc
{
  "created": 1796200000,                 // Unix seconds
  "data": [{ "b64_json": "UklGR..." }],  // url و revised_prompt برای GPT Image برنمی‌گردد
  "background": "opaque",
  "output_format": "webp",
  "quality": "medium",
  "size": "1536x1024",
  "usage": {
    "input_tokens": 3800,                              // متن + عکس‌های ورودی
    "input_tokens_details": { "image_tokens": 3600, "text_tokens": 200 },
    "output_tokens": 2500,
    "output_tokens_details": { "image_tokens": 2500, "text_tokens": 0 }, // اختیاری
    "total_tokens": 6300
  },
  "safety_identifier": "..."             // اگر فرستاده شده
}
```

- خروجی **فقط base64** است (هیچ URL دائمی‌ای نیست): `Buffer.from(b64, "base64")` → اعتبارسنجی با
  Sharp → MinIO. base64 را هرگز log یا در DB ذخیره نکنید.
- اندازهٔ پاسخ: یک webp ۱۵۳۶×۱۰۲۴ چند صد KB تا چند MB است، base64 حدود ۳۳٪ بزرگ‌تر.
- هدر `x-request-id` (در SDK: `_request_id`) را برای پیگیری و تیکت پشتیبانی ثبت کنید.
- `usage` برای حسابداری هزینه است؛ نبودنش ≠ هزینهٔ صفر.

---

## ۶. خطاها

| HTTP | کلاس SDK | معنی در کاتالوگ ما | اقدام |
|---|---|---|---|
| 400 | `BadRequestError` | پارامتر/عکس نامعتبر، یا **`code: "moderation_blocked"`** (`type: "image_generation_user_error"`) | `failed` + refund. بدون retry |
| 401 | `AuthenticationError` | کلید نامعتبر | توقف + هشدار؛ نه retry |
| 403 | `PermissionDeniedError` | سازمان verify نشده / مدل در دسترس نیست / کشور غیرمجاز | توقف + هشدار؛ نه retry |
| 404 | `NotFoundError` | مدل اشتباه | خطای config |
| 408/409 | — | — | SDK خودش retry می‌کند |
| 422 | `UnprocessableEntityError` | | `failed` |
| 429 (rate limit) | `RateLimitError` | سقف دقیقه‌ای | **pause مشترک** + `Retry-After` (منطق فعلی `AiLimiter.pause` ما) ← defer |
| 429 (`insufficient_quota`) | `RateLimitError` | اعتبار حساب تمام شده یا سقف ماهانه | **retry بی‌فایده**؛ هشدار ادمین؛ defer طولانی یا circuit breaker |
| 5xx | `InternalServerError` | خطای OpenAI | defer |
| timeout / قطع شبکه | `APIConnectionTimeoutError` / `APIConnectionError` | ممکن است OpenAI پردازش و **شارژ** کرده باشد | به‌عنوان failure ثبت شود |

نکات:

- **Moderation:** سیستم ایمنی هم ورودی و هم خروجی را بررسی می‌کند (`moderation_stage: "input"`/`"output"`).
  عکس تن‌خور با پوشش کم می‌تواند رد شود. گزارش‌هایی هست که API از ChatGPT سخت‌گیرتر است.
- **Organization verification:** برای برخی مدل‌های تصویر، تأیید هویت سازمان در پنل OpenAI لازم
  است؛ بدون آن 403 می‌گیرید. (برای کاربر ایرانی تأیید هویت احتمالاً ممکن نیست؛ بخش ۱.)
- **SDK retry پیش‌فرض:** ۲ بار، روی 408، 409، 429 و 5xx، با رعایت `retry-after`،
  `retry-after-ms` و `x-should-retry`. timeout پیش‌فرض **۱۰ دقیقه**. چون صف و `AiLimiter` ما
  خودشان تصمیم می‌گیرند، **`maxRetries: 0`** بگذارید تا یک تصویر دو بار شارژ نشود.
- 429 دو معنی دارد: rate limit موقت (retry با تأخیر) یا اتمام اعتبار (retry بی‌فایده). باید
  `error.code` را چک کرد، نه فقط status.

---

## ۷. ریت‌لیمیت

### معیارها (✅ مفهوم رسمی)

- RPM/RPD (درخواست)، TPM/TPD (توکن) و برای تصویر **IPM (images per minute)**. هر مدل سقف
  جدای خود را دارد. گزارشی هم از سقف جدای «input images per minute» هست.
- سقف در سطح **organization/project** است، نه کلید API. همهٔ workerها یک سقف مشترک دارند
  (منطق Redis-محور `AiLimiter` ما دقیقاً برای همین است).
- **درخواست‌های ناموفق هم از سقف کم می‌کنند.**

### هدرهای پاسخ

| هدر | معنی |
|---|---|
| `x-ratelimit-limit-requests` / `-tokens` | سقف |
| `x-ratelimit-remaining-requests` / `-tokens` | باقی‌مانده |
| `x-ratelimit-reset-requests` / `-tokens` | زمان تا ریست (مثلاً `6m0s`) |
| `retry-after` (روی 429) | حداقل ثانیهٔ صبر |

### Tierها (⚠️ ثانویه، متناقض)

- OpenAI طبق changelog اکتبر ۲۰۲۶ tierهای ۱ تا ۵ را به سه tier **Build / Launch / Grow** تغییر داده
  است (طبق گزارش: حداقل خرید اعتبار حدود ۵، ۱۰۰ و ۵۰۰ دلار؛ سقف ماهانه به ترتیب حدود ۵۰۰،
  ۵٬۰۰۰ و ۲۰۰٬۰۰۰ دلار). ارتقا خودکار با مجموع خرید.
- برای مدل‌های تصویر، اعداد گزارش‌شده از **۵ IPM** در پایین‌ترین tier تا ۱۵۰–۲۵۰ IPM در
  بالاترین است. حساب رایگان دسترسی ندارد.
- **عدد واقعی حساب خودمان را از Settings → Organization → Limits بخوانید** و `AI_MAX_PER_MINUTE`
  و `AI_MAX_CONCURRENCY` را با آن تنظیم کنید. با ۵ IPM، ۱۰ کاتالوگ هم‌زمان حداقل ۲ دقیقه طول
  می‌کشد.

---

## ۸. هزینه (⚠️ ثانویه؛ قبل از قیمت‌گذاری اعتبار در پنل چک شود)

صورت‌حساب **بر اساس توکن** است، نه تعداد تصویر:

| مدل | ورودی تصویر | ورودی تصویر cached | خروجی تصویر |
|---|---:|---:|---:|
| gpt-image-2 / 2.6 (هر دو نسخه) — استاندارد | $8 / 1M | $2 / 1M | $30 / 1M |
| همان — Batch | $4 / 1M | $1 / 1M | $15 / 1M |

متن ورودی جدا شارژ می‌شود (سند GPT ‎$5/1M گفته؛ تأیید نشد).

تخمین هر تصویر ۱۰۲۴×۱۰۲۴ (گزارش ثانویه، فقط خروجی): 2.6 در `low` حدود **$0.025**، در `high`
حدود **$0.05**. هر عکس ورودی هم چند صد تا چند هزار توکن ورودی است، پس کاتالوگ با ۳ عکس ورودی
گران‌تر از کاتالوگ با یک عکس است.

پیامد برای سیستم اعتبار ما:

- `credits.catalogCost` (الان ۵ اعتبار) باید بر اساس هزینهٔ واقعی **بعد از benchmark**
  تنظیم شود.
- `usage` هر درخواست را ذخیره کنید تا هزینهٔ واقعی هر کاتالوگ را بدانید:
  `cost ≈ text_in·P_text + image_in·P_img_in + out·P_out`.
- سقف ماهانه را در **پنل OpenAI** هم ببندید (لایهٔ دوم محافظت در برابر باگ).

### اندازه‌گیری واقعی (✅ دسامبر ۲۰۲۶، یک سویشرت زنانه، ۳ عکس موبایل، خروجی `1536x1024`، پرامپت catalog-v3)

| مدل | quality | لبهٔ ورودی | توکن تصویر ورودی | توکن خروجی | هزینه | زمان | نتیجه |
|---|---|---:|---:|---:|---:|---:|---|
| 2.6-flare | medium | 1536 | 3,360 | 1,132 | $0.063 | ۱۰–۴۰ ث | خوب، بافت پرزدار، لوگو حفظ شد |
| 2.6-flare | medium | 768 | 2,176 | 1,132 | $0.054 | ۱۰ ث | مثل بالا؛ صورت مدل کامل دیده شد |
| 2.6-flare | low | 768 | 2,176 | 664 | $0.040 | ۹ ث | **لوگو حذف شد** |
| 2.5-flare | medium | 768 | 2,176 | 343 | $0.030 | ۱۸ ث | **لوگو حذف شد** |
| 2.5-flare | low | 768 | 2,176 | 158 | $0.025 | ۱۵ ث | **لوگو حذف شد** |
| gpt-image-2 | medium | 768 | 2,176 | 1,372 | $0.061 | ۲۷ ث | خوب، گران |
| **gpt-image-2** | **low** | 768–1024 | 2,176 | 158 | **$0.0245** | ۱۴–۳۴ ث | **لوگو حفظ شد** (۴ بار از ۴)، چیدمان و برش زیر چانه درست؛ بافت کمی نرم‌تر و رنگ کمی گرم‌تر |

- ورودی تا ۱۰۲۴ پیکسل (و حتی ۵۱۲) همان ۲٬۱۷۶ توکن است؛ ۱۵۳۶ پیکسل ۳٬۳۶۰ → `MAX_INPUT_EDGE = 1024`.
- `gpt-image-1-mini` با این کلید در دسترس نبود (`model does not exist`).
- پیش‌فرض: `gpt-image-2` + `low` (حدود ۶۰٪ ارزان‌تر از 2.6-flare medium). اگر بافت پارچه
  مهم‌تر از قیمت بود، `OPENAI_IMAGE_MODEL=gpt-image-2.6-flare` و `OPENAI_IMAGE_QUALITY=medium`.

---

## ۹. زمان پاسخ (⚠️ ثانویه)

| مدل | ویرایش (edit) |
|---|---|
| 2.5 Flare | حدود ۳۰ ثانیه |
| 2.5 Sunburst | حدود ۱۲۰ ثانیه |
| 2.6 Flare `low` | از ۶ ثانیه (ادعای فروشنده) |

پیامد:

- `AI_TIMEOUT_MS` فعلی ما **۱۲۰٬۰۰۰** است؛ برای Sunburst کم است. حداقل **۱۸۰–۳۰۰ ثانیه**.
- lease اسلات‌های `AiLimiter` باید بیشتر از timeout باشد.
- با `AI_MAX_CONCURRENCY=5` و ۱۲۰ ثانیه برای هر درخواست، ظرفیت حدود ۲.۵ کاتالوگ در دقیقه است.
- `JOB_MAX_WAIT_MINUTES=60` کافی است، به شرط اینکه صف بیش از حد پر نشود.

---

## ۱۰. پرامپت برای ورودی چندعکسی (راهنمای رسمی prompting + تجربه‌ها)

- هر عکس را با **شماره و نقش** معرفی کنید: `Image 1: front view. Image 2: back view. Image 3: worn on a person.`
- آنچه **نباید** تغییر کند را صریح بنویسید: رنگ، طرح، دکمه، لوگو، دوخت، تعداد قطعات.
- آنچه حذف شود: آدم، مانکن، پس‌زمینه، متن، واترمارک.
- خروجی را مشخص کنید: پس‌زمینهٔ سفید یکدست، نور یکنواخت، کل لباس در قاب.
- prompt را نسخه‌دار (مثلاً `catalog-v1`) در کد نگه دارید تا نتایج قابل مقایسه باشند.
- مجموعهٔ ثابت از عکس‌های سخت (طرح‌دار، گلدوزی، چندتکه) بسازید و هر تغییر prompt/مدل را
  روی آن تست کنید.
- مدل ممکن است جزئیات را «اختراع» کند. خروجی باید قبل از استفاده در مرحلهٔ ۲ قابل بازبینی
  باشد (فعلاً فروشنده نتیجه را می‌بیند).

---

## ۱۱. نگاشت به کد فعلی ما

| بخش فعلی | تغییر لازم |
|---|---|
| `src/ai/ai-gateway.service.ts` → `prepareGarment(task, photos: Buffer[])` | `view` هر عکس (front/back/worn) هم باید برسد تا در prompt شماره‌گذاری شود |
| `src/ai/stand-in-image-ai.ts` | پشت یک flag باقی بماند (`AI_PROVIDER=stand-in|openai`) برای dev و تست بدون هزینه |
| `src/ai/ai-limiter.service.ts` | همان limiter؛ `pause` روی 429 با `retry-after`؛ تفکیک `insufficient_quota` |
| `src/config/configuration.ts` | `OPENAI_API_KEY` (اجباری فقط وقتی provider=openai)، `OPENAI_CATALOG_MODEL`، `OPENAI_CATALOG_QUALITY`، `AI_TIMEOUT_MS` بالاتر |
| `src/jobs/produce-image.ts` | در شکست آپلود MinIO، الان job **defer** می‌شود و در اجرای بعدی **AI دوباره صدا زده می‌شود ⇒ دوبار هزینه**. باید نتیجهٔ AI قبل از آپلود نهایی جایی پایدار بماند یا آپلود جدا retry شود |
| سیاست شکست فعلی ما | اولین خطا ⇒ `failed` + refund (بدون retry). با AI پولی منطقی است |
| `catalog_items` | ستون‌های `ai_request_id` و `ai_usage` (jsonb) برای پیگیری هزینه |

---

## ۱۲. بررسی سند GPT (`catalog-openai-implementation.fa.md`)

**درست و تأییدشده:** endpoint `edits`، ارسال `image[]` چندگانه، پارامتر `complexity`،
خروجی فقط base64، ساختار `usage`، نفرستادن `input_fidelity` برای gpt-image-2، استفاده از
`x-request-id`، خاموش کردن retry در SDK، خطر شارژ دوباره هنگام شکست آپلود بعد از پاسخ،
ذخیرهٔ usage، تفکیک 429 rate-limit از 429 اتمام اعتبار، benchmark قبل از production.

**ناقص یا نیازمند اصلاح:**

1. **ایران را اصلاً نیاورده.** مهم‌ترین مانع اجرایی است (بخش ۱).
2. `AI_TIMEOUT_MS=180000` برای Sunburst (حدود ۱۲۰ ثانیه گزارش شده) لب‌مرز است؛ ۳۰۰ ثانیه امن‌تر.
3. **ledger کامل `catalog_ai_attempts`** با reservation بودجه، hash تنظیمات و state machine جدا
   برای این مرحله **بیش از حد پیچیده** است. سیستم اعتبار ما الان «charge هنگام درخواست،
   refund هنگام شکست» را تضمین می‌کند. کافی است:
   (الف) جلوگیری از تماس دوبارهٔ AI در شکست آپلود و
   (ب) ذخیرهٔ `usage` و `request_id` روی خود ردیف کاتالوگ.
4. پیشنهاد «حالت review» با وضعیت جدید با قرارداد فعلی (`queued`/`completed`/`failed`) تداخل
   دارد؛ فعلاً لازم نیست.
5. قیمت متن ورودی (‎$5/1M) و نرخ دلار ۳۰۴٬۵۹۵ تومانی تأیید نشده‌اند.
6. `size` دلخواه (غیر از ۳ سایز استاندارد) در SDK فقط برای gpt-image-2 و 2.5 تأیید شده،
   نه 2.6. سایزهای پیشنهادی سند (`1024x1024` و `1536x1024`) استاندارد و امن‌اند.

---

## ۱۳. تصمیم‌هایی که قبل از پیاده‌سازی باید گرفته شود

1. **محل اجرای worker** (یا AI proxy) خارج از ایران، و **اکانت/پرداخت OpenAI**: مستقیم یا واسط؟
2. **مدل شروع:** پیشنهاد benchmark روی `gpt-image-2.6-flare` (سریع) در برابر `-sunburst` (دقیق)،
   کیفیت `low` و `medium`.
3. **خروجی کاتالوگ:** یک «sheet» با همهٔ نماها کنار هم (مثل stand-in فعلی) یا فقط نمای جلوی
   تمیز؟ برای مرحلهٔ ۲ (تن‌خور) احتمالاً یک تصویر جلوی تمیز کافی و ارزان‌تر است.
4. **قیمت اعتبار کاتالوگ** پس از دیدن `usage` واقعی.
5. **سقف هزینه:** سقف ماهانه در پنل OpenAI + سقف `AI_MAX_PER_MINUTE`.

---

## منابع

- SDK رسمی: npm `openai@7.68.0` — `resources/images.d.ts`، `resources/responses/responses.d.ts`،
  `resources/batches.d.ts`، `client.js` (retry/timeout)، `core/error.d.ts`
- [OpenAI Image generation guide](https://developers.openai.com/api/docs/guides/image-generation)
- [Images edit API reference](https://developers.openai.com/api/reference/resources/images/methods/edit)
- [Image prompting guide (GPT Image 2.6)](https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6)
- [Rate limits](https://developers.openai.com/api/docs/guides/rate-limits) · [Usage tiers](https://developers.openai.com/api/docs/guides/rate-limits/usage-tiers)
- [Pricing](https://developers.openai.com/api/docs/pricing)
- [API supported countries](https://help.openai.com/en/articles/5347006-openai-api-supported-countries-and-territories)
- [Troubleshooting 429](https://help.openai.com/en/articles/5955604-troubleshooting-api-rate-limits-and-429-errors)
- ثانویه: [GPT Image (Wikipedia)](https://en.wikipedia.org/wiki/GPT_Image) ·
  [GPT Image 2.6 pricing (eesel)](https://www.eesel.ai/blog/chatgpt-images-2-6-pricing) ·
  [Sunburst vs Flare (trezalabs)](https://www.trezalabs.com/blog/gpt-image-2-6-api-pricing-through-a-pipeline) ·
  [kie.ai pricing](https://kie.ai/blog/gpt-image-2-6-pricing) ·
  [GPT Images 2.5 (The New Stack)](https://thenewstack.io/gpt-images-2-5-sunburst-flare) ·
  [Tiers 5→3 (FourWeekMBA)](https://fourweekmba.com/ai-openai-cuts-api-tiers-to-3-500-unlocks-200k-a-month/) ·
  [moderation over-refusals (forum)](https://community.openai.com/t/api-issue-moderation-over-refusals-on-gpt-image-2-with-moderation-low-where-chatgpt-always-succeeds/1388964) ·
  [org verification 403 (forum)](https://community.openai.com/t/gpt-images-1-403-what-are-the-conditions-for-requesting-this-model-gpt-image-1/1245846) ·
  [The Register: unsupported countries](https://www.theregister.com/2024/06/25/openai_unsupported_countries/)
