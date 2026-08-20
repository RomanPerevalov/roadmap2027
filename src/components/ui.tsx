import { useEffect } from 'react';
import type { ReactNode, ButtonHTMLAttributes } from 'react';
import type { ReleaseStatus } from '../domain';
import { STATUS_META, initials } from '../domain';

// ─── Иконки (inline SVG, stroke) ───────────────────────────────────────────
const PATHS: Record<string, ReactNode> = {
  gantt: <><rect x="3" y="5" width="12" height="4" rx="1" /><rect x="7" y="12" width="13" height="4" rx="1" /><circle cx="18" cy="7" r="1.6" /><circle cx="5" cy="14" r="1.6" /></>,
  box: <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9" /></>,
  queue: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5V3h6v1.5M9 10l2 2 4-4M9 16h6" /></>,
  chart: <><path d="M4 20V6M4 20h16" /><rect x="7.5" y="11" width="3.4" height="6" rx="0.8" /><rect x="13" y="7" width="3.4" height="10" rx="0.8" /><rect x="18.5" y="13" width="3.4" height="4" rx="0.8" /></>,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8l1.2 2.6 2.8-.6 1 2.7 2.8.7-.6 2.8 2 2-2 2 .6 2.8-2.8.7-1 2.7-2.8-.6L12 21.2l-1.2-2.6-2.8.6-1-2.7-2.8-.7.6-2.8-2-2 2-2-.6-2.8 2.8-.7 1-2.7 2.8.6L12 2.8z" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20.5 20.5L16.6 16.6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  filter: <path d="M4 5h16l-6.5 8v5.5l-3 2V13L4 5z" />,
  warning: <><path d="M12 3.5L22 20H2L12 3.5z" /><path d="M12 10v4.5M12 17.4v.2" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2.5" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.3-3.4 4.1-5 7.5-5s6.2 1.6 7.5 5" /></>,
  logout: <><path d="M9 4H5.5A1.5 1.5 0 004 5.5v13A1.5 1.5 0 005.5 20H9" /><path d="M15 8l4 4-4 4M19 12H9.5" /></>,
  download: <><path d="M12 3.5V15M7.5 10.5L12 15l4.5-4.5" /><path d="M4 17v2.5A1.5 1.5 0 005.5 21h13a1.5 1.5 0 001.5-1.5V17" /></>,
  edit: <><path d="M4 20h4L19.5 8.5a2.1 2.1 0 00-3-3L5 17l-1 4z" /><path d="M14.5 7.5l3 3" /></>,
  send: <path d="M21 3L10.5 13.5M21 3l-7 18-3.5-7.5L3 10l18-7z" />,
  check: <path d="M4.5 12.5l5 5 10-11" />,
  cross: <><circle cx="12" cy="12" r="8.5" /><path d="M9 9l6 6M15 9l-6 6" /></>,
  archive: <><rect x="3.5" y="4" width="17" height="5" rx="1" /><path d="M5.5 9v9.5A1.5 1.5 0 007 20h10a1.5 1.5 0 001.5-1.5V9M10 13h4" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 7.6v.2" /></>,
  arrowR: <path d="M4 12h16m-6-6l6 6-6 6" />,
  calendar: <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4.5c4-2.2 7 2 11 0v8c-4 2.2-7-2-11 0" /></>,
  users: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.8 20c1-3 3.3-4.5 6.2-4.5s5.2 1.5 6.2 4.5" /><path d="M15.5 5.4a3.5 3.5 0 010 6.2M17.8 15.9c1.7.7 2.9 2 3.5 4.1" /></>,
  zap: <path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12l1-8z" />,
  lock: <><rect x="5" y="11" width="14" height="9.5" rx="1.5" /><path d="M8 11V7.5a4 4 0 018 0V11" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  layers: <><path d="M12 3l9 5-9 5-9-5 9-5z" /><path d="M3 13l9 5 9-5" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>,
  chevronD: <path d="M6 9l6 6 6-6" />,
  refresh: <><path d="M20 12a8 8 0 11-2.3-5.6" /><path d="M20 3v4.5h-4.5" /></>,
  doc: <><path d="M6 2.5h8l4 4V21a.5.5 0 01-.5.5h-11A.5.5 0 016 21V2.5z" /><path d="M14 2.5v4.5h4.5M9 12h6M9 16h6" /></>,
};

export function Icon({ name, size = 18, className = '', sw = 1.7 }: { name: keyof typeof PATHS | string; size?: number; className?: string; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden>
      {PATHS[name] ?? <circle cx="12" cy="12" r="8" />}
    </svg>
  );
}

// ─── Кнопки ────────────────────────────────────────────────────────────────
const BTN_VARIANTS: Record<string, string> = {
  primary: 'bg-petrol text-white hover:bg-petrol-2 active:translate-y-px shadow-[0_2px_10px_rgba(11,37,48,0.25)]',
  brand: 'bg-brand text-white hover:brightness-110 active:translate-y-px shadow-[0_2px_10px_rgba(14,110,120,0.3)]',
  soft: 'bg-white text-ink border border-edge hover:border-[#b6c4c0] hover:bg-[#f4f7f6] active:translate-y-px',
  ghost: 'text-ink-soft hover:bg-[#e7edeb] hover:text-ink',
  danger: 'bg-bad text-white hover:brightness-110 active:translate-y-px shadow-[0_2px_10px_rgba(194,69,47,0.3)]',
  success: 'bg-ok text-white hover:brightness-110 active:translate-y-px shadow-[0_2px_10px_rgba(23,122,85,0.3)]',
  warn: 'bg-[#fbeed6] text-[#8a5a08] border border-[#eccf9d] hover:bg-[#f8e5c2] active:translate-y-px',
};

