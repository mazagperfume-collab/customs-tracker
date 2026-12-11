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

/* الحقول: كل ما يظهر في نموذج الملف */
export const GROUPS = [
  {
    key: 'file',
    label: 'بيانات الملف',
    fields: [
      { key: 'fileNo', label: 'رقم الملف', type: 'text', ph: 'مثال: 2026/145', req: true },
      { key: 'acidNo', label: 'رقم ACID', type: 'text', ph: 'الرقم التعريفي للشحنة' },
      { key: 'acidDate', label: 'تاريخ إصدار ACID', type: 'date' },
      { key: 'declNo', label: 'رقم البيان الجمركي', type: 'text' },
      { key: 'declDate', label: 'تاريخ البيان', type: 'date' },
      { key: 'customsOffice', label: 'الميناء الجمركي', type: 'select', options: PORTS },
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
      { key: 'arrivalDate', label: 'تاريخ الوصول', type: 'date' },
      { key: 'freeDays', label: 'الأيام المجانية', type: 'number', unit: 'يوم', def: 7 },
      { key: 'containers', label: 'عدد الحاويات', type: 'number' },
      { key: 'packages', label: 'عدد الطرود', type: 'number' },
      { key: 'grossWeight', label: 'الوزن القائم', type: 'number', unit: 'كجم' },
      { key: 'incoterm', label: 'شرط التسليم', type: 'select', options: ['CIF', 'FOB', 'CFR', 'EXW', 'DAP', 'DDP', 'FCA'] },
    ],
  },
  {
    key: 'parties',
    label: 'الأطراف',
    fields: [
      { key: 'client', label: 'العميل / المستورد', type: 'text', req: true },
      { key: 'importerTrn', label: 'الرقم الضريبي للمستورد', type: 'text' },
      { key: 'supplier', label: 'المورد / المصدر', type: 'text' },
      { key: 'originCountry', label: 'بلد المنشأ', type: 'text' },
      { key: 'exporterReg', label: 'رقم تسجيل المصدر', type: 'text' },
      { key: 'shippingLine', label: 'الخط الملاحي / الوكيل', type: 'text' },
      { key: 'warehouse', label: 'المخزن / جهة التسليم', type: 'text' },
    ],
  },
  {
    key: 'goods',
    label: 'البضاعة والقيمة',
    fields: [
      { key: 'goodsDesc', label: 'وصف البضاعة', type: 'textarea' },
      { key: 'hsCode', label: 'بند التعريفة HS', type: 'text', ph: 'مثال: 3303.00.00' },
      { key: 'quantity', label: 'الكمية', type: 'text' },
      { key: 'assessedValue', label: 'قيمة التثمين', type: 'number' },
      { key: 'invoiceValue', label: 'قيمة الفاتورة', type: 'number' },
      { key: 'currency', label: 'العملة', type: 'select', options: CURRENCIES, def: 'USD' },
      { key: 'freight', label: 'النولون', type: 'number' },
      { key: 'insurance', label: 'التأمين', type: 'number' },
    ],
  },
  {
    key: 'costs',
    label: 'التكاليف',
    fields: [
      { key: 'duty', label: 'الضريبة الجمركية', type: 'number' },
      { key: 'tableTax', label: 'ضريبة الجدول', type: 'number' },
      { key: 'vat', label: 'ضريبة القيمة المضافة', type: 'number' },
      { key: 'devFee', label: 'رسم تنمية الموارد', type: 'number' },
      { key: 'groundRent', label: 'الأرضيات والغرامات', type: 'number' },
      { key: 'clearanceFee', label: 'أتعاب التخليص', type: 'number' },
      { key: 'portFees', label: 'رسوم الميناء والجهات', type: 'number' },
      { key: 'transport', label: 'النقل', type: 'number' },
      { key: 'otherCost', label: 'أخرى', type: 'number' },
      { key: 'costsPaid', label: 'تم تحصيل التكاليف', type: 'switch' },
    ],
  },
  {
    key: 'notes',
    label: 'ملاحظات',
    fields: [{ key: 'notes', label: 'ملاحظات', type: 'textarea' }],
  },
];

export const COST_KEYS = ['duty', 'tableTax', 'vat', 'devFee', 'groundRent', 'clearanceFee', 'portFees', 'transport', 'otherCost'];

export function fieldByKey(key) {
  for (const g of GROUPS) for (const f of g.fields) if (f.key === key) return f;
  return null;
}

export function emptyShipment() {
  const s = {
    id: '',
    createdAt: '',
    updatedAt: '',
    onHold: false,
    holdReason: '',
    docs: {},
    stages: {},
    log: [],
  };
  for (const g of GROUPS) for (const f of g.fields) s[f.key] = f.def !== undefined ? f.def : '';
  for (const d of DOCS) s.docs[d.key] = { done: false, date: '', note: '' };
  for (const st of STAGES) s.stages[st.key] = '';
  return s;
}
