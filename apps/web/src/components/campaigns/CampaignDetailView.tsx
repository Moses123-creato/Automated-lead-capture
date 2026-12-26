"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, RefreshCw, SearchX, Users } from "lucide-react";
import {
  ApiError,
  deleteCampaign,
  getCampaign,
  listLeads,
  type CampaignDTO,
} from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { formatDateTime, formatLongDate } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { GlassCard } from "@/components/ui/Glass";
import { PageHeader } from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { CampaignDetailSkeleton } from "@/components/loading/CampaignDetailSkeleton";
import type { LeadCountState } from "./CampaignCard";
import {
  DeleteCampaignDialog,
  type DeleteDialogState,
} from "./DeleteCampaignDialog";
import { CampaignFormEditor } from "./CampaignFormEditor";
import { CampaignQrPanel } from "./CampaignQrPanel";
import { CampaignRenameCard } from "./CampaignRenameCard";

type LoadState = "loading" | "ready" | "error" | "missing";

export default function CampaignDetailView({
  campaignId,
}: {
  campaignId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [campaign, setCampaign] = useState<CampaignDTO | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [count, setCount] = useState<LeadCountState>({ status: "loading" });
  const [countAttempt, setCountAttempt] = useState(0);
  const [dialog, setDialog] = useState<DeleteDialogState | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const mountedRef = useRef(true);
  const campaignControllerRef = useRef<AbortController | null>(null);
  const countControllerRef = useRef<AbortController | null>(null);
  const deletingRef = useRef(false);

  const handleUnauthorized = useCallback(() => {
    clearToken();
    setDialog(null);
    setDeleteError(null);
    router.replace("/login");
  }, [router]);

  const handleMissing = useCallback(() => {
    setCampaign(null);
    setLoadState("missing");
    setLoadError(null);
    setDialog(null);
    setDeleteError(null);
  }, []);

  const loadCampaign = useCallback(async () => {
    const token = getToken();
    if (!token) {
      handleUnauthorized();
      return;
    }

    campaignControllerRef.current?.abort();
    const controller = new AbortController();
    campaignControllerRef.current = controller;
    setLoadState("loading");
    setLoadError(null);

    try {
      const { campaign: nextCampaign } = await getCampaign(
        token,
        campaignId,
        controller.signal,
      );
      if (!mountedRef.current || controller.signal.aborted) return;
      setCampaign(nextCampaign);
      setLoadState("ready");
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === "AbortError")
      ) {
        return;
      }
      if (!mountedRef.current) return;
      if (error instanceof ApiError) {
        if (error.status === 401) {
          handleUnauthorized();
          return;
        }
        if (error.status === 404 || error.status === 400) {
          setCampaign(null);
          setLoadState("missing");
          setLoadError(null);
          return;
        }
        setLoadError(
          error.message ||
            "Couldn't load this campaign. Check your connection and try again.",
        );
      } else {
        setLoadError(
          "Couldn't load this campaign. Check your connection and try again.",
        );
      }
      setLoadState("error");
    }
  }, [campaignId, handleUnauthorized]);

  const loadCount = useCallback(async () => {
    const id = campaign?.id;
    if (!id) return;
    const token = getToken();
    if (!token) {
      handleUnauthorized();
      return;
    }

    countControllerRef.current?.abort();
    const controller = new AbortController();
    countControllerRef.current = controller;
    setCount({ status: "loading" });

    try {
      const response = await listLeads(
        token,
        { campaign: id, page: 1, pageSize: 1 },
        controller.signal,
      );
      if (!mountedRef.current || controller.signal.aborted) return;
      setCount({ status: "ready", total: response.pagination.total });
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === "AbortError")
      ) {
        return;
      }
      if (!mountedRef.current) return;
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
        return;
      }
      setCount({
        status: "error",
        message:
          error instanceof ApiError
            ? error.message
            : "Check your connection and try again.",
      });
    }
  }, [campaign?.id, handleUnauthorized]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      campaignControllerRef.current?.abort();
      countControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial campaign fetch is an external sync.
    void loadCampaign();
  }, [loadCampaign]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Lead count fetch is an external sync.
    void loadCount();
  }, [loadCount, countAttempt]);

  const handleUpdated = useCallback((updated: CampaignDTO) => {
    setCampaign(updated);
    setLoadState("ready");
  }, []);

  const handleDeleteClick = useCallback(() => {
    if (!campaign || count.status !== "ready") return;
    setDeleteError(null);
    if (count.total > 0) {
      setDialog({ mode: "blocked", campaign, count: count.total });
    } else {
      setDialog({ mode: "confirm", campaign });
    }
  }, [campaign, count]);

  const handleCloseDialog = useCallback(() => {
    if (deletingRef.current) return;
    setDialog(null);
    setDeleteError(null);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (deletingRef.current || !dialog || dialog.mode !== "confirm") return;
    const token = getToken();
    if (!token) {
      handleUnauthorized();
      return;
    }

    deletingRef.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCampaign(token, dialog.campaign.id);
      if (!mountedRef.current) return;
      setDialog(null);
      toast("Campaign deleted", "success");
      router.replace("/dashboard/campaigns");
    } catch (error) {
      if (!mountedRef.current) return;
      if (error instanceof ApiError && error.status === 401) {
        handleUnauthorized();
        return;
      }
      if (error instanceof ApiError && error.status === 409) {
        const details =
          error.details && typeof error.details === "object"
            ? (error.details as { leadCount?: unknown })
            : null;
        const parsed = details?.leadCount;
        const leadCount =
          typeof parsed === "number" && Number.isFinite(parsed) && parsed >= 0
            ? parsed
            : Math.max(1, (count.status === "ready" ? count.total : 0) + 1);
        setCount({ status: "ready", total: leadCount });
        setDeleteError(null);
        setDialog({
          mode: "blocked",
          campaign: dialog.campaign,
          count: leadCount,
        });
      } else if (error instanceof ApiError && error.status === 404) {
        setDialog(null);
        toast("Campaign was already deleted.", "info");
        router.replace("/dashboard/campaigns");
        return;
      } else {
        const message = `Couldn't delete campaign. Try again.${
          error instanceof ApiError ? ` ${error.message}` : ""
        }`;
        setDeleteError(message);
        toast(message, "error");
      }
    } finally {
      deletingRef.current = false;
      if (mountedRef.current) setDeleting(false);
    }
  }, [count, dialog, handleUnauthorized, router, toast]);

  if (loadState === "loading" && !campaign) {
    return <CampaignDetailSkeleton />;
  }

  if (loadState === "missing") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          overline="CAMPAIGNS"
          title="Campaign not found"
          subtitle="It may have been deleted, or the link may be incorrect."
        />
        <GlassCard className="p-6">
          <EmptyState
            icon={SearchX}
            title="This campaign isn't available"
            description="Head back to campaigns to find the one you need."
          >
            <Link
              href="/dashboard/campaigns"
              className={buttonVariants({ variant: "glass" })}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back to campaigns
            </Link>
          </EmptyState>
        </GlassCard>
      </div>
    );
  }

  if (loadState === "error" || !campaign) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          overline="CAMPAIGNS"
          title="Campaign unavailable"
          subtitle="We couldn't load this campaign right now."
        />
        <GlassCard className="p-6">
          <div className="error-card" role="alert">
            {loadError ?? "Couldn't load this campaign. Try again."}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="glass"
              icon={<RefreshCw size={15} aria-hidden="true" />}
              onClick={() => void loadCampaign()}
            >
              Retry
            </Button>
            <Link
              href="/dashboard/campaigns"
              className={buttonVariants({ variant: "ghost" })}
            >
              Back to campaigns
            </Link>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <>
      <div className="campaign-detail-ui flex flex-col gap-6">
        <nav aria-label="Breadcrumb" className="campaign-breadcrumb">
          <ol className="campaign-breadcrumb-list">
            <li>
              <Link href="/dashboard/campaigns">Campaigns</Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" title={campaign.name}>
              {campaign.name}
            </li>
          </ol>
        </nav>

        <PageHeader
          overline="CAMPAIGN"
          title={campaign.name}
          subtitle={`Created ${formatLongDate(campaign.createdAt)} · Last updated ${formatDateTime(campaign.updatedAt)}`}
          actions={
            <Link
              href={`/dashboard/leads?campaign=${encodeURIComponent(campaign.id)}`}
              className={buttonVariants({ variant: "glass" })}
            >
              <Users size={16} aria-hidden="true" />
              View leads
            </Link>
          }
        />

        <div className="campaign-detail-top">
          <CampaignRenameCard
            campaign={campaign}
            count={count}
            onRetryCount={() => setCountAttempt((value) => value + 1)}
            onDelete={handleDeleteClick}
            onUpdated={handleUpdated}
            onUnauthorized={handleUnauthorized}
            onMissing={handleMissing}
          />
          <CampaignQrPanel campaign={campaign} />
        </div>

        <CampaignFormEditor
          key={campaign.id}
          campaign={campaign}
          onUpdated={handleUpdated}
          onUnauthorized={handleUnauthorized}
          onMissing={handleMissing}
        />
      </div>

      <DeleteCampaignDialog
        state={dialog}
        deleting={deleting}
        error={deleteError}
        onClose={handleCloseDialog}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}
