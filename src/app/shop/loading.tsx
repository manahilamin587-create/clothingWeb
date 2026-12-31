export default function ShopLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="animate-pulse space-y-5">
        <div className="h-4 w-24 rounded bg-cream" />
        <div className="h-9 w-48 rounded bg-cream" />
        <div className="h-11 w-full max-w-md rounded bg-cream" />
        <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-[4/5] rounded-xl border border-hairline bg-cream"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
