/* ============================================================
   إعدادات الملف الجمركي — كل الحقول والقوائم في مكان واحد
   ============================================================ */

export const APP = {
  name: 'تخليص',
  full: 'متابعة ملفات التخليص الجمركي',
  company: '',
  currency: 'EGP',
  warnDays: 3,
  stuckDays: 5,
  acidMonths: 6,
  acidWarnDays: 30,
  schemaVersion: 2,
};

export const PORTS = [
  'الإسكندرية',
  'الدخيلة',
  'بورسعيد',
  'دمياط',
  'السخنة',
  'الأدبية',
  'سفاجا',
  'نويبع',
  'مطار القاهرة',
  'برج العرب',
  'أخرى',
];

export const CURRENCIES = ['USD', 'EUR', 'EGP', 'GBP', 'AED', 'SAR', 'CNY'];

/* وحدات مقترحة فقط — الوحدة نص حر */
export const UOMS = ['كيلو', 'شكارة', 'لفّة', 'متر', 'قطعة', 'طن', 'عبوة', 'برميل'];

/* اقتراحات أصناف المواسير والوصلات — كلها نص حر */
export const MATERIALS = ['PVC', 'PPR', 'CPVC', 'PE', 'PPH', 'Micro duct'];
export const MATERIAL_FORMS = ['حبيبات', 'راتنج', 'مواسير', 'وصلات', 'أكسسوارات'];
export const PACK_TYPES = ['شكارة 25 كجم', 'شكارة 20 كجم', 'باكيت', 'لفّة', 'بالة', 'كرتونة'];

/* أسطر الشحنة نوعين: مادة خام أو قطعة غيار */
export const LINE_TYPES = [
  { key: 'material', label: 'مادة خام' },
  { key: 'spare', label: 'قطعة غيار' },
];

export const MACHINES = ['سحب مواسير', 'حقن وصلات', 'بثق', 'تغليف'];

/* ---------- الضمانات والتأمينات ---------- */
export const GUARANTEE_TYPES = ['تأمين نقدي', 'خطاب ضمان ابتدائي', 'خطاب ضمان نهائي', 'ضمان جمركي', 'ضمان بنكي'];

export const GUARANTEE_STATUSES = [
  { key: 'submitted', label: 'مقدم' },
  { key: 'used', label: 'مستخدم' },
  { key: 'returned', label: 'مرتجع' },
  { key: 'expired', label: 'منتهي' },
];

export const BENEFICIARIES = ['مصلحة الجمارك', 'الميناء', 'الهيئة', 'البنك', 'جهة أخرى'];

export const GUARANTEE_WARN_DAYS = 30;

export const GUARANTEE_PURPOSES = ['تسوية سماح مؤقت', 'معاينة', 'مخالفة جمركية', 'جدية تعاقد', 'إفراج مشروط'];

export const CERT_TYPES = ['بيان صادر', 'شهادة منشأ', 'إفراج تصدير', 'شهادة رقابة صناعية'];

export function emptyCertLine() {
  return { id: '', materialId: '', qty: '', ratio: '' };
}

export function emptyGuarantee() {
  return {
    id: '',
    type: GUARANTEE_TYPES[0],
    typeOther: '',
    amount: '',
    currency: 'EGP',
    beneficiary: BENEFICIARIES[0],
    beneficiaryOther: '',
    bank: '',
    refNo: '',
    issueDate: '',
    expiryDate: '',
    status: 'submitted',
    shipmentId: '',
    notes: '',
    purpose: '',
    declRef: '',
    customsOffice: '',
    renewalDate: '',
    cashCover: '',
    bankBranch: '',
    releaseDate: '',
    clearanceNo: '',
    owner: '',
    attachments: [],
    createdAt: '',
    updatedAt: '',
  };
}

