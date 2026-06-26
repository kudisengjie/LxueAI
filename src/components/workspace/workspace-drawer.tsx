"use client";

import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

type WorkspaceDrawerProps = {
  open: boolean;
  title: ReactNode;
  children?: ReactNode;
  onClose: () => void;
  description?: ReactNode;
  side?: "right" | "left";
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

export function WorkspaceDrawer({
  open,
  title,
  children,
  onClose,
  description,
  side = "right",
  footer,
  className,
}: WorkspaceDrawerProps) {
  const titleId = useId();
  const descriptionId = useId();
  const drawerRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open || typeof document === "undefined") {
      return;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const drawer = drawerRef.current;
    const firstFocusable = drawer?.querySelector<HTMLElement>(focusableSelector);

    window.setTimeout(() => {
      (firstFocusable ?? drawer)?.focus();
    }, 0);

    return () => {
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const drawer = drawerRef.current;
    const focusable = Array.from(drawer?.querySelectorAll<HTMLElement>(focusableSelector) ?? []).filter(
      (element) => !element.hasAttribute("disabled") && element.tabIndex !== -1,
    );

    if (focusable.length === 0) {
      event.preventDefault();
      drawer?.focus();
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
    <div className="workspace-drawer-backdrop" data-side={side} onMouseDown={handleBackdropClick}>
      <aside
        ref={drawerRef}
        className={cn("workspace-drawer", className)}
        data-side={side}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="workspace-drawer-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? <p id={descriptionId}>{description}</p> : null}
          </div>
          <button className="workspace-drawer-close" type="button" aria-label="关闭抽屉" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="workspace-drawer-body">{children}</div>
        {footer ? <footer className="workspace-drawer-footer">{footer}</footer> : null}
      </aside>
    </div>
  );

  if (typeof document === "undefined") {
    return markup;
  }

  return createPortal(markup, document.body);
}

