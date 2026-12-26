"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TabOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps<T extends string> {
  tabs: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  panelId?: string;
  className?: string;
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  panelId,
  className,
}: TabsProps<T>) {
  const prefix = useId();

  function focusTab(index: number) {
    document.getElementById(`${prefix}-${index}`)?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const enabled = tabs
      .map((tab, tabIndex) => ({ tab, tabIndex }))
      .filter((item) => !item.tab.disabled);
    if (enabled.length === 0) return;
    const current = enabled.findIndex((item) => item.tabIndex === index);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next =
      enabled[(Math.max(0, current) + direction + enabled.length) % enabled.length];
    onChange(next.tab.value);
    focusTab(next.tabIndex);
  }

  return (
    <div className={cn("tabs", className)} role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab, index) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            id={`${prefix}-${index}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            disabled={tab.disabled}
            className="tab"
            onClick={() => onChange(tab.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {tab.icon}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps {
  active: boolean;
  id?: string;
  children: ReactNode;
  className?: string;
}

export function TabPanel({ active, id, children, className }: TabPanelProps) {
  if (!active) return null;
  return (
    <div role="tabpanel" id={id} className={className}>
      {children}
    </div>
  );
}
