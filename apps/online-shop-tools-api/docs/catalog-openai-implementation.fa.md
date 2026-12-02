# راهنمای پیاده‌سازی Catalog Generation با OpenAI

**پروژه:** `javadyousefi1/next-js-base` · **بک‌اند:** `apps/online-shop-tools-api` · **نسخه طرح:** 1.0 · **تاریخ:** 2026-12-02

این سند طرح اجرایی است؛ کد نمونه هنوز در ریپو اعمال یا با API پولی آزمایش نشده است. هدف: یک تصویر مرجع قابل استفاده مجدد از لباس، با حداقل هزینه و حداکثر وفاداری به محصول؛ نه عکس تبلیغاتی. مرحله دوم (تن‌خور روی مدل) خارج از محدوده است.

## ۱. تصمیم معماری

ساختار فعلی ریپو روی NestJS، TypeORM، PostgreSQL، MinIO، RabbitMQ/Outbox و Redis است. از همین ساختار استفاده می‌کنیم. `CatalogProcessor` تصاویر را از MinIO می‌خواند و به `AiGateway.prepareGarment` می‌دهد؛ اکنون `prepareGarmentStandIn` با Sharp تصاویر را کنار هم قرار می‌دهد. مسیر واقعی OpenAI باید در AiGateway اضافه شود؛ نه در controller و نه مستقیم در worker. `generateLook` فعلاً دست‌نخورده بماند.

```mermaid
flowchart TD
 A[Upload front/back/worn] --> B[Validate + store originals in MinIO]
 B --> C[Catalog row + outbox transaction]
 C --> D[RabbitMQ worker / RowJobs]
 D --> E[Claim paid attempt + check existing result]
 E --> F[Normalize inputs with Sharp]
 F --> G[AiGateway + shared Redis limiter]
 G --> H[OpenAI Images Edit API]
 H --> I[Persist response + usage + staged image]
 I --> J[Validate and settle catalog row]
 J --> K[Private result available for photo generation]
```

## ۲. قرارداد ورودی کسب‌وکار

`POST /api/catalog` با JWT و `multipart/form-data`. فیلد `audience` یکی از `women`, `men`, `girls`, `boys` است. فیلدهای فایل `front`, `back`, `worn`؛ حداکثر یک فایل از هر نوع، حداقل یک عکس (پیشنهاد UX: نمای جلو الزامی برای کاتالوگ جدید؛ تغییر این قانون باید صریحاً تایید شود). همه تصاویر باید متعلق به همان SKU/رنگ باشند. نمای پشت و تن‌خور اختیاری‌اند. ترتیب قطعی front → back → worn، اما نوع هر عکس باید همراه آن منتقل شود؛ با حذف نمای جلو نباید عکس پشت را جلو فرض کرد.

```bash
curl -X POST "$BACKEND_URL/api/catalog" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -F 'audience=women' \
  -F 'front=@front.jpg' \
  -F 'back=@back.jpg' \
  -F 'worn=@worn.jpg'
```

اعتبارسنجی: از helper فعلی `validate-image` و محدودیت فایل موجود استفاده شود؛ magic bytes، decode موفق، سقف پیکسل و بایت، رد فایل خراب، EXIF rotation، کنترل مالکیت. فایل اصلی دست‌نخورده بماند. از URL دلخواه کاربر تصویر دانلود نکنید. تشخیص عکس یکسان با SHA-256؛ عکس‌های مشابه اما با نمای متفاوت را خودکار حذف نکنید. اطلاعات مخاطب برای دسته‌بندی است، نه دستور تغییر طراحی لباس.

پاسخ API خودمان باید با interceptor و قرارداد فعلی `CatalogService` سازگار بماند؛ شکل مفهومی داده: `{ id, audience, status: "queued" }`. نتیجه از `GET /api/catalog/:id` دریافت می‌شود؛ فقط صاحب کاتالوگ یا ادمین مجاز. فایل نتیجه private و URL کوتاه‌عمر باشد. کلید OpenAI و base64 خام به فرانت نرود.

## ۳. تنظیمات پیشنهادی OpenAI

