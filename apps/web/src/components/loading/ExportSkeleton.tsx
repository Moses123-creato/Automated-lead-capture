export function ExportSkeleton() {
  return (
    <div
      className="flex flex-col gap-[22px]"
      aria-busy="true"
      aria-label="Loading export"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-3 h-8 w-52 max-w-full" />
          <div className="skeleton mt-3 h-3 w-full max-w-xl" />
        </div>
        <div className="flex gap-2">
          <div className="skeleton h-10 w-28 rounded-xl" />
          <div className="skeleton h-10 w-24 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
        <div className="glass p-5 sm:p-6 xl:col-span-2">
          <div className="skeleton h-3 w-28" />
          <div className="skeleton mt-3 h-6 w-40" />
          <div className="skeleton mt-3 h-3 w-full max-w-lg" />
          <div className="mt-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
            <div>
              <div className="skeleton h-3 w-20" />
              <div className="skeleton mt-3 h-11 w-full rounded-xl" />
              <div className="skeleton mt-2 h-3 w-56 max-w-full" />
            </div>
            <div className="glass-panel p-4">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton mt-3 h-8 w-20" />
              <div className="skeleton mt-2 h-3 w-32" />
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="skeleton h-10 w-40 rounded-xl" />
            <div className="skeleton h-3 w-64 max-w-full" />
          </div>
        </div>

        <div className="glass p-5 sm:p-6">
          <div className="skeleton h-3 w-20" />
          <div className="skeleton mt-3 h-6 w-36" />
          <div className="mt-5 space-y-3">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center justify-between gap-3">
                <div className="skeleton h-3 w-20" />
                <div className="skeleton h-3 w-28" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="skeleton h-3 w-28" />
            <div className="skeleton mt-3 h-6 w-40" />
          </div>
          <div className="skeleton h-6 w-20 rounded-full" />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 10 }, (_, index) => (
            <div key={index} className="glass-panel flex items-center gap-3 px-3 py-2.5">
              <div className="skeleton h-6 w-6 rounded-md" />
              <div className="min-w-0 flex-1">
                <div className="skeleton h-3 w-28 max-w-full" />
                <div className="skeleton mt-2 h-2.5 w-20 max-w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="skeleton mt-5 h-3 w-24" />
        <div className="mt-3 flex flex-wrap gap-2">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="skeleton h-6 w-20 rounded-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
