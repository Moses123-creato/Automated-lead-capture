import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

interface FieldChrome {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  fieldClassName?: string;
}

function fieldIds(
  id: string | undefined,
  generatedId: string,
  hint: ReactNode,
  error: ReactNode,
) {
  const fieldId = id ?? generatedId;
  return {
    fieldId,
    describedBy:
      [error ? `${fieldId}-error` : null, hint ? `${fieldId}-hint` : null]
        .filter(Boolean)
        .join(" ") || undefined,
  };
}

function FieldMessage({
  fieldId,
  error,
  hint,
}: {
  fieldId: string;
  error: ReactNode;
  hint: ReactNode;
}) {
  if (error) {
    return (
      <p id={`${fieldId}-error`} role="alert" className="input-error-text">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={`${fieldId}-hint`} className="input-hint">
        {hint}
      </p>
    );
  }
  return null;
}

export interface InputProps
  extends ComponentPropsWithRef<"input">,
    FieldChrome {}

export function Input({
  label,
  hint,
  error,
  required,
  fieldClassName,
  className,
  id,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const { fieldId, describedBy } = fieldIds(id, generatedId, hint, error);

  return (
    <div className={cn("field", fieldClassName)}>
      {label ? (
        <label className="input-label" htmlFor={fieldId}>
          {label}
          {required ? (
            <span className="input-required" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <input
        id={fieldId}
        className={cn("input", className)}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        required={required}
        {...rest}
      />
      <FieldMessage fieldId={fieldId} error={error} hint={hint} />
    </div>
  );
}

export interface TextareaProps
  extends ComponentPropsWithRef<"textarea">,
    FieldChrome {}

export function Textarea({
  label,
  hint,
  error,
  required,
  fieldClassName,
  className,
  id,
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const { fieldId, describedBy } = fieldIds(id, generatedId, hint, error);

  return (
    <div className={cn("field", fieldClassName)}>
      {label ? (
        <label className="input-label" htmlFor={fieldId}>
          {label}
          {required ? (
            <span className="input-required" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <textarea
        id={fieldId}
        className={cn("input", className)}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        required={required}
        {...rest}
      />
      <FieldMessage fieldId={fieldId} error={error} hint={hint} />
    </div>
  );
}

export interface SelectProps
  extends ComponentPropsWithRef<"select">,
    FieldChrome {}

export function Select({
  label,
  hint,
  error,
  required,
  fieldClassName,
  className,
  id,
  children,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const { fieldId, describedBy } = fieldIds(id, generatedId, hint, error);

  return (
    <div className={cn("field", fieldClassName)}>
      {label ? (
        <label className="input-label" htmlFor={fieldId}>
          {label}
          {required ? (
            <span className="input-required" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <span className="select-wrap">
        <select
          id={fieldId}
          className={cn("input", className)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          required={required}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          strokeWidth={2}
          className="select-chevron"
          aria-hidden="true"
        />
      </span>
      <FieldMessage fieldId={fieldId} error={error} hint={hint} />
    </div>
  );
}

export interface CheckboxProps
  extends Omit<ComponentPropsWithRef<"input">, "type"> {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
}

export function Checkbox({
  label,
  description,
  error,
  className,
  id,
  disabled,
  ...rest
}: CheckboxProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div className="field">
      <label
        className="checkbox-row"
        htmlFor={fieldId}
        data-disabled={disabled ? "true" : undefined}
      >
        <input
          id={fieldId}
          type="checkbox"
          className={cn("checkbox", className)}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          {...rest}
        />
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold leading-[19px] text-[var(--text)]">
            {label}
          </span>
          {description ? (
            <span className="mt-0.5 block text-[12px] leading-[17px] text-[var(--text-faint)]">
              {description}
            </span>
          ) : null}
        </span>
      </label>
      {error ? (
        <p id={`${fieldId}-error`} role="alert" className="input-error-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