| پارامتر | مقدار baseline | توضیح |
|---|---|---|
| endpoint | `/v1/images/edits` | ویرایش با تصاویر مرجع |
| model | `gpt-image-2.6-sunburst` | نقطه شروع برای دقت لباس |
| quality | `medium` | کیفیت رندر، بعداً benchmark |
| complexity | `low` | تغییر محدود؛ برای چیدمان دشوار medium تست شود |
| size | `1536x1024` برای ۲–۳ نما؛ `1024x1024` برای یک نما | خروجی واحد؛ پنل‌های خوانا |
| n | 1 | یک خروجی |
| output_format | `webp` | سازگار با ذخیره فعلی |
| output_compression | 90 | تنظیم پیشنهادی، نه تضمین کاهش توکن |
| background | `opaque` | زمینه سفید در prompt |
| stream | false | worker منتظر پاسخ کامل |

مدل دوم `gpt-image-2.6-flare` برای مقایسه؛ قیمت هر توکن یکسان ولی مصرف و کیفیت می‌تواند متفاوت باشد. Complexity و quality دو مفهوم مستقل‌اند. پارامتر `input_fidelity` را بدون تأیید مدل و SDK اضافه نکنید. قیمت‌گذاری بر اساس توکن است، نه اندازه فایل WebP. هیچ تخفیف cache برای Images Edit مستقیم در محاسبه لحاظ نشده است. مدل/تنظیمات در config نسخه‌بندی شوند.

## ۴. پرامپت تولیدی پیشنهادی (catalog-v1)

این پرامپت کوتاه و متمرکز است. بهترین بودن آن هنوز با benchmark ثابت نشده است. تصاویر reference در همان ترتیبی ارسال شوند که در متن آمده است. برچسب نما فقط در prompt است، نه روی تصویر.

```text
Create one clean garment reference sheet from the supplied photos of the same product.
References in order: {{references}}.
Show only the observed garment views, arranged left to right on a plain white background, with consistent scale and even neutral lighting. For a worn reference, use visible garment details to inform the sheet; do not reproduce the person. Do not invent a hidden or missing view.
Preserve the exact garment pieces, silhouette, proportions, color, fabric texture, seams, hems, cuffs, neckline, pockets, fasteners, logos, prints and embroidery. Keep embroidery distinct from print. Preserve asymmetry, pattern placement and spacing. Do not add, remove, mirror, recolor, redesign or beautify garment details. Do not infer hidden construction. Avoid cropping any observed garment part.
No people, mannequin, accessories, props, captions, labels or watermark. Prioritize product fidelity over aesthetics. Use the original photos as the sole source of truth.
```

نمونه جایگزینی: `image 1 = front; image 2 = back; image 3 = worn`. اگر فقط worn وجود دارد، حذف بدن و بازسازی لباس می‌تواند جزئیات ناشناخته بسازد؛ نتیجه باید برای review علامت بخورد یا درخواست نمای جلو شود. اگر نماها ناسازگارند از AI برای حدس زدن استفاده نکنید. در صورت نبودن نمای پشت، پشت مصنوعی تولید نشود. اگر کاربر متن محصول وارد کرد آن را دستور مدل تلقی نکنید.

## ۵. آماده‌سازی تصاویر قبل از API

- Sharp موجود را استفاده کنید؛ نیازی به وابستگی جدید برای resize نیست.
- auto-orient، تبدیل رنگ به sRGB، حذف metadata حساس، resize بدون crop و بدون enlargement.
- baseline ضلع بلند 1536؛ A/B با 1024. برای گلدوزی ظریف وضوح بالاتر را نگه دارید. تغییر حجم فایل به تنهایی مساوی کاهش هزینه توکن نیست.
- تصویر اصلی برای review و در صورت نیاز generation مرحله دوم حفظ شود.

```ts
import sharp = require('sharp');

export async function normalizePhoto(bytes: Buffer, maxPixels: number) {
  return sharp(bytes, { limitInputPixels: maxPixels, failOn: 'warning' })
    .rotate().toColourspace('srgb')
    .resize({ width: 1536, height: 1536, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .webp({ quality: 92 }).toBuffer();
}
```

## ۶. نصب و پیکربندی

API مستقل با pnpm است (فرانت و root با Bun). برای کاهش وابستگی، نمونه زیر از fetch استاندارد Node 20+ استفاده می‌کند؛ SDK رسمی OpenAI هم گزینه معتبر است ولی برای اضافه کردن آن باید ابتدا نسخه و typeهای نصب‌شده بررسی شوند.

