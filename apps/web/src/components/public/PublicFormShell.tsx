import type { ReactNode } from "react";
import AuroraLayer from "@/components/layout/AuroraLayer";
import { BrandMark } from "@/components/ui/BrandMark";
import { MediaVideo } from "./MediaVideo";

export function PublicFormShell({ children }: { children: ReactNode }) {
  return (
    <main className="public-page">
      <AuroraLayer lower opacity={0.42} />
      <div className="public-shell">
        <header className="public-brand">
          <BrandMark size={20} />
          <div className="min-w-0">
            <p className="eyebrow">LEAD CAPTURE ENGINE</p>
            <p className="public-brand-sub">Admissions events</p>
          </div>
        </header>
        <div className="public-layout">
          <aside className="public-media">
            <MediaVideo
              src="/media/students-zoom.mp4"
              poster="/media/students-zoom-poster.jpg"
              ariaLabel="Students studying together on campus"
            />
            <div className="public-media-caption">
              <p>Grow into a better version of yourself.</p>
            </div>
          </aside>
          <div className="public-panel">{children}</div>
        </div>
      </div>
    </main>
  );
}
