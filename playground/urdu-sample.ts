const table = {
  title: 'کاموں کی فہرست',
  columns: [
    { id: 'task', name: 'کام', type: 'text' },
    { id: 'state', name: 'حالت', type: 'select', options: [{ id: 'open', label: 'جاری', color: 'blue' }, { id: 'done', label: 'مکمل', color: 'green' }] },
    { id: 'due', name: 'آخری تاریخ', type: 'date' },
  ],
  rows: [
    { id: 'r1', cells: { task: 'ترجمہ جانچیں', state: 'open', due: '2026-12-31' } },
    { id: 'r2', cells: { task: 'کی بورڈ آزمائیں', state: 'done' } },
  ],
}

export const urduSample = `# اردو آزمائش

ٹول بار، مینو اور مکالمے اب اردو میں ہیں۔ نئی سطر پر \`/\` لکھیں۔

- [ ] رنگ اور ٹول بار کی جگہ کے مینو کھولیں
- [ ] جدول میں تاریخ کا کیلنڈر کی بورڈ سے چلائیں

\`\`\`table
${JSON.stringify(table)}
\`\`\`
`