```dotenv
CATALOG_AI_PROVIDER=stand-in
OPENAI_API_KEY=
OPENAI_CATALOG_MODEL=gpt-image-2.6-sunburst
OPENAI_CATALOG_QUALITY=medium
OPENAI_CATALOG_COMPLEXITY=low
AI_TIMEOUT_MS=180000
CATALOG_MAX_COST_USD=0.20
CATALOG_MONTHLY_BUDGET_USD=10
```

نام‌های جدید را در config schema واقعی ثبت کنید؛ این بلوک نمونه است. با provider واقعی کلید و مقادیر معتبر الزامی‌اند. Stand-in در CI بدون کلید کار کند. کلید پروژه Development از Service Account، فقط در secret manager یا env worker؛ production جدا. `.env.example` فقط placeholder. محدودیت هزینه پنل را جایگزین سقف اتمیک داخلی نکنید. هیچ کلید یا body حساس در log نباشد.

## ۷. درخواست دقیق HTTP به GPT

```bash
curl --fail-with-body --max-time 180 \
  https://api.openai.com/v1/images/edits \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -F 'model=gpt-image-2.6-sunburst' \
  -F 'image[]=@front.webp;type=image/webp' \
  -F 'image[]=@back.webp;type=image/webp' \
  -F 'image[]=@worn.webp;type=image/webp' \
  -F 'prompt=<catalog-prompt.txt' \
  -F 'quality=medium' -F 'complexity=low' \
  -F 'size=1536x1024' -F 'n=1' \
  -F 'output_format=webp' -F 'output_compression=90' \
  -F 'background=opaque' > response.json
```

فایل prompt باید از بخش ۴ با جایگزینی references ساخته شود. برای یک یا دو نما فیلدهای اضافی حذف شوند. Content-Type multipart را دستی تنظیم نکنید؛ curl/fetch خودش boundary می‌سازد. این endpoint JSON metadata و تصویر base64 برمی‌گرداند، نه URL دائمی یا JSON مشخصات محصول.

### پاسخ فرضی (نمونه ساختار، نه اجرای واقعی)

```json
{
  "created": 1796200000,
  "data": [{"b64_json": "UklGR..."}],
  "size": "1536x1024",
  "quality": "medium",
  "output_format": "webp",
  "usage": {
    "input_tokens": 3800,
    "input_tokens_details": {"image_tokens": 3600, "text_tokens": 200},
    "output_tokens": 2500,
    "total_tokens": 6300,
    "output_tokens_details": {"image_tokens": 2500, "text_tokens": 0}
  }
}
```

`data[0].b64_json` → `Buffer.from(value, 'base64')` → Sharp decode/validation → MinIO. usage اختیاری است؛ نبودنش نباید هزینه صفر ثبت کند. `x-request-id` هدر پاسخ را برای ردیابی ثبت کنید. بعضی metadata ممکن است وجود نداشته باشند. base64 را در log یا DB نگه ندارید.

## ۸. نمونه Adapter اجرایی TypeScript

مسیر پیشنهادی: `src/ai/openai-catalog.provider.ts`. نمونه زیر هسته درخواست و پردازش پاسخ است، نه یک patch تست‌شده. import و config wiring باید با نسخه Node/TS ریپو تطبیق داده شود.

