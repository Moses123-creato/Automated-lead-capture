export function CampaignsSkeleton() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Loading campaigns"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-3 h-8 w-44 max-w-full" />
          <div className="skeleton mt-3 h-3 w-full max-w-md" />
        </div>
      </div>

      <div className="glass p-6 md:p-8">
        <div className="skeleton h-3 w-28" />
        <div className="skeleton mt-3 h-6 w-48 max-w-full" />
        <div className="skeleton mt-3 h-3 w-full max-w-xl" />
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          <div className="min-w-0 flex-1">
            <div className="skeleton mb-2 h-3 w-28" />
            <div className="skeleton h-11 w-full rounded-xl" />
            <div className="skeleton mt-2 h-3 w-72 max-w-full" />
          </div>
          <div className="skeleton h-10 w-40 rounded-xl" />
        </div>
        <div className="mt-7 border-t border-white/[0.07] pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="skeleton h-3 w-28" />
              <div className="skeleton mt-2 h-5 w-56 max-w-full" />
            </div>
            <div className="skeleton h-6 w-20 rounded-full" />
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex gap-3">
                <div className="skeleton h-10 w-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="skeleton h-3 w-24 max-w-full" />
                  <div className="skeleton mt-2 h-3 w-full" />
                  <div className="skeleton mt-1.5 h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="skeleton h-3 w-32" />
            <div className="skeleton mt-2 h-6 w-48 max-w-full" />
            <div className="skeleton mt-2 h-3 w-64 max-w-full" />
          </div>
          <div className="flex items-center gap-2">
            <div className="skeleton h-[30px] w-20 rounded-full" />
            <div className="skeleton h-9 w-24 rounded-xl" />
          </div>
        </div>
        <CampaignCardsSkeleton />
      </div>
    </div>
  );
}

export function CampaignCardsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-[18px] md:grid-cols-2"
      aria-busy="true"
      aria-label="Loading created campaigns"
    >
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className="glass p-[22px]">
          <div className="flex items-start gap-3">
            <div className="skeleton h-10 w-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="skeleton h-3 w-16" />
              <div className="skeleton mt-2 h-4 w-48 max-w-full" />
            </div>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }, (_, row) => (
              <div key={row}>
                <div className="skeleton h-2.5 w-14" />
                <div className="skeleton mt-2 h-3 w-24 max-w-full" />
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-white/[0.07] pt-4">
            <div className="skeleton h-10 w-32 rounded-xl" />
            <div className="skeleton h-10 w-24 rounded-xl" />
            <div className="skeleton h-10 w-24 rounded-xl" />
            <div className="skeleton h-10 w-28 rounded-xl" />
            <div className="skeleton h-10 w-20 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
