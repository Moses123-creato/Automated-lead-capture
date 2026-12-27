export function PublicFormSkeleton() {
  return (
    <section
      className="public-card"
      aria-busy="true"
      aria-label="Loading form"
    >
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-3 h-7 w-2/3 max-w-full" />
      <div className="skeleton mt-3 h-3 w-full max-w-sm" />

      <div className="public-form-fields mt-6">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index}>
            <div className="skeleton h-3 w-24" />
            <div className="skeleton mt-2 h-11 w-full rounded-xl" />
          </div>
        ))}
        <div className="skeleton h-11 w-full rounded-xl" />
      </div>
    </section>
  );
}
