"use client";

import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

type WorkspaceDialogProps = {
  open: boolean;
  title: ReactNode;
  children?: ReactNode;
  onClose: () => void;
  description?: ReactNode;
  dangerous?: boolean;
  footer?: ReactNode;
  className?: string;
};

const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function WorkspaceDialog({
  open,
  title,
  children,
  onClose,
  description,
  dangerous = false,
  footer,
  className,
}: WorkspaceDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === "undefined") {
      return;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const firstFocusable = dialog?.querySelector<HTMLElement>(focusableSelector);

    window.setTimeout(() => {
      (firstFocusable ?? dialog)?.focus();
    }, 0);

    return () => {
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const closeIfAllowed = () => {
    if (!dangerous) {
      onClose();
    }
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      closeIfAllowed();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeIfAllowed();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const dialog = dialogRef.current;
    const focusable = Array.from(dialog?.querySelectorAll<HTMLElement>(focusableSelector) ?? []).filter(
      (element) => !element.hasAttribute("disabled") && element.tabIndex !== -1,
    );

    if (focusable.length === 0) {
      event.preventDefault();
      dialog?.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const markup = (
    <div className="workspace-dialog-backdrop" onMouseDown={handleBackdropClick}>
      <section
        ref={dialogRef}
        className={cn("workspace-dialog", className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="workspace-dialog-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? <p id={descriptionId}>{description}</p> : null}
          </div>
          {!dangerous ? (
            <button className="workspace-dialog-close" type="button" aria-label="关闭对话框" onClick={onClose}>
              ×
            </button>
          ) : null}
        </header>
        <div className="workspace-dialog-body">{children}</div>
        {footer ? <footer className="workspace-dialog-footer">{footer}</footer> : null}
      </section>
    </div>
  );

  if (typeof document === "undefined") {
    return markup;
  }

  return createPortal(markup, document.body);
}

