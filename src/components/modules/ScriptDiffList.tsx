/**
 * What changed inside a module's script.
 *
 * A [Script] block is a thin wrapper: most real edits land in the .js it points
 * at. A hash can only say "something moved"; these are the actual lines, so a
 * reader can judge an update without opening the file.
 */
import { useI18n } from '@/i18n';
import { cn } from '@/lib/cn';

export interface ScriptChange {
  name: string;
  url?: string;
  added?: number;
  removed?: number;
  samples?: Array<{ old: string; new: string }>;
}

export function ScriptDiffList({
  scripts,
  maxSamples = 3,
  className,
}: {
  scripts: ScriptChange[];
  maxSamples?: number;
  className?: string;
}) {
  const { t } = useI18n();
  if (!scripts || scripts.length === 0) return null;

  return (
    <ul className={cn('space-y-2', className)}>
      {scripts.map((s) => (
        <li key={s.url ?? s.name} className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="rounded-full border border-line bg-inset px-2 py-0.5 text-[10.5px] text-muted">
              {t('脚本')}
            </span>
            <span className="break-all font-mono text-[11px] text-fg">{s.name}</span>
            {typeof s.added === 'number' && (s.added > 0 || (s.removed ?? 0) > 0) && (
              <span className="font-mono text-[10.5px] tabular-nums">
                <span className="text-ok">+{s.added}</span>{' '}
                <span className="text-faint">−{s.removed ?? 0}</span>
              </span>
            )}
          </div>
          {s.samples && s.samples.length > 0 && (
            <div className="mt-1 space-y-0.5 overflow-hidden rounded-[var(--radius-xs)] border border-line bg-inset px-2 py-1.5">
              {s.samples.slice(0, maxSamples).map((line, i) => (
                <div key={i} className="font-mono text-[10.5px] leading-relaxed">
                  {line.old ? (
                    <div className="truncate text-danger/80">
                      <span className="select-none opacity-60">− </span>
                      {line.old}
                    </div>
                  ) : null}
                  <div className="truncate text-ok/90">
                    <span className="select-none opacity-60">+ </span>
                    {line.new}
                  </div>
                </div>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
