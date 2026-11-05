import type { AssessmentForm, Question } from '@/types/assessment';
import { AssessmentFormWorkflow, AssessmentType, QuestionType } from '@/types/assessment';
import type { FAQItem } from '@/lib/types/content';

/**
 * شناسه‌ی منبع درخواست‌های لندینگ تزریقات مناطق تهران.
 * این مقدار در فیلد `landingPage` درخواست ذخیره می‌شود و در پنل مدیریت
 * (Inbox درخواست‌های بدون ثبت‌نام) قابل جست‌وجو است.
 */
export const TEHRAN_INJECTION_LANDING_SOURCE = 'TehranInjectionAreasLanding';

/**
 * کد فرم اختصاصی این لندینگ در «آزمون‌ساز» (Form Engine).
 * همین فرم در پنل مدیریت قابل ویرایش است و از طریق
 * `/api/public/forms/guest-service-request?code=...` خوانده می‌شود.
 */
export const TEHRAN_INJECTION_FORM_CODE = 'tehran-injection-areas-v1';

export type TehranRegionKey = 'north' | 'south' | 'east' | 'west';

export type TehranRegionTone = 'teal' | 'sky' | 'amber' | 'rose';

export interface TehranRegion {
  key: TehranRegionKey;
  /** نام کوتاه منطقه (مطابق متن گزینه‌های فرم) */
  label: string;
  /** عنوان H2 اختصاصی هر منطقه برای سئوی محلی */
  title: string;
  /** یک جمله‌ی معرفی کوتاه برای کارت */
  tagline: string;
  /** توضیح اختصاصی هر منطقه درباره روند ثبت درخواست و هماهنگی اعزام */
  description: string;
  /** نمونه محله‌های قابل بررسی (تأیید نهایی پوشش بر عهده تیم عملیاتی است) */
  neighborhoods: string[];
  tone: TehranRegionTone;
}

export const TEHRAN_REGIONS: TehranRegion[] = [
  {
    key: 'north',
    label: 'شمال تهران',
    title: 'تزریقات در منزل شمال تهران',
    tagline: 'از تجریش و نیاوران تا زعفرانیه و پاسداران',
    description:
      'اگر در محله‌های شمال تهران ساکن هستید، کافی است منطقه را انتخاب کنید و محله خود را مشخص کنید. پس از ثبت درخواست، کارشناس سالمندیار محدوده و زمان مراجعه را بررسی می‌کند و سپس امکان اعزام پرستار تزریقات را با شما هماهنگ می‌کند.',
    neighborhoods: ['تجریش', 'نیاوران', 'فرمانیه', 'زعفرانیه', 'ولنجک', 'الهیه', 'قیطریه', 'دارآباد', 'اقدسیه', 'پاسداران'],
    tone: 'teal',
  },
  {
    key: 'south',
    label: 'جنوب تهران',
    title: 'تزریقات در منزل جنوب تهران',
    tagline: 'از نازی‌آباد و جوادیه تا شهرری و افسریه',
    description:
      'برای محله‌های جنوب تهران، درخواست را با انتخاب منطقه و محله ثبت کنید. تیم پشتیبانی پس از بررسی آدرس و نوع تزریق، زمان مراجعه پرستار را هماهنگ می‌کند. اگر محله شما در فهرست نبود، نام آن را به‌صورت دستی وارد کنید تا بررسی شود.',
    neighborhoods: ['نازی‌آباد', 'جوادیه', 'خزانه', 'شوش', 'شهرری', 'یافت‌آباد', 'خانی‌آباد', 'عبدل‌آباد', 'مولوی', 'افسریه'],
    tone: 'rose',
  },
  {
    key: 'east',
    label: 'شرق تهران',
    title: 'تزریقات در منزل شرق تهران',
    tagline: 'از تهرانپارس و نارمک تا هفت‌حوض و لویزان',
    description:
      'در شرق تهران می‌توانید تزریق آمپول، انسولین، انوکساپارین یا سرم‌تراپی را در منزل درخواست کنید. فرآیند ساده است: منطقه، محله، نوع تزریق و زمان موردنیاز را مشخص می‌کنید و همکاران ما برای هماهنگی اعزام با شما تماس می‌گیرند.',
    neighborhoods: ['تهرانپارس', 'نارمک', 'هفت‌حوض', 'پیروزی', 'حکیمیه', 'تهران‌نو', 'مجیدیه', 'نیروهوایی', 'لویزان', 'دلاوران'],
    tone: 'amber',
  },
  {
    key: 'west',
    label: 'غرب تهران',
    title: 'تزریقات در منزل غرب تهران',
    tagline: 'از صادقیه و پونک تا شهرک غرب و سعادت‌آباد',
    description:
      'برای محدوده غرب تهران، پس از انتخاب منطقه و محله، نوع تزریق و زمان موردنظر را وارد کنید. کارشناس سالمندیار جزئیات درخواست را بررسی می‌کند و در صورت تأیید شرایط، امکان اعزام پرستار در همان محدوده را اطلاع می‌دهد.',
    neighborhoods: ['صادقیه', 'پونک', 'جنت‌آباد', 'شهران', 'شهرک اکباتان', 'تهرانسر', 'مرزداران', 'ستارخان', 'شهرک غرب', 'سعادت‌آباد'],
    tone: 'sky',
  },
];