/* ---------- تسويات ضمانات السماح المؤقت ---------- */
export const SETTLEMENT_STATES = [
  { key: 'permit', label: 'قيد السماح' },
  { key: 'ready', label: 'جاهز للتسوية' },
  { key: 'settling', label: 'قيد التسوية' },
  { key: 'settled', label: 'تمت التسوية' },
  { key: 'rejected', label: 'مرفوض' },
];

export const SETTLEMENT_OPEN = ['permit', 'ready', 'settling'];

export const SETTLEMENT_DEFAULT_CHECKS = [
  'إعادة تصدير البضاعة أو إثبات استهلاكها',
  'مخالصة الجمارك على السماح',
  'إقرار البنك بفك الضمان',
  'استلام أصل خطاب الضمان',
  'تسوية فرق الرسوم',
];

export function emptySettlement() {
  return {
    id: '',
    shipmentId: '',
    permitNo: '',
    permitDate: '',
    durationDays: 90,
    endDate: '',
    guaranteeId: '',
    state: 'permit',
    ratioDirection: 'multiply',
    materials: [],
    certificates: [],
    outstanding: [],
    refundAmount: '',
    refundDate: '',
    notes: '',
    createdAt: '',
    updatedAt: '',
  };
}

export const FOLLOWUP_STATES = [
  { key: 'waiting', label: 'بانتظار رد المكتب' },
  { key: 'answered', label: 'تم الرد' },
  { key: 'closed', label: 'مقفول' },
];

/* أنواع الإفراج */
export const RELEASE_TYPES = [
  'إفراج نهائي',
  'إفراج مؤقت / سماح مؤقت',
  'إعادة تصدير',
  'إفراج للمنطقة الحرة',
  'إفراج لترانزيت',
  'إفراج تحت التحفظ',
  'إفراج لجهة حكومية',
  'أخرى',
];

/* مراحل الملف بالترتيب */
export const STAGES = [
  { key: 'docs', label: 'استلام المستندات', short: 'المستندات' },
  { key: 'acid', label: 'إصدار ACID', short: 'ACID' },
  { key: 'manifest', label: 'إشعار الوصول والمنافيست', short: 'المنافيست' },
  { key: 'declaration', label: 'تقديم البيان الجمركي', short: 'البيان' },
  { key: 'inspection', label: 'الكشف والمعاينة', short: 'المعاينة' },
  { key: 'approvals', label: 'موافقات الجهات الرقابية', short: 'الموافقات' },
  { key: 'valuation', label: 'التثمين', short: 'التثمين' },
  { key: 'duty', label: 'سداد الرسوم والضرائب', short: 'السداد' },
  { key: 'release', label: 'الإفراج الجمركي', short: 'الإفراج' },
  { key: 'delivery', label: 'التسليم', short: 'التسليم' },
];

/* المستندات المطلوبة لكل ملف */
export const DOCS = [
  { key: 'invoice', label: 'الفاتورة التجارية', hint: 'موقعة إلكترونياً ومثبت عليها رقم ACID' },
  { key: 'packing', label: 'بيان التعبئة', hint: 'Packing list' },
  { key: 'bl', label: 'بوليصة الشحن', hint: 'B/L بحري أو AWB جوي' },
  { key: 'origin', label: 'شهادة المنشأ', hint: 'مصدقة من الغرفة والتمثيل التجاري' },
  { key: 'conformity', label: 'شهادة المطابقة', hint: 'من جهة معتمدة مثل GOEIC' },
  { key: 'acid', label: 'رقم ACID', hint: 'التسجيل المسبق للشحنة' },
  { key: 'permit', label: 'تصريح التسليم', hint: 'إذن التسليم من الميناء' },
  { key: 'arrival', label: 'إشعار الوصول', hint: 'Arrival notice من الوكيل الملاحي' },
  { key: 'manifest', label: 'المنافيست', hint: 'قائمة الشحن المثبت عليها رقم ACID' },
  { key: 'health', label: 'الشهادات النوعية', hint: 'صحية / بيطرية / إشعاعية حسب السلعة' },
  { key: 'approval', label: 'موافقة الجهة الرقابية', hint: 'موافقة استيراد من الجهة المختصة' },
  { key: 'analysis', label: 'شهادة التحليل / المواصفات', hint: 'عند طلب الجهة الرقابية' },
  { key: 'insurance', label: 'شهادة التأمين', hint: 'عند الشرط CIF أو طلب الجمارك' },
  { key: 'receipt', label: 'إيصال سداد الرسوم', hint: 'بعد التثمين والسداد' },
  { key: 'importerDocs', label: 'مستندات المستورد', hint: 'بطاقة ضريبية / سجل تجاري' },
  { key: 'authorization', label: 'توكيل للمستخلص', hint: 'تفويض بالتخليص نيابة عن المستورد' },
];