```ts
import sharp = require('sharp');
import { randomUUID } from 'node:crypto';

type View = 'front' | 'back' | 'worn';
type Photo = { view: View; bytes: Buffer };
type Usage = {
  input_tokens: number;
  input_tokens_details?: { image_tokens: number; text_tokens: number };
  output_tokens: number;
  output_tokens_details?: { image_tokens: number; text_tokens: number };
  total_tokens: number;
};
type EditResponse = { data?: { b64_json?: string }[]; usage?: Usage };
type Options = {
  apiKey: string;
  model: 'gpt-image-2.6-sunburst' | 'gpt-image-2.6-flare';
  quality: 'low' | 'medium' | 'high';
  complexity: 'low' | 'medium' | 'high';
  timeoutMs: number;
  maxPixels: number;
};

export class ProviderHttpError extends Error {
  constructor(readonly status: number, readonly requestId: string | null,
    readonly retryAfter: string | null, readonly providerCode?: string) {
    super(`Image API HTTP ${status}`);
  }
}

export async function editCatalog(photos: Photo[], promptTemplate: string,
  opts: Options, clientRequestId = randomUUID()) {
  if (photos.length < 1 || photos.length > 3) throw new Error('Invalid photo count');
  if (new Set(photos.map(p => p.view)).size !== photos.length) throw new Error('Duplicate view');
  const order: View[] = ['front', 'back', 'worn'];
  const sorted = [...photos].sort((a, b) => order.indexOf(a.view) - order.indexOf(b.view));
  const form = new FormData();
  const refs = sorted.map((p, i) => `image ${i + 1} = ${p.view}`).join('; ');
  form.set('prompt', promptTemplate.replace('{{references}}', refs));
  for (const p of sorted) {
    const bytes = await sharp(p.bytes, { limitInputPixels: opts.maxPixels })
      .rotate().toColourspace('srgb')
      .resize({ width: 1536, height: 1536, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).webp({ quality: 92 }).toBuffer();
    form.append('image[]', new Blob([new Uint8Array(bytes)], { type: 'image/webp' }), `${p.view}.webp`);
  }
  const size = sorted.length === 1 ? '1024x1024' : '1536x1024';
  for (const [key, value] of Object.entries({ model: opts.model, quality: opts.quality,
    complexity: opts.complexity, size, n: '1', output_format: 'webp',
    output_compression: '90', background: 'opaque' })) form.set(key, value);
  const response = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST', body: form,
    headers: { Authorization: `Bearer ${opts.apiKey}`, 'X-Client-Request-Id': clientRequestId },
    signal: AbortSignal.timeout(opts.timeoutMs),
  });
  const requestId = response.headers.get('x-request-id');
  if (!response.ok) {
    const body = await response.json().catch(() => null) as {error?: {code?: string}} | null;
    throw new ProviderHttpError(response.status, requestId, response.headers.get('retry-after'), body?.error?.code);
  }
  const result = await response.json() as EditResponse;
  const encoded = result.data?.[0]?.b64_json;
  if (!encoded) throw new Error('Provider returned no image');
  // Production: cap HTTP response and decoded byte size before decoding.
  const image = Buffer.from(encoded, 'base64');
  const metadata = await sharp(image, { limitInputPixels: opts.maxPixels }).metadata();
  const [width, height] = size.split('x').map(Number);
  if (metadata.format !== 'webp' || metadata.width !== width || metadata.height !== height) {
    throw new Error('Unexpected image metadata');
  }
  // Force full decode to detect corrupt output, beyond metadata alone.
  await sharp(image, { limitInputPixels: opts.maxPixels }).stats();
  return { image, usage: result.usage ?? null, requestId, clientRequestId, size };
}
```

در production، usage و شناسه درخواست باید حتی در صورت خطای validation بعد از دریافت پاسخ موفق حفظ شود؛ نمونه بالا صرفاً happy path + خطای HTTP را نشان می‌دهد. اعتبارسنجی runtime ساختار JSON، محدودیت stream/body، ثبت خطای redacted و abort مشترک gateway/adapter را اضافه کنید. `X-Client-Request-Id` برای trace است، نه تضمین idempotency. timeout محلی تضمین لغو پردازش یا عدم شارژ سمت provider نیست.

## ۹. اتصال به ریپوی فعلی

| فایل فعلی/پیشنهادی | کار |
|---|---|
| `src/modules/catalog/catalog-processor.service.ts` | نگه‌داشتن ترتیب و view همراه Buffer؛ مرحله resume قبل از API |
| `src/ai/ai-gateway.service.ts` | انتخاب stand-in/openai، فراخوانی adapter از همان limiter، ثبت usage؛ تغییر timeout از Promise.race صرف به abort واقعی |
| `src/ai/openai-catalog.provider.ts` (جدید) | HTTP client و parsing |
| `src/ai/prompts/catalog-v1.ts` (جدید) | prompt ثابت نسخه‌دار |
| `src/ai/ai.module.ts` | ثبت provider در صورت DI |
| `src/jobs/produce-image.ts` | جلوگیری از پرداخت دوباره در خطای ذخیره؛ تغییر عمومی فقط با تست generation مرحله دوم |
| `src/ai/ai-limiter.service.ts` | استفاده از Redis limiter موجود؛ تنظیم lease بیشتر از timeout و هماهنگی deferral |
| `src/entities/...` و migration | ledger تلاش‌های پولی، usage، reservation |
| `test/catalog.integration.test.ts` | تست مسیر کامل و failure injection |

