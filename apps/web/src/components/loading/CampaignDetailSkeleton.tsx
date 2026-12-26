export function CampaignDetailSkeleton() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Loading campaign"
    >
      <div className="flex items-center gap-2">
        <div className="skeleton h-3 w-20" />
        <div className="skeleton h-3 w-2" />
        <div className="skeleton h-3 w-32 max-w-[45vw]" />
      </div>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-3 h-8 w-64 max-w-full" />
          <div className="skeleton mt-3 h-3 w-72 max-w-full" />
        </div>
        <div className="skeleton h-10 w-32 shrink-0 rounded-xl" />
      </div>
      <div className="campaign-detail-top">
        <div className="glass p-[22px]">
          <div className="skeleton h-3 w-20" />
          <div className="skeleton mt-2 h-6 w-44 max-w-full" />
          <div className="skeleton mt-5 h-3 w-28" />
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <div className="skeleton h-11 min-w-0 flex-1 rounded-xl" />
            <div className="skeleton h-10 w-28 shrink-0 rounded-xl" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <div className="skeleton h-2.5 w-16" />
                <div className="skeleton mt-2 h-3 w-24 max-w-full" />
              </div>
            ))}
          </div>
          <div className="mt-5 border-t border-white/[0.07] pt-4">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton mt-2 h-3 w-full max-w-sm" />
          </div>
        </div>
        <div className="glass p-[22px]">
          <div className="skeleton h-3 w-16" />
          <div className="skeleton mt-2 h-6 w-48 max-w-full" />
          <div className="mx-auto mt-5 flex h-[148px] w-[148px] items-center justify-center rounded-[20px] bg-white/10">
            <div className="skeleton h-[110px] w-[110px] rounded-xl" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="skeleton h-10 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div>
          <div className="skeleton h-3 w-28" />
          <div className="skeleton mt-2 h-6 w-40 max-w-full" />
          <div className="skeleton mt-2 h-3 w-80 max-w-full" />
        </div>
        <div className="campaign-builder-grid">
          <div className="glass flex flex-col gap-3 p-[22px]">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4"
              >
                <div className="skeleton h-3 w-16" />
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="skeleton h-10 rounded-xl" />
                  <div className="skeleton h-10 rounded-xl" />
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="skeleton h-10 rounded-xl" />
                  <div className="skeleton h-10 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
          <div className="glass p-[22px]">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton mt-2 h-5 w-44 max-w-full" />
            <div className="skeleton mt-4 h-10 rounded-xl" />
            <div className="skeleton mt-3 h-10 rounded-xl" />
            <div className="skeleton mt-3 h-24 rounded-xl" />
            <div className="skeleton mt-4 h-11 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
