import { cn } from "cn";

export function StatusPill({ value }: { value: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium capitalize",
        value === "active" ? "bg-emerald-500/15 text-emerald-800" : "bg-muted text-muted-foreground",
      )}
    >
      {value}
    </span>
  );
}
