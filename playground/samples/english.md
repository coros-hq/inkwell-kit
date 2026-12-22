# Welcome

Type **markdown**, `inline code` and the marks hide when you move away. Try `/` for commands, `@` to mention a note, or `:today` for the date.

> [!TIP]
> Alerts render in place.

- [ ] A task
- [x] A finished one

| Plan | Price |
| ---- | ----: |
| Free |     0 |

```table
{
  "title": "Reading | list",
  "columns": [
    { "id": "c1", "name": "Title", "type": "text" },
    { "id": "c2", "name": "Pages", "type": "number" },
    { "id": "c3", "name": "Status", "type": "select", "options": [{ "id": "o1", "label": "Reading", "color": "blue" }, { "id": "o2", "label": "Done", "color": "green" }] },
    { "id": "c4", "name": "Owned", "type": "checkbox" },
    { "id": "c5", "name": "Finished", "type": "date" },
    { "id": "c6", "name": "", "type": "url" }
  ],
  "rows": [
    { "id": "r1", "cells": { "c1": "Dune | part 1", "c2": 412, "c3": "o1", "c4": true, "c5": "2026-12-14", "c6": "https://example.com/dune" } },
    { "id": "r2", "cells": { "c1": "Two\nlines", "c2": 1234.5, "c3": "o2", "c4": false } },
    { "id": "r3", "cells": { "c1": "Empty row" } }
  ]
}
```

```bash
pnpm add inkwellkit
```

```chart
{
  "type": "bar",
  "title": "Weekly sales",
  "labels": ["Mon", "Tue", "Wed", "Thu", "Fri"],
  "datasets": [
    { "label": "Online", "data": [12, 19, 15, 22, 28] },
    { "label": "In store", "data": [8, 11, 9, 14, 17] }
  ]
}
```

See [[Roadmap]] or https://example.com.
