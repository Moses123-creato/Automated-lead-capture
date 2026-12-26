import type { CSSProperties, ReactNode } from "react";
import {
  avatarTintForName,
  initialsFromEmail,
  initialsFromName,
} from "@/lib/format";
import { cn } from "@/lib/cn";

export interface InitialsProps {
  name?: string | null;
  email?: string | null;
  fallback?: string;
}

export function Initials({ name, email, fallback = "?" }: InitialsProps) {
  const trimmedName = name?.trim();
  if (trimmedName) {
    return <>{trimmedName.includes("@") ? initialsFromEmail(trimmedName) : initialsFromName(trimmedName)}</>;
  }
  const trimmedEmail = email?.trim();
  if (trimmedEmail) return <>{initialsFromEmail(trimmedEmail)}</>;
  return <>{fallback}</>;
}

export interface AvatarProps {
  name?: string | null;
  email?: string | null;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  shape?: "rounded" | "circle";
  tone?: "tint" | "accent";
  icon?: ReactNode;
  className?: string;
  title?: string;
}

export function Avatar({
  name,
  email,
  src,
  size = "md",
  shape = "rounded",
  tone = "tint",
  icon,
  className,
  title,
}: AvatarProps) {
  const label = name?.trim() || email?.trim() || "";
  const tint = avatarTintForName(label || "lead");
  const style =
    tone === "tint"
      ? ({
          "--avatar-bg": tint.bg,
          "--avatar-border": tint.border,
          "--avatar-color": tint.color,
        } as CSSProperties)
      : undefined;

  return (
    <span
      className={cn("avatar", className)}
      data-size={size}
      data-shape={shape}
      data-tone={tone}
      data-image={src ? "true" : undefined}
      style={style}
      title={title ?? (label || undefined)}
      aria-hidden={!title}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- Small local avatar asset.
        <img
          className="avatar-img"
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      ) : (
        icon ?? <Initials name={name} email={email} />
      )}
    </span>
  );
}
