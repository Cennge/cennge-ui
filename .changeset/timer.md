---
"cennge-ui": minor
---

`Timer`: a countdown or a stopwatch, the rest between sets being the main case, with − and + to adjust the time left and a ring that drains. Time is read from the clock rather than counted, so it stays right in a sleeping tab, and its small state can be saved to keep a timer running across a reload. `useTimer` drives it from elsewhere; `formatTimerTime` writes seconds the same way.
