import { useQuery } from '@tanstack/react-query';
import { publicGetCertificateOptions } from '@univerwin/contracts/query';
import type { PublicCertificateCheck } from '@univerwin/contracts/types';
import { CircleX, House, Link as LinkIcon, Printer, Search, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { problemCode, problemMessages } from '../api/problem-messages';
import {
  certificatePath,
  formatCode,
  formatIssueDate,
  isCodeShaped,
  isUnknownCode,
  normalizeCode,
  verificationLink,
} from '../features/certificates/certificate-code';
import { Logo } from '../layouts/Logo';
import { Button, buttonClass } from '../ui/Button';
import { ErrorState, Loading, Skeleton } from '../ui/States';
import { toasts } from '../ui/toast-store';

function VerifyForm({ initial }: { initial: string }) {
  const navigate = useNavigate();
  const [value, setValue] = useState(initial);
  const [shapeError, setShapeError] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isCodeShaped(value)) {
      setShapeError(true);
      return;
    }
    setShapeError(false);
    void navigate(certificatePath(value));
  };

  return (
    <form onSubmit={submit} noValidate className="flex items-end gap-2 print:hidden">
      <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
        Code
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={shapeError || undefined}
          aria-describedby={shapeError ? 'code-error' : undefined}
          className={`min-h-11 w-full rounded-lg border bg-white px-3 font-mono text-[15px] font-medium tracking-[.06em] text-slate-900 ${shapeError ? 'border-rose-600' : 'border-border-strong'}`}
        />
        {shapeError && (
          <span
            id="code-error"
            className="inline-flex items-center gap-1 text-xs font-normal text-rose-700"
          >
            <CircleX aria-hidden="true" className="size-3.5 shrink-0" />
            Le code a 12 caractères (lettres et chiffres).
          </span>
        )}
      </label>
      <Button type="submit" variant="primary">
        <Search aria-hidden="true" className="size-4.5" />
        Vérifier
      </Button>
    </form>
  );
}

function ValidResult({ check }: { check: PublicCertificateCheck }) {
  const rows: [string, string][] = [
    ['Titulaire', check.holderName],
    ['Formation', check.courseTitle],
    ['Délivré le', formatIssueDate(check.issuedAt)],
  ];
  return (
    <div
      role="status"
      className="flex items-start gap-3.5 rounded-xl bg-emerald-50 p-4.5 text-emerald-700 print:hidden"
    >
      <ShieldCheck aria-hidden="true" className="size-7 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <b className="text-lg">Certificat valide</b>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-slate-900">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-emerald-700">{label}</dt>
              <dd className="m-0 font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <span className="text-xs">Seules ces trois informations sont publiques.</span>
      </div>
    </div>
  );
}

function UnknownResult() {
  const { detail } = problemMessages.certificate_not_found;
  return (
    <div
      role="alert"
      className="flex items-start gap-3.5 rounded-xl bg-rose-50 p-4.5 text-rose-700"
    >
      <CircleX aria-hidden="true" className="size-7 shrink-0" />
      <div>
        <b className="block text-lg">Code inconnu</b>
        <span className="text-sm leading-5">
          {detail} Vérifiez chaque caractère ; les tirets et la casse ne comptent pas.
        </span>
      </div>
    </div>
  );
}

function CertificateCard({ check, code }: { check: PublicCertificateCheck; code: string }) {
  return (
    <article
      aria-label="Certificat"
      className="rounded-xl border border-slate-200 bg-white p-3 shadow-card print:border-0 print:shadow-none"
    >
      <div className="flex flex-col items-center gap-3.5 rounded-lg border border-slate-200 px-6 py-10 text-center md:px-14 md:py-12">
        <Logo>Univerwin Académie</Logo>
        <p className="mt-3 text-xs font-semibold tracking-[.12em] text-slate-600">
          CERTIFICAT DE RÉUSSITE
        </p>
        <p className="text-[15px] text-slate-600">Ce certificat atteste que</p>
        <h2 className="text-[28px] leading-10 font-bold tracking-tight break-words md:text-4xl">
          {check.holderName}
        </h2>
        <p className="text-[15px] text-slate-600">
          a terminé toutes les vidéos et réussi les quiz requis de la formation
        </p>
        <h3 className="text-2xl leading-[34px] font-bold break-words text-indigo-800 md:text-[28px]">
          {check.courseTitle}
        </h3>
        <div className="mt-5 flex w-full flex-wrap justify-center gap-x-12 gap-y-4 border-t border-slate-200 pt-5">
          <div>
            <p className="text-xs text-slate-600">Délivré le</p>
            <p className="mt-0.5 text-[15px] font-medium">{formatIssueDate(check.issuedAt)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-600">Code de vérification</p>
            <p className="mt-0.5 font-mono text-[15px] font-semibold tracking-[.06em]">
              {formatCode(code)}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

function copyLink(code: string) {
  navigator.clipboard
    .writeText(verificationLink(window.location.origin, code))
    .then(() => toasts.show({ tone: 'success', title: 'Lien copié' }))
    .catch(() =>
      toasts.show({
        tone: 'error',
        title: 'Copie impossible',
        detail: 'Copiez l’adresse depuis la barre du navigateur.',
      }),
    );
}

/** FR-LRN-12, FR-PUB-1 (§4.8): public page, no login, no menu; shows name, course and date only. */
export function Component() {
  const { code = '' } = useParams();
  const hasCode = code !== '';
  const certificate = useQuery({
    ...publicGetCertificateOptions({ path: { code: normalizeCode(code) } }),
    enabled: hasCode,
    retry: false,
  });

  const result = () => {
    if (!hasCode) return null;
    if (certificate.isPending) {
      return (
        <Loading className="flex flex-col gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </Loading>
      );
    }
    if (certificate.isError) {
      return isUnknownCode(problemCode(certificate.error)) ? (
        <UnknownResult />
      ) : (
        <ErrorState error={certificate.error} onRetry={() => void certificate.refetch()} />
      );
    }
    return (
      <>
        <ValidResult check={certificate.data} />
        <CertificateCard check={certificate.data} code={code} />
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => window.print()}>
              <Printer aria-hidden="true" className="size-5" />
              Imprimer
            </Button>
            <Button variant="secondary" onClick={() => copyLink(code)}>
              <LinkIcon aria-hidden="true" className="size-5" />
              Copier le lien de vérification
            </Button>
          </div>
          <span className="text-[13px] text-slate-600">
            À l&apos;impression : seul le certificat est imprimé
          </span>
        </div>
      </>
    );
  };

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2 md:px-6 print:hidden">
        <Logo to="/">Univerwin Académie</Logo>
        {/* "/" sends a learner to Mes formations, an admin to /admin, a visitor to the login. */}
        <Link to="/" className={buttonClass('ghost')}>
          <House aria-hidden="true" className="size-4" />
          Accueil
        </Link>
      </header>
      <main
        id="main"
        className="mx-auto flex max-w-190 flex-col gap-5 px-4 py-8 md:py-10 print:max-w-none print:p-0"
      >
        <div className="print:hidden">
          <h1 className="text-[28px] leading-[34px] font-bold tracking-tight">
            Vérifier un certificat
          </h1>
          <p className="mt-1 text-[15px] leading-6 text-slate-600">
            Saisissez le code inscrit sur le certificat.
          </p>
        </div>
        <VerifyForm key={code} initial={hasCode ? formatCode(code) : ''} />
        {result()}
      </main>
    </div>
  );
}