export interface InjectionTypeOption {
  key: string;
  /** برچسب کارت؛ دقیقاً همان متن گزینه در فرم مدیریت‌شده */
  label: string;
  description: string;
  icon: string;
}

/** فقط خدماتی که ارائه ایمن و عملیاتی آن‌ها در خانه قابل بررسی است. */
export const INJECTION_TYPES: InjectionTypeOption[] = [
  {
    key: 'im',
    label: 'تزریق آمپول عضلانی',
    description: 'شایع‌ترین نوع تزریق مانند مسکن‌ها و ویتامین‌ها؛ با رعایت کامل اصول کنترل عفونت.',
    icon: 'syringe',
  },
  {
    key: 'sc',
    label: 'تزریق زیرجلدی',
    description: 'تزریق در لایه زیر پوست برای داروهایی که باید آهسته جذب شوند.',
    icon: 'droplet',
  },
  {
    key: 'enoxaparin',
    label: 'تزریق انوکساپارین',
    description: 'تزریق ضدانعقاد (هپارین کم‌وزن) با دوز و دستور پزشک و ثبت دقیق زمان تزریق.',
    icon: 'shield',
  },
  {
    key: 'insulin',
    label: 'تزریق انسولین',
    description: 'تزریق انسولین طبق برنامه درمانی؛ مناسب سالمندانی که خودشان قادر به تزریق نیستند.',
    icon: 'pill',
  },
  {
    key: 'iv',
    label: 'تزریق وریدی',
    description: 'تزریق از مسیر وریدی که نیازمند بررسی شرایط و دستور پزشک است.',
    icon: 'activity',
  },
  {
    key: 'serum',
    label: 'سرم‌تراپی در منزل',
    description: 'وصل و کنترل سرم با پایش علائم حیاتی در طول خدمت.',
    icon: 'drip',
  },
  {
    key: 'other',
    label: 'سایر تزریقات تجویزشده',
    description: 'اگر تزریق دیگری بنا به تجویز پزشک لازم است، در توضیحات درخواست را بنویسید.',
    icon: 'plus',
  },
];

/** پیام‌های ثابت صفحات (برای بازاستفاده در چند بخش) */
export const TEHRAN_INJECTION_NOTES = {
  coverageDisclaimer:
    'فهرست محله‌ها نمونه‌ای برای انتخاب سریع است. پوشش نهایی هر محله و امکان اعزام در زمان دلخواه، پس از بررسی درخواست توسط کارشناسان سالمندیار تأیید می‌شود.',
  prescriptionDisclaimer:
    'ثبت درخواست بدون نسخه به‌معنای تأیید انجام خدمت نیست؛ انجام تزریق تنها پس از بررسی شرایط و دستور پزشک امکان‌پذیر است.',
  openMapDisclaimer:
    'نقشه این صفحه شماتیک و صرفاً برای انتخاب منطقه است و مرز رسمی مناطق جغرافیایی شهر تهران را نشان نمی‌دهد.',
};

const buildFaqs = (items: Array<{ question: string; answer: string }>): FAQItem[] =>
  items.map((item, index) => ({ id: index + 1, displayOrder: index, ...item }));

