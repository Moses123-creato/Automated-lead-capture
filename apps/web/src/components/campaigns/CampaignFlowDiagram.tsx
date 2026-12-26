"use client";

import { useEffect, useRef, type CSSProperties } from "react";

const STEPS = [
  {
    title: "Name it",
    description: "Give your campaign a clear, recognisable name.",
  },
  {
    title: "Create it",
    description: "We save it instantly with a 10-field starter lead form.",
  },
  {
    title: "Shape and share",
    description:
      "Open the campaign to tailor its form and get its link or QR code.",
  },
  {
    title: "Gather leads",
    description:
      "Share it. New submissions appear live and update the campaign's count.",
  },
] as const;

export function CampaignFlowDiagram() {
  const figureRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = figureRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          node.dataset.paused = entry.isIntersecting ? "false" : "true";
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <figure
      ref={figureRef}
      className="campaign-flow"
      aria-labelledby="campaign-flow-title"
      data-paused="false"
    >
      <figcaption className="campaign-flow-caption">
        <div className="min-w-0">
          <p className="eyebrow eyebrow-muted">Illustrative workflow</p>
          <h3
            id="campaign-flow-title"
            className="mt-1.5 text-[16px] leading-[22px] font-bold tracking-[-0.01em] text-[var(--text)]"
          >
            How a campaign comes together
          </h3>
        </div>
        <span className="campaign-flow-demo">Demo · not live data</span>
      </figcaption>

      <ol className="campaign-flow-steps">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="campaign-flow-step"
            style={{ "--flow-index": index } as CSSProperties}
          >
            <span className="campaign-flow-node" aria-hidden="true">
              {index + 1}
            </span>
            {index < STEPS.length - 1 ? (
              <span className="campaign-flow-connector" aria-hidden="true">
                <span className="campaign-flow-track" />
                <span className="campaign-flow-pulse" />
              </span>
            ) : null}
            <div className="campaign-flow-copy">
              <p className="text-[13.5px] leading-[19px] font-bold text-[var(--text)]">
                {step.title}
              </p>
              <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--text-muted)]">
                {step.description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </figure>
  );
}
