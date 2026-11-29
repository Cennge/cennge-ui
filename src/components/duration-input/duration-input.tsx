import * as React from "react";
import { flushSync } from "react-dom";
import { tv } from "../../utils/tv";
import { useId } from "../../utils/use-id";
import { usePressRepeat } from "../../utils/use-press-repeat";
import { useCenngeDefaults } from "../../provider";
import type { CenngeColor, CenngeRadius, CenngeSize } from "../../types";
import { input, type InputVariant } from "../input/input.styles";
import { useFormField } from "../form/form";
import { StepIcon, stepper } from "../number-input/step-buttons";
import {
  durationPattern,
  durationSegments,
  formatDuration,
  formatUnits,
  intlDurationFormat,
  joinPhrases,
  parseDuration,
  smallestUnit,
  splitDuration,
  unitPhrase,
  unitSeconds,
  type DurationInputFormat,
} from "./duration";

// useLayoutEffect warns during SSR on React 17/18; it only matters in the browser anyway.
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export type { DurationInputFormat };

/** Why typed text was refused. `min` and `max` are written the way the field shows them, e.g. "10:00". */
export type DurationInputError = { type: "invalid"; pattern: string } | { type: "outOfRange"; min?: string; max?: string };

export interface DurationInputLabels {
  /**
   * One part of the duration screen readers hear, e.g. "1 hour". By default the field speaks through
   * `Intl.DurationFormat`, and these (the locale's unit names) are only its fallback; set any of the three
   * and the field speaks with yours.
   */
  hours: (count: number, locale: string) => string;
  minutes: (count: number, locale: string) => string;
  seconds: (count: number, locale: string) => string;
  /** The + button, with the step spoken: "Add 15 seconds". */
  increment: (amount: string) => string;
  /** The − button: "Subtract 15 seconds". */
  decrement: (amount: string) => string;
}

export const defaultDurationInputLabels: DurationInputLabels = {
  hours: (count, locale) => unitPhrase(count, "hours", locale),
  minutes: (count, locale) => unitPhrase(count, "minutes", locale),
  seconds: (count, locale) => unitPhrase(count, "seconds", locale),
  increment: (amount) => `Add ${amount}`,
  decrement: (amount) => `Subtract ${amount}`,
};

type DurationInputSlots =
  | "base"
  | "label"
  | "inputWrapper"
  | "input"
  | "stepper"
  | "stepperButton"
  | "description"
  | "errorMessage";

/** The field in the sides layout: tall enough for the big buttons, the value centred and larger. */
const sidesField = tv({
  slots: {
    inputWrapper: "gap-0 px-1",
    input: "text-center font-semibold",
  },
  variants: {
    size: {
      sm: { inputWrapper: "h-10", input: "text-sm" },
      md: { inputWrapper: "h-13", input: "text-base" },
      lg: { inputWrapper: "h-15", input: "text-lg" },
    },
  },
});

/*
 * Press and hold, as on NumberInput but quicker: from 120 ms gaps, each a fifth shorter than the last,
 * down to 35 ms. Held a few seconds, it moves by whole minutes (whole hours in h:mm).
 */
const HOLD_FIRST_GAP = 120;
const holdNextGap = (gap: number) => Math.max(35, gap * 0.8);

const defaultFormatError = (problem: DurationInputError) => {
  if (problem.type === "invalid") return `Enter a duration as ${problem.pattern}`;
  if (problem.min && problem.max) return `Choose a duration from ${problem.min} to ${problem.max}`;
  return problem.min ? `Choose a duration of at least ${problem.min}` : `Choose a duration of at most ${problem.max}`;
};

