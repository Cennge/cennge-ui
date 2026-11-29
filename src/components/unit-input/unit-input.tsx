import * as React from "react";
import { tv } from "../../utils/tv";
import { useId } from "../../utils/use-id";
import { useCenngeDefaults } from "../../provider";
import type { CenngeRadius } from "../../types";
import { useFormField } from "../form/form";
import { NumberInput, defaultNumberInputLabels, type NumberInputLabels, type NumberInputProps } from "../number-input";

export interface UnitOption {
  /** What `unit`, `onUnitChange` and the form use: "kg", "lb". */
  value: string;
  /** What the field shows. @default value */
  label?: string;
  /**
   * How many of a shared base unit one of this unit is: with kg as 1, lb is 0.45359237. Given on both
   * units, switching between them converts the number.
   */
  factor?: number;
  /**
   * An `Intl.NumberFormat` unit ("kilogram", "fluid-ounce"), so screen readers hear "80 kilograms" in the
   * reader's language. @default guessed from common symbols: kg, g, lb, oz, km, mi, ml, l and others
   */
  intlUnit?: string;
  /** Overrides `step` while this unit is chosen: 2.5 for kg plates, 5 for lb. Conversions land on it. */
  step?: number;
  /** Overrides `largeStep` while this unit is chosen. */
  largeStep?: number;
  /** Overrides `min` while this unit is chosen. */
  min?: number;
  /** Overrides `max` while this unit is chosen: 300 kg, 660 lb. */
  max?: number;
}

export interface UnitInputLabels extends NumberInputLabels {
  /** Names the unit switch or menu, after the field's label: "Body weight Unit". */
  unit: string;
  /** What screen readers hear for a unit without an Intl name, e.g. "2 cups". */
  valueWithUnit: (value: string, unit: string) => string;
  /** Said after a unit switch changed the number, e.g. "176.4 pounds". */
  converted: (value: string) => string;
}

export const defaultUnitInputLabels: UnitInputLabels = {
  ...defaultNumberInputLabels,
  unit: "Unit",
  valueWithUnit: (value, unit) => `${value} ${unit}`,
  converted: (value) => value,
};

type UnitInputSlots =
  | "base"
  | "label"
  | "inputWrapper"
  | "input"
  | "stepper"
  | "stepperButton"
  | "description"
  | "errorMessage"
  // The suffix, the switch's track or the menu; and each option of the switch.
  | "unit"
  | "unitOption";

export interface UnitInputProps
  extends Omit<NumberInputProps, "labels" | "endContent" | "incrementLabel" | "decrementLabel" | "classNames"> {
  /**
   * The units to choose from, as options or plain symbols. One is shown as a suffix, two or three as a
   * switch at the end of the field, more as a compact menu.
   */
  units: ReadonlyArray<UnitOption | string>;
  /** The chosen unit's `value`. */
  unit?: string;
  /** @default the first unit */
  defaultUnit?: string;
  onUnitChange?: (unit: string) => void;
  /**
   * Convert the number when the unit is switched, if both units have a `factor`. The result lands on the
   * new unit's step; switching back without an edit restores the number exactly. A `unit` prop changed
   * by the app is never converted: the app owns both values then. @default true
   */
  convertOnUnitChange?: boolean;
  /**
   * How two or more units are offered: `"switch"`, every unit side by side at the end of the field, or
   * `"menu"`, the chosen one with a native menu. @default "switch" for two or three units, `"menu"` for
   * more, and in the sides layout, where the value needs the room
   */
  unitPicker?: "switch" | "menu";
  /** The form field for the unit, beside the number under `name`. Form errors for it show under the field. */
  unitName?: string;
  /** The words of the buttons, the unit switch and the spoken value. */
  labels?: Partial<UnitInputLabels>;
  classNames?: Partial<Record<UnitInputSlots, string>>;
}

/** Common symbols and their Intl names. Ambiguous ones ("m" for minutes or metres) are left out. */
const intlUnits: Record<string, string> = {
  kg: "kilogram",
  g: "gram",
  lb: "pound",
  lbs: "pound",
  oz: "ounce",
  st: "stone",
  km: "kilometer",
  mi: "mile",
  cm: "centimeter",
  mm: "millimeter",
  ft: "foot",
  in: "inch",
  yd: "yard",
  ml: "milliliter",
  l: "liter",
  gal: "gallon",
  "fl oz": "fluid-ounce",
  "%": "percent",
};

