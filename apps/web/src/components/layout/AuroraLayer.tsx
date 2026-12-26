import Aurora from "@/components/background/Aurora";
import { cn } from "@/lib/cn";

interface AuroraLayerProps {
  opacity?: number;
  lower?: boolean;
}

export default function AuroraLayer({ opacity = 0.55, lower = false }: AuroraLayerProps) {
  return (
    <div
      className={cn("aurora-layer", lower && "aurora-layer-lower")}
      aria-hidden="true"
    >
      <div className="aurora-wrap">
        <Aurora
          colorStops={["#1B4DFF", "#22E3A6", "#2BD5FF"]}
          direction="bottom"
          height={0.42}
          amplitude={0.85}
          blend={0.72}
          speed={0.55}
          scale={0.8}
          glow={0.85}
          brightness={0.72}
          opacity={opacity}
          layers={2}
          intro
          mouseInteraction
          dpr={2}
          className="h-full w-full"
        />
      </div>
    </div>
  );
}
