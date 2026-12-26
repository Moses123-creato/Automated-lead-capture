"use client";

import type { CampaignDTO } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";

export type DeleteDialogState =
  | { mode: "blocked"; campaign: CampaignDTO; count: number }
  | { mode: "confirm"; campaign: CampaignDTO };

interface DeleteCampaignDialogProps {
  state: DeleteDialogState | null;
  deleting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteCampaignDialog({
  state,
  deleting,
  error,
  onClose,
  onConfirm,
}: DeleteCampaignDialogProps) {
  const blocked = state?.mode === "blocked" ? state : null;
  const confirm = state?.mode === "confirm" ? state : null;

  return (
    <>
      <Modal
        open={blocked !== null}
        onClose={onClose}
        title="Campaign can't be deleted"
        size="sm"
      >
        {blocked ? (
          <>
            <p className="text-[14px] leading-[22px] text-[var(--text-muted)]">
              {formatNumber(blocked.count)}{" "}
              {blocked.count === 1 ? "lead is" : "leads are"} attached;
              campaigns with leads can&apos;t be deleted.
            </p>
            <div className="modal-footer">
              <Button variant="glass" onClick={onClose} data-autofocus>
                Close
              </Button>
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirm !== null}
        onClose={() => {
          if (!deleting) onClose();
        }}
        onConfirm={onConfirm}
        title="Delete campaign?"
        description={
          confirm ? (
            <>
              <span className="[overflow-wrap:anywhere]">
                <span className="font-semibold text-[var(--text)]">
                  {confirm.campaign.name}
                </span>{" "}
                will be permanently removed. This can&apos;t be undone.
              </span>
              {error ? (
                <span
                  role="alert"
                  className="mt-2 block rounded-lg border border-[rgba(255,92,122,0.28)] bg-[rgba(255,92,122,0.08)] px-3 py-2 text-[12.5px] font-semibold leading-[18px] text-[#ffb3c2] [overflow-wrap:anywhere]"
                >
                  {error}
                </span>
              ) : null}
            </>
          ) : null
        }
        confirmLabel="Delete campaign"
        cancelLabel="Cancel"
        tone="danger"
        loading={deleting}
      />
    </>
  );
}