const normalize = (unit: UnitOption | string): UnitOption => (typeof unit === "string" ? { value: unit } : unit);

/** Decimals of a step: 2.5 has one, 1 has none. */
const decimalsOf = (step: number) => {
  const text = String(step);
  if (text.includes("e-")) return Number(text.split("e-")[1]);
  return text.split(".")[1]?.length ?? 0;
};

// `|| 0`: a small negative number rounds to -0, which Intl writes as "-0".
const roundTo = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals || 0;

/**
 * Convert `value` from one unit to another by their factors, rounded to `decimals`. Returns the value
 * unchanged when either unit has no factor.
 */
export function convertUnit(value: number, from: UnitOption, to: UnitOption, decimals = 2): number {
  if (!(from.factor && to.factor) || from.value === to.value) return value;
  return roundTo((value * from.factor) / to.factor, decimals);
}

/** Onto the grid of `step` counted from 0, as NumberInput's steps are: 132.3 lb is 130 with a step of 5. */
const snapTo = (value: number, step: number) =>
  step > 0 ? roundTo(Math.round(value / step) * step, decimalsOf(step)) : roundTo(value, 2);

const clampTo = (value: number, min?: number, max?: number) =>
  Math.min(max ?? Infinity, Math.max(min ?? -Infinity, value));

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

type DigitOptions = Omit<Intl.NumberFormatOptions, "style" | "currency" | "currencyDisplay" | "unit" | "unitDisplay">;

/** How a unit is said: "80 kilograms" through Intl where it knows the unit, the label otherwise. */
function speaker(locale: string, digits: DigitOptions, unit: UnitOption, labels: UnitInputLabels) {
  const intlUnit = unit.intlUnit ?? intlUnits[unit.value] ?? intlUnits[unit.value.toLowerCase()];
  const label = unit.label ?? unit.value;
  let long: Intl.NumberFormat | null = null;
  if (intlUnit) {
    try {
      long = new Intl.NumberFormat(locale, { ...digits, style: "unit", unit: intlUnit, unitDisplay: "long" });
    } catch {
      long = null; // not a unit this browser knows
    }
  }
  const plain = new Intl.NumberFormat(locale, digits);
  return {
    value: (value: number) => (long ? long.format(value) : labels.valueWithUnit(plain.format(value), label)),
    /** The unit alone, for an empty field: "kilograms". */
    word: () =>
      long
        ? long
            .formatToParts(0)
            .filter((part) => part.type === "unit")
            .map((part) => part.value)
            .join("") || label
        : label,
  };
}

