import * as React from "react";
import { flushSync } from "react-dom";
import { tv } from "../../utils/tv";
import { useId } from "../../utils/use-id";
import { usePressRepeat } from "../../utils/use-press-repeat";
import { useCenngeDefaults } from "../../provider";
import type { CenngeColor, CenngeRadius, CenngeSize } from "../../types";
import { input, type InputVariant } from "../input/input.styles";
import { addStep, clamp, decimals, getNumberSymbols, isPartialNumber, parseNumber, roundTo, stepOnGrid } from "./number-parser";
import { useFormField } from "../form/form";
import { StepIcon, stepper as baseStepper } from "./step-buttons";

type NumberInputSlots =
  | "base"
  | "label"
  | "inputWrapper"
  | "input"
  | "stepper"
  | "stepperButton"
  | "description"
  | "errorMessage";

const stepper = tv({
  extend: baseStepper,
  compoundVariants: [
    // In a narrow field (half a phone screen) the buttons give up width, never height, before the value
    // gets cut: see sidesField.
    { sides: true, size: "sm", class: { button: "@max-[8rem]:w-7" } },
    { sides: true, size: "md", class: { button: "@max-[10rem]:w-9 @max-[9rem]:w-8" } },
    { sides: true, size: "lg", class: { button: "@max-[12rem]:w-11 @max-[10.5rem]:w-9" } },
  ],
});

/** The field in the sides layout: tall enough for the big buttons, the value centred and larger. */
const sidesField = tv({
  slots: {
    // No gap: in a half-width field on a phone, "142.5 kg" needs every pixel between the buttons.
    // The field is a size container, so the buttons and the value can shrink when it is narrow.
    inputWrapper: [
      "@container gap-0 px-1",
      // Forced colours drop the background and the focus ring (a box-shadow): outline the field, so each
      // pair of buttons visibly belongs to its own value, and show which field has focus.
      "forced-colors:outline-1 forced-colors:outline-solid forced-colors:outline-[CanvasText]",
      "forced-colors:focus-within:outline-2 forced-colors:focus-within:outline-[Highlight]",
    ],
    input: "text-center font-semibold",
    // Around start and end content, so the group of content and value stays centred between the buttons.
    spacer: "flex-1",
  },
  variants: {
    size: {
      sm: { inputWrapper: "h-10", input: "text-sm @max-[8rem]:text-xs" },
      md: { inputWrapper: "h-13", input: "text-base @max-[9rem]:text-sm" },
      lg: { inputWrapper: "h-15", input: "text-lg @max-[10.5rem]:text-base" },
    },
  },
});

export interface NumberInputLabels {
  /** The + button. */
  increment: string;
  /** The − button. */
  decrement: string;
}

export const defaultNumberInputLabels: NumberInputLabels = {
  increment: "Increase",
  decrement: "Decrease",
};

export interface NumberInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "size" | "color" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step" | "type" | "inputMode"
  > {
  label?: React.ReactNode;
  description?: React.ReactNode;
  errorMessage?: React.ReactNode;
  /** `null` means empty. */
  value?: number | null;
  defaultValue?: number | null;
  /** Fires while typing (for every parseable value) and on step, clamp or clear. */
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  /** Arrow keys and buttons. Steps land on multiples of it. @default 1, or 0.01 for percent */
  step?: number;
  /** PageUp / PageDown, and a button held for a few seconds. @default step × 10 */
  largeStep?: number;
  /** Intl.NumberFormat options: currency, percent, units, fraction digits, grouping. */
  formatOptions?: Intl.NumberFormatOptions;
  /** Overrides the CenngeProvider locale. @default "en-US" */
  locale?: string;
  /** Hide the − / + buttons. Keyboard stepping still works. */
  hideStepper?: boolean;
  /**
   * Where the − / + buttons sit. `"end"`: small and side by side at the end of the field. `"sides"`: −
   * at the start and + at the end, 44px on md, in a taller field with the value centred, for thumbs.
   * @default "end"
   */
  stepperPlacement?: "end" | "sides";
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
  /** The buttons' names, for screen readers. */
  labels?: Partial<NumberInputLabels>;
  /** @deprecated Use `labels.increment`. */
  incrementLabel?: string;
  /** @deprecated Use `labels.decrement`. */
  decrementLabel?: string;
  classNames?: Partial<Record<NumberInputSlots, string>>;
}