export function Btn({ variant = 'soft', size = 'md', icon, className = '', children, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BTN_VARIANTS; size?: 'sm' | 'md'; icon?: string }) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all duration-150 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap
        ${size === 'sm' ? 'px-2.5 py-1.5 text-[12.5px]' : 'px-3.5 py-2 text-[13.5px]'}
        ${BTN_VARIANTS[variant]} ${className}`}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 14 : 16} />}
      {children}
    </button>
  );
}

// ─── Статусы ───────────────────────────────────────────────────────────────
export function StatusPill({ status, size = 'md' }: { status: ReleaseStatus; size?: 'sm' | 'md' }) {
  const m = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-bold ${m.pill} ${size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12px]'}`}>
      <span className={`h-1.5 w-1.5 rounded-full dot-${status} ${status === 'review' ? 'pulse-review' : ''}`} />
      {m.label}
    </span>
  );
}

export function WarnChip({ children, tone = 'warn' }: { children: ReactNode; tone?: 'warn' | 'bad' | 'info' }) {
  const cls = tone === 'bad' ? 'bg-[#f9e4df] text-[#8f2f1d] border-[#e5b5a9]'
    : tone === 'info' ? 'bg-brand-soft text-brand border-[#bcd9d7]'
    : 'bg-[#fbeed6] text-[#8a5a08] border-[#eccf9d]';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[12px] font-semibold ${cls}`}>
      <Icon name={tone === 'info' ? 'info' : 'warning'} size={13} sw={2} />
      {children}
    </span>
  );
}

// ─── Аватар ────────────────────────────────────────────────────────────────
export function Avatar({ name, size = 30 }: { name: string; size?: number }) {
  const hues = ['#0E6E78', '#8A5A08', '#5D4A8A', '#177A55', '#A63D5F', '#3F5E9E'];
  const h = hues[(name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % hues.length];
  return (
    <span className="inline-flex items-center justify-center rounded-full font-bold text-white select-none"
      style={{ width: size, height: size, background: h, fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  );
}

// ─── Модальное окно ────────────────────────────────────────────────────────
export function Modal({ title, subtitle, onClose, children, width = 560, footer }:
  { title: ReactNode; subtitle?: ReactNode; onClose: () => void; children: ReactNode; width?: number; footer?: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-petrol/45 backdrop-blur-[2px] p-4 pt-[7vh] anim-fadein no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="anim-popin w-full rounded-xl bg-white shadow-2xl" style={{ maxWidth: width }} role="dialog" aria-modal>
        <div className="flex items-start justify-between gap-4 border-b border-edge-soft px-6 py-4">
          <div>
            <h2 className="font-display text-[15px] font-bold text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12.5px] text-mute">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-mute transition-colors hover:bg-[#eef2f1] hover:text-ink" aria-label="Закрыть">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-edge-soft bg-[#f7f9f8] px-6 py-3.5 rounded-b-xl">{footer}</div>}
      </div>
    </div>
  );
}

// ─── Поля форм ─────────────────────────────────────────────────────────────
export const inputCls = 'w-full rounded-lg border border-edge bg-white px-3 py-2 text-[13.5px] text-ink placeholder:text-[#9aaba9] outline-none transition-all focus:border-brand focus:ring-2 focus:ring-brand/20';

export function Field({ label, required, hint, error, children }:
  { label: string; required?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between text-[12px] font-bold uppercase tracking-wide text-ink-soft">
        <span>{label} {required && <span className="text-bad">*</span>}</span>
        {hint && <span className="normal-case font-medium tracking-normal text-mute">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-bad"><Icon name="warning" size={12} sw={2} />{error}</span>}
    </label>
  );
}

// ─── Пустое состояние ──────────────────────────────────────────────────────
export function EmptyState({ icon = 'gantt', title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="anim-rise flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c3cfcb] bg-white/60 px-8 py-14 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-soft text-brand">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="font-display text-[15px] font-bold text-ink">{title}</h3>
      {text && <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-mute">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ─── Тосты ─────────────────────────────────────────────────────────────────
export function ToastHost({ toasts, onDismiss }: { toasts: { id: number; kind: 'ok' | 'err' | 'warn'; text: string }[]; onDismiss: (id: number) => void }) {
  return (
    <div className="no-print pointer-events-none fixed bottom-5 right-5 z-[95] flex w-[380px] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id}
          className={`anim-slidein pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[13px] font-semibold shadow-lg
            ${t.kind === 'ok' ? 'border-[#aed4c0] bg-[#eef8f2] text-[#115c3f]' : t.kind === 'err' ? 'border-[#e5b5a9] bg-[#fdf0ec] text-[#8f2f1d]' : 'border-[#eccf9d] bg-[#fdf6e7] text-[#8a5a08]'}`}>
          <Icon name={t.kind === 'ok' ? 'check' : 'warning'} size={16} sw={2.2} className="mt-px" />
          <span className="flex-1 leading-snug">{t.text}</span>
          <button onClick={() => onDismiss(t.id)} className="opacity-50 transition-opacity hover:opacity-100" aria-label="Скрыть">
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
