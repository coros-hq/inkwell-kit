# Release notes 发布说明 / リリースノート

InkwellKit 支持 **bold**、*italic* 和中文，日本語もOKです。说明：**“Chinese quotes”**之后继续，**「日本語」**です。Use the `lang` prop，例如 `lang="zh-Hans"`，以及 [docs](https://example.com) と [[Roadmap]]。公式 $x^2$ 与 English 混排。

> Quote 引用：Keep it simple，保持简单。シンプルに。

- [ ] Task 任务 タスク
- [x] Done 完成 完了

| Name 名称 | 説明 Notes |
| --- | --- |
| Alpha 阿尔法 | 第一个 first |
| Beta ベータ | 第二个 second |

```table
{
  "title": "Mixed 混合",
  "columns": [
    { "id": "c1", "name": "Name 名称", "type": "text" },
    { "id": "c2", "name": "Count 数量", "type": "number" }
  ],
  "rows": [
    { "id": "r1", "cells": { "c1": "banana 香蕉 バナナ", "c2": 3 } },
    { "id": "r2", "cells": { "c1": "apple 苹果 りんご", "c2": 5 } }
  ]
}
```

```chart
{
  "type": "bar",
  "title": "Sales 销量 売上",
  "labels": ["Mon 周一", "Tue 周二"],
  "datasets": [{ "label": "Online 线上", "data": [12, 19] }]
}
```

```ts
const greeting = "Hello 你好 こんにちは"
```
