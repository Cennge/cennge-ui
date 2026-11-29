---
"cennge-ui": minor
---

`UnitInput`: a number with its unit (kg or lb, ml or cups, grams or portions), built on NumberInput. One unit is a suffix, two or three a switch at the end of the field, more a native menu; switching converts the number by each unit's `factor` onto the new unit's step, a unit can bring its own step and bounds, screen readers hear "80 kilograms", and a form gets the number under `name` and the unit under `unitName`.
