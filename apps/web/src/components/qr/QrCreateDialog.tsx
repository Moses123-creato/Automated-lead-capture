"use client";

import { useCallback, useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Checkbox, Input } from "@/components/ui/FormFields";
import { Modal } from "@/components/ui/Modal";

export interface QrCreateDialogProps {
  campaignId: string;
  campaignName: string;
  existingCount: number;
  onClose: () => void;
  onSubmit: (input: { label: string; makePrimary: boolean }) => Promise<void>;
}

const MAX_LABEL_LENGTH = 80;

function defaultLabelFor(existingCount: number): string {
  return existingCount === 0 ? "Main QR" : `QR code ${existingCount + 1}`;
}

function readCreateError(error: unknown): { label?: string; message: string } {
  if (error instanceof ApiError) {
    const details = error.details as
      | { issues?: Array<{ path?: string; message?: string }> }
      | undefined;
    const issue = details?.issues?.find(
      (item) => item.path === "label" || item.path?.endsWith(".label"),
    );
    if (issue?.message) {
      return { label: issue.message, message: issue.message };
    }
    return {
      message:
        error.message || "Could not create the QR code. Please try again.",
    };
  }
  return {
    message:
      error instanceof Error && error.message
        ? error.message
        : "Could not create the QR code. Please try again.",
  };
}

export function QrCreateDialog({
  campaignId,
  campaignName,
  existingCount,
  onClose,
  onSubmit,
}: QrCreateDialogProps) {
  const [label, setLabel] = useState(() => defaultLabelFor(existingCount));
  const [makePrimary, setMakePrimary] = useState(true);
  const [labelError, setLabelError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const helperId = useId();

  const handleClose = useCallback(() => {
    if (submittingRef.current) return;
    onClose();
  }, [onClose]);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (submittingRef.current) return;

      const trimmed = label.trim();
      if (trimmed.length === 0) {
        setLabelError("Enter a label for this QR code.");
        return;
      }
      if (trimmed.length > MAX_LABEL_LENGTH) {
        setLabelError("Label must be 80 characters or fewer.");
        return;
      }

      submittingRef.current = true;
      setSubmitting(true);
      setLabelError(null);
      setFormError(null);
      try {
        await onSubmit({ label: trimmed, makePrimary });
        submittingRef.current = false;
        setSubmitting(false);
      } catch (error) {
        submittingRef.current = false;
        setSubmitting(false);
        const parsed = readCreateError(error);
        if (parsed.label) setLabelError(parsed.label);
        setFormError(parsed.message);
      }
    },
    [label, makePrimary, onSubmit],
  );

  return (
    <Modal
      open
      onClose={handleClose}
      title="New QR code"
      description={`For ${campaignName}`}
      size="sm"
      closeLabel="Close new QR code dialog"
    >
      <form
        className="qr-dialog-form"
        onSubmit={handleSubmit}
        noValidate
        data-campaign-id={campaignId}
      >
        <Input
          label="Label"
          value={label}
          onChange={(event) => {
            setLabel(event.target.value);
            if (labelError) setLabelError(null);
          }}
          hint="1–80 characters. Shown in QR history and exports."
          error={labelError}
          required
          maxLength={120}
          autoComplete="off"
          data-autofocus
          disabled={submitting}
        />

        <Checkbox
          label="Make this the current QR"
          description="Previous QR codes stay stored and active so printed codes keep working. You can pause them at any time."
          checked={makePrimary}
          onChange={(event) => setMakePrimary(event.target.checked)}
          disabled={submitting}
        />

        {formError ? (
          <p
            id={helperId}
            role="alert"
            className="qr-inline-error qr-dialog-error"
          >
            {formError}
          </p>
        ) : null}

        <div className="modal-footer">
          <Button
            variant="glass"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={submitting}
            aria-label={`Create QR code for ${campaignName}`}
          >
            Create QR code
          </Button>
        </div>
      </form>
    </Modal>
  );
}
