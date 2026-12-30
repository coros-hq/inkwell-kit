import type { Labels } from '../labels.js'

/**
 * Simplified Chinese labels for `<InkwellKit labels={zh} lang="zh-Hans" />`.
 *
 * DRAFT, NEEDS NATIVE REVIEW. Written without a native speaker's review: terminology, tone and the
 * choice of 你/您 style have not been checked. Do not treat it as final. Send corrections as a pull request.
 */
export const NEEDS_NATIVE_REVIEW = true

export const zh: Partial<Labels> = {
  toolbar: '格式',
  bold: '加粗', italic: '斜体', underline: '下划线', strikethrough: '删除线', code: '行内代码',
  heading1: '标题 1', heading2: '标题 2', heading3: '标题 3',
  bulletList: '无序列表', numberedList: '有序列表', todoList: '待办列表', quote: '引用',
  table: '插入表格', codeBlock: '插入代码块', chart: '插入图表',
  link: '链接', image: '添加图片', file: '添加文件',
  insertLinkTitle: '插入链接', editLinkTitle: '编辑链接', linkAddress: '地址', linkText: '文字',
  mediaSource: '来源', openFile: '打开', uploading: '上传中',
  undo: '撤销', redo: '重做',
  highlight: '高亮', textColor: '文字颜色', bulletColor: '项目符号颜色', removeHighlight: '移除高亮',
  defaultColor: '默认颜色', defaultBulletColor: '默认项目符号颜色',
  gray: '灰色', red: '红色', orange: '橙色', yellow: '黄色', green: '绿色', blue: '蓝色', purple: '紫色', pink: '粉色',
  toolbarPosition: '工具栏位置', floating: '浮动', top: '停靠在顶部', bottom: '停靠在底部', left: '停靠在左侧', right: '停靠在右侧',
  copy: '复制', copied: '已复制！',
  noteAlert: '注意', tipAlert: '提示', importantAlert: '重要', warningAlert: '警告', cautionAlert: '当心',
  chartError: '图表错误', chartEdit: '编辑', chartSource: '源码', showData: '显示数据', hideData: '隐藏数据',
  insertChartTitle: '插入图表', editChartTitle: '编辑图表', chartType: '图表类型',
  barChart: '柱状图', lineChart: '折线图', areaChart: '面积图', pieChart: '饼图', donutChart: '环形图',
  title: '标题', optional: '可选', label: '标签', value: '数值', row: '行', series: '系列', seriesName: '名称',
  removeRow: '删除行', removeSeries: '删除系列',
  close: '关闭', cancel: '取消', save: '保存', insert: '插入',
  dataTable: '插入数据表', dtUntitled: '未命名表格', dtError: '无法读取此表格', dtNewRow: '新建行',
  dtColumn: '列', dtUntitledColumn: '未命名', dtColumnName: '列名', dtAddColumn: '添加列', dtType: '类型',
  dtTypes: { text: '文本', number: '数字', select: '选择', checkbox: '复选框', date: '日期', url: '链接' },
  dtSortAscending: '升序排序', dtSortDescending: '降序排序', dtMoveLeft: '左移', dtMoveRight: '右移', dtDeleteColumn: '删除列',
  dtSearchOptions: '搜索或创建选项…', dtCreateOption: '创建“{name}”', dtTypeToCreate: '输入以创建选项',
  dtClear: '清除', dtOptionColor: '选项颜色', dtDeleteOption: '删除选项', dtSum: '合计',
  dtCopyMarkdown: '复制为 Markdown', dtPickDate: '选择日期', dtToday: '今天', dtPrevMonth: '上个月', dtNextMonth: '下个月',
  slash: {
    heading1: { label: '标题 1', detail: '# 大标题' },
    heading2: { label: '标题 2', detail: '## 中标题' },
    heading3: { label: '标题 3', detail: '### 小标题' },
    bullet: { label: '无序列表', detail: '- 项目符号列表' },
    numbered: { label: '有序列表', detail: '1. 编号列表' },
    todo: { label: '待办事项', detail: '- [ ] 复选框列表' },
    quote: { label: '引用', detail: '> 引用块' },
    alert: { label: '提示框  ›', detail: '注意、提示、重要、警告或当心' },
    'alert/note': { detail: '值得留意的有用信息' },
    'alert/tip': { detail: '帮助把事情做得更好的建议' },
    'alert/important': { detail: '不容错过的关键信息' },
    'alert/warning': { detail: '需要留意以免出现问题' },
    'alert/caution': { detail: '可能的风险或不良后果' },
    code: { label: '代码块', detail: '围栏代码块' },
    mdtable: { label: '表格', detail: '三列表格' },
    datatable: { label: '数据表', detail: '带类型的列、标签和合计' },
    chart: { label: '图表', detail: '柱状图、折线图、面积图、饼图或环形图' },
    link: { label: '链接', detail: '指向网页的链接' },
    image: { label: '图片', detail: '上传图片' },
    file: { label: '文件', detail: '上传视频、音频或文档' },
    highlight: { label: '高亮', detail: '==高亮文字==' },
    divider: { label: '分隔线', detail: '--- 水平线' },
    bold: { label: '加粗', detail: '**加粗文字**' },
    italic: { label: '斜体', detail: '*斜体文字*' },
  },
}

export default zh
