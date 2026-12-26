export function LeadsSkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label="Loading leads"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <div className="skeleton h-3 w-16" />
          <div className="skeleton mt-3 h-8 w-44 max-w-full" />
          <div className="skeleton mt-3 h-3 w-full max-w-md" />
        </div>
        <div className="skeleton h-10 w-28 rounded-xl" />
      </div>

      <div className="glass overflow-hidden">
        <div className="leads-toolbar">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="sm:col-span-2 lg:col-span-4">
              <div className="skeleton mb-2 h-3 w-24" />
              <div className="skeleton h-11 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-3">
              <div className="skeleton mb-2 h-3 w-20" />
              <div className="skeleton h-11 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-2">
              <div className="skeleton mb-2 h-3 w-12" />
              <div className="skeleton h-11 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-3">
              <div className="skeleton mb-2 h-3 w-14" />
              <div className="skeleton h-11 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-2">
              <div className="skeleton mb-2 h-3 w-10" />
              <div className="skeleton h-11 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-2">
              <div className="skeleton mb-2 h-3 w-8" />
              <div className="skeleton h-11 w-full rounded-xl" />
            </div>
          </div>
        </div>

        <div className="border-t border-white/[0.06]">
          <div className="flex items-center gap-4 px-4 py-3">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-3 w-28" />
            <div className="skeleton hidden h-3 w-28 sm:block" />
            <div className="skeleton hidden h-3 w-20 md:block" />
            <div className="skeleton ml-auto hidden h-3 w-16 sm:block" />
          </div>
          <div className="divide-y divide-white/[0.055]">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 px-4 py-3.5">
                <div className="skeleton h-10 w-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="skeleton h-3 w-36 max-w-full" />
                  <div className="skeleton h-3 w-48 max-w-full" />
                </div>
                <div className="skeleton hidden h-3 w-28 md:block" />
                <div className="skeleton hidden h-6 w-16 rounded-full sm:block" />
                <div className="skeleton hidden h-6 w-20 rounded-full sm:block" />
                <div className="skeleton hidden h-3 w-24 lg:block" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-white/[0.055] px-4 py-3">
            <div className="skeleton h-3 w-36" />
            <div className="flex items-center gap-2">
              <div className="skeleton h-8 w-24 rounded-xl" />
              <div className="skeleton h-8 w-8 rounded-[10px]" />
              <div className="skeleton h-8 w-8 rounded-[10px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