export interface DurationInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "size" | "color" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step" | "type"
  > {
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Shown instead of `description` while `isInvalid`. */
  errorMessage?: React.ReactNode;
  /** In seconds, fractions allowed; `null` when empty. */
  value?: number | null;
  defaultValue?: number | null;
  /** Fires when typed text is read (on blur or Enter), on an arrow key or a button, and on clearing. */
  onValueChange?: (value: number | null) => void;
  /** The parts the field shows. Typed values are rounded to the smallest of them. @default "mm:ss" */
  format?: DurationInputFormat;
  /** Least duration, in seconds. */
  min?: number;
  /** Greatest duration, in seconds. */
  max?: number;
  /**
   * Seconds the − / + buttons and the arrow keys in the smallest part move; values snap to it. Rounded to
   * whole parts the field shows (whole minutes in "h:mm"), as are `min` and `max`.
   * @default 1, or 60 in "h:mm"
   */
  step?: number;
  /** Hide the − / + buttons. The arrow keys still work. */
  hideStepper?: boolean;
  /**
   * Where the − / + buttons sit. `"end"`: small and side by side at the end of the field. `"sides"`: −
   * at the start and + at the end, 44px on md, in a taller field with the value centred, for thumbs.
   * @default "end"
   */
  stepperPlacement?: "end" | "sides";
  /** @default the provider's locale, else "en-US" */
  locale?: string;
  /** Text under the field when typed text is refused. Override to translate. */
  formatError?: (error: DurationInputError) => string;
  /** The words screen readers hear: the spoken duration and the buttons' names. */
  labels?: Partial<DurationInputLabels>;
  isInvalid?: boolean;
  isRequired?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  /** @default "flat" */
  variant?: InputVariant;
  /** Focus colour. @default "primary" */
  color?: CenngeColor;
  /** @default "md" */
  size?: CenngeSize;
  /** @default "md" */
  radius?: CenngeRadius;
  startContent?: React.ReactNode;
  endContent?: React.ReactNode;
  classNames?: Partial<Record<DurationInputSlots, string>>;
}

/** A value from outside: negative counts as zero, anything that is not a number as empty. */
const toSeconds = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : null;

/**
 * A field for an amount of time in seconds: a plank, a run, a night's sleep. It shows clock digits
 * ("1:30", "7:45") and reads them leniently, with units too ("1h 30m", "45 min", "90s"), when focus
 * leaves or on Enter. The arrow keys change the part under the caret and carry into the next one.
 */
