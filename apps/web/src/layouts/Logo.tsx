import { Link } from 'react-router';

/** With `to`, the logo is a link home (headers); without it, a plain mark (printed certificate). */
export function Logo({ children, to }: { children: string; to?: string }) {
  const mark = (
    <>
      <span
        aria-hidden="true"
        className="inline-flex size-7 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white"
      >
        U
      </span>
      {children}
    </>
  );
  const className = 'flex items-center gap-2 text-[15px] font-semibold';
  if (!to) return <span className={className}>{mark}</span>;
  return (
    <Link to={to} className={`${className} rounded-lg text-inherit no-underline`}>
      {mark}
    </Link>
  );
}
