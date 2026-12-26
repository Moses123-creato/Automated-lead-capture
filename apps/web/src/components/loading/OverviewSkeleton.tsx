export function OverviewSkeleton() {
  return (
    <div
      className="flex flex-col gap-[22px]"
      aria-busy="true"
      aria-label="Loading overview"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-3 h-8 w-52 max-w-full" />
          <div className="skeleton mt-3 h-3 w-full max-w-xl" />
        </div>
        <div className="flex gap-2">
          <div className="skeleton h-10 w-28 rounded-xl" />
          <div className="skeleton h-10 w-36 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[18px] min-[520px]:grid-cols-2 min-[1280px]:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="glass flex flex-col p-5">
            <div className="flex items-center gap-3">
              <div className="skeleton h-[38px] w-[38px] rounded-xl" />
              <div className="skeleton h-3 w-20" />
            </div>
            <div className="skeleton mt-4 h-9 w-28" />
            <div className="skeleton mt-3 h-3 w-24" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
        <div className="glass p-6 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="skeleton h-3 w-20" />
              <div className="skeleton mt-3 h-6 w-40" />
              <div className="skeleton mt-3 h-9 w-48" />
            </div>
            <div className="skeleton h-10 w-[190px] rounded-xl" />
          </div>
          <div className="skeleton mt-6 h-[240px] w-full rounded-2xl md:h-[280px]" />
          <div className="skeleton mt-4 h-3 w-64 max-w-full" />
        </div>

        <div className="glass w-full p-6 md:max-w-[520px] xl:max-w-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="skeleton h-3 w-24" />
              <div className="skeleton mt-3 h-6 w-36" />
            </div>
            <div className="skeleton h-3 w-14" />
          </div>
          <div className="skeleton mt-7 h-[120px] w-full max-w-[360px] rounded-2xl" />
          <div className="mt-5 flex items-center justify-between gap-3">
            <div className="skeleton h-3 w-40" />
            <div className="skeleton h-3 w-24" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[18px] md:grid-cols-2 xl:grid-cols-3">
        <div className="glass p-6">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-3 h-6 w-32" />
          <div className="skeleton mx-auto mt-6 h-[178px] w-[178px] rounded-full" />
          <div className="mt-5 space-y-2">
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-full" />
          </div>
        </div>

        <div className="glass p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="skeleton h-3 w-20" />
              <div className="skeleton mt-3 h-6 w-32" />
            </div>
            <div className="skeleton h-7 w-28 rounded-full" />
          </div>
          <div className="mt-5 space-y-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index}>
                <div className="flex items-center justify-between gap-3">
                  <div className="skeleton h-3 w-24" />
                  <div className="skeleton h-4 w-10" />
                </div>
                <div className="skeleton mt-2 h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>

        <div className="glass p-6 md:col-span-2 xl:col-span-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="skeleton h-3 w-24" />
              <div className="skeleton mt-3 h-6 w-36" />
            </div>
            <div className="skeleton h-4 w-16" />
          </div>
          <div className="mt-6 space-y-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="skeleton h-4 w-8" />
                <div className="skeleton h-4 flex-1" />
                <div className="skeleton h-4 w-8" />
              </div>
            ))}
          </div>
          <div className="skeleton mt-5 h-3 w-40" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
        <div className="glass p-6 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="skeleton h-3 w-20" />
              <div className="skeleton mt-3 h-6 w-36" />
            </div>
            <div className="skeleton h-4 w-28" />
          </div>
          <div className="mt-5 space-y-2">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex items-center gap-3 py-2">
                <div className="skeleton h-[38px] w-[38px] rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="skeleton h-3 w-32 max-w-full" />
                  <div className="skeleton h-3 w-48 max-w-full" />
                </div>
                <div className="skeleton h-6 w-16 rounded-full" />
                <div className="skeleton h-3 w-10" />
              </div>
            ))}
          </div>
        </div>

        <div className="glass glass-glow p-6">
          <div className="skeleton h-3 w-16" />
          <div className="skeleton mt-3 h-6 w-36" />
          <div className="skeleton mt-2 h-3 w-24" />
          <div className="skeleton mx-auto mt-6 h-[148px] w-[148px] rounded-[20px]" />
          <div className="skeleton mx-auto mt-5 h-4 w-48 max-w-full" />
          <div className="mt-6 flex gap-2">
            <div className="skeleton h-10 flex-1 rounded-xl" />
            <div className="skeleton h-10 flex-1 rounded-xl" />
            <div className="skeleton h-10 flex-1 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