export const DurationInput = React.forwardRef<HTMLInputElement, DurationInputProps>(function DurationInput(props, ref) {
  const defaults = useCenngeDefaults();
  const {
    label,
    description,
    errorMessage: errorMessageProp,
    value: valueProp,
    defaultValue = null,
    onValueChange,
    format = "mm:ss",
    min,
    max,
    step: stepProp,
    hideStepper = false,
    stepperPlacement = "end",
    locale = defaults.locale ?? "en-US",
    formatError,
    labels: labelsProp,
    isInvalid: isInvalidProp = false,
    isRequired = false,
    isDisabled: isDisabledProp = false,
    disabled,
    isReadOnly: isReadOnlyProp = false,
    readOnly,
    required,
    variant = "flat",
    color = defaults.color && defaults.color !== "default" ? defaults.color : "primary",
    size = defaults.size ?? "md",
    radius = defaults.radius ?? "md",
    startContent,
    endContent,
    name,
    placeholder,
    className,
    classNames,
    id: idProp,
    onBlur,
    onKeyDown,
    ...rest
  } = props;

  const id = useId(idProp);
  // Errors from a surrounding <Form>: server ones by name, and the browser's own checks.
  const field = useFormField(name, { isInvalid: isInvalidProp, errorMessage: errorMessageProp });
  const isInvalid = field.isInvalid;
  const errorMessage = field.errorMessage;
  const helperId = id ? `${id}-helper` : undefined;
  const isDisabled = isDisabledProp || Boolean(disabled);
  const isReadOnly = isReadOnlyProp || Boolean(readOnly);
  const isRequiredField = isRequired || Boolean(required);
  const sides = stepperPlacement === "sides" && !hideStepper;
  const unit = smallestUnit(format);
  const units = formatUnits(format);
  const lastUnit = units[units.length - 1]!;
  // The step and the limits sit on the grid the field shows, so every press shows a change and an
  // error's limits are amounts that can be typed.
  const step = Math.max(unit, Math.round((stepProp && stepProp > 0 ? stepProp : unit) / unit) * unit);
  const lower = Math.ceil(Math.max(0, min ?? 0) / unit) * unit;
  const upper = max === undefined ? undefined : Math.max(lower, Math.floor(max / unit) * unit);
  // A long hold moves by the next part up: whole minutes, or whole hours in h:mm.
  const bigStep = unit * 60;
  const pattern = durationPattern(format);
  const describe = (problem: DurationInputError) => (formatError ?? defaultFormatError)(problem);

  /* ------------------------------------------------------------- words */
  const labels = { ...defaultDurationInputLabels, ...labelsProp };
  const ownWords = Boolean(labelsProp?.hours || labelsProp?.minutes || labelsProp?.seconds);
  const durationFormat = React.useMemo(() => {
    const DurationFormat = intlDurationFormat();
    if (!DurationFormat || ownWords) return null;
    try {
      return {
        some: new DurationFormat(locale, { style: "long" }),
        // Intl.DurationFormat says nothing for zero unless told to show a part.
        zero: new DurationFormat(locale, { style: "long", [`${lastUnit}Display`]: "always" }),
      };
    } catch {
      return null;
    }
  }, [locale, lastUnit, ownWords]);
  /** "1 hour, 30 minutes": what screen readers hear for an amount, in the parts the field shows. */
  const speak = (seconds: number) => {
    const parts = splitDuration(seconds, format);
    const shown = units.filter((part) => parts[part]);
    if (durationFormat) {
      return shown.length ? durationFormat.some.format(parts) : durationFormat.zero.format({ [lastUnit]: 0 });
    }
    const phrases = (shown.length ? shown : [lastUnit]).map((part) => labels[part](parts[part] ?? 0, locale));
    return joinPhrases(phrases, locale);
  };

  /* ------------------------------------------------------------- state */
  const isControlled = valueProp !== undefined;
  const [innerValue, setInnerValue] = React.useState(() => toSeconds(defaultValue));
  const value = toSeconds(isControlled ? valueProp : innerValue);
  const show = (seconds: number | null) => (seconds === null ? "" : formatDuration(seconds, format));
  const shownValue = show(value);

  const [text, setText] = React.useState(shownValue);
  const [error, setErrorState] = React.useState<DurationInputError | null>(null);
  // Counts commits, so the text is shown again from the value even when a controlling parent kept it.
  const [commits, setCommits] = React.useState(0);
  // Said politely: a refusal, and a step taken by a button while focus is elsewhere.
  const [announcement, setAnnouncement] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

  // The press-and-hold timer reads these, so it always sees the newest value.
  const latest = React.useRef({ value, text });
  latest.current = { value, text };
  const errorRef = React.useRef<DurationInputError | null>(null);

  const setError = (problem: DurationInputError | null) => {
    errorRef.current = problem;
    setErrorState(problem);
    // Refused text fails the browser's check too, so neither Enter nor a submit button sends the old value.
    inputRef.current?.setCustomValidity(problem ? describe(problem) : "");
  };

  /**
   * A surrounding <Form> re-checks a field when it hears an edit. Keys, buttons and Escape change the field
   * without one, so tell it; React ignores this event, as the text in the DOM has not changed yet.
   */
  const tellForm = () => inputRef.current?.dispatchEvent(new Event("input", { bubbles: true }));

  React.useEffect(() => {
    setText(shownValue);
    setError(null);
  }, [shownValue, commits]); // not on every keystroke

  // After an arrow key, the changed part stays selected, as in a native time field.
  const pendingSelection = React.useRef<[number, number] | null>(null);
  useIsomorphicLayoutEffect(() => {
    const selection = pendingSelection.current;
    pendingSelection.current = null; // only the render right after the key
    if (!selection || document.activeElement !== inputRef.current) return;
    inputRef.current?.setSelectionRange(selection[0], selection[1]);
  });

  const clamp = (seconds: number) => Math.min(upper ?? Infinity, Math.max(lower, seconds));

  const commit = (next: number | null) => {
    const previous = latest.current.value;
    const hadError = errorRef.current !== null;
    const nextText = show(next);
    latest.current = { value: next, text: nextText };
    setText(nextText);
    setError(null);
    setAnnouncement("");
    setCommits((count) => count + 1);
    const changed = next !== previous;
    if (changed) {
      if (!isControlled) setInnerValue(next);
      onValueChange?.(next);
      field.markEdited();
    }
    if (name && (changed || hadError)) tellForm();
  };

  const refuse = (problem: DurationInputError) => {
    setError(problem);
    // The description under the field changes silently; focus may have left it already.
    setAnnouncement(describe(problem));
  };

  const commitText = () => {
    const typed = latest.current.text;
    // Untouched text keeps the value as it is, fractions of a second included.
    if (typed === shownValue) {
      setError(null);
      return;
    }
    if (!typed.trim()) {
      commit(null);
      return;
    }
    const parsed = parseDuration(typed, format, locale);
    if (parsed === null) {
      refuse({ type: "invalid", pattern });
      return;
    }
    const rounded = Math.round(parsed / unit) * unit;
    if (rounded < lower || (upper !== undefined && rounded > upper)) {
      // A min of zero is no limit worth naming.
      refuse({ type: "outOfRange", min: lower > 0 ? show(lower) : undefined, max: upper === undefined ? undefined : show(upper) });
    } else commit(rounded);
  };

  /** The amount to start from: what is typed if it reads, else the value. */
  const current = () => {
    const typed = latest.current.text;
    if (typed !== show(latest.current.value)) {
      const parsed = typed.trim() ? parseDuration(typed, format, locale) : null;
      if (parsed !== null) return Math.round(parsed / unit) * unit;
    }
    return latest.current.value;
  };

  /** Moves the value by `size` and lands on a multiple of `grid`: by the step, ten steps, or a whole minute. */
  const stepBy = (direction: 1 | -1, size = step, grid = step) => {
    const from = current();
    // From empty, a step lands on min, or moves away from zero.
    if (from === null) return clamp(min !== undefined ? lower : direction > 0 ? size : 0);
    const snapped = direction > 0 ? Math.floor(from / grid) * grid : Math.ceil(from / grid) * grid;
    return clamp(snapped + direction * size);
  };

  /* ---------------------------------------------------------- keyboard */
  const nudge = (direction: 1 | -1, times: number, target: HTMLInputElement) => {
    const start = target.selectionStart ?? 0;
    const end = target.selectionEnd ?? start;
    const segments = durationSegments(target.value, format);
    // The whole text selected, as after Tab: the smallest part, like the buttons.
    const wholeSelected = target.value.length > 0 && start === 0 && end === target.value.length;
    const segment = wholeSelected
      ? segments.at(-1)
      : (segments.find((part) => start >= part.start && start <= part.end) ??
        [...segments].reverse().find((part) => start >= part.end));
    const part = segment?.unit ?? lastUnit;
    let next: number;
    if (part === lastUnit) {
      next = stepBy(direction, step * times);
    } else {
      const from = current();
      next = from === null ? clamp(lower) : clamp(Math.round(from / unit) * unit + direction * unitSeconds[part] * times);
    }
    commit(next);
    const range = durationSegments(show(next), format).find((piece) => piece.unit === part);
    if (range) pendingSelection.current = [range.start, range.end];
  };

  /* ---------------------------------------------------------- buttons */
  const { stop: stopRepeat, pressHandlers } = usePressRepeat({
    onStep: (direction, big) => (big ? press(direction, bigStep, bigStep) : press(direction)),
    bigSteps: bigStep >= step * 3,
    isDisabled: isDisabled || isReadOnly,
    firstGap: HOLD_FIRST_GAP,
    nextGap: holdNextGap,
  });

  const press = (direction: 1 | -1, size = step, grid = step) => {
    if (isDisabled || isReadOnly) return;
    const next = stepBy(direction, size, grid);
    commit(next);
    // With focus in the field, the spinbutton's new value is heard; from a screen reader's virtual cursor
    // or a tap elsewhere it is not.
    if (typeof document !== "undefined" && document.activeElement !== inputRef.current) setAnnouncement(speak(next));
    if (next === (direction > 0 ? upper : lower)) stopRepeat();
  };

  const canIncrement = !isDisabled && !isReadOnly && !(upper !== undefined && value !== null && value >= upper);
  const canDecrement = !isDisabled && !isReadOnly && value !== null && value > lower;

  /* ------------------------------------------------------------ render */
  const showInvalid = isInvalid || error !== null;
  const slots = input({ variant, color, size, radius, isInvalid: showInvalid });
  const stepSlots = stepper({ size, sides, radius });
  const sidesSlots = sides ? sidesField({ size }) : null;
  const errorText = error ? describe(error) : isInvalid ? errorMessage : undefined;
  const helper = errorText ?? description;
  const stepWords = speak(step);

  const stepButton = (direction: 1 | -1) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={direction > 0 ? labels.increment(stepWords) : labels.decrement(stepWords)}
      aria-controls={id}
      disabled={direction > 0 ? !canIncrement : !canDecrement}
      className={stepSlots.button({ class: classNames?.stepperButton })}
      {...pressHandlers(direction)}
    >
      <StepIcon kind={direction > 0 ? "plus" : "minus"} className={stepSlots.icon()} />
    </button>
  );

  return (
    <div
      className={slots.base({ class: [classNames?.base, className] })}
      data-disabled={isDisabled || undefined}
      data-required={isRequiredField || undefined}
      data-field-name={name}
      data-invalid={showInvalid || undefined}
    >
      {label ? (
        <label htmlFor={id} className={slots.label({ class: classNames?.label })}>
          {label}
        </label>
      ) : null}
      <div
        className={slots.inputWrapper({ class: [sidesSlots?.inputWrapper(), classNames?.inputWrapper] })}
        data-stepper-placement={sides ? "sides" : undefined}
        onClick={(event) => {
          if (!(event.target as HTMLElement).closest("button")) inputRef.current?.focus();
        }}
      >
        {sides ? stepButton(-1) : null}
        {startContent}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="spinbutton"
          // Letters for "1h 30m"; the colon is on the digits layer of phone keyboards.
          inputMode="text"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={text}
          placeholder={placeholder ?? pattern}
          disabled={isDisabled}
          readOnly={isReadOnly}
          required={isRequiredField}
          aria-valuenow={value ?? undefined}
          aria-valuemin={lower}
          aria-valuemax={upper}
          aria-valuetext={value === null ? undefined : speak(value)}
          aria-invalid={showInvalid || undefined}
          aria-describedby={helper ? helperId : undefined}
          onChange={(event) => {
            latest.current.text = event.target.value;
            setText(event.target.value);
            setError(null);
            setAnnouncement("");
          }}
          onBlur={(event) => {
            onBlur?.(event);
            if (!isReadOnly) commitText();
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.defaultPrevented || isReadOnly || isDisabled) return;
            const keys: Record<string, [1 | -1, number]> = {
              ArrowUp: [1, 1],
              ArrowDown: [-1, 1],
              PageUp: [1, 10],
              PageDown: [-1, 10],
            };
            const move = keys[event.key];
            if (move) {
              event.preventDefault();
              nudge(move[0], move[1], event.currentTarget);
            } else if (event.key === "Enter") {
              // Before a surrounding form reads the hidden value, and before it checks the field: refused
              // text has failed the check by then, so the form does not submit.
              flushSync(commitText);
            } else if (event.key === "Escape" && text !== shownValue) {
              event.preventDefault();
              event.stopPropagation();
              const hadError = errorRef.current !== null;
              latest.current.text = shownValue;
              setText(shownValue);
              setError(null);
              setAnnouncement("");
              if (name && hadError) tellForm();
            }
          }}
          className={slots.input({ class: ["tabular-nums", sidesSlots?.input(), classNames?.input] })}
          {...rest}
        />
        {endContent}
        {hideStepper ? null : sides ? (
          stepButton(1)
        ) : (
          <div className={stepSlots.group({ class: classNames?.stepper })}>
            {stepButton(-1)}
            {stepButton(1)}
          </div>
        )}
      </div>
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
      {/* Forms get seconds, not the clock text. */}
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      {helper ? (
        <div
          id={helperId}
          className={
            errorText
              ? slots.errorMessage({ class: classNames?.errorMessage })
              : slots.description({ class: classNames?.description })
          }
        >
          {helper}
        </div>
      ) : null}
    </div>
  );
});
