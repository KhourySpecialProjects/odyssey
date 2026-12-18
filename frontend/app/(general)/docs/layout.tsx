import { DocsMobileNav, DocsNav } from "@/components/docs/docs-nav";

/**
 * The docs frame. The nav stays mounted from page to page; only the content
 * column waits for the next page (see loading.tsx).
 */
export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-8 md:py-10">
      <DocsMobileNav />
      <div className="grid gap-10 md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden md:block">
          <div className="bg-subtle sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-xl border p-3">
            <DocsNav />
          </div>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
