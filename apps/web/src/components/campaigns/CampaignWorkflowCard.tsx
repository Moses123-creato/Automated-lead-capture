"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Plus,
  RotateCcw,
} from "lucide-react";
import { ApiError, createCampaign, type CampaignDTO } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { Button, buttonVariants } from "@/components/ui/Button";
import { GlassCard } from "@/components/ui/Glass";
import { Input } from "@/components/ui/FormFields";
import { useToast } from "@/components/ui/Toast";
import { CampaignFlowDiagram } from "./CampaignFlowDiagram";

interface CampaignWorkflowCardProps {
  onCreated: (campaign: CampaignDTO) => void;
  focusRequest: number;
}

export function CampaignWorkflowCard({
  onCreated,
  focusRequest,
}: CampaignWorkflowCardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const sectionRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  const createdRef = useRef<CampaignDTO | null>(null);
  const pendingInputFocusRef = useRef(false);
  const lastFocusPropRef = useRef(focusRequest);

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CampaignDTO | null>(null);

  useEffect(() => {
    createdRef.current = created;
  }, [created]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const focusForm = useCallback(() => {
    if (createdRef.current) {
      pendingInputFocusRef.current = true;
      setCreated(null);
      setError(null);
      setName("");
      return;
    }
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // Direct loads and cross-page navigations to #create-campaign scroll the
  // section into view and focus the name input.
  useEffect(() => {
    function handleLocation() {
      if (window.location.hash !== "#create-campaign") return;
      sectionRef.current?.scrollIntoView({ block: "start" });
      focusForm();
    }

    handleLocation();
    window.addEventListener("hashchange", handleLocation);
    window.addEventListener("popstate", handleLocation);
    return () => {
      window.removeEventListener("hashchange", handleLocation);
      window.removeEventListener("popstate", handleLocation);
    };
  }, [focusForm]);

  useEffect(() => {
    if (focusRequest === lastFocusPropRef.current) return;
    lastFocusPropRef.current = focusRequest;
    focusForm();
  }, [focusRequest, focusForm]);

  useEffect(() => {
    if (created) {
      pendingInputFocusRef.current = false;
      successRef.current?.focus({ preventScroll: true });
    } else if (pendingInputFocusRef.current) {
      pendingInputFocusRef.current = false;
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [created]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Campaign name is required.");
      inputRef.current?.focus();
      return;
    }
    if (trimmed.length > 200) {
      setError("Campaign name must be 200 characters or fewer.");
      inputRef.current?.focus();
      return;
    }

    const token = getToken();
    if (!token) {
      clearToken();
      router.replace("/login");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const { campaign } = await createCampaign(token, trimmed);
      if (!mountedRef.current) return;
      setCreated(campaign);
      setName("");
      onCreated(campaign);
      toast("Campaign created", "success");
    } catch (caught) {
      if (!mountedRef.current) return;
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      const message =
        caught instanceof ApiError && caught.message
          ? caught.message
          : "Couldn't create campaign. Check your connection and try again.";
      setError(message);
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  }

  function handleCreateAnother() {
    pendingInputFocusRef.current = true;
    setCreated(null);
    setError(null);
    setName("");
  }

  return (
    <section
      ref={sectionRef}
      id="create-campaign"
      aria-labelledby="create-campaign-heading"
      className="scroll-mt-24"
    >
      <GlassCard padding="lg" className="flex flex-col gap-6">
        <header>
          <p className="eyebrow">NEW CAMPAIGN</p>
          <h2
            id="create-campaign-heading"
            className="card-title mt-2"
          >
            Create a campaign
          </h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-[22px] text-[var(--text-muted)]">
            Name your campaign. It starts with a 10-field lead form and is ready
            to open as soon as you create it.
          </p>
        </header>

        {created ? (
          <div
            ref={successRef}
            role="status"
            tabIndex={-1}
            className="glass-panel flex flex-col gap-4 p-5 focus:outline-none sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="kpi-icon chip-green" aria-hidden="true">
                <CheckCircle2 size={20} strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="eyebrow eyebrow-muted">CAMPAIGN READY</p>
                <h3 className="card-title-sm mt-1">Campaign created</h3>
                <p className="mt-1 break-words text-[14px] leading-[21px] font-semibold text-[var(--text)]">
                  {created.name}
                </p>
                <p className="mt-1 text-[13px] leading-[19px] text-[var(--text-muted)]">
                  It&apos;s ready with a 10-field lead form.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 max-sm:pl-[52px]">
              <Link
                href={`/dashboard/campaigns/${created.id}`}
                className={buttonVariants({ variant: "primary" })}
              >
                Open campaign
                <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Link>
              <Button
                variant="glass"
                onClick={handleCreateAnother}
                icon={<RotateCcw size={16} strokeWidth={2} aria-hidden="true" />}
              >
                Create another
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="flex flex-col gap-3 md:flex-row md:items-start">
              <Input
                ref={inputRef}
                id="campaign-name"
                name="name"
                label="Campaign name"
                type="text"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Open Day — Lagos 2026"
                autoComplete="off"
                maxLength={200}
                required
                disabled={submitting}
                error={error}
                hint="1–200 characters. Every campaign starts with a 10-field lead form."
                fieldClassName="min-w-0 flex-1"
              />
              <Button
                type="submit"
                loading={submitting}
                disabled={submitting}
                icon={<Plus size={18} strokeWidth={2} aria-hidden="true" />}
                className="md:mt-[26px] max-md:w-full"
              >
                Create campaign
              </Button>
            </div>
          </form>
        )}

        <div className="border-t border-white/[0.07] pt-6">
          <CampaignFlowDiagram />
        </div>
      </GlassCard>
    </section>
  );
}
