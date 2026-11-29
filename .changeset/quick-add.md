---
"cennge-ui": minor
---

`QuickAdd`: one-tap logging of frequent entries, in a row that scrolls sideways or a grid. A tapped chip shows a check and a short pulse, screen readers hear what was added, a double tap or a held Enter logs once, and with `onUndo` an Undo button stays under the chips for a few seconds, waiting while keyboard focus is in the group. `QuickAddAction` adds a chip such as "Custom…", and `useQuickAdd().add` logs what it enters with the same announcement and Undo.