export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(function NumberInput(props, ref) {
  const defaults = useCenngeDefaults();
  const {
    label,
    description,
    errorMessage: errorMessageProp,
    value: valueProp,
    defaultValue = null,
    onValueChange,
    min,
    max,
    step: stepProp,
    largeStep: largeStepProp,
    formatOptions,
    locale = defaults.locale ?? "en-US",
    hideStepper = false,
    stepperPlacement = "end",
    isInvalid: isInvalidProp = false,
    isRequired = false,
    isDisabled: isDisabledProp = false,
    disabled,
    isReadOnly: isReadOnlyProp = false,
    readOnly,
    required,
    variant = "flat",
    color,
    size,
    radius,
    startContent,
    endContent,
    labels: labelsProp,
    incrementLabel,
    decrementLabel,
    name,
    id: idProp,
    className,
    classNames,
    onBlur,
    onFocus,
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
  const sizeValue = size ?? defaults.size ?? "md";
  const radiusValue = radius ?? defaults.radius ?? "md";
  const sides = stepperPlacement === "sides" && !hideStepper;
  const labels: NumberInputLabels = {
    ...defaultNumberInputLabels,
    ...labelsProp,
    // The older single props still win where they are given.
    ...(incrementLabel !== undefined ? { increment: incrementLabel } : null),
    ...(decrementLabel !== undefined ? { decrement: decrementLabel } : null),
  };

  /* --------------------------------------------------- formatting rules */
  const isPercent = formatOptions?.style === "percent";
  const step = stepProp ?? (isPercent ? 0.01 : 1);
  const largeStep = largeStepProp ?? roundTo(step * 10, decimals(step));
  // optionsKey stands in for formatOptions so an inline object does not rebuild the formatter every render.
  const optionsKey = JSON.stringify(formatOptions ?? {});
  const formatter = React.useMemo(() => new Intl.NumberFormat(locale, formatOptions), [locale, optionsKey]);
  const symbols = React.useMemo(() => getNumberSymbols(locale, formatOptions), [locale, optionsKey]);
  const shownDigits = (formatter.resolvedOptions().maximumFractionDigits ?? 3) + (isPercent ? 2 : 0);
  const fractionDigits = Math.max(shownDigits, decimals(step));
  const allowDecimal = fractionDigits > 0;
  const allowNegative = min === undefined || min < 0;
  const format = (v: number | null) => (v === null ? "" : formatter.format(v));

  /* ------------------------------------------------------------- state */
  const isControlled = valueProp !== undefined;
  const [innerValue, setInnerValue] = React.useState<number | null>(defaultValue);
  const value = isControlled ? valueProp : innerValue;
  const [text, setText] = React.useState(() => format(value));
  const isFocused = React.useRef(false);

  // The press-and-hold timer reads these, so it always sees the newest value.
  const latest = React.useRef({ value, text });
  latest.current = { value, text };

  // Show external changes, but never rewrite what the user is typing.
  React.useEffect(() => {
    if (!isFocused.current) setText(format(value));
  }, [value, formatter]);

  const report = (next: number | null) => {
    if (next === latest.current.value) return;
    latest.current.value = next;
    if (!isControlled) setInnerValue(next);
    onValueChange?.(next);
    field.markEdited();
  };

  const commitText = () => {
    const parsed = parseNumber(latest.current.text, symbols, isPercent);
    // Unparseable leftovers ("-", ".") fall back to the last valid value.
    let next = parsed === null ? null : Number.isNaN(parsed) ? latest.current.value : parsed;
    if (next !== null) next = roundTo(clamp(next, min, max), fractionDigits);
    report(next);
    setText(format(next));
  };

  /* ---------------------------------------------------------- stepping */
  const { stop: stopRepeat, pressHandlers } = usePressRepeat({
    onStep: (direction, big) => (big ? stepBy(direction, largeStep, largeStep) : stepBy(direction)),
    bigSteps: largeStep >= step * 3,
    isDisabled: isDisabled || isReadOnly,
  });

  /**
   * Move by `size` and land on the grid of `grid` steps counted from 0: PageUp is ten steps from 6 to
   * 16, while a long hold moves along round tens. The grid starts at 0 rather than at `min`, so a field
   * of minutes with min 1 and step 5 still steps 30, 35, 40.
   */
  const stepBy = (direction: 1 | -1, size = step, grid = step) => {
    if (isDisabled || isReadOnly) return;
    // Mid-typing, step from what is typed rather than from the last committed value.
    const typed = parseNumber(latest.current.text, symbols, isPercent);
    const current = typed === null || Number.isNaN(typed) ? latest.current.value : typed;
    let next: number;
    if (current === null) next = clamp(direction > 0 ? (min ?? 0) : (max ?? 0), min, max);
    // A zero step, or a large step under the step, has no grid to land on: just add it.
    else if (!(grid > 0) || size < grid) next = clamp(addStep(current, direction * size), min, max);
    else next = clamp(stepOnGrid(current + direction * (size - grid), direction, grid), min, max);
    report(next);
    const nextText = format(next);
    latest.current.text = nextText;
    setText(nextText);
    // Only the bound it is heading for ends a hold: + from empty lands on min and keeps counting.
    if ((direction > 0 && next === max) || (direction < 0 && next === min)) stopRepeat();
  };

  const setToBound = (bound: number) => {
    if (isDisabled || isReadOnly) return;
    report(bound);
    setText(format(bound));
  };

  const canIncrement = !isDisabled && !isReadOnly && !(max !== undefined && value !== null && value >= max);
  const canDecrement = !isDisabled && !isReadOnly && !(min !== undefined && value !== null && value <= min);

  /* ------------------------------------------------------------ events */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    switch (event.key) {
      case "ArrowUp":
        event.preventDefault();
        stepBy(1);
        break;
      case "ArrowDown":
        event.preventDefault();
        stepBy(-1);
        break;
      case "PageUp":
        event.preventDefault();
        stepBy(1, largeStep);
        break;
      case "PageDown":
        event.preventDefault();
        stepBy(-1, largeStep);
        break;
      case "Home":
        if (min !== undefined) {
          event.preventDefault();
          setToBound(min);
        }
        break;
      case "End":
        if (max !== undefined) {
          event.preventDefault();
          setToBound(max);
        }
        break;
      case "Enter":
        // The form submits right after this keydown. Firefox does that before React's normal
        // update would reach the hidden input, so commit synchronously.
        flushSync(commitText);
        break;
    }
  };

  const slots = input({
    variant,
    color: color ?? (defaults.color && defaults.color !== "default" ? defaults.color : "primary"),
    size: sizeValue,
    radius: radiusValue,
    isInvalid,
  });
  const stepSlots = stepper({ size: sizeValue, sides, radius: radiusValue });
  const sidesSlots = sides ? sidesField({ size: sizeValue }) : null;
  // With content beside the value, the input hugs its text so value and unit sit centred together.
  // The width is in ch: digits are tabular, so one ch per character fits them.
  const hugValue = sides && Boolean(startContent || endContent);
  const helper = isInvalid && errorMessage ? errorMessage : description;
  const innerRef = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => innerRef.current as HTMLInputElement);

  const stepButton = (direction: 1 | -1) => (
    <button
      type="button"
      tabIndex={-1}
      aria-label={direction > 0 ? labels.increment : labels.decrement}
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
      data-invalid={isInvalid || undefined}
    >
      {label ? (
        <label htmlFor={id} className={slots.label({ class: classNames?.label })}>
          {label}
        </label>
      ) : null}
      <div
        className={slots.inputWrapper({
          class: [sidesSlots?.inputWrapper(), hugValue && "gap-1", classNames?.inputWrapper],
        })}
        data-stepper-placement={sides ? "sides" : undefined}
        onClick={(event) => {
          if (!(event.target as HTMLElement).closest("button")) innerRef.current?.focus();
        }}
      >
        {sides ? stepButton(-1) : null}
        {hugValue ? <span aria-hidden="true" className={sidesSlots?.spacer()} /> : null}
        {startContent}
        <input
          ref={innerRef}
          id={id}
          type="text"
          role="spinbutton"
          // iOS numeric keypads have no minus key: fall back to the text keyboard when negatives are allowed.
          inputMode={allowNegative ? "text" : allowDecimal ? "decimal" : "numeric"}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-valuenow={value ?? undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={value === null ? undefined : formatter.format(value)}
          aria-invalid={isInvalid || undefined}
          aria-describedby={helper ? helperId : undefined}
          required={isRequiredField}
          disabled={isDisabled}
          readOnly={isReadOnly}
          value={text}
          onChange={(event) => {
            const nextText = event.target.value;
            // Refuse keystrokes that can never become a number: the controlled input keeps the old text.
            if (!isPartialNumber(nextText, symbols, { allowNegative, allowDecimal })) return;
            latest.current.text = nextText;
            setText(nextText);
            const parsed = parseNumber(nextText, symbols, isPercent);
            if (parsed === null || !Number.isNaN(parsed)) report(parsed);
          }}
          onKeyDown={handleKeyDown}
          onFocus={(event) => {
            isFocused.current = true;
            onFocus?.(event);
          }}
          onBlur={(event) => {
            isFocused.current = false;
            commitText();
            onBlur?.(event);
          }}
          className={slots.input({
            class: ["tabular-nums", sidesSlots?.input(), hugValue && "flex-initial", classNames?.input],
          })}
          {...rest}
          style={hugValue ? { width: `calc(${Math.max(text.length, rest.placeholder?.length ?? 0, 1)}ch + 2px)`, ...rest.style } : rest.style}
        />
        {endContent}
        {hugValue ? <span aria-hidden="true" className={sidesSlots?.spacer()} /> : null}
        {hideStepper ? null : sides ? (
          stepButton(1)
        ) : (
          <div className={stepSlots.group({ class: classNames?.stepper })}>
            {stepButton(-1)}
            {stepButton(1)}
          </div>
        )}
      </div>
      {/* Forms get the raw number, not the formatted text. */}
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      {helper ? (
        <div
          id={helperId}
          className={
            isInvalid && errorMessage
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
