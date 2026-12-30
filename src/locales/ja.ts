import type { Labels } from '../labels.js'

/**
 * Japanese labels for `<InkwellKit labels={ja} lang="ja" />`.
 *
 * DRAFT, NEEDS NATIVE REVIEW. Written without a native speaker's review: terminology, politeness level
 * and katakana usage have not been checked. Do not treat it as final. Send corrections as a pull request.
 */
export const NEEDS_NATIVE_REVIEW = true

export const ja: Partial<Labels> = {
  toolbar: '書式',
  bold: '太字', italic: '斜体', underline: '下線', strikethrough: '取り消し線', code: 'インラインコード',
  heading1: '見出し 1', heading2: '見出し 2', heading3: '見出し 3',
  bulletList: '箇条書き', numberedList: '番号付きリスト', todoList: 'ToDoリスト', quote: '引用',
  table: '表を挿入', codeBlock: 'コードブロックを挿入', chart: 'グラフを挿入',
  link: 'リンク', image: '画像を追加', file: 'ファイルを追加',
  insertLinkTitle: 'リンクを挿入', editLinkTitle: 'リンクを編集', linkAddress: 'アドレス', linkText: 'テキスト',
  mediaSource: 'ソース', openFile: '開く', uploading: 'アップロード中',
  undo: '元に戻す', redo: 'やり直す',
  highlight: 'ハイライト', textColor: '文字色', bulletColor: '箇条書きの色', removeHighlight: 'ハイライトを削除',
  defaultColor: '既定の色', defaultBulletColor: '既定の箇条書きの色',
  gray: 'グレー', red: '赤', orange: 'オレンジ', yellow: '黄', green: '緑', blue: '青', purple: '紫', pink: 'ピンク',
  toolbarPosition: 'ツールバーの位置', floating: 'フローティング', top: '上に固定', bottom: '下に固定', left: '左に固定', right: '右に固定',
  copy: 'コピー', copied: 'コピーしました',
  noteAlert: '注記', tipAlert: 'ヒント', importantAlert: '重要', warningAlert: '警告', cautionAlert: '注意',
  chartError: 'グラフのエラー', chartEdit: '編集', chartSource: 'ソース', showData: 'データを表示', hideData: 'データを隠す',
  insertChartTitle: 'グラフを挿入', editChartTitle: 'グラフを編集', chartType: 'グラフの種類',
  barChart: '棒', lineChart: '折れ線', areaChart: '面', pieChart: '円', donutChart: 'ドーナツ',
  title: 'タイトル', optional: '任意', label: 'ラベル', value: '値', row: '行', series: '系列', seriesName: '名前',
  removeRow: '行を削除', removeSeries: '系列を削除',
  close: '閉じる', cancel: 'キャンセル', save: '保存', insert: '挿入',
  dataTable: 'データテーブルを挿入', dtUntitled: '無題のテーブル', dtError: 'このテーブルを読み込めません', dtNewRow: '新しい行',
  dtColumn: '列', dtUntitledColumn: '無題', dtColumnName: '列の名前', dtAddColumn: '列を追加', dtType: '種類',
  dtTypes: { text: 'テキスト', number: '数値', select: '選択', checkbox: 'チェックボックス', date: '日付', url: 'URL' },
  dtSortAscending: '昇順に並べ替え', dtSortDescending: '降順に並べ替え', dtMoveLeft: '左に移動', dtMoveRight: '右に移動', dtDeleteColumn: '列を削除',
  dtSearchOptions: 'オプションを検索または作成…', dtCreateOption: '「{name}」を作成', dtTypeToCreate: '入力してオプションを作成',
  dtClear: 'クリア', dtOptionColor: 'オプションの色', dtDeleteOption: 'オプションを削除', dtSum: '合計',
  dtCopyMarkdown: 'Markdownとしてコピー', dtPickDate: '日付を選択', dtToday: '今日', dtPrevMonth: '前の月', dtNextMonth: '次の月',
  slash: {
    heading1: { label: '見出し 1', detail: '# 大見出し' },
    heading2: { label: '見出し 2', detail: '## 中見出し' },
    heading3: { label: '見出し 3', detail: '### 小見出し' },
    bullet: { label: '箇条書き', detail: '- 順序なしリスト' },
    numbered: { label: '番号付きリスト', detail: '1. 順序付きリスト' },
    todo: { label: 'ToDo', detail: '- [ ] チェックボックス付き項目' },
    quote: { label: '引用', detail: '> ブロック引用' },
    alert: { label: '注意書き  ›', detail: '注記、ヒント、重要、警告、注意' },
    'alert/note': { detail: '知っておくと役立つ情報' },
    'alert/tip': { detail: 'よりうまく行うためのアドバイス' },
    'alert/important': { detail: '見逃せない重要な情報' },
    'alert/warning': { detail: '問題を避けるために注意が必要' },
    'alert/caution': { detail: 'リスクや悪い結果' },
    code: { label: 'コードブロック', detail: 'フェンス付きコードブロック' },
    mdtable: { label: '表', detail: '3列の表' },
    datatable: { label: 'データテーブル', detail: '型付きの列、タグ、合計' },
    chart: { label: 'グラフ', detail: '棒、折れ線、面、円、ドーナツ' },
    link: { label: 'リンク', detail: 'Webページへのリンク' },
    image: { label: '画像', detail: '画像をアップロード' },
    file: { label: 'ファイル', detail: '動画、音声、文書をアップロード' },
    highlight: { label: 'ハイライト', detail: '==ハイライトした文字==' },
    divider: { label: '区切り線', detail: '--- 水平線' },
    bold: { label: '太字', detail: '**太字のテキスト**' },
    italic: { label: '斜体', detail: '*斜体のテキスト*' },
  },
}

export default ja
