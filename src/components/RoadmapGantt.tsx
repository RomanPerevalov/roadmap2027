import { useRef, useState } from 'react';
import type { Product, Release } from '../domain';
import { MONTHS_SHORT, QUARTERS, STATUS_META, fmtPeriod } from '../domain';
import { Icon } from './ui';

export interface GanttItem { product: Product; ownerName: string; releases: Release[]; }
export interface GanttSection { line: string; color: string; items: GanttItem[]; }

interface Props {
  sections: GanttSection[];
  focusMode?: boolean;
  overloaded: Set<number>;
  monthCounts: Record<number, number>;
  activeMonths?: Set<number> | null;
  onReleaseClick: (id: string) => void;
  compact?: boolean;      // print-версия
  todayMonth?: number;    // линия «сегодня», если год совпал
}

interface Tip { x: number; y: number; rel: Release; product: Product; owner: string; }

export function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] font-semibold text-ink-soft">
      {(['draft', 'review', 'approved', 'rejected'] as const).map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <span className={`h-2.5 w-5 rounded-sm ${STATUS_META[s].bar}`} />
          {STATUS_META[s].label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rotate-45 rounded-[2px] bg-ink" />
        точка релиза
      </span>
      <span className="inline-flex items-center gap-1.5 text-[#8a5a08]">
        <Icon name="warning" size={13} sw={2} />
        изменён после согласования
      </span>
    </div>
  );
}

