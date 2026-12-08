"use client";

/**
 * Themed dropdown that replaces native <select> (whose open list is drawn by
 * the OS and can't be styled). Accessible listbox pattern:
 * - trigger: button[aria-haspopup=listbox][aria-expanded]
 * - list: role=listbox with aria-activedescendant, role=option items
 * - keys: ↑/↓, Home/End, PageUp/PageDown, Enter/Space, Esc, Tab, type-ahead
 * The list renders in a portal (escapes overflow-hidden cards) and accounts
 * for the app's root fit-zoom when positioning.
 */

import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export type SelectOption<V extends string = string> = {
  value: V;
  label: ReactNode;
  /** Plain text used for type-ahead and the trigger's accessible name. */
  text?: string;
  description?: ReactNode;
  icon?: LucideIcon;
  disabled?: boolean;
};

type Variant = "field" | "soft" | "pill" | "elevated";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  field:
    "rounded-[0.9rem] bg-white text-slate-800 ring-1 ring-inset ring-violet-100 hover:ring-violet-200 dark:bg-white/[0.04] dark:text-zinc-100 dark:ring-white/10 dark:hover:ring-white/20",
  soft: "rounded-xl bg-violet-50 font-semibold text-slate-800 ring-1 ring-inset ring-transparent hover:ring-violet-200 dark:bg-white/5 dark:text-zinc-100 dark:hover:ring-white/10",
  pill: "rounded-full bg-violet-50 font-semibold text-slate-700 ring-1 ring-inset ring-violet-100 hover:ring-violet-200 dark:bg-white/5 dark:text-zinc-200 dark:ring-white/10",
  elevated:
    "rounded-2xl bg-white font-semibold text-slate-800 shadow-sm ring-1 ring-inset ring-violet-100 hover:ring-violet-200 dark:bg-[#111113] dark:text-zinc-100 dark:ring-white/10",
};

const SIZE: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3 text-xs",
  md: "h-11 gap-2 px-3.5 text-sm",
  lg: "h-12 gap-2 px-4 text-sm",
};

type Props<V extends string> = {
  value: V;
  onChange: (value: V) => void;
  options: SelectOption<V>[];
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  placeholder?: string;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  /** Width behaviour of the trigger; list is at least as wide as the trigger. */
  fullWidth?: boolean;
  className?: string;
  listClassName?: string;
};

/*
 * Core look of the open list, applied inline so the dropdown always renders
 * correctly even before/without the stylesheet (globals.css adds animation,
 * scrollbar and mobile refinements on top of this).
 */
const LIST_STYLE = {
  light: { background: "#ffffff", border: "1px solid #ede9fe", color: "#1e293b", boxShadow: "0 18px 40px -16px rgba(76,29,149,0.35), 0 4px 12px rgba(76,29,149,0.08)" },
  dark: { background: "#151517", border: "1px solid rgba(255,255,255,0.08)", color: "#e4e4e7", boxShadow: "0 18px 44px -14px rgba(0,0,0,0.75), 0 0 0 1px rgba(139,92,246,0.12)" },
} as const;

const OPTION_TONE = {
  light: { active: "#f5f3ff", activeSelected: "#ede9fe", selected: "#6d28d9", activeText: "#5b21b6" },
  dark: { active: "rgba(139,92,246,0.14)", activeSelected: "rgba(139,92,246,0.22)", selected: "#c4b5fd", activeText: "#ddd6fe" },
} as const;

function optionText(option: SelectOption): string {
  if (option.text) return option.text;
  return typeof option.label === "string" ? option.label : String(option.value);
}

