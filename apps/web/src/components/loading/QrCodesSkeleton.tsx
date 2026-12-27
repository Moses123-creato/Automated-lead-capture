export function QrCodesSkeleton() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-busy="true"
      aria-label="Loading QR codes"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="skeleton h-3 w-20" />
          <div className="skeleton mt-3 h-8 w-44 max-w-full" />
          <div className="skeleton mt-3 h-3 w-full max-w-xl" />
        </div>
        <div className="flex items-center gap-2">
          <div className="skeleton h-7 w-20 rounded-full" />
          <div className="skeleton h-10 w-36 rounded-xl" />
        </div>
      </div>

      <div className="glass qr-summary">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="qr-summary-cell">
            <div className="skeleton h-3 w-28 max-w-full" />
            <div className="skeleton mt-3 h-8 w-20" />
            <div className="skeleton mt-2 h-3 w-24 max-w-full" />
          </div>
        ))}
      </div>

      {Array.from({ length: 2 }, (_, groupIndex) => (
        <div key={groupIndex} className="glass qr-group">
          <div className="qr-group-head">
            <div className="min-w-0">
              <div className="skeleton h-3 w-20" />
              <div className="skeleton mt-2 h-6 w-56 max-w-full" />
              <div className="skeleton mt-2 h-3 w-32" />
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="skeleton h-10 w-36 rounded-xl" />
              <div className="skeleton h-10 w-32 rounded-xl" />
            </div>
          </div>

          <div className="qr-current-card">
            <div className="qr-current-main">
              <div className="skeleton h-[148px] w-[148px] shrink-0 rounded-[20px]" />
              <div className="min-w-0 flex-1">
                <div className="skeleton h-6 w-40 max-w-full" />
                <div className="skeleton mt-2 h-3 w-32" />
                <div className="skeleton mt-4 h-10 w-28" />
                <div className="skeleton mt-4 h-10 w-full rounded-xl" />
              </div>
            </div>
            <div className="qr-actions">
              {Array.from({ length: 4 }, (_, actionIndex) => (
                <div
                  key={actionIndex}
                  className="skeleton h-10 min-w-[130px] flex-1 rounded-xl"
                />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