/* ---------- بنود التكاليف ---------- */
export const COST_GROUPS = [
  {
    key: 'gov',
    label: 'الرسوم والضرائب الحكومية',
    lines: [
      { key: 'duty', label: 'الرسوم الجمركية' },
      { key: 'tableTax', label: 'ضريبة الجدول' },
      { key: 'vat', label: 'ضريبة القيمة المضافة' },
      { key: 'devFee', label: 'رسم تنمية الموارد المالية' },
      { key: 'customsServices', label: 'رسم الخدمات الجمركية' },
      { key: 'equivalentServices', label: 'رسم نظير الخدمات' },
      { key: 'inspectionFee', label: 'رسوم المعاينة' },
      { key: 'valuationFee', label: 'رسوم التثمين' },
      { key: 'goeicFee', label: 'رسوم الهيئة العامة للرقابة على الصادرات والواردات' },
      { key: 'conformityCert', label: 'شهادة المطابقة' },
      { key: 'deliveryPermit', label: 'تصريح التسليم' },
    ],
  },
  {
    key: 'port',
    label: 'الميناء والمناولة',
    lines: [
      { key: 'groundRent', label: 'الأرضيات والتخزين' },
      { key: 'portFees', label: 'رسوم الميناء وهيئة الميناء' },
      { key: 'handling', label: 'أوناش وتفريغ ومناولة' },
      { key: 'weighing', label: 'رسوم الوزن' },
      { key: 'transport', label: 'النقل الداخلي' },
    ],
  },
  {
    key: 'office',
    label: 'المكتب وأخرى',
    lines: [
      { key: 'clearanceFee', label: 'أتعاب التخليص' },
      { key: 'bankFees', label: 'رسوم البنك وفتح الاعتماد' },
      { key: 'insurance', label: 'التأمين' },
      { key: 'otherCost', label: 'أخرى' },
    ],
  },
  {
    key: 'carrier',
    label: 'الخط الملاحي ووكيل الشحن',
    carrier: true,
    lines: [
      { key: 'freightCharges', label: 'أجرة الشحن' },
      { key: 'blIssue', label: 'رسوم إصدار بوليصة الشحن' },
      { key: 'thc', label: 'رسوم المناولة في الميناء THC' },
      { key: 'detention', label: 'رسوم التأخير أو الديتنشن' },
      { key: 'lineGroundRent', label: 'رسوم أرضيات الخط الملاحي' },
      { key: 'amendFee', label: 'رسوم التعديل أو إعادة الإصدار' },
    ],
  },
  {
    key: 'fines',
    label: 'الغرامات والجزاءات',
    fines: true,
    lines: [
      { key: 'fineGroundRent', label: 'غرامات الأرضيات والتأخير' },
      { key: 'fineCustoms', label: 'غرامات مخالفات جمركية' },
      { key: 'fineDeclaration', label: 'غرامات تصريح أو بيانات' },
    ],
  },
];

export const COST_LINES = COST_GROUPS.flatMap((g) => g.lines.map((l) => ({ ...l, group: g.key })));

export function costLine(key) {
  return COST_LINES.find((l) => l.key === key) || null;
}

