import type { AdminVideo } from '@univerwin/contracts/types';
import { Image, RotateCcw } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import type { UploadProgress } from '../../api/useUpload';
import { failureText, uploadLine, uploadPercent, VIDEO_TYPE } from './upload-rules';

type FileButtonProps = {
  accept: string;
  className: string;
  busy?: boolean;
  onFile: (file: File) => void;
  children: ReactNode;
};

/** A button that opens the file picker; the input itself stays hidden. */
export function FileButton({ accept, className, busy, onFile, children }: FileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        aria-disabled={busy || undefined}
        onClick={() => !busy && input.current?.click()}
        className={className}
      >
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}

function Bar({ percent }: { percent: number }) {
  return (
    <div aria-hidden="true" className="h-1.5 rounded-full bg-slate-200">
      <div className="h-1.5 rounded-full bg-indigo-600" style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Board 10: bar + "186 / 300 Mo · 1 min restante", read out politely. */
export function UploadBar({ progress }: { progress: UploadProgress | null }) {
  return (
    <div aria-live="polite" className="flex w-45 flex-col gap-0.5">
      <Bar percent={uploadPercent(progress)} />
      <span className="text-xs text-slate-600">{uploadLine(progress)}</span>
    </div>
  );
}

const resendClass =
  'inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-600 bg-white px-2.5 text-[13px] font-medium text-rose-700 hover:bg-rose-50';

/** A failed (or interrupted) video: why, and "Renvoyer le fichier". */
export function ResendFile({ video, onFile }: { video: AdminVideo; onFile: (file: File) => void }) {
  const reason = video.status === 'failed' ? failureText(video.failureReason) : 'Envoi interrompu';
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-[13px] text-rose-700">{reason}</span>
      <FileButton accept={VIDEO_TYPE} className={resendClass} onFile={onFile}>
        <RotateCcw aria-hidden="true" className="size-4" />
        Renvoyer le fichier
      </FileButton>
    </span>
  );
}

type CoverProps = { fileName: string; progress: UploadProgress | null };

/** Settings drawer: the cover being sent, with its percent. */
export function CoverProgress({ fileName, progress }: CoverProps) {
  const percent = uploadPercent(progress);
  return (
    <div
      aria-live="polite"
      className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5"
    >
      <Image aria-hidden="true" className="size-4.5 shrink-0 text-slate-600" />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-2 text-[13px]">
          <span className="truncate">{fileName}</span>
          <span className="text-slate-600">{percent} %</span>
        </div>
        <div className="mt-1">
          <Bar percent={percent} />
        </div>
      </div>
    </div>
  );
}
