import React from "react";
import { X } from "lucide-react";
import type { ToastItem } from "../types/mod";
import { JunimoIcon, SlimeWarningIcon } from "./PixelIcons";

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2.5">
      {toasts.map((toast) => {
        const borderColor =
          toast.type === "error"
            ? "var(--berry-red)"
            : toast.type === "warning"
              ? "var(--honey-gold)"
              : toast.type === "success"
                ? "var(--grass-green)"
                : "var(--wood-border)";

        return (
          <div
            key={toast.id}
            className="wood-panel flex items-start gap-2.5 p-3"
            style={{ borderColor }}
          >
            <div className="mt-0.5 shrink-0">
              {toast.type === "error" ? (
                <SlimeWarningIcon size={20} />
              ) : (
                <JunimoIcon
                  size={20}
                  color={
                    toast.type === "success"
                      ? "green"
                      : toast.type === "warning"
                        ? "gold"
                        : "blue"
                  }
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold">{toast.title}</div>
              {toast.detail && (
                <p
                  className="mt-0.5 break-words text-[11px] leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {toast.detail}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="cursor-pointer rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