export const TEHRAN_INJECTION_FAQS: FAQItem[] = buildFaqs([
  {
    question: 'آیا در تمام مناطق تهران خدمات تزریقات ارائه می‌شود؟',
    answer:
      'درخواست تزریقات در چهار محدوده شمال، جنوب، شرق و غرب تهران قابل ثبت است. پس از ثبت درخواست، کارشناسان سالمندیار آدرس، نوع تزریق و زمان موردنظر را بررسی می‌کنند و در صورت امکان‌پذیر بودن، اعزام پرستار را هماهنگ می‌کنند.',
  },
  {
    question: 'چگونه در شمال تهران پرستار تزریقات درخواست کنیم؟',
    answer:
      'در بخش انتخاب منطقه، «شمال تهران» را انتخاب کنید، محله خود را از فهرست برگزینید (یا نام آن را وارد کنید)، نوع تزریق و زمان موردنیاز را مشخص کنید و شماره تماس خود را ثبت کنید. سپس کارشناسان برای هماهنگی با شما تماس می‌گیرند.',
  },
  {
    question: 'خدمات تزریقات در غرب تهران چگونه هماهنگ می‌شود؟',
    answer:
      'پس از ثبت درخواست برای محدوده غرب تهران، جزئیات درخواست بررسی و زمان پیشنهادی برای مراجعه با شما نهایی می‌شود. اگر در آن زمان امکان اعزام در محدوده انتخابی فراهم نباشد، کارشناسان گزینه‌های جایگزین را با شما در میان می‌گذارند.',
  },
  {
    question: 'آیا در شرق و جنوب تهران نیز امکان ثبت درخواست وجود دارد؟',
    answer:
      'بله، برای محدوده‌های شرق و جنوب تهران نیز می‌توانید درخواست ثبت کنید. این لندینگ فقط برای همین چهار محدوده طراحی شده و پس از ثبت، بررسی و هماهنگی توسط تیم پشتیبانی انجام می‌شود.',
  },
  {
    question: 'هزینه تزریق آمپول در منزل چقدر است؟',
    answer:
      'هزینه نهایی به نوع تزریق، تعداد مراجعه، منطقه و فاصله، زمان مراجعه، تجهیزات موردنیاز و شرایط بیمار بستگی دارد. به همین دلیل مبلغی به‌صورت قطعی روی سایت اعلام نمی‌شود؛ پس از ثبت درخواست، هزینه به‌صورت شفاف اعلام و پیش از انجام خدمت تأیید می‌شود.',
  },
  {
    question: 'آیا برای تزریقات نسخه پزشک نیاز است؟',
    answer:
      'برای بسیاری از تزریقات، دستور یا نسخه پزشک ضروری است. شما می‌توانید وضعیت نسخه خود را در مرحله «مشخصات درخواست» انتخاب کنید؛ حتی اگر نسخه همراه ندارید، درخواست ثبت می‌شود و کارشناسان شرایط را بررسی می‌کنند.',
  },
  {
    question: 'آیا امکان تزریق انسولین در منزل وجود دارد؟',
    answer:
      'بله، تزریق انسولین یکی از خدمات قابل درخواست است. برای هماهنگی بهتر، برنامه درمانی، دوز و زمان‌بندی تزریق را در توضیحات درخواست ذکر کنید.',
  },
  {
    question: 'آیا سرم‌تراپی در منزل انجام می‌شود؟',
    answer:
      'سرم‌تراپی در منزل با تجویز و تعیین دستور پزشک انجام می‌شود و پرستار در طول خدمت وضعیت بیمار را کنترل می‌کند. اگر سرم‌تراپی برای شما تجویز شده است، آن را در درخواست مشخص کنید.',
  },
  {
    question: 'چطور زمان اعزام پرستار را هماهنگ کنیم؟',
    answer:
      'در مرحله «مشخصات درخواست» زمان موردنیاز را انتخاب می‌کنید (مثلاً همین امروز یا زمان دلخواه). پس از ثبت، کارشناسان زمان دقیق مراجعه را با شما نهایی می‌کنند.',
  },
  {
    question: 'آیا امکان ثبت درخواست بدون ثبت‌نام وجود دارد؟',
    answer:
      'بله. برای ثبت درخواست تزریقات نیازی به ساخت حساب کاربری نیست؛ فقط نام، شماره موبایل و مشخصات درخواست را وارد می‌کنید و کد پیگیری دریافت می‌کنید.',
  },
]);

