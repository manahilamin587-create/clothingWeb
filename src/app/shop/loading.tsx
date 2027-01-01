export default function ShopLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="animate-pulse space-y-6">
        <div className="h-3 w-32 bg-cream" />
        <div className="space-y-3 border-b border-hairline pb-6">
          <div className="h-10 w-56 bg-cream" />
          <div className="h-4 w-full max-w-lg bg-cream" />
          <div className="mt-4 flex gap-3">
            <div className="h-11 flex-1 max-w-md bg-cream" />
            <div className="h-11 w-28 bg-cream" />
            <div className="h-11 w-40 bg-cream" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-3">
              <div className="aspect-[4/5] w-full bg-cream" />
              <div className="h-3 w-16 bg-cream" />
              <div className="h-5 w-3/4 bg-cream" />
              <div className="h-4 w-24 bg-cream" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
