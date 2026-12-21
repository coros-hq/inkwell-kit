## Charts

A `chart` fenced block renders as a chart in live mode:

````markdown
```chart
{
  "type": "bar",
  "title": "Signups",
  "labels": ["Jan", "Feb", "Mar"],
  "datasets": [{ "label": "2026", "data": [40, 65, 52] }]
}
```
````

`type` is `bar`, `line`, `area`, `pie` or `donut`. Pie and donut charts use the first
dataset only. Bar, line and area charts show up to eight series.

Type `/chart` or use the toolbar to build one in a dialog. Hover a chart to edit it in the
dialog or as source.

Outside the editor, the [remark plugin](remark.md) turns `chart` blocks into static SVG.
