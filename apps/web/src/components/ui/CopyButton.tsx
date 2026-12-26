"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button, IconButton, type ButtonProps } from "./Button";

export interface CopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  iconOnly?: boolean;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  disabled?: boolean;
  iconSize?: number;
  onCopy?: (value: string) => void;
  onError?: (error: unknown) => void;
}

export function CopyButton({
  value,
  label = "Copy link",
  copiedLabel = "Copied",
  iconOnly = false,
  variant = "glass",
  size = "sm",
  className,
  disabled,
  iconSize = 16,
  onCopy,
  onError,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopy?.(value);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      onError?.(error);
    }
  }, [onCopy, onError, value]);

  const icon = copied ? (
    <Check size={iconSize} strokeWidth={2} aria-hidden="true" />
  ) : (
    <Copy size={iconSize} strokeWidth={2} aria-hidden="true" />
  );

  if (iconOnly) {
    return (
      <IconButton
        label={copied ? copiedLabel : label}
        icon={icon}
        variant="ghost"
        size="sm"
        className={className}
        disabled={disabled || !value}
        onClick={handleCopy}
      />
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || !value}
      icon={icon}
      onClick={handleCopy}
      aria-live="polite"
    >
      {copied ? copiedLabel : label}
    </Button>
  );
}