const unitStyles = tv({
  slots: {
    // A sunken track like ToggleGroup's segmented one, sized to sit inside the field.
    track: [
      "flex shrink-0 items-center gap-0.5 bg-default-bg p-0.5 inset-shadow-[inset_0_1px_2px_rgb(0_0_0/0.18)]",
      "forced-colors:border forced-colors:border-[CanvasText]",
      // Last in the field (no stepper after it): sit as close to the edge as the stepper does.
      "last:-mr-1.5",
    ],
    option: [
      "flex cursor-pointer items-center justify-center font-semibold whitespace-nowrap text-muted select-none",
      "touch-manipulation outline-none",
      "transition-[background-color,color,box-shadow,opacity] duration-(--cennge-duration-fast) ease-tactile motion-reduce:transition-none",
      "hover:text-foreground focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-ring",
      "aria-checked:bg-surface-4 aria-checked:text-foreground aria-checked:inset-shadow-tactile aria-checked:shadow-raised",
      // Locked: faded like the stepper, and the chosen one no longer raised, so nothing looks pressable.
      "disabled:pointer-events-none disabled:opacity-35",
      "disabled:aria-checked:bg-transparent disabled:aria-checked:opacity-100 disabled:aria-checked:shadow-none disabled:aria-checked:inset-shadow-none",
      // Forced colours put a Canvas backplate behind text, which hides HighlightText: set every colour here.
      "forced-colors:forced-color-adjust-none forced-colors:bg-[ButtonFace] forced-colors:text-[ButtonText]",
      "forced-colors:shadow-none forced-colors:inset-shadow-none forced-colors:focus-visible:outline-[Highlight]",
      "forced-colors:aria-checked:bg-[Highlight] forced-colors:aria-checked:text-[HighlightText]",
      "forced-colors:disabled:text-[GrayText] forced-colors:disabled:aria-checked:bg-[GrayText] forced-colors:disabled:aria-checked:text-[Canvas]",
    ],
    /*
     * The menu: the chosen unit on a face, with the native select stretched invisibly over it. A select
     * is as wide as its longest option; the face is as wide as the chosen one.
     */
    menu: [
      "relative flex shrink-0 items-center justify-center gap-0.5 font-semibold whitespace-nowrap text-muted",
      "transition-[background-color,color,opacity] duration-(--cennge-duration-fast) ease-tactile motion-reduce:transition-none",
      "hover:bg-default-bg hover:text-foreground",
      "has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-solid has-[select:focus-visible]:outline-ring",
      "has-[select:disabled]:pointer-events-none has-[select:disabled]:opacity-35",
      "forced-colors:border forced-colors:border-[ButtonText]",
      "last:-mr-1.5",
    ],
    select: "absolute inset-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-default",
    chevron: "pointer-events-none shrink-0",
    suffix: "shrink-0 text-muted select-none",
  },
  variants: {
    size: {
      // Every option is a 24px+ target (WCAG 2.2), and the track leaves a little of the field around it.
      sm: { option: "h-6 min-w-6 px-1.5 text-xs", menu: "h-6 min-w-6 pr-1 pl-1.5 text-xs", chevron: "size-3", suffix: "text-xs" },
      md: { option: "h-7 min-w-7 px-2 text-sm", menu: "h-7 min-w-7 pr-1.5 pl-2 text-sm", chevron: "size-3.5", suffix: "text-sm" },
      lg: { option: "h-8 min-w-8 px-2.5 text-base", menu: "h-8 min-w-8 pr-2 pl-2.5 text-base", chevron: "size-4", suffix: "text-base" },
    },
    /*
     * Between the big buttons of the sides layout, where the value needs every pixel: a tinted chip
     * beside the value, with a small chevron while there is room for it. The field has no gap there.
     */
    tight: {
      true: {
        // A little air on both sides, so the chip never merges with the + button of the same tint.
        track: "mx-0.5",
        menu: "mx-0.5 bg-default-bg px-1.5 font-medium text-foreground hover:bg-default-highlight",
        chevron: "size-3 text-muted",
        suffix: "mr-0.5 ml-1",
      },
    },
    // The track's corners follow the field's, less the gap between them.
    radius: {
      none: { track: "rounded-none", option: "rounded-none", menu: "rounded-none" },
      sm: {
        track: "rounded-[calc(var(--radius-small)-3px)]",
        option: "rounded-[calc(var(--radius-small)-5px)]",
        menu: "rounded-[calc(var(--radius-small)-3px)]",
      },
      md: {
        track: "rounded-[calc(var(--radius-medium)-4px)]",
        option: "rounded-[calc(var(--radius-medium)-6px)]",
        menu: "rounded-[calc(var(--radius-medium)-4px)]",
      },
      lg: {
        track: "rounded-[calc(var(--radius-large)-4px)]",
        option: "rounded-[calc(var(--radius-large)-6px)]",
        menu: "rounded-[calc(var(--radius-large)-4px)]",
      },
      full: { track: "rounded-full", option: "rounded-full", menu: "rounded-full" },
    },
  },
  compoundVariants: [
    /*
     * The chip gives way before the value does, as the field narrows (see NumberInput's sides layout):
     * first the chevron, then a size of text. Measured with "142.5 kg" in half of a 360-412px phone.
     * Never under 24px wide.
     */
    { tight: true, size: "sm", class: { menu: "min-w-6 px-1", chevron: "@max-[10rem]:hidden" } },
    { tight: true, size: "md", class: { menu: "min-w-6 @max-[11rem]:px-1 @max-[11rem]:text-xs", chevron: "@max-[12rem]:hidden" } },
    { tight: true, size: "lg", class: { menu: "min-w-6 @max-[12rem]:px-1 @max-[12rem]:text-sm", chevron: "@max-[14rem]:hidden" } },
  ],
});

/**
 * The sides layout around a unit. The unit brings its own margin: the field's gap around the value and
 * its spacers would cost the value 16px it needs in a half-width field. A large field with a menu also
 * takes a size of text and a few pixels of the buttons sooner than NumberInput alone, still 32px or more.
 */
