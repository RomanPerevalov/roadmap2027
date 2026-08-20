import { useMemo, useRef, useState, useEffect } from 'react';
import type { Release } from '../domain';
import { MONTHS_FULL, QUARTERS, STATUS_META, monthName, plural } from '../domain';
import { computeStats } from '../backend';
import { useStore } from '../store';
import { Btn, EmptyState, Icon, WarnChip } from '../components/ui';
import { Legend, RoadmapGantt, type GanttSection } from '../components/RoadmapGantt';
import { lineColor } from '../domain';

export function RoadmapPage() {
  const { snapshot, user, filters, setFilters, resetFilters, productFocus, setProductFocus, openRelease, openReleaseForm, act } = useStore();
  const [exportOpen, setExportOpen] = useState(false);
  const expRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (expRef.current && !expRef.current.contains(e.target as Node)) setExportOpen(false); };
    window.addEventListener('mousedown', h);
    return () => window.removeEventListener('mousedown', h);
  }, []);

  const stats = useMemo(() => (snapshot ? computeStats(snapshot) : null), [snapshot]);

  const filtered = useMemo(() => {
    if (!snapshot) return [] as Release[];
    const productOf = new Map(snapshot.products.map((p) => [p.id, p]));
    return snapshot.releases.filter((r) => {
      const p = productOf.get(r.productId);
      if (!p) return false;
      if (productFocus && p.id !== productFocus) return false;
      if (filters.line && p.line !== filters.line) return false;
      if (filters.product && p.id !== filters.product) return false;
      if (filters.owner && p.ownerId !== filters.owner) return false;
      if (filters.status && r.status !== filters.status) return false;
      if (filters.quarter && Math.ceil(r.releaseMonth / 3) !== filters.quarter) return false;
      if (filters.month && r.releaseMonth !== filters.month) return false;
      return true;
    });
  }, [snapshot, filters, productFocus]);

  const focusProduct = useMemo(
    () => (productFocus && snapshot ? snapshot.products.find((p) => p.id === productFocus) ?? null : null),
    [productFocus, snapshot]);

  const sections: GanttSection[] = useMemo(() => {
    if (!snapshot) return [];
    const lines = focusProduct ? [focusProduct.line] : snapshot.settings.lines;
    const showEmpty = !filters.product && !filters.owner && !filters.status && !filters.quarter && !filters.month;
    const byRel = new Map<string, Release[]>();
    filtered.forEach((r) => {
      const arr = byRel.get(r.productId) ?? [];
      arr.push(r);
      byRel.set(r.productId, arr);
    });
    byRel.forEach((arr) => arr.sort((a, b) => a.startMonth - b.startMonth || a.releaseMonth - b.releaseMonth));

    return lines.map((line) => ({
      line,
      color: lineColor(line, snapshot.settings.lines),
      items: snapshot.products
        .filter((p) => p.line === line && (showEmpty || byRel.has(p.id)))
        .map((p) => ({
          product: p,
          ownerName: snapshot.users.find((u) => u.id === p.ownerId)?.name ?? '—',
          releases: byRel.get(p.id) ?? [],
        })),
    })).filter((s) => s.items.length > 0);
  }, [snapshot, filtered, filters, focusProduct]);

  const activeMonths = useMemo(() => {
    if (filters.month) return new Set([filters.month]);
    if (filters.quarter) return new Set(QUARTERS[filters.quarter - 1].months);
    return null;
  }, [filters.month, filters.quarter]);

  const monthCounts = useMemo(() => {
    const m: Record<number, number> = {};
    for (let i = 1; i <= 12; i++) m[i] = 0;
    filtered.forEach((r) => { m[r.releaseMonth]++; });
    return m;
  }, [filtered]);

  const overloaded = useMemo(
    () => new Set((stats?.overloadedMonths ?? []).map((o) => o.month)),
    [stats]);

  if (!snapshot || !user || !stats) return null;

  const isDirector = user.role === 'director';
  const now = new Date();
  const todayMonth = snapshot.settings.year === now.getFullYear() ? now.getMonth() + 1 : undefined;
  const hasFilters = Object.values(filters).some((v) => v !== '' && v !== 0);
  const canCreate = user.role !== 'director';

  return (
    <div className="anim-rise">
      <OnboardingStrip role={user.role} />
      {/* ── Заголовок страницы ── */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            {focusProduct && (
              <button onClick={() => setProductFocus(null)}
                className="group flex items-center gap-1 rounded-lg border border-edge bg-white px-2.5 py-1.5 text-[12.5px] font-bold text-ink-soft transition-colors hover:border-brand hover:text-brand">
                <Icon name="arrowR" size={13} className="rotate-180" /> Все продукты
              </button>
            )}
            <h1 className="font-display text-[22px] font-bold tracking-tight text-ink">
              {focusProduct ? focusProduct.name : 'Roadmap 2027'}
            </h1>
            <span className="rounded-md bg-petrol px-2 py-1 font-mono text-[11px] font-bold tracking-widest text-[#e8b04b]">FY·27</span>
          </div>
          <p className="mt-1 text-[13px] font-semibold text-mute">
            {focusProduct
              ? `${focusProduct.line} · продуктолог: ${snapshot.users.find((u) => u.id === focusProduct.ownerId)?.name ?? '—'} · релизов: ${filtered.length}`
              : `Единый план релизов компании · отображается ${filtered.length} ${plural(filtered.length, 'релиз', 'релиза', 'релизов')}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!focusProduct && (
            <select
              className="rounded-lg border border-edge bg-white px-3 py-2 text-[13px] font-bold text-ink outline-none transition-all focus:border-brand"
              value=""
              onChange={(e) => { if (e.target.value) setProductFocus(e.target.value); }}
            >
              <option value="">Открыть продукт…</option>
              {snapshot.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <div className="relative" ref={expRef}>
            <Btn variant="soft" icon="download" onClick={() => setExportOpen((v) => !v)}>Экспорт <Icon name="chevronD" size={13} /></Btn>
            {exportOpen && (
              <div className="anim-popin absolute right-0 z-40 mt-1.5 w-60 overflow-hidden rounded-xl border border-edge bg-white shadow-xl">
                {[
                  { icon: 'doc', label: 'Excel — данные', hint: 'продукты, релизы, история', fn: act.exportXlsx },
                  { icon: 'eye', label: 'PDF — визуальный', hint: 'печать / сохранение в PDF', fn: act.exportPdf },
                  { icon: 'layers', label: 'PowerPoint', hint: 'слайды Gantt-таймлайна', fn: act.exportPptx },
                ].map((o) => (
                  <button key={o.label} onClick={() => { setExportOpen(false); o.fn(); }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[#f2f6f5]">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand"><Icon name={o.icon} size={15} /></span>
                    <span>
                      <span className="block text-[13px] font-bold text-ink">{o.label}</span>
                      <span className="block text-[11px] text-mute">{o.hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {canCreate && (
            <Btn variant="primary" icon="plus" onClick={() => openReleaseForm(focusProduct?.id ?? '')}>Добавить релиз</Btn>
          )}
        </div>
      </div>

      {/* ── Дашборд директора ── */}
      {isDirector && !focusProduct && (
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
          <Kpi label="Продуктов" value={stats.products} tone="text-ink" sub={`${stats.productsWithoutReleases.length} без релизов`} />
          <Kpi label="Релизов" value={stats.releases} tone="text-ink" sub={`архив: ${snapshot.archivedCount}`} />
          <Kpi label="Согласовано" value={stats.byStatus.approved} tone="text-ok" sub={STATUS_META.approved.label} dot="dot-approved" />
          <Kpi label="На согласовании" value={stats.byStatus.review} tone="text-[#b06d0a]" sub={STATUS_META.review.label} dot="dot-review" />
          <Kpi label="Отклонено" value={stats.byStatus.rejected} tone="text-bad" sub={STATUS_META.rejected.label} dot="dot-rejected" />
          <div className="rounded-xl border border-edge bg-white px-4 py-3">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-mute">По кварталам</p>
            <div className="mt-1.5 flex items-end gap-2">
              {QUARTERS.map((q) => (
                <button key={q.id} onClick={() => setFilters({ ...filters, quarter: filters.quarter === q.id ? 0 : q.id })}
                  className={`group flex flex-1 flex-col items-center gap-1 rounded-md px-1 pb-0.5 pt-1 transition-colors hover:bg-[#f2f6f5] ${filters.quarter === q.id ? 'bg-brand-soft' : ''}`}>
                  <span className="font-display text-[15px] font-bold leading-none text-ink">{stats.byQuarter[q.id]}</span>
                  <span className="h-1.5 w-full max-w-9 overflow-hidden rounded-full bg-[#e7edeb]">
                    <span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${stats.releases ? (stats.byQuarter[q.id] / stats.releases) * 100 : 0}%` }} />
                  </span>
                  <span className="font-mono text-[9.5px] font-bold text-mute">{q.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Предупреждения ── */}
      {(stats.overloadedMonths.length > 0 || stats.changedAfterApproval > 0 || stats.productsWithoutReleases.length > 0 || stats.stale.length > 0) && !focusProduct && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {stats.overloadedMonths.map((o) => (
            <button key={o.month} onClick={() => setFilters({ ...filters, month: o.month })} title="Показать месяц">
              <WarnChip tone="bad">В {monthName(o.month).toLowerCase()}е — {o.count} {plural(o.count, 'релиз', 'релиза', 'релизов')} (порог {snapshot.settings.overloadThreshold})</WarnChip>
            </button>
          ))}
          {stats.changedAfterApproval > 0 && (
            <button onClick={() => setFilters({ ...filters, status: 'approved' })} title="Показать согласованные">
              <WarnChip>{stats.changedAfterApproval} {plural(stats.changedAfterApproval, 'релиз изменён', 'релиза изменены', 'релизов изменены')} после согласования</WarnChip>
            </button>
          )}
          {stats.productsWithoutReleases.length > 0 && (
            <WarnChip tone="info">
              Без релизов: {stats.productsWithoutReleases.map((p) => p.name).join(', ')}
            </WarnChip>
          )}
          {stats.stale.length > 0 && (
            <WarnChip tone="bad">{stats.stale.length} {plural(stats.stale.length, 'релиз просрочен', 'релиза просрочены', 'релизов просрочены')}: месяц прошёл, статус не обновлён</WarnChip>
          )}
        </div>
      )}

      {/* ── Фильтры ── */}
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-edge bg-white px-3 py-2.5">
        <span className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-mute">
          <Icon name="filter" size={13} /> Фильтры
        </span>
        <FilterSelect value={filters.line} placeholder="Линейка" onChange={(v) => setFilters({ ...filters, line: v, product: '' })}
          options={snapshot.settings.lines.map((l) => ({ v: l, label: l }))} />
        <FilterSelect value={filters.product} placeholder="Продукт" onChange={(v) => setFilters({ ...filters, product: v })}
          options={snapshot.products.filter((p) => !filters.line || p.line === filters.line).map((p) => ({ v: p.id, label: p.name }))} />
        <FilterSelect value={filters.owner} placeholder="Продуктолог" onChange={(v) => setFilters({ ...filters, owner: v })}
          options={snapshot.users.map((u) => ({ v: u.id, label: u.name }))} />
        <FilterSelect value={filters.status} placeholder="Статус" onChange={(v) => setFilters({ ...filters, status: v as typeof filters.status })}
          options={(Object.keys(STATUS_META) as (keyof typeof STATUS_META)[]).map((s) => ({ v: s, label: STATUS_META[s].label }))} />
        <FilterSelect value={filters.quarter ? String(filters.quarter) : ''} placeholder="Квартал" onChange={(v) => setFilters({ ...filters, quarter: v ? Number(v) : 0 })}
          options={QUARTERS.map((q) => ({ v: String(q.id), label: q.label }))} />
        <FilterSelect value={filters.month ? String(filters.month) : ''} placeholder="Месяц" onChange={(v) => setFilters({ ...filters, month: v ? Number(v) : 0 })}
          options={MONTHS_FULL.map((m, i) => ({ v: String(i + 1), label: m }))} />
        {hasFilters && (
          <button onClick={resetFilters} className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-bold text-bad transition-colors hover:bg-[#f9e4df]">
            <Icon name="x" size={12} sw={2.4} /> Сбросить всё
          </button>
        )}
      </div>

      {/* ── Gantt ── */}
      {filtered.length === 0 && sections.length === 0 ? (
        <EmptyState
          icon="gantt"
          title={snapshot.releases.length === 0 ? 'В Roadmap пока нет релизов' : 'Ничего не найдено'}
          text={snapshot.releases.length === 0
            ? 'Создайте первый релиз — он появится на таймлайне как полоса от месяца начала до месяца фактического релиза.'
            : 'Под текущие фильтры не попадает ни один релиз. Попробуйте сбросить фильтры.'}
          action={snapshot.releases.length === 0
            ? <Btn variant="primary" icon="plus" onClick={() => openReleaseForm()}>Добавить релиз</Btn>
            : <Btn variant="soft" icon="x" onClick={resetFilters}>Сбросить фильтры</Btn>}
        />
      ) : (
        <RoadmapGantt
          sections={sections}
          focusMode={!!focusProduct}
          overloaded={overloaded}
          monthCounts={monthCounts}
          activeMonths={activeMonths}
          onReleaseClick={openRelease}
          todayMonth={todayMonth}
        />
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Legend />
        <span className="font-mono text-[11px] text-mute">клик по полосе — карточка релиза</span>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, tone, dot }: { label: string; value: number; sub?: string; tone: string; dot?: string }) {
  return (
    <div className="rounded-xl border border-edge bg-white px-4 py-3 transition-shadow hover:shadow-[0_4px_16px_rgba(11,37,48,0.07)]">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-mute">{label}</p>
      <p className={`mt-1 font-display text-[26px] font-bold leading-none ${tone}`}>
        {dot && <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle ${dot}`} />}
        {value}
      </p>
      {sub && <p className="mt-1 truncate text-[11px] font-semibold text-mute">{sub}</p>}
    </div>
  );
}