export const TEHRAN_INJECTION_PRICING_FACTORS: Array<{ title: string; description: string }> = [
  { title: 'نوع تزریق', description: 'آمپول عضلانی، زیرجلدی، وریدی، انسولین و سرم‌تراپی هرکدام شرایط و زمان متفاوتی دارند.' },
  { title: 'تعداد دفعات مراجعه', description: 'تزریق یک‌باره یا دوره‌ای (چند روز / چند هفته) بر هزینه کل اثر می‌گذارد.' },
  { title: 'منطقه و فاصله', description: 'محدوده شمال، جنوب، شرق یا غرب تهران و فاصله تا محل شما روی زمان رفت‌وآمد اثر دارد.' },
  { title: 'زمان مراجعه', description: 'درخواست‌های فوری، ساعات پایانی شب یا روزهای تعطیل شرایط متفاوتی دارند.' },
  { title: 'تجهیزات و لوازم مصرفی', description: 'در برخی موارد نیاز به سرم، ست، آنژیوکت یا لوازم مصرفی اختصاصی است.' },
  { title: 'شرایط خاص بیمار', description: 'سالمند بستری در منزل یا بیمار نیازمند مراقبت ویژه، زمان و دقت بیشتری می‌طلبد.' },
];

export const TEHRAN_INJECTION_TRUST_ITEMS: Array<{ title: string; description: string }> = [
  { title: 'بررسی صلاحیت پرستاران', description: 'پرستاران پیش از اعزام از نظر مدارک، صلاحیت حرفه‌ای و سابقه بررسی می‌شوند.' },
  { title: 'رعایت اصول کنترل عفونت', description: 'استفاده از لوازم استریل و رعایت اصول ایمنی و بهداشت در تمام مراحل تزریق.' },
  { title: 'تجهیزات و لوازم مصرفی مناسب', description: 'لوازم مصرفی مطابق نوع تزریق و دستور پزشک انتخاب و به‌صورت ایمن استفاده می‌شود.' },
  { title: 'هماهنگی پیش از اعزام', description: 'قبل از مراجعه پرستار، زمان و شرایط خدمت با شما نهایی و تأیید می‌شود.' },
  { title: 'شفافیت هزینه', description: 'هزینه پیش از انجام خدمت اعلام می‌شود و بدون تأیید شما خدمتی انجام نمی‌گیرد.' },
  { title: 'امکان پیگیری درخواست', description: 'برای هر درخواست کد پیگیری صادر می‌شود و وضعیت آن قابل پیگیری است.' },
  { title: 'رعایت دستورات پزشک', description: 'تزریق صرفاً طبق دستور پزشک و دوز تعیین‌شده انجام می‌شود.' },
];

const buildFallbackMcqOptions = (items: string[]): Question['options'] =>
  items.map((text, index) => ({ id: index + 1, text, value: index + 1, order: index }));

/**
 * فرم جایگزین (fallback) برای زمانی که فرم مدیریت‌شده در آزمون‌ساز هنوز فعال نشده
 * یا API در دسترس نیست. کلیدها، ترتیب مراحل و برچسب گزینه‌ها باید با فرم
 * seed‌شده در بک‌اند (`tehran-injection-areas-v1`) یکسان باشند.
 */
