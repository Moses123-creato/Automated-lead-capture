export function AnalyticsSkeleton() {
  return (
    <div
      className="flex flex-col gap-[22px]"
      aria-busy="true"
      aria-label="Loading analytics"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-3 h-8 w-44 max-w-full" />
          <div className="skeleton mt-3 h-3 w-full max-w-md" />
        </div>
        <div className="flex items-center gap-2">
          <div className="skeleton h-7 w-16 rounded-full" />
          <div className="skeleton h-10 w-28 rounded-xl" />
        </div>
      </div>

      <div className="glass p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <div className="skeleton mb-2 h-3 w-20" />
            <div className="skeleton h-10 w-full max-w-md rounded-xl" />
          </div>
          <div className="lg:col-span-3">
            <div className="skeleton mb-2 h-3 w-20" />
            <div className="skeleton h-11 w-full rounded-xl" />
          </div>
          <div className="flex gap-2 lg:col-span-2 lg:justify-end">
            <div className="skeleton h-10 w-24 rounded-xl" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[18px] min-[520px]:grid-cols-2 min-[1280px]:grid-cols-4">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="glass flex flex-col p-5">
            <div className="flex items-center gap-3">
              <div className="skeleton h-[38px] w-[38px] rounded-xl" />
              <div className="skeleton h-3 w-24" />
            </div>
            <div className="skeleton mt-4 h-9 w-24" />
            <div className="skeleton mt-3 h-3 w-28" />
          </div>
        ))}
      </div>

      <div className="glass p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="skeleton h-3 w-20" />
            <div className="skeleton mt-3 h-6 w-40" />
          </div>
          <div className="skeleton h-10 w-48 rounded-xl" />
        </div>
        <div className="skeleton mt-6 h-[240px] w-full rounded-2xl lg:h-[300px]" />
      </div>

      {Array.from({ length: 3 }, (_, rowIndex) => (
        <div
          key={rowIndex}
          className="grid grid-cols-1 gap-[18px] xl:grid-cols-2"
        >
          {Array.from({ length: 2 }, (_, cardIndex) => (
            <div key={cardIndex} className="glass p-6">
              <div className="skeleton h-3 w-20" />
              <div className="skeleton mt-3 h-6 w-44" />
              <div className="skeleton mt-5 h-[220px] w-full rounded-2xl" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