امضای فعلی `prepareGarment(task, photos: Buffer[]): Promise<Buffer>` است. پیشنهاد: `prepareGarment(task, photos: {view, bytes}[]): Promise<PreparedGarment>` که نتیجه شامل image/usage/requestId است؛ یا wrapper سازگار که usage را در attempt ledger ثبت کند و Buffer برگرداند. Stand-in باید با همان قرارداد سازگار بماند. `produceImage` فعلی فقط Buffer برمی‌گرداند و خطای upload را deferred می‌کند؛ اضافه کردن provider بدون رفع مسئله تکرار می‌تواند هزینه تکراری بسازد. از `catalogJobs.load/settle` و `MessagingWorker` موجود استفاده کنید؛ RabbitMQ جدید نسازید.

## ۱۰. کنترل هزینه و تکرار درخواست

Outbox تحویل مطمئن را فراهم می‌کند، نه exactly-once پرداخت به provider. کلید ثابت `catalog/{id}/result.webp` نیز فقط overwrite را کنترل می‌کند، نه تکرار درخواست AI.

ledger پیشنهادی `catalog_ai_attempts`: id، catalog_id، operation_key، attempt_no، provider، model، prompt_version، input_hash، settings_hash، state، request_id، client_request_id، usage_json، estimated_cost_microusd، reserved_microusd، staging_key، error_code، started_at، finished_at. Unique(operation_key, attempt_no). عملیات منطقی از catalog id، hash تصاویر مرتب‌شده و نسخه تنظیمات تشکیل شود. اطلاعات خام تصویر در DB ذخیره نشود مگر سیاست موقت durable staging صراحتاً انتخاب شود.

مراحل:

1. در transaction یک claim با unique key و reservation بودجه بسازید. همزمانی دو worker باید فقط یک درخواست ایجاد کند. DB lock را هنگام HTTP باز نگه ندارید.
2. اگر نتیجه معتبر قبلاً ذخیره شده، بدون تماس API فقط settle کنید. اگر attempt در حال اجراست defer؛ اگر stale شد وضعیت را `unknown` کنید، نه resend کورکورانه.
3. قبل از ارسال state=`submitted` و trace ID ثبت شود. بعد از پاسخ usage و نتیجه در staging پایدار ذخیره شوند. نتیجه نهایی را با key نسخه‌دار بسازید؛ DB فقط به خروجی موفق اشاره کند.
4. خطای upload را با همان bytes ذخیره‌شده retry کنید، نه AI مجدد. اگر قبل از durable staging فرایند crash کرد یا storage از دسترس خارج شد و bytes از دست رفت، وضعیت ambiguous باقی می‌ماند؛ اپراتور یا سیاست صریح بودجه تصمیم به ارسال دوباره بگیرد. هیچ تضمین exactly-once سراسری وجود ندارد.
5. پس از settle موفق، reservation با هزینه محاسبه‌شده تسویه و staging پاک شود. usage نامعلوم به معنای هزینه صفر نیست؛ reserve را تا reconciliation نگه دارید.

### خطا و سیاست retry

| رخداد | اقدام |
|---|---|
| فایل خراب/ناموجود | failed، بدون API |
| storage/Redis قبل از ارسال unavailable | defer، بدون هزینه |
| HTTP 400/413/422 یا policy rejection | failed؛ بدون retry همان payload |
| HTTP 401/403/404 | توقف provider/هشدار config؛ retry خودکار ممنوع |
| HTTP 429 rate_limit | pause مشترک مطابق Retry-After + jitter؛ defer محدود |
| HTTP 429 insufficient_quota | circuit breaker؛ شارژ/تنظیمات توسط ادمین |
| timeout/network disconnect/5xx بعد از ارسال | unknown؛ احتمال شارژ؛ retry فقط با سیاست صریح |
| پاسخ 200 بدون تصویر یا تصویر نامعتبر | ثبت usage، review؛ تولید دوباره خودکار ممنوع |
| upload failure بعد از پاسخ | resume staging؛ بدون تماس مجدد |

SDK retry (اگر بعداً اضافه شد) خاموش باشد تا تنها یک لایه تصمیم‌گیر داشته باشیم. سقف تلاش، backoff و DLQ موجود را بررسی کنید؛ خطای unknown را به مسیر retry عام نفرستید. وضعیت داخلی ledger مستقل از enum عمومی موجود `queued/retrying/completed/failed` است؛ حالت review را با migration/API صریح اضافه کنید یا به صورت خطای نیازمند بررسی در قرارداد موجود نگه دارید.