export const TEHRAN_INJECTION_FALLBACK_FORM: AssessmentForm = {
  id: -1,
  code: TEHRAN_INJECTION_FORM_CODE,
  title: 'درخواست تزریقات در منزل – مناطق تهران',
  description: 'ثبت درخواست تزریقات در منزل برای چهار محدوده شمال، جنوب، شرق و غرب تهران',
  type: AssessmentType.PatientFamily,
  targetTypes: [AssessmentType.PatientFamily],
  isActive: true,
  workflow: AssessmentFormWorkflow.GuestServiceRequest,
  version: 1,
  isDefault: false,
  introTitle: 'درخواست پرستار تزریقات در منزل',
  introDescription: 'منطقه و محله خود را انتخاب کنید و مشخصات تزریق را کوتاه بنویسید؛ کد پیگیری بلافاصله صادر می‌شود.',
  estimatedDurationMinutes: 2,
  questions: [
    {
      questionId: 1,
      type: QuestionType.MultipleChoice,
      question: 'در کدام محدوده تهران به پرستار تزریقات نیاز دارید؟',
      options: buildFallbackMcqOptions(['شمال تهران', 'جنوب تهران', 'شرق تهران', 'غرب تهران']),
      weight: 1,
      tags: ['city'],
      order: 0,
      questionKey: 'region',
      pageKey: 'region',
      pageTitle: 'منطقه تهران',
      isRequired: true,
    },
    {
      questionId: 2,
      type: QuestionType.ShortAnswer,
      question: 'محله شما کجاست؟',
      options: [],
      weight: 1,
      tags: [],
      order: 1,
      questionKey: 'neighborhood',
      pageKey: 'neighborhood',
      pageTitle: 'محله',
      isRequired: true,
      placeholder: 'نام محله را انتخاب یا وارد کنید',
    },
    {
      questionId: 3,
      type: QuestionType.MultipleChoice,
      question: 'چه نوع تزریقی نیاز دارید؟',
      options: buildFallbackMcqOptions([
        'تزریق آمپول عضلانی',
        'تزریق زیرجلدی',
        'تزریق انوکساپارین',
        'تزریق انسولین',
        'تزریق وریدی',
        'سرم‌تراپی در منزل',
        'سایر تزریقات تجویزشده',
      ]),
      weight: 1,
      tags: ['service_type'],
      order: 2,
      questionKey: 'injection_type',
      pageKey: 'service',
      pageTitle: 'نوع تزریق',
      isRequired: true,
    },
    {
      questionId: 4,
      type: QuestionType.MultipleChoice,
      question: 'چه زمانی به این تزریق نیاز دارید؟',
      options: buildFallbackMcqOptions(['همین امروز', 'تا فردا', 'در روزهای آینده', 'زمان دلخواه (نیاز به مشاوره)']),
      weight: 1,
      tags: ['urgency'],
      order: 3,
      questionKey: 'needed_time',
      pageKey: 'details',
      pageTitle: 'زمان موردنیاز',
      isRequired: true,
    },
    {
      questionId: 5,
      type: QuestionType.MultipleChoice,
      question: 'دریافت‌کننده خدمت چه کسی است؟',
      options: buildFallbackMcqOptions(['خودم', 'پدر یا مادر', 'همسر', 'فرزند', 'سایر']),
      weight: 1,
      tags: [],
      order: 4,
      questionKey: 'recipient',
      pageKey: 'details',
      pageTitle: 'دریافت‌کننده خدمت',
      isRequired: true,
    },
    {
      questionId: 6,
      type: QuestionType.MultipleChoice,
      question: 'وضعیت نسخه یا دستور پزشک چگونه است؟',
      options: buildFallbackMcqOptions([
        'نسخه دارم و قابل ارائه است',
        'نسخه دارم ولی فعلاً همراه ندارم',
        'دستور پزشک شفاهی است',
        'نسخه یا دستور پزشک ندارم',
        'نیاز به بررسی کارشناس دارم',
      ]),
      weight: 1,
      tags: [],
      order: 5,
      questionKey: 'prescription_status',
      pageKey: 'details',
      pageTitle: 'وضعیت نسخه پزشک',
      isRequired: true,
    },
    {
      questionId: 7,
      type: QuestionType.ShortAnswer,
      question: 'نام',
      options: [],
      weight: 1,
      tags: ['contact_first_name'],
      order: 6,
      questionKey: 'contact_first_name',
      pageKey: 'contact',
      pageTitle: 'اطلاعات تماس',
      isRequired: true,
      placeholder: 'نام',
    },
    {
      questionId: 8,
      type: QuestionType.ShortAnswer,
      question: 'نام خانوادگی',
      options: [],
      weight: 1,
      tags: ['contact_last_name'],
      order: 7,
      questionKey: 'contact_last_name',
      pageKey: 'contact',
      pageTitle: 'اطلاعات تماس',
      isRequired: true,
      placeholder: 'نام خانوادگی',
    },
    {
      questionId: 9,
      type: QuestionType.ShortAnswer,
      question: 'شماره موبایل',
      options: [],
      weight: 1,
      tags: ['contact_mobile'],
      order: 8,
      questionKey: 'contact_mobile',
      pageKey: 'contact',
      pageTitle: 'اطلاعات تماس',
      isRequired: true,
      placeholder: 'مثال: 09120000000',
    },
    {
      questionId: 10,
      type: QuestionType.LongAnswer,
      question: 'توضیحات تکمیلی (اختیاری)',
      options: [],
      weight: 1,
      tags: [],
      order: 9,
      questionKey: 'notes',
      pageKey: 'contact',
      pageTitle: 'اطلاعات تماس',
      isRequired: false,
      placeholder: 'آدرس حدودی، نام دارو یا هر نکته دیگری که به هماهنگی کمک می‌کند...',
    },
  ],
};

export const TEHRAN_INJECTION_REQUIRED_QUESTION_KEYS = [
  'region',
  'neighborhood',
  'injection_type',
  'needed_time',
  'recipient',
  'prescription_status',
  'contact_first_name',
  'contact_last_name',
  'contact_mobile',
] as const;
