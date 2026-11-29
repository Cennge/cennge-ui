---
"cennge-ui": minor
---

`DurationInput`: an amount of time in seconds, shown as clock digits (`mm:ss`, `h:mm:ss` or `h:mm`) and typed the way people say it: `1:30`, `90`, `1h 30m`, `45 min`, `1.5h`. The arrow keys change the part under the caret and carry; screen readers hear the duration in words through `Intl.DurationFormat`, with `labels` as the fallback. `stepperPlacement="sides"` gives thumb-sized − and + buttons, which speed up while held.