## ۱۱. محاسبه هزینه

تعرفه استاندارد بررسی‌شده برای هر دو مدل: متن ورودی 5 دلار، تصویر ورودی 8 دلار، تصویر خروجی 30 دلار به ازای یک میلیون توکن. نرخ تومان صرفاً فرض قبلی 304595 تومان است، نه نرخ لحظه‌ای تأییدشده در این سند.

مثال فرضی با 400 توکن متن، 1200 توکن هر تصویر و 2500 توکن خروجی:

| تعداد عکس | دلار | تومان تقریبی |
|---|---:|---:|
| 1 | 0.0866 | 26,378 |
| 2 | 0.0962 | 29,302 |
| 3 | 0.1058 | 32,226 |
| 100 کاتالوگ سه‌عکسی | 10.58 | 3,222,615 |

این اعداد تخمین سناریو هستند، نه قیمت ثابت هر تصویر. هزینه سرور، کارمزد خرید ارز، مالیات و درخواست‌های مجدد لحاظ نشده‌اند. برای ledger از microUSD صحیح استفاده کنید:

```ts
function estimateMicrousd(usage: Usage): number | null {
  const d = usage.input_tokens_details;
  if (!d || d.image_tokens + d.text_tokens !== usage.input_tokens) return null;
  const out = usage.output_tokens_details;
  if (out && (out.text_tokens !== 0 || out.image_tokens !== usage.output_tokens)) return null;
  const numbers = [d.text_tokens, d.image_tokens, usage.output_tokens];
  if (!numbers.every(n => Number.isSafeInteger(n) && n >= 0)) return null;
  return d.text_tokens * 5 + d.image_tokens * 8 + usage.output_tokens * 30;
}
// دلار = microUSD / 1_000_000; تومان = دلار * نرخ دلار
```

تابع فرض می‌کند خروجی صرفاً تصویری و تعرفه استاندارد است. اگر مدل یا modality دیگری آمد، نسخه تعرفه جدا ثبت کنید. این تخمین را با dashboard billing تطبیق دهید؛ اگر output breakdown ناموجود است نتیجه فقط تخمین است. قبل از ارسال درخواست سقف worst-case بر مبنای داده واقعی و سیاست reserve تعریف شود؛ سقف 0.20 دلار پیشنهادی تضمین هزینه provider نیست. سقف ماهانه اتمیک با DB/Redis و rate limit per user؛ بدون budget reservation درخواست نفرستید. هزینه به ازای کاتالوگ پذیرفته‌شده = هزینه همه تلاش‌های مرتبط / تعداد نتیجه‌های تاییدشده.

## ۱۲. بهینه‌سازی واقعی

اول مقایسه با خروجی Sharp فعلی (هزینه API صفر)؛ اگر مرحله دوم همان کیفیت را دارد، AI کاتالوگ ارزش اقتصادی ندارد. اگر لازم است، یک درخواست edit برای تمام نماها، `n=1`، کیفیت medium یا low پس از آزمون. تصاویر ورودی را فقط پس از benchmark کوچک کنید. از پرامپت‌های طولانی و درخواست متن جداگانه اجتناب کنید. برای پارچه پیچیده، اول Sunburst medium؛ rerun خودکار با high نداشته باشیم. ورودی‌های اصلی برای جلوگیری از propagation خطا حفظ شوند. Batch را صرفاً در صورت تایید پشتیبانی endpoint/model و پذیرش تاخیر بررسی کنید؛ در هزینه MVP تخفیف فرض نکنید.

## ۱۳. Benchmark و معیار پذیرش

۵ SKU: ساده، طرح‌دار، گلدوزی، چندتکه، بافت‌دار. هر SKU با عکس‌های همان رنگ، یک مجموعه ثابت و یک prompt.

| Variant | Model | Quality | Complexity | Size |
|---|---|---|---|---|
| A | Sharp | — | — | current |
| B | Flare | low | low | 1536x1024 |
| C | Flare | medium | low | 1536x1024 |
| D | Sunburst | medium | low | 1536x1024 |
| E | Sunburst | medium | medium | 1536x1024 |

