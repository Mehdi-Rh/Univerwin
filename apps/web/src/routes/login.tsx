import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authGetMeQueryKey, authLoginMutation } from '@univerwin/contracts/query';
import { CircleAlert, Eye, EyeOff, Info } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { problemCode, problemMessages } from '../api/problem-messages';
import { afterLogin, safeNext } from '../app/session';
import {
  firstInvalidField,
  serverFieldErrors,
  validateLogin,
  type LoginErrors,
  type LoginField,
} from '../features/auth/login-logic';
import { Logo } from '../layouts/Logo';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Field';

function Notice({ tone, children }: { tone: 'info' | 'error'; children: ReactNode }) {
  const Icon = tone === 'info' ? Info : CircleAlert;
  return (
    <div
      role={tone === 'info' ? 'status' : 'alert'}
      className={`flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm ${tone === 'info' ? 'bg-indigo-50 text-indigo-800' : 'bg-rose-50 text-rose-700'}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

/** FR-AUTH-1: one screen for both roles; the role decides the landing page (P-12). */
export function Component() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const fieldRefs = useRef<Record<LoginField, HTMLInputElement | null>>({
    email: null,
    password: null,
  });
  const focusTarget = useRef<LoginField | null>('email');
  const login = useMutation(authLoginMutation());

  // Focus the e-mail on open, then the first field with an error (or the password after a wrong one).
  useEffect(() => {
    const target = focusTarget.current;
    if (target) fieldRefs.current[target]?.focus();
    focusTarget.current = null;
  });

  const showErrors = (next: LoginErrors, target: LoginField | null) => {
    setErrors(next);
    focusTarget.current = target ?? firstInvalidField(next);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (login.isPending || locked) return;
    const clientErrors = validateLogin({ email, password });
    setFailure(null);
    if (firstInvalidField(clientErrors)) {
      showErrors(clientErrors, null);
      return;
    }
    setErrors({});
    login.mutate(
      { body: { email: email.trim(), password } },
      {
        onSuccess: (me) => {
          queryClient.setQueryData(authGetMeQueryKey(), me);
          void navigate(afterLogin(me.role, next), { replace: true });
        },
        onError: (error) => {
          const code = problemCode(error);
          setPassword('');
          if (code === 'validation_failed') return showErrors(serverFieldErrors(error), null);
          if (code === 'too_many_login_attempts') setLocked(true);
          setFailure(
            code === 'invalid_credentials'
              ? 'E-mail ou mot de passe incorrect.'
              : problemMessages[code].detail,
          );
          showErrors({}, code === 'invalid_credentials' ? 'password' : null);
        },
      },
    );
  };

  const busy = login.isPending;
  const disabled = busy || locked;
  const PasswordIcon = showPassword ? EyeOff : Eye;
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-8">
      <Card className="w-full max-w-100 p-6 sm:p-8">
        <form aria-label="Connexion" noValidate onSubmit={submit} className="flex flex-col gap-5">
          <Logo>Univerwin Académie</Logo>
          <div>
            <h1 className="text-[28px] leading-[34px] font-bold tracking-tight">Connexion</h1>
            <p className="mt-1 text-[15px] text-slate-600">Accédez à vos formations.</p>
          </div>
          {next && !failure && (
            <Notice tone="info">
              Session expirée. Reconnectez-vous pour reprendre où vous en étiez.
            </Notice>
          )}
          {failure && <Notice tone="error">{failure}</Notice>}
          <Input
            ref={(node) => {
              fieldRefs.current.email = node;
            }}
            label="E-mail"
            type="email"
            autoComplete="email"
            placeholder="vous@exemple.fr"
            value={email}
            error={errors.email}
            disabled={disabled}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Input
            ref={(node) => {
              fieldRefs.current.password = node;
            }}
            label="Mot de passe"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            error={errors.password}
            disabled={disabled}
            onChange={(event) => setPassword(event.target.value)}
            adornment={
              <button
                type="button"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                aria-pressed={showPassword}
                disabled={disabled}
                onClick={() => setShowPassword((shown) => !shown)}
                className="inline-flex w-11 items-center justify-center rounded-lg text-slate-600 disabled:opacity-50"
              >
                <PasswordIcon aria-hidden="true" className="size-5" />
              </button>
            }
          />
          <Button type="submit" loading={busy} disabled={locked} className="w-full">
            {busy ? 'Connexion…' : 'Se connecter'}
          </Button>
        </form>
      </Card>
    </main>
  );
}
