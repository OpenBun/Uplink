import Link from "next/link";

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) {
    return null;
  }
  return (
    <nav className="flex items-center justify-between border-t px-4 py-3 text-sm" aria-label="Pagination">
      {page > 1 ? (
        <Link href={href(page - 1)} className="rounded-md px-2 py-1 hover:bg-muted">
          Previous
        </Link>
      ) : (
        <span className="px-2 py-1 text-muted-foreground">Previous</span>
      )}
      <span className="text-muted-foreground">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="rounded-md px-2 py-1 hover:bg-muted">
          Next
        </Link>
      ) : (
        <span className="px-2 py-1 text-muted-foreground">Next</span>
      )}
    </nav>
  );
}