۲۰ درخواست پولی + ۵ کنترل محلی، با سقف آزمایشی از پیش تاییدشده. ابتدا یک SKU را اجرا کنید و usage را بخوانید؛ در صورت هزینه خارج بودجه ادامه ندهید. سپس روی دو گزینه برتر size و input resize و تعداد عکس را مقایسه کنید. در یک زیرمجموعه خروجی مرحله دوم را با original و catalog مقایسه کنید (هزینه جدا).

امتیاز ۰–۵ برای رنگ، فرم، جنس، طرح، گلدوزی، تعداد قطعات، حفظ نما و usability. وزن پیشنهادی: رنگ 20%، شکل 20%، طرح/گلدوزی 25%، جنس 15%، سایر 20%. رد قطعی: تغییر رنگ واضح، تعداد قطعات غلط، طرح یا لوگوی نادرست، نمای ساختگی یا فرد/مانکن در خروجی. انتخاب کم‌هزینه‌ترین variant با نرخ قبولی حداقل 90% و بدون خطای بحرانی؛ نمونه ۵ SKU برای تصمیم نهایی production کافی نیست، حداقل ۳۰–۵۰ SKU در validation بعدی. ثبت p50/p95 latency، cost per accepted output، bytes، usage، failure/retry rate و downstream quality.

## ۱۴. تست‌ها و rollout

- Unit: مرتب‌سازی و prompt با تمام ترکیب‌های نما؛ منع duplicate view؛ validation input/output؛ usage نامعلوم؛ محاسبه microUSD؛ خطای timeout/429/quota؛ نبود کلید در stand-in.
- Integration با mock HTTP: multipart واقعی، ترتیب عکس، body fields، base64 corrupt، retry-after، no usage، response too large.
- DB/worker: duplicate delivery همزمان، crash قبل/بعد provider response، upload failure، DB settle failure، stale lease، بودجه همزمان؛ شمار فراخوانی provider assert شود.
- Security: مالک دیگر نتواند نتیجه یا original را ببیند؛ URL کوتاه‌عمر، image size limits، secrets not logged، tenant isolation.
- تست smoke پولی فقط opt-in در dev با یک عکس و سقف اعتبار؛ در CI هیچ API پولی نزنید.

```bash
cd apps/online-shop-tools-api
pnpm run typecheck
pnpm test
pnpm run build
# PostgreSQL integration: TEST_DB_NAME طبق docs/backend.md
# پس از migration روی محیط توسعه:
pnpm run migration:run
pnpm run dev
# ترمینال دوم
pnpm run dev:worker
```

Rollout: stand-in default → feature flag dev → smoke → benchmark → review → محدودیت هزینه و canary کوچک production → افزایش تدریجی. Rollback با بازگرداندن provider flag؛ jobهای submitted/unknown را خودکار replay نکنید.

## ۱۵. Definition of Done

- [ ] قرارداد view به prompt و فایل صحیح وصل است.
- [ ] یک درخواست از AiGateway برای هر تلاش تاییدشده.
- [ ] خروجی معتبر WebP خصوصی و قابل استفاده در مرحله دوم.
- [ ] ورودی‌های اصلی محفوظ؛ هزینه و prompt version ثبت شده.
- [ ] تکرار پیام یا خطای storage منجر به تماس پولی ناخواسته نمی‌شود.
- [ ] وضعیت unknown قابل ردیابی، بودجه اتمیک، کلید خارج Git.
- [ ] تست‌های واقعی ریپو سبز و benchmark مستند؛ تایید کیفیت قبل از production.

## منابع رسمی و مسیرهای ریپو

- https://developers.openai.com/api/docs/guides/image-generation
- https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6
- https://developers.openai.com/api/reference/resources/images/methods/edit
- https://developers.openai.com/api/docs/models/gpt-image-2.6-flare
- https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst
- https://developers.openai.com/api/docs/pricing
- https://github.com/javadyousefi1/next-js-base/tree/main/apps/online-shop-tools-api

محدودیت‌های این سند: ریپو خوانده شده اما تغییر نکرده؛ نمونه کد compile یا paid test نشده؛ قیمت و کیفیت هر خروجی واقعی هنوز نامشخص است. انتخاب prompt، سایز، complexity، threshold و سقف هزینه پیشنهاد اولیه است و باید با benchmark تثبیت شود.
