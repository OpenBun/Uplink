"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const items: { href: string; label: string; admin?: boolean }[] = [
  { href: "/files", label: "Files" },
  { href: "/upload-links", label: "Upload links" },
  { href: "/tokens", label: "Tokens" },
  { href: "/docs", label: "Docs" },
  { href: "/account", label: "Account" },
  { href: "/users", label: "Users", admin: true },
  { href: "/backups", label: "Backups", admin: true },
];

export function TopNav({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const visible = items.filter((item) => admin || !item.admin);
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto pb-3">
      {visible.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm whitespace-nowrap",
              active ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
