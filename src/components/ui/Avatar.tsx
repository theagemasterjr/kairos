import type { User } from "@/lib/types";
import { cx } from "./cx";

const PX = { xs: 24, sm: 32, md: 40, lg: 56, xl: 88 } as const;
export type AvatarSize = keyof typeof PX;
type AvatarUser = Pick<User, "firstName" | "lastName" | "avatarHue">;
const RING = { live: "var(--color-live)", ok: "var(--color-ok)", warn: "var(--color-warn)" } as const;

/** Initials on a soft hue gradient (no photos). */
export default function Avatar({
  user, size = "md", status, className,
}: { user: AvatarUser; size?: AvatarSize; status?: keyof typeof RING; className?: string }) {
  const px = PX[size];
  const h = user.avatarHue;
  return (
    <span
      role="img"
      aria-label={`${user.firstName} ${user.lastName}`}
      className={cx("inline-grid shrink-0 select-none place-items-center rounded-full font-semibold", className)}
      style={{
        width: px, height: px, fontSize: Math.round(px * 0.38), letterSpacing: "-0.01em",
        color: `hsl(${h} 55% 22%)`,
        background: `linear-gradient(140deg, hsl(${h} 75% 88%), hsl(${(h + 28) % 360} 62% 72%))`,
        boxShadow: status
          ? `0 0 0 2px #fff, 0 0 0 4px ${RING[status]}`
          : "inset 0 0 0 1px rgb(255 255 255 / 0.5), 0 0 0 1px rgb(9 40 62 / 0.06)",
      }}
    >
      {user.firstName[0]}{user.lastName[0]}
    </span>
  );
}

/** Overlapping avatars with a "+N" overflow bubble. */
export function AvatarStack({ users, max = 3, size = "sm", className }: { users: AvatarUser[]; max?: number; size?: AvatarSize; className?: string }) {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  const px = PX[size];
  return (
    <span className={cx("inline-flex items-center -space-x-2", className)}>
      {shown.map((u, i) => (
        <Avatar key={i} user={u} size={size} className="ring-2 ring-white" />
      ))}
      {extra > 0 && (
        <span
          className="grid place-items-center rounded-full bg-marble font-semibold text-ink-2 ring-2 ring-white"
          style={{ width: px, height: px, fontSize: Math.round(px * 0.36) }}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}