export function Select<V extends string>({
  value,
  onChange,
  options,
  id,
  placeholder = "Select…",
  variant = "field",
  size = "md",
  disabled = false,
  fullWidth = true,
  className,
  listClassName,
  ...aria
}: Props<V>) {
  const autoId = useId();
  const baseId = id ?? `ft-select-${autoId.replace(/:/g, "")}`;
  const listId = `${baseId}-list`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: "", timer: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<{ left: number; top?: number; bottom?: number; width: number; maxHeight: number; up: boolean } | null>(null);

  const selectedIndex = useMemo(() => options.findIndex((option) => option.value === value), [options, value]);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const enabledIndex = useCallback(
    (from: number, step: 1 | -1) => {
      for (let i = from, n = 0; n < options.length; i += step, n++) {
        const index = (i + options.length) % options.length;
        if (!options[index]?.disabled) return index;
      }
      return -1;
    },
    [options],
  );

  const position = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    // rect is in visual px; fixed positioning inside a zoomed root uses CSS px.
    const scale = trigger.offsetWidth ? rect.width / trigger.offsetWidth : 1;
    const viewportH = window.innerHeight / scale;
    const viewportW = window.innerWidth / scale;
    const top = rect.top / scale;
    const bottom = rect.bottom / scale;
    const left = rect.left / scale;
    const width = Math.max(rect.width / scale, 176);
    const gap = 6;
    const spaceBelow = viewportH - bottom - gap - 8;
    const spaceAbove = top - gap - 8;
    const up = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(320, up ? spaceAbove : spaceBelow));
    setPlace({
      left: Math.max(8, Math.min(left, viewportW - width - 8)),
      ...(up ? { bottom: viewportH - top + gap } : { top: bottom + gap }),
      width,
      maxHeight,
      up,
    });
  }, []);

  const openList = useCallback(
    (focus: "selected" | "first" | "last" = "selected") => {
      if (disabled) return;
      position();
      setActive(
        focus === "first"
          ? enabledIndex(0, 1)
          : focus === "last"
            ? enabledIndex(options.length - 1, -1)
            : selectedIndex >= 0
              ? selectedIndex
              : enabledIndex(0, 1),
      );
      setOpen(true);
    },
    [disabled, enabledIndex, options.length, position, selectedIndex],
  );

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const commit = useCallback(
    (index: number) => {
      const option = options[index];
      if (!option || option.disabled) return;
      if (option.value !== value) onChange(option.value);
      close();
    },
    [close, onChange, options, value],
  );

  // Keep the list attached to the trigger while open.
  useLayoutEffect(() => {
    if (!open) return;
    const handler = () => position();
    window.addEventListener("resize", handler);
    window.addEventListener("scroll", handler, true);
    return () => {
      window.removeEventListener("resize", handler);
      window.removeEventListener("scroll", handler, true);
    };
  }, [open, position]);

  // Close on outside pointer.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return;
      close(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open, close]);

  // Keep the active option in view.
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  useEffect(() => () => window.clearTimeout(typeahead.current.timer), []);

  function onTypeahead(key: string) {
    const state = typeahead.current;
    window.clearTimeout(state.timer);
    state.text += key.toLowerCase();
    state.timer = window.setTimeout(() => (state.text = ""), 600);
    const start = open ? active + 1 : selectedIndex + 1;
    for (let n = 0; n < options.length; n++) {
      const index = (start + n) % options.length;
      const option = options[index];
      if (!option.disabled && optionText(option).toLowerCase().startsWith(state.text)) {
        if (open) setActive(index);
        else if (option.value !== value) onChange(option.value);
        return;
      }
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (disabled) return;
    const { key } = event;
    if (!open) {
      if (key === "ArrowDown" || key === "Enter" || key === " ") {
        event.preventDefault();
        openList("selected");
      } else if (key === "ArrowUp") {
        event.preventDefault();
        openList("selected");
      } else if (key === "Home") {
        event.preventDefault();
        openList("first");
      } else if (key === "End") {
        event.preventDefault();
        openList("last");
      } else if (key.length === 1 && /\S/.test(key) && !event.metaKey && !event.ctrlKey && !event.altKey) {
        onTypeahead(key);
      }
      return;
    }
    switch (key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((current) => enabledIndex(current + 1, 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((current) => enabledIndex(current - 1, -1));
        break;
      case "Home":
        event.preventDefault();
        setActive(enabledIndex(0, 1));
        break;
      case "End":
        event.preventDefault();
        setActive(enabledIndex(options.length - 1, -1));
        break;
      case "PageDown":
        event.preventDefault();
        setActive((current) => enabledIndex(Math.min(options.length - 1, current + 5), -1));
        break;
      case "PageUp":
        event.preventDefault();
        setActive((current) => enabledIndex(Math.max(0, current - 5), 1));
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (key === " " && typeahead.current.text) {
          onTypeahead(" ");
          break;
        }
        commit(active);
        break;
      case "Escape":
        event.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (key.length === 1 && /\S/.test(key) && !event.metaKey && !event.ctrlKey && !event.altKey) onTypeahead(key);
    }
  }

  const theme = typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light";
  const tone = OPTION_TONE[theme];

  const list =
    open && place && typeof document !== "undefined"
      ? createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={aria["aria-labelledby"]}
            aria-label={aria["aria-labelledby"] ? undefined : aria["aria-label"]}
            aria-activedescendant={active >= 0 ? `${baseId}-opt-${active}` : undefined}
            onKeyDown={onKeyDown}
            className={cn("ft-select-list", listClassName)}
            data-up={place.up ? "" : undefined}
            style={{
              ...LIST_STYLE[theme],
              position: "fixed",
              zIndex: 400,
              margin: 0,
              padding: "0.35rem",
              listStyle: "none",
              overflowY: "auto",
              overscrollBehavior: "contain",
              borderRadius: "1rem",
              fontSize: "0.875rem",
              boxSizing: "border-box",
              left: place.left,
              width: place.width,
              maxHeight: place.maxHeight,
              top: place.top,
              bottom: place.bottom,
            }}
          >
            {options.map((option, index) => {
              const isSelected = index === selectedIndex;
              const isActive = index === active;
              const Icon = option.icon;
              return (
                <li
                  key={option.value}
                  id={`${baseId}-opt-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  data-active={isActive ? "" : undefined}
                  className="ft-select-option"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.6rem",
                    padding: "0.55rem 0.7rem",
                    borderRadius: "0.7rem",
                    cursor: option.disabled ? "not-allowed" : "pointer",
                    userSelect: "none",
                    opacity: option.disabled ? 0.45 : 1,
                    fontWeight: isSelected ? 600 : undefined,
                    background: isActive ? (isSelected ? tone.activeSelected : tone.active) : "transparent",
                    color: isSelected ? tone.selected : isActive ? tone.activeText : undefined,
                  }}
                  onPointerMove={() => !option.disabled && active !== index && setActive(index)}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => commit(index)}
                >
                  {Icon ? <Icon className="ft-select-option-icon" style={{ width: 16, height: 16, flex: "0 0 16px", color: theme === "dark" ? "#a78bfa" : "#7c3aed" }} aria-hidden /> : null}
                  <span style={{ minWidth: 0, flex: "1 1 auto" }}>
                    <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{option.label}</span>
                    {option.description ? (
                      <span className="ft-select-option-desc" style={{ display: "block", marginTop: "0.1rem", fontSize: "0.72rem", fontWeight: 400, color: theme === "dark" ? "#a1a1aa" : "#64748b" }}>
                        {option.description}
                      </span>
                    ) : null}
                  </span>
                  <Check
                    className="ft-select-check"
                    style={{ width: 16, height: 16, flex: "0 0 16px", opacity: isSelected ? 1 : 0, color: theme === "dark" ? "#a78bfa" : "#7c3aed" }}
                    aria-hidden
                  />
                </li>
              );
            })}
          </ul>,
          document.body,
        )
      : null;

  const SelectedIcon = selected?.icon;

  return (
    <>
      <button
        ref={triggerRef}
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-labelledby"]}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList("selected"))}
        onKeyDown={onKeyDown}
        className={cn(
          "ft-select-trigger inline-flex min-w-0 items-center justify-between text-left outline-none transition",
          "focus-visible:ring-2 focus-visible:ring-violet-300 dark:focus-visible:ring-violet-500/50",
          "disabled:cursor-not-allowed disabled:opacity-60",
          VARIANT[variant],
          SIZE[size],
          fullWidth && "w-full",
          open && "ring-violet-300 dark:ring-violet-500/40",
          className,
        )}
      >
        <span className={cn("flex min-w-0 items-center gap-2", !selected && "text-slate-400 dark:text-zinc-500")}>
          {SelectedIcon ? <SelectedIcon className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" aria-hidden /> : null}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-violet-500 transition-transform duration-200 dark:text-violet-400", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {list}
    </>
  );
}
