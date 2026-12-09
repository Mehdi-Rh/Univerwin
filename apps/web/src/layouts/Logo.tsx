export function Logo({ children }: { children: string }) {
  return (
    <span className="flex items-center gap-2 text-[15px] font-semibold">
      <span
        aria-hidden="true"
        className="inline-flex size-7 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white"
      >
        U
      </span>
      {children}
    </span>
  );
}