function FilterSelect({ value, placeholder, options, onChange }:
  { value: string; placeholder: string; options: { v: string; label: string }[]; onChange: (v: string) => void }) {
  const active = value !== '';
  return (
    <span className={`relative inline-flex items-center rounded-lg border transition-all ${active ? 'border-brand bg-brand-soft' : 'border-edge bg-white hover:border-[#b6c4c0]'}`}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`cursor-pointer appearance-none bg-transparent py-1.5 pl-3 pr-7 text-[12.5px] font-bold outline-none ${active ? 'text-brand' : 'text-ink-soft'}`}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
      </select>
      <Icon name="chevronD" size={12} className={`pointer-events-none absolute right-2 ${active ? 'text-brand' : 'text-mute'}`} />
    </span>
  );
}

// ─── Гид первого входа ─────────────────────────────────────────────────────
function OnboardingStrip({ role }: { role: string }) {
  const [open, setOpen] = useState(() => {
    try { return !localStorage.getItem('rm27.onboarded'); } catch { return false; }
  });
  if (!open) return null;
  const close = () => { try { localStorage.setItem('rm27.onboarded', '1'); } catch { /* noop */ } setOpen(false); };

  const steps =
    role === 'director'
      ? [
          'Каждая полоса — один релиз, ромб на конце — месяц фактического запуска',
          'Клик по полосе открывает карточку: описание, ЦА, эффекты, история',
          'В разделе «Согласование» — очередь релизов, ожидающих вашего решения',
          '«Аналитика» покажет перегруженные месяцы и проблемные места',
        ]
      : [
          'Каждая полоса — один релиз, ромб на конце — месяц фактического запуска',
          '«Добавить релиз» → название, продукт, месяц начала и месяц запуска',
          'В карточке релиза нажмите «На согласование» — он уйдёт директору',
          'Через меню профиля справа можно выйти и войти под другой ролью',
        ];

  return (
    <div className="anim-rise relative mb-4 overflow-hidden rounded-xl bg-petrol shadow-[0_6px_24px_rgba(11,37,48,0.28)]">
      <div className="bg-sidelight pointer-events-none absolute inset-0 opacity-50" />
      <div className="absolute inset-y-0 left-0 w-1 bg-[#e8b04b]" />
      <div className="relative flex flex-col gap-4 p-4 md:flex-row md:items-center md:gap-6 md:py-3.5 md:pl-6 md:pr-4">
        <div className="shrink-0">
          <p className="font-display text-[14px] font-bold text-white">С чего начать</p>
          <p className="mt-0.5 font-mono text-[10.5px] text-[#7e9aa5]">одноразовая подсказка</p>
        </div>
        <div className="grid flex-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((t, i) => (
            <div key={t} className="flex items-start gap-2">
              <span className="mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#e8b04b] font-mono text-[11px] font-bold text-petrol">{i + 1}</span>
              <span className="text-[12px] leading-snug text-[#c3d3d9]">{t}</span>
            </div>
          ))}
        </div>
        <button onClick={close}
          className="shrink-0 self-start rounded-lg border border-white/20 bg-white/10 px-3.5 py-1.5 text-[12px] font-bold text-white transition-colors hover:bg-white/20 md:self-center">
          Понятно
        </button>
      </div>
    </div>
  );
}
