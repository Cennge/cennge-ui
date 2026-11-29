---
"cennge-ui": minor
---

`NumberInput`: `stepperPlacement="sides"` puts a 44px − and + at either end of a taller field with the value centred, for logging a set with a thumb. Holding a button now repeats faster the longer it is held and then moves by `largeStep`; steps land on multiples of `step` (counted from 0), so a typed 61 goes up to 62.5 in steps of 2.5. The buttons' names move to `labels` (`defaultNumberInputLabels`).