/* ---------- الحقول ---------- */
export const GROUPS = [
  {
    key: 'file',
    label: 'بيانات الملف',
    fields: [
      { key: 'fileNo', label: 'رقم الملف', type: 'text', ph: 'مثال: 2026/145', req: true },
      { key: 'poNo', label: 'أمر الشراء / البروفورما', type: 'text', ph: 'PO أو PI' },
      { key: 'acidNo', label: 'رقم ACID', type: 'text', ph: 'الرقم التعريفي للشحنة' },
      { key: 'acidDate', label: 'تاريخ إصدار ACID', type: 'date' },
      { key: 'declNo', label: 'رقم البيان الجمركي', type: 'text' },
      { key: 'declDate', label: 'تاريخ البيان', type: 'date' },
      { key: 'customsOffice', label: 'الميناء الجمركي', type: 'select', options: PORTS },
      { key: 'releaseType', label: 'نوع الإفراج', type: 'select', options: RELEASE_TYPES },
      { key: 'releaseTypeOther', label: 'نوع الإفراج (لو أخرى)', type: 'text', showIf: { key: 'releaseType', value: 'أخرى' } },
    ],
  },
  {
    key: 'shipment',
    label: 'الشحنة والنقل',
    fields: [
      { key: 'blNo', label: 'رقم البوليصة', type: 'text', ph: 'B/L أو AWB' },
      { key: 'blType', label: 'نوع البوليصة', type: 'select', options: ['بوليصة بحرية B/L', 'بوليصة جوية AWB', 'بوليصة برية CMR'] },
      { key: 'mode', label: 'نوع الشحنة', type: 'select', options: ['حاوية كاملة FCL', 'شحنة جزئية LCL', 'شحنة جوية', 'شحنة برية', 'طرود شخصية'] },
      { key: 'vessel', label: 'السفينة', type: 'text' },
      { key: 'voyage', label: 'رقم الرحلة', type: 'text' },
      { key: 'portOfLoading', label: 'ميناء الشحن', type: 'text' },
      { key: 'port', label: 'ميناء الوصول', type: 'select', options: PORTS, req: true },
      { key: 'arrivalNoticeDate', label: 'تاريخ إشعار الوصول', type: 'date' },
      { key: 'arrivalDate', label: 'تاريخ الوصول', type: 'date' },
      { key: 'freeDays', label: 'الأيام المجانية', type: 'number', unit: 'يوم', def: 7 },
      { key: 'manifestNo', label: 'رقم المنافيست', type: 'text' },
      { key: 'containers', label: 'عدد الحاويات', type: 'number' },
      { key: 'containerNo', label: 'أرقام الحاويات', type: 'text', ph: 'MSKU1234567, TGHU7654321' },
      { key: 'containerSize', label: 'مقاس الحاوية', type: 'select', options: ['20 قدم', '40 قدم', '40 قدم HQ', '45 قدم', 'أخرى'] },
      { key: 'packageType', label: 'نوع الطرود', type: 'select', options: ['كراتين', 'طبليات', 'براميل', 'أكياس', 'لفائف', 'طرود', 'أخرى'] },
      { key: 'packages', label: 'عدد الطرود', type: 'number' },
      { key: 'grossWeight', label: 'الوزن القائم', type: 'number', unit: 'كجم' },
      { key: 'netWeight', label: 'الوزن الصافي', type: 'number', unit: 'كجم' },
      { key: 'incoterm', label: 'شرط التسليم', type: 'select', options: ['CIF', 'FOB', 'CFR', 'EXW', 'DAP', 'DDP', 'FCA'] },
    ],
  },
  {
    key: 'parties',
    label: 'المورد ومكتب التخليص',
    fields: [
      { key: 'supplier', label: 'المورد الأجنبي', type: 'text', req: true, ph: 'اسم الشركة المصدرة' },
      { key: 'originCountry', label: 'بلد المنشأ', type: 'text' },
      { key: 'exporterReg', label: 'رقم تسجيل المصدر', type: 'text' },
      { key: 'officeName', label: 'مكتب التخليص', type: 'text', ph: 'المكتب اللي بيتولى الملف' },
      { key: 'officeContact', label: 'مسؤول المكتب', type: 'text' },
      { key: 'officePhone', label: 'تليفون المكتب', type: 'text', ph: '01xxxxxxxxx' },
      { key: 'ownerName', label: 'المسؤول عندنا', type: 'text', ph: 'مين بيتابع الملف من الشركة' },
      { key: 'importerName', label: 'المستورد', type: 'text', ph: 'اسم شركتنا في الملف' },
      { key: 'importerTrn', label: 'الرقم الضريبي للمستورد', type: 'text' },
      { key: 'lineName', label: 'الخط الملاحي', type: 'text', list: 'lineList', party: 'line' },
      { key: 'lineContact', label: 'مسؤول الخط الملاحي', type: 'text' },
      { key: 'linePhone', label: 'تليفون الخط الملاحي', type: 'text', phone: true },
      { key: 'fwdName', label: 'وكيل الشحن / شركة الشحن', type: 'text', list: 'fwdList', party: 'fwd' },
      { key: 'fwdContact', label: 'مسؤول وكيل الشحن', type: 'text' },
      { key: 'fwdPhone', label: 'تليفون وكيل الشحن', type: 'text', phone: true },
      { key: 'warehouse', label: 'المخزن / جهة التسليم', type: 'text' },
      { key: 'dutyPayer', label: 'سداد الرسوم', type: 'select', options: ['على الشركة', 'على المكتب ثم التحصيل', 'دفعة مقدمة للمكتب'] },
    ],
  },
  {
    key: 'goods',
    label: 'البضاعة والقيمة',
    fields: [
      { key: 'goodsDesc', label: 'وصف البضاعة', type: 'textarea' },
      { key: 'hsCode', label: 'بند التعريفة HS', type: 'text', ph: 'مثال: 3303.00.00' },
      { key: 'quantity', label: 'الكمية الإجمالية', type: 'text', ph: 'مثال: 1200 كرتونة' },
      { key: 'invoiceValue', label: 'قيمة الفاتورة', type: 'number', hint: 'تُحسب تلقائياً من أصناف الفاتورة لو مسجلة' },
      { key: 'currency', label: 'عملة الفاتورة', type: 'select', options: CURRENCIES, def: 'USD' },
      { key: 'exchangeRate', label: 'سعر الصرف', type: 'number', unit: 'جنيه', hint: 'سعر تحويل عملة الفاتورة للجنيه' },
      { key: 'freight', label: 'النولون', type: 'number' },
    ],
  },
  { key: 'invoice', label: 'الأصناف والمواد', custom: 'invoice' },
  { key: 'costs', label: 'التكاليف', custom: 'costs' },
  { key: 'outstanding', label: 'معلقات الملف', custom: 'outstanding' },
  {
    key: 'notes',
    label: 'ملاحظات',
    fields: [{ key: 'notes', label: 'ملاحظات', type: 'textarea' }],
  },
];

export function fieldByKey(key) {
  for (const g of GROUPS) for (const f of g.fields || []) if (f.key === key) return f;
  return null;
}

export function emptyCosts() {
  const out = {};
  for (const l of COST_LINES) out[l.key] = { amount: 0, label: '', party: '', partyName: '' };
  return out;
}

export function emptyShipment() {
  const s = {
    id: '',
    schemaVersion: APP.schemaVersion,
    createdAt: '',
    updatedAt: '',
    onHold: false,
    holdReason: '',
    docs: {},
    stages: {},
    log: [],
    invoiceLines: [],
    followups: [],
    customCosts: [],
    outstanding: [],
    costs: emptyCosts(),
  };
  for (const g of GROUPS) for (const f of g.fields || []) s[f.key] = f.def !== undefined ? f.def : '';
  for (const d of DOCS) s.docs[d.key] = { done: false, date: '', note: '' };
  for (const st of STAGES) s.stages[st.key] = '';
  return s;
}