function tightClassNames(size: "sm" | "md" | "lg", menu: boolean, classNames: Partial<Record<string, string>>) {
  const join = (...parts: Array<string | undefined>) => parts.filter(Boolean).join(" ");
  const large = size === "lg" && menu;
  return {
    inputWrapper: join("gap-0", classNames.inputWrapper),
    input: join(large ? "@max-[12rem]:text-base @max-[10.5rem]:text-sm" : undefined, classNames.input),
    stepperButton: join(large ? "@max-[12rem]:w-9 @max-[10.5rem]:w-8" : undefined, classNames.stepperButton),
  };
}

function ChevronIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * A number with its unit: kg or lb, ml or cups, grams or portions. Built on NumberInput; switching the
 * unit converts the number when the units have factors, and screen readers hear the value with its unit.
 */
export const UnitInput = React.forwardRef<HTMLInputElement, UnitInputProps>(function UnitInput(props, ref) {
  const defaults = useCenngeDefaults();
  const {
    units: unitsProp,
    unit: unitProp,
    defaultUnit,
    onUnitChange,
    convertOnUnitChange = true,
    unitName,
    unitPicker: unitPickerProp,
    value: valueProp,
    defaultValue = null,
    onValueChange,
    step: stepProp,
    largeStep: largeStepProp,
    min: minProp,
    max: maxProp,
    formatOptions,
    locale = defaults.locale ?? "en-US",
    labels: labelsProp,
    classNames: classNamesProp,
    label,
    description,
    errorMessage: errorMessageProp,
    isInvalid: isInvalidProp,
    id: idProp,
    size,
    radius,
    isDisabled,
    disabled,
    isReadOnly,
    readOnly,
    "aria-valuetext": valueTextProp,
    "aria-describedby": describedByProp,
    ...rest
  } = props;
  const labels: UnitInputLabels = { ...defaultUnitInputLabels, ...labelsProp };
  const { unit: unitClass, unitOption: unitOptionClass, ...classNames } = classNamesProp ?? {};
  const units = unitsProp.map(normalize);
  const sizeValue = size ?? defaults.size ?? "md";
  const radiusValue: CenngeRadius = radius ?? defaults.radius ?? "md";
  const isLocked = Boolean(isDisabled || disabled || isReadOnly || readOnly);

  const inputId = useId(idProp);
  const labelId = inputId && `${inputId}-label`;
  const unitWordId = inputId && `${inputId}-unit`;
  const unitHintId = inputId && `${inputId}-unit-hint`;
  // NumberInput's helper (description or error) has this id; see aria-describedby below.
  const helperId = inputId && `${inputId}-helper`;

  // Form errors: the number's under `name` (NumberInput reads the same), the unit's under `unitName`.
  const numberField = useFormField(rest.name, { isInvalid: isInvalidProp, errorMessage: errorMessageProp });
  const unitField = useFormField(unitName);
  const isInvalid = numberField.isInvalid || unitField.isInvalid;
  const errorMessage = numberField.isInvalid ? numberField.errorMessage : unitField.errorMessage;
  const hasHelper = Boolean((isInvalid && errorMessage) || description);

  /* ------------------------------------------------------------- state */
  const isUnitControlled = unitProp !== undefined;
  const [innerUnit, setInnerUnit] = React.useState(() => defaultUnit ?? units[0]?.value ?? "");
  const unitValue = isUnitControlled ? unitProp : innerUnit;
  const active: UnitOption = units.find((u) => u.value === unitValue) ?? units[0] ?? { value: unitValue };

  const isValueControlled = valueProp !== undefined;
  const [innerValue, setInnerValue] = React.useState<number | null>(defaultValue);
  const value = isValueControlled ? valueProp : innerValue;

  /*
   * Conversions always start from the last number someone entered (the origin), not from the last
   * conversion: kg → lb → kg gives back exactly 80, not 79.8 after two roundings.
   */
  const origin = React.useRef({ value, unit: active.value });
  const converted = React.useRef<{ value: number | null; unit: string } | null>(null);
  // With `unit` controlled, a switch waits here until the app actually changes the unit.
  const pending = React.useRef<{ value: number | null; unit: string } | null>(null);
  const seen = React.useRef({ value, unit: active.value });
  if (seen.current.value !== value || seen.current.unit !== active.value) {
    const fromConversion = converted.current?.value === value && converted.current.unit === active.value;
    const awaited = pending.current?.unit === active.value;
    if (!fromConversion && !awaited) {
      origin.current = { value, unit: active.value };
      converted.current = null;
      pending.current = null;
    }
    seen.current = { value, unit: active.value };
  }

  const step = active.step ?? stepProp;
  const min = active.min ?? minProp;
  const max = active.max ?? maxProp;
  const largeStep = active.largeStep ?? (active.step !== undefined ? undefined : largeStepProp);

  const setValue = (next: number | null) => {
    if (!isValueControlled) setInnerValue(next);
    onValueChange?.(next);
  };

  /* ------------------------------------------------- what is heard */
  // Only the digits from formatOptions: the unit is spoken here, not by the number's own style.
  const { style: _style, currency: _c, currencyDisplay: _cd, unit: _u, unitDisplay: _ud, ...digitOptions } = formatOptions ?? {};
  const optionsKey = JSON.stringify(digitOptions);
  const speak = React.useMemo(
    () => speaker(locale, digitOptions, active, labels),
    [locale, optionsKey, active.value, active.intlUnit, active.label, labels.valueWithUnit],
  );
  const valueText = valueTextProp ?? (value === null ? undefined : speak.value(value));
  // A switch that changes the number says so: focus stays on the switch, away from the number.
  const [announcement, setAnnouncement] = React.useState({ text: "", count: 0 });

  /* ---------------------------------------------------------- switching */
  /** The number in `next`: converted from the origin and put on its step, or kept; within its bounds. */
  const amountIn = (next: UnitOption): number | null => {
    const nextMin = next.min ?? minProp;
    const nextMax = next.max ?? maxProp;
    // An origin in a unit without a factor (typed as portions, then switched to g) cannot be converted:
    // start from what is on screen instead.
    const originUnit = units.find((u) => u.value === origin.current.unit);
    const source = originUnit?.factor ? { value: origin.current.value, from: originUnit } : { value, from: active };
    if (convertOnUnitChange && source.value !== null && source.from.factor && next.factor) {
      if (source.from.value === next.value) return clampTo(source.value, nextMin, nextMax);
      const raw = (source.value * source.from.factor) / next.factor;
      return clampTo(snapTo(raw, next.step ?? stepProp ?? 1), nextMin, nextMax);
    }
    return value === null ? null : clampTo(value, nextMin, nextMax);
  };

  const applySwitch = (next: UnitOption, amount: number | null) => {
    // Not an edit: the next conversion starts from the same origin.
    converted.current = { value: amount, unit: next.value };
    if (amount === value) return;
    setValue(amount);
    numberField.markEdited();
    if (amount !== null) {
      const text = labels.converted(speaker(locale, digitOptions, next, labels).value(amount));
      setAnnouncement((previous) => ({ text, count: previous.count + 1 }));
    }
  };

  const chooseUnit = (nextValue: string) => {
    if (isLocked || nextValue === active.value) return;
    const next = units.find((u) => u.value === nextValue);
    if (!next) return;
    const amount = amountIn(next);
    if (isUnitControlled) {
      // The number follows once the unit does: an app that keeps the unit keeps the number too.
      pending.current = { value: amount, unit: next.value };
    } else {
      applySwitch(next, amount);
      setInnerUnit(next.value);
    }
    unitField.markEdited();
    onUnitChange?.(next.value);
  };

  useIsomorphicLayoutEffect(() => {
    const waiting = pending.current;
    if (!waiting || waiting.unit !== active.value) return;
    pending.current = null;
    applySwitch(active, waiting.value);
  });

  /* ------------------------------------------------------------ the unit */
  const sides = rest.stepperPlacement === "sides" && !rest.hideStepper;
  const unitPicker = unitPickerProp ?? (units.length > 3 || sides ? "menu" : "switch");
  const styles = unitStyles({ size: sizeValue, radius: radiusValue, tight: sides });
  const optionRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  /*
   * The unit control is named after its field, "Body weight Unit", so a list of form controls tells the
   * units of several fields apart. The label is wrapped to give it an id.
   */
  const ariaLabel = rest["aria-label"];
  const ariaLabelledBy = rest["aria-labelledby"];
  const fieldNameId = inputId && `${inputId}-name`;
  const nameSource = label ? labelId : ariaLabelledBy ? ariaLabelledBy : ariaLabel ? fieldNameId : undefined;
  const unitNaming =
    nameSource && unitWordId ? { "aria-labelledby": `${nameSource} ${unitWordId}` } : { "aria-label": labels.unit };
  const unitErrorProps = unitField.isInvalid
    ? { "aria-invalid": true as const, "aria-describedby": hasHelper ? helperId : undefined }
    : null;

  const onOptionKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = units.length - 1;
    const target =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? index === last ? 0 : index + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? index === 0 ? last : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (target === null) return;
    event.preventDefault();
    // A radio group: moving the focus chooses, as with native radio buttons.
    optionRefs.current[target]?.focus();
    chooseUnit(units[target]!.value);
  };

  const unitLabel = active.label ?? active.value;
  let unitControl: React.ReactNode = null;
  if (units.length === 1) {
    // Heard in the value text already, or through the hint while the field is empty.
    unitControl = (
      <span aria-hidden="true" className={styles.suffix({ class: unitClass })}>
        {unitLabel}
      </span>
    );
  } else if (unitPicker === "switch") {
    unitControl = (
      <div
        role="radiogroup"
        {...unitNaming}
        {...unitErrorProps}
        aria-disabled={isLocked || undefined}
        className={styles.track({ class: unitClass })}
      >
        {units.map((u, index) => {
          const checked = u.value === active.value;
          return (
            <button
              key={u.value}
              ref={(node) => {
                optionRefs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-controls={inputId}
              tabIndex={checked ? 0 : -1}
              disabled={isLocked}
              className={styles.option({ class: unitOptionClass })}
              onClick={() => chooseUnit(u.value)}
              onKeyDown={(event) => onOptionKeyDown(event, index)}
            >
              {u.label ?? u.value}
            </button>
          );
        })}
      </div>
    );
  } else {
    // A native menu: the phone's own picker, one thumb, no overlay to stack.
    unitControl = (
      <span className={styles.menu({ class: unitClass })}>
        <span aria-hidden="true">{unitLabel}</span>
        <ChevronIcon className={styles.chevron()} />
        <select
          {...unitNaming}
          {...unitErrorProps}
          aria-controls={inputId}
          value={active.value}
          disabled={isLocked}
          onChange={(event) => chooseUnit(event.target.value)}
          // The field focuses its input on any click that is not on a button.
          onClick={(event) => event.stopPropagation()}
          className={styles.select()}
        >
          {units.map((u) => (
            <option key={u.value} value={u.value} className="bg-surface-2 text-foreground">
              {u.label ?? u.value}
            </option>
          ))}
        </select>
      </span>
    );
  }

  const describedBy =
    [describedByProp, value === null ? unitHintId : undefined, hasHelper ? helperId : undefined].filter(Boolean).join(" ") ||
    undefined;

  return (
    <NumberInput
      ref={ref}
      {...rest}
      id={inputId}
      label={label ? <span id={labelId}>{label}</span> : label}
      description={description}
      isInvalid={isInvalid}
      errorMessage={errorMessage}
      value={value}
      onValueChange={setValue}
      step={step}
      largeStep={largeStep}
      min={min}
      max={max}
      formatOptions={formatOptions}
      locale={locale}
      size={size}
      radius={radius}
      isDisabled={isDisabled}
      disabled={disabled}
      isReadOnly={isReadOnly}
      readOnly={readOnly}
      labels={{ increment: labels.increment, decrement: labels.decrement }}
      classNames={sides ? { ...classNames, ...tightClassNames(sizeValue, unitPicker === "menu" && units.length > 1, classNames) } : classNames}
      aria-valuetext={valueText}
      // Replaces NumberInput's own, so it carries the helper's id too. While the field is empty there is
      // no value text to carry the unit: the hint says it.
      aria-describedby={describedBy}
      endContent={
        <>
          {/* All before the control, which then stays the field's last child when there is no stepper. */}
          {unitName ? <input type="hidden" name={unitName} value={active.value} /> : null}
          <span id={unitWordId} hidden>
            {labels.unit}
          </span>
          <span id={unitHintId} hidden>
            {speak.word()}
          </span>
          {!label && !ariaLabelledBy && ariaLabel ? (
            <span id={fieldNameId} hidden>
              {ariaLabel}
            </span>
          ) : null}
          <span aria-live="polite" className="sr-only">
            {/* The same words twice in a row are still said: the count changes an invisible character. */}
            {announcement.text ? `${announcement.text}${announcement.count % 2 ? " " : ""}` : ""}
          </span>
          {unitControl}
        </>
      }
    />
  );
});
