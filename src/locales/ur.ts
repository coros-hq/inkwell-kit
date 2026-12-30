import type { Labels } from '../labels.js'

/**
 * Urdu labels for `<InkwellKit labels={ur} lang="ur" />`.
 *
 * DRAFT, NEEDS NATIVE REVIEW. Written without a native speaker's review: terminology and the choice between
 * Urdu words and English loanwords have not been checked. Do not treat it as final. Send corrections as a pull request.
 */
export const NEEDS_NATIVE_REVIEW = true

export const ur: Partial<Labels> = {
  toolbar: 'فارمیٹنگ',
  bold: 'جلی', italic: 'ترچھا', underline: 'خط کشیدہ', strikethrough: 'قلم زد', code: 'سطر میں کوڈ',
  heading1: 'سرخی 1', heading2: 'سرخی 2', heading3: 'سرخی 3',
  bulletList: 'نقطہ دار فہرست', numberedList: 'نمبر وار فہرست', todoList: 'کاموں کی فہرست', quote: 'اقتباس',
  table: 'جدول داخل کریں', codeBlock: 'کوڈ بلاک داخل کریں', chart: 'چارٹ داخل کریں',
  link: 'لنک', image: 'تصویر شامل کریں', file: 'فائل شامل کریں',
  insertLinkTitle: 'لنک داخل کریں', editLinkTitle: 'لنک میں ترمیم کریں', linkAddress: 'پتہ', linkText: 'متن',
  mediaSource: 'ماخذ', openFile: 'کھولیں', uploading: 'اپ لوڈ ہو رہا ہے',
  undo: 'کالعدم کریں', redo: 'دوبارہ کریں',
  highlight: 'نمایاں کریں', textColor: 'متن کا رنگ', bulletColor: 'نقطے کا رنگ', removeHighlight: 'نمایاں کاری ہٹائیں',
  defaultColor: 'طے شدہ رنگ', defaultBulletColor: 'نقطے کا طے شدہ رنگ',
  gray: 'سرمئی', red: 'سرخ', orange: 'نارنجی', yellow: 'پیلا', green: 'سبز', blue: 'نیلا', purple: 'جامنی', pink: 'گلابی',
  toolbarPosition: 'ٹول بار کی جگہ', floating: 'تیرتا ہوا', top: 'اوپر لگائیں', bottom: 'نیچے لگائیں', left: 'بائیں لگائیں', right: 'دائیں لگائیں',
  copy: 'کاپی کریں', copied: 'کاپی ہو گیا!',
  noteAlert: 'نوٹ', tipAlert: 'مشورہ', importantAlert: 'اہم', warningAlert: 'انتباہ', cautionAlert: 'احتیاط',
  chartError: 'چارٹ میں خرابی', chartEdit: 'ترمیم', chartSource: 'ماخذ', showData: 'ڈیٹا دکھائیں', hideData: 'ڈیٹا چھپائیں',
  insertChartTitle: 'چارٹ داخل کریں', editChartTitle: 'چارٹ میں ترمیم کریں', chartType: 'چارٹ کی قسم',
  barChart: 'بار', lineChart: 'لائن', areaChart: 'ایریا', pieChart: 'پائی', donutChart: 'ڈونٹ',
  title: 'عنوان', optional: 'اختیاری', label: 'لیبل', value: 'قدر', row: 'قطار', series: 'سلسلہ', seriesName: 'نام',
  removeRow: 'قطار ہٹائیں', removeSeries: 'سلسلہ ہٹائیں',
  close: 'بند کریں', cancel: 'منسوخ کریں', save: 'محفوظ کریں', insert: 'داخل کریں',
  dataTable: 'ڈیٹا جدول داخل کریں', dtUntitled: 'بلا عنوان جدول', dtError: 'یہ جدول پڑھا نہیں جا سکا', dtNewRow: 'نئی قطار',
  dtColumn: 'کالم', dtUntitledColumn: 'بلا عنوان', dtColumnName: 'کالم کا نام', dtAddColumn: 'کالم شامل کریں', dtType: 'قسم',
  dtTypes: { text: 'متن', number: 'نمبر', select: 'انتخاب', checkbox: 'چیک باکس', date: 'تاریخ', url: 'URL' },
  dtSortAscending: 'صعودی ترتیب', dtSortDescending: 'نزولی ترتیب', dtMoveLeft: 'بائیں منتقل کریں', dtMoveRight: 'دائیں منتقل کریں', dtDeleteColumn: 'کالم حذف کریں',
  dtSearchOptions: 'آپشن تلاش کریں یا بنائیں…', dtCreateOption: '”{name}“ بنائیں', dtTypeToCreate: 'آپشن بنانے کے لیے لکھیں',
  dtClear: 'صاف کریں', dtOptionColor: 'آپشن کا رنگ', dtDeleteOption: 'آپشن حذف کریں', dtSum: 'مجموعہ',
  dtCopyMarkdown: 'Markdown کے طور پر کاپی کریں', dtPickDate: 'تاریخ منتخب کریں', dtToday: 'آج', dtPrevMonth: 'پچھلا مہینہ', dtNextMonth: 'اگلا مہینہ',
  slash: {
    heading1: { label: 'سرخی 1', detail: '# بڑی سرخی' },
    heading2: { label: 'سرخی 2', detail: '## درمیانی سرخی' },
    heading3: { label: 'سرخی 3', detail: '### چھوٹی سرخی' },
    bullet: { label: 'نقطہ دار فہرست', detail: '- بغیر ترتیب کی فہرست' },
    numbered: { label: 'نمبر وار فہرست', detail: '1. ترتیب وار فہرست' },
    todo: { label: 'کام', detail: '- [ ] چیک باکس والا کام' },
    quote: { label: 'اقتباس', detail: '> اقتباس کا بلاک' },
    alert: { label: 'اطلاعی خانہ  ›', detail: 'نوٹ، مشورہ، اہم، انتباہ، احتیاط' },
    'alert/note': { detail: 'توجہ کے قابل مفید معلومات' },
    'alert/tip': { detail: 'کام بہتر کرنے کا مشورہ' },
    'alert/important': { detail: 'اہم معلومات جو چھوٹنی نہیں چاہئیں' },
    'alert/warning': { detail: 'مسائل سے بچنے کے لیے توجہ درکار' },
    'alert/caution': { detail: 'خطرات یا منفی نتائج' },
    code: { label: 'کوڈ بلاک', detail: 'حد بند کوڈ بلاک' },
    mdtable: { label: 'جدول', detail: '3 کالم کا جدول' },
    datatable: { label: 'ڈیٹا جدول', detail: 'قسم والے کالم، ٹیگ، مجموعے' },
    chart: { label: 'چارٹ', detail: 'بار، لائن، ایریا، پائی، ڈونٹ' },
    link: { label: 'لنک', detail: 'ویب صفحے کا لنک' },
    image: { label: 'تصویر', detail: 'تصویر اپ لوڈ کریں' },
    file: { label: 'فائل', detail: 'ویڈیو، آڈیو یا دستاویز اپ لوڈ کریں' },
    highlight: { label: 'نمایاں کریں', detail: '==نمایاں متن==' },
    divider: { label: 'تقسیمی لکیر', detail: '--- افقی لکیر' },
    bold: { label: 'جلی', detail: '**جلی متن**' },
    italic: { label: 'ترچھا', detail: '*ترچھا متن*' },
  },
}

export default ur
