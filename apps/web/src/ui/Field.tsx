import { CircleX } from 'lucide-react';
import {
  useId,
  type ComponentPropsWithRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cx } from './cx';

const control = (invalid: boolean) =>
  cx(
    'w-full rounded-lg border bg-white px-3 text-[15px] font-normal text-slate-900',
    invalid ? 'border-rose-600' : 'border-border-strong',
  );

type FieldProps = { label: ReactNode; error?: string; hint?: string };
type InputProps = FieldProps &
  ComponentPropsWithRef<'input'> & {
    /** A control inside the field's inline end, e.g. the show-password button. */
    adornment?: ReactNode;
  };

/** Label, control and the error line (icon + words, never colour alone). */
function FieldFrame({
  label,
  error,
  hint,
  children,
}: FieldProps & { children: (ids: { id: string; describedBy?: string }) => ReactNode }) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className="flex flex-col gap-1.5 text-[13px] font-medium">
      <label htmlFor={id} className={error ? 'text-rose-700' : undefined}>
        {label}
      </label>
      {children({ id, describedBy: message ? messageId : undefined })}
      {message && (
        <span
          id={messageId}
          className={cx(
            'inline-flex items-center gap-1 text-xs font-normal',
            error ? 'text-rose-700' : 'text-slate-600',
          )}
        >
          {error && <CircleX aria-hidden="true" className="size-3.5 shrink-0" />}
          {message}
        </span>
      )}
    </div>
  );
}

export function Input({ label, error, hint, adornment, className, ...rest }: InputProps) {
  return (
    <FieldFrame label={label} error={error} hint={hint}>
      {({ id, describedBy }) => {
        const input = (
          <input
            id={id}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cx(control(!!error), 'min-h-11', adornment ? 'pe-12' : undefined, className)}
            {...rest}
          />
        );
        if (!adornment) return input;
        return (
          <span className="relative block">
            {input}
            <span className="absolute inset-y-0 end-0 flex">{adornment}</span>
          </span>
        );
      }}
    </FieldFrame>
  );
}

export function Textarea({
  label,
  error,
  hint,
  className,
  ...rest
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldFrame label={label} error={error} hint={hint}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(control(!!error), 'min-h-24 py-2.5', className)}
          {...rest}
        />
      )}
    </FieldFrame>
  );
}

export function Select({
  label,
  error,
  hint,
  className,
  children,
  ...rest
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldFrame label={label} error={error} hint={hint}>
      {({ id, describedBy }) => (
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(control(!!error), 'min-h-11', className)}
          {...rest}
        >
          {children}
        </select>
      )}
    </FieldFrame>
  );
}

type CheckProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode };

export function Checkbox({ label, className, ...rest }: CheckProps) {
  return (
    <label className={cx('flex min-h-11 items-center gap-2.5 text-sm', className)}>
      <input type="checkbox" className="size-4.5 shrink-0 accent-indigo-600" {...rest} />
      {label}
    </label>
  );
}

/** A checkbox drawn as a switch: same keyboard and form behaviour, `role="switch"` for screen readers. */
export function Switch({ label, className, ...rest }: CheckProps) {
  return (
    <label className={cx('flex min-h-11 cursor-pointer items-center gap-2.5 text-sm', className)}>
      <input type="checkbox" role="switch" className="peer sr-only" {...rest} />
      <span
        aria-hidden="true"
        className="relative h-6 w-10 shrink-0 rounded-full bg-slate-300 transition-colors duration-150 peer-checked:bg-indigo-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus after:absolute after:start-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-card after:transition-transform after:duration-150 peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4"
      />
      {label}
    </label>
  );
}