export function RoadmapGantt({ sections, focusMode = false, overloaded, monthCounts, activeMonths = null, onReleaseClick, compact = false, todayMonth }: Props) {
  const [tip, setTip] = useState<Tip | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const rowH = focusMode ? 'h-12' : 'h-10';
  const leftW = focusMode ? 'w-[240px]' : 'w-[218px]';
  const totalReleases = sections.reduce((a, s) => a + s.items.reduce((b, i) => b + i.releases.length, 0), 0);

  return (
    <div
      ref={scrollRef}
      className={`scroll-thin relative overflow-x-auto rounded-xl border border-edge bg-white ${compact ? 'print-flat' : 'shadow-[0_1px_3px_rgba(11,37,48,0.06)]'}`}
      onScroll={() => setTip(null)}
    >
      <div className={`${compact ? '' : 'min-w-[1150px]'}`} style={compact ? { minWidth: 1100 } : undefined}>
        {/* ── Шапка: кварталы ── */}
        <div className="flex border-b border-edge bg-[#f4f7f6]">
          <div className={`${leftW} sticky left-0 z-30 flex shrink-0 items-end border-r border-edge bg-[#f4f7f6] px-4 pb-1.5`}>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute">
              {focusMode ? 'Релизы продукта' : 'Продукт / Линейка'}
            </span>
          </div>
          <div className="grid flex-1 grid-cols-12">
            {QUARTERS.map((q, qi) => (
              <div key={q.id} className={`col-span-3 border-l py-1.5 text-center ${qi > 0 ? 'border-[#c3cfcb]' : ''} ${activeMonths && !q.months.some((m) => activeMonths.has(m)) ? 'opacity-35' : ''}`}>
                <span className="font-display text-[12px] font-bold text-ink">{q.label}</span>
                <span className="ml-1.5 font-mono text-[10px] text-mute">{MONTHS_SHORT[q.months[0] - 1]}–{MONTHS_SHORT[q.months[2] - 1]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Шапка: месяцы ── */}
        <div className="flex border-b-2 border-[#c3cfcb] bg-white">
          <div className={`${leftW} sticky left-0 z-30 shrink-0 border-r border-edge bg-white px-4 py-1.5`}>
            <span className="font-mono text-[10.5px] font-semibold text-mute">Roadmap · 12 месяцев</span>
          </div>
          <div className="grid flex-1 grid-cols-12">
            {MONTHS_SHORT.map((m, i) => {
              const month = i + 1;
              const dim = activeMonths && !activeMonths.has(month);
              const isOver = overloaded.has(month);
              const cnt = monthCounts[month] ?? 0;
              return (
                <div key={m} className={`relative border-l border-edge-soft py-1.5 text-center transition-opacity ${month % 3 === 1 ? 'border-l-[#c3cfcb]' : ''} ${dim ? 'opacity-30' : ''}`}>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wide text-ink-soft">{m}</span>
                  {cnt > 0 && (
                    <span className={`absolute right-1 top-1 rounded px-1 font-mono text-[9.5px] font-bold leading-[14px] ${isOver ? 'bg-bad text-white' : 'bg-[#e7edeb] text-mute'}`}>
                      {cnt}
                    </span>
                  )}
                  {isOver && <span className="absolute left-1 top-1 text-bad"><Icon name="warning" size={11} sw={2.4} /></span>}
                  {todayMonth === month && <span className="absolute bottom-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-bad" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Тело ── */}
        {sections.map((sec) => (
          <div key={sec.line}>
            {!focusMode && (
              <div className="flex border-b border-edge-soft bg-[#eef3f1]">
                <div className={`${leftW} sticky left-0 z-30 flex shrink-0 items-center gap-2 border-r border-edge bg-[#eef3f1] px-4 py-1.5`}>
                  <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: sec.color }} />
                  <span className="font-display text-[11.5px] font-bold uppercase tracking-wide text-ink">{sec.line}</span>
                </div>
                <div className="flex flex-1 items-center px-3 text-[11px] font-semibold text-mute">
                  {sec.items.length} продукт(а) · {sec.items.reduce((a, i) => a + i.releases.length, 0)} релизов
                </div>
              </div>
            )}

            {sec.items.map((item) => (
              <div key={item.product.id} className={`group/row flex border-b border-edge-soft transition-colors hover:bg-[#f6faf8] ${item.releases.length === 0 ? '' : ''}`}>
                {/* левая ячейка */}
                <div className={`${leftW} sticky left-0 z-20 flex shrink-0 flex-col justify-center border-r border-edge bg-white px-4 py-1.5 transition-colors group-hover/row:bg-[#f6faf8]`}>
                  <span className="truncate text-[13px] font-bold text-ink">{item.product.name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-mute">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: sec.color }} />
                    {focusMode ? item.product.line : item.ownerName}
                    <span className="font-mono text-[10px]">· {item.releases.length} rel</span>
                  </span>
                </div>

                {/* таймлайн */}
                <div className="relative flex-1">
                  {/* сетка месяцев */}
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-12">
                    {MONTHS_SHORT.map((m, i) => (
                      <div key={m} className={`border-l border-edge-soft ${(i + 1) % 3 === 1 ? 'border-l-[#d3ddda]' : ''} ${overloaded.has(i + 1) ? 'bg-[#c2452f]/[0.045]' : ''}`} />
                    ))}
                  </div>
                  {todayMonth && (
                    <div className="pointer-events-none absolute inset-y-0 z-10 w-px bg-bad/60" style={{ left: `${((todayMonth - 0.5) / 12) * 100}%` }} />
                  )}

                  {item.releases.length === 0 ? (
                    <div className={`flex ${rowH} items-center px-2`}>
                      <span className="w-full rounded-md border border-dashed border-[#c3cfcb] px-3 py-1 text-[11px] font-semibold text-[#9aaba9]">
                        Нет релизов в 2027 — продукт не представлен на Roadmap
                      </span>
                    </div>
                  ) : (
                    item.releases.map((r, ri) => {
                      const meta = STATUS_META[r.status];
                      return (
                        <div key={r.id} className={`relative grid grid-cols-12 ${rowH} items-stretch`}>
                          <div style={{ gridColumn: `${r.startMonth} / ${r.releaseMonth + 1}` }} className="px-[3px] py-[7px]">
                            <button
                              onClick={() => onReleaseClick(r.id)}
                              onMouseEnter={(e) => {
                                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                setTip({ x: Math.min(rect.left, window.innerWidth - 320), y: rect.bottom + 6, rel: r, product: item.product, owner: item.ownerName });
                              }}
                              onMouseLeave={() => setTip(null)}
                              className={`anim-bar group/bar relative block h-full w-full cursor-pointer rounded-md text-left transition-all duration-150 hover:-translate-y-[1px] hover:brightness-[1.06] hover:shadow-md ${meta.bar}`}
                              style={{ animationDelay: compact ? undefined : `${ri * 45}ms` }}
                              aria-label={`Релиз: ${r.name}`}
                            >
                              {r.changedAfterApproval && (
                                <span className="absolute -top-[7px] left-1.5 z-10 text-[#d99a1f] drop-shadow-sm">
                                  <Icon name="warning" size={13} sw={2.6} />
                                </span>
                              )}
                              {focusMode && (
                                <span className={`block truncate px-2 text-[11px] font-bold leading-[34px] ${r.status === 'approved' || r.status === 'review' ? 'text-white' : 'text-ink'}`}>
                                  {r.name}
                                </span>
                              )}
                              {/* точка фактического релиза */}
                              <span className={`absolute right-[-5px] top-1/2 z-10 h-[9px] w-[9px] -translate-y-1/2 rotate-45 rounded-[2px] border-2 border-white ${meta.marker}`} />
                              {r.status === 'review' && !compact && (
                                <span className="absolute -right-[2px] top-1/2 h-[15px] w-[15px] -translate-y-1/2 rounded-full border-2 border-[#d9820f]/40 pulse-review" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}

        {totalReleases === 0 && sections.every((s) => s.items.length === 0) && (
          <div className="px-6 py-10 text-center text-[13px] font-semibold text-mute">
            Под текущие фильтры не попадает ни один продукт
          </div>
        )}
      </div>

      {/* тултип */}
      {tip && !compact && (
        <div className="pointer-events-none fixed z-[70] w-[300px] rounded-lg border border-edge bg-white p-3 shadow-xl anim-popin" style={{ left: tip.x, top: tip.y }}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-bold leading-tight text-ink">{tip.rel.name}</span>
            <span className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${STATUS_META[tip.rel.status].pill}`}>
              <span className={`h-1.5 w-1.5 rounded-full dot-${tip.rel.status}`} />
              {STATUS_META[tip.rel.status].label}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] font-semibold text-mute">{tip.product.name} · {tip.product.line} · {tip.owner}</p>
          <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11.5px] font-semibold text-ink-soft">
            <Icon name="calendar" size={12} />
            {fmtPeriod(tip.rel.startMonth, tip.rel.releaseMonth)}
          </p>
          {tip.rel.targetAudience && <p className="mt-1 truncate text-[11.5px] text-mute">ЦА: {tip.rel.targetAudience}</p>}
          {tip.rel.changedAfterApproval && (
            <p className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-[#8a5a08]">
              <Icon name="warning" size={12} sw={2.2} /> Изменён после согласования
            </p>
          )}
        </div>
      )}
    </div>
  );
}
