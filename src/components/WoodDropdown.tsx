import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface WoodDropdownOption {
  value: string;
  label: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

interface WoodDropdownProps {
  value: string;
  options: WoodDropdownOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  minWidthClass?: string;
  compact?: boolean;
  footerAction?: {
    label: string;
    onClick: () => void;
  };
}

/**
 * Custom Stardew Pixel-Wood Dropdown component that replaces the jarring native OS `<select>`
 * popup with a carved warm parchment & oak menu consistent across Windows, macOS, and Linux.
 */
export const WoodDropdown: React.FC<WoodDropdownProps> = ({
  value,
  options,
  onChange,
  ariaLabel,
  minWidthClass = "min-w-[180px]",
  compact = false,
  footerAction,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative inline-block ${minWidthClass}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md font-bold transition-all ${
          compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"
        }`}
        style={{
          backgroundColor: open ? "var(--parchment-hover)" : "var(--parchment-soft)",
          border: `2px solid ${open ? "var(--wood-highlight)" : "var(--wood-border)"}`,
          color: "var(--ink-primary)",
          boxShadow: open
            ? "inset 0 2px 0 rgba(255,255,255,0.4), 0 2px 0 var(--wood-border-dark)"
            : "inset 0 2px 0 rgba(255,255,255,0.3), 0 3px 0 var(--wood-border-dark)",
        }}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.icon && <span className="shrink-0">{selected.icon}</span>}
          <span className="truncate">{selected?.label ?? "请选择"}</span>
        </span>
        <ChevronDown
          size={compact ? 14 : 16}
          className={`shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          style={{ color: "var(--ink-secondary)" }}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="wood-panel absolute left-0 z-40 mt-2 w-full min-w-[220px] overflow-hidden p-1.5"
          style={{
            borderColor: "var(--wood-border)",
          }}
        >
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-2 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? "rgba(88, 166, 56, 0.18)"
                      : "transparent",
                    border: isSelected
                      ? "1.5px solid var(--grass-green)"
                      : "1.5px solid transparent",
                    color: "var(--ink-primary)",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.backgroundColor = "var(--parchment-soft)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold">
                        {opt.label}
                      </div>
                      {opt.subtitle && (
                        <div
                          className="pixel-mono truncate text-[10px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {opt.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  {isSelected && (
                    <Check
                      size={14}
                      className="shrink-0"
                      style={{ color: "var(--grass-green)" }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {footerAction && (
            <div
              className="mt-1.5 border-t pt-1.5"
              style={{ borderColor: "rgba(122, 65, 31, 0.22)" }}
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  footerAction.onClick();
                }}
                className="flex w-full cursor-pointer items-center justify-center rounded px-2.5 py-1.5 text-xs font-extrabold transition-colors"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  color: "var(--ink-secondary)",
                }}
              >
                {footerAction.label}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
