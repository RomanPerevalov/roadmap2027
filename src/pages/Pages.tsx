import { useMemo, useState } from 'react';
import type { Release } from '../domain';
import { MONTHS_FULL, QUARTERS, ROLE_META, STATUS_META, fmtDate, fmtDateTime, fmtPeriod, monthName, plural, lineColor } from '../domain';
import { api, computeStats } from '../backend';
import { useStore } from '../store';
import { Avatar, Btn, EmptyState, Icon, Modal, StatusPill, WarnChip, inputCls } from '../components/ui';
import { RejectModal } from '../components/Modals';

// ─── Продукты ──────────────────────────────────────────────────────────────
export function ProductsPage() {
  const { snapshot, user, openProductForm, openReleaseForm, setProductFocus, setRoute } = useStore();
  const [q, setQ] = useState('');
  const [line, setLine] = useState('');
  const [owner, setOwner] = useState('');

  if (!snapshot || !user) return null;

  const list = snapshot.products.filter((p) =>
    (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.line.toLowerCase().includes(q.toLowerCase())) &&
    (!line || p.line === line) &&
    (!owner || p.ownerId === owner));

  const relCount = (pid: string) => snapshot.releases.filter((r) => r.productId === pid);

  return (
    <div className="anim-rise">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] font-bold tracking-tight text-ink">Продукты</h1>
          <p className="mt-1 text-[13px] font-semibold text-mute">
            {snapshot.products.length} {plural(snapshot.products.length, 'продукт', 'продукта', 'продуктов')} в {snapshot.settings.lines.length} линейках
          </p>
        </div>
        {user.role !== 'director' && (
          <Btn variant="primary" icon="plus" onClick={() => openProductForm()}>Добавить продукт</Btn>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="relative">
          <Icon name="search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input className={`${inputCls} w-64 pl-9`} placeholder="Поиск по названию или линейке" value={q} onChange={(e) => setQ(e.target.value)} />
        </span>
        <select className={`${inputCls} w-44`} value={line} onChange={(e) => setLine(e.target.value)}>
          <option value="">Все линейки</option>
          {snapshot.settings.lines.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <select className={`${inputCls} w-48`} value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">Все продуктологи</option>
          {snapshot.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </div>

      {list.length === 0 ? (
        <EmptyState icon="box" title="Продукты не найдены"
          text={snapshot.products.length === 0 ? 'Создайте первый продукт — сразу после этого можно добавлять релизы.' : 'Попробуйте изменить параметры поиска.'}
          action={user.role !== 'director' && snapshot.products.length === 0 ? <Btn variant="primary" icon="plus" onClick={() => openProductForm()}>Добавить продукт</Btn> : undefined} />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => {
            const rels = relCount(p.id);
            const ownerU = snapshot.users.find((u) => u.id === p.ownerId);
            const canEdit = api.canEditProduct(user, p);
            const lc = lineColor(p.line, snapshot.settings.lines);
            return (
              <div key={p.id} className="anim-rise group flex flex-col rounded-xl border border-edge bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(11,37,48,0.09)]"
                style={{ animationDelay: `${i * 40}ms` }}>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-white" style={{ background: lc }}>{p.line}</span>
                  <span className="font-mono text-[10px] text-[#b3c0bd]">{p.id}</span>
                </div>
                <button className="mt-2 text-left font-display text-[15px] font-bold text-ink underline-offset-4 group-hover:text-brand group-hover:underline"
                  onClick={() => { setProductFocus(p.id); setRoute('roadmap'); }}>
                  {p.name}
                </button>
                <div className="mt-2 flex items-center gap-2 text-[12px] font-semibold text-mute">
                  {ownerU && <Avatar name={ownerU.name} size={20} />}
                  {ownerU?.name ?? '—'} · создан {fmtDate(p.createdAt)}
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  {rels.length === 0 ? (
                    <WarnChip tone="info">Нет релизов в 2027</WarnChip>
                  ) : (
                    <>
                      <span className="rounded-md bg-[#e7edeb] px-2 py-0.5 font-mono text-[11px] font-bold text-ink-soft">{rels.length} rel</span>
                      {(['approved', 'review', 'rejected', 'draft'] as const).map((s) => {
                        const n = rels.filter((r) => r.status === s).length;
                        return n > 0 ? (
                          <span key={s} className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${STATUS_META[s].pill}`}>{n}</span>
                        ) : null;
                      })}
                    </>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-edge-soft pt-3">
                  <Btn size="sm" variant="soft" icon="gantt" onClick={() => { setProductFocus(p.id); setRoute('roadmap'); }}>Roadmap</Btn>
                  {canEdit && <Btn size="sm" variant="brand" icon="plus" onClick={() => openReleaseForm(p.id)}>Релиз</Btn>}
                  {canEdit && (
                    <button className="ml-auto rounded-md p-1.5 text-mute transition-colors hover:bg-[#eef2f1] hover:text-ink" title="Редактировать продукт"
                      onClick={() => openProductForm(p)}>
                      <Icon name="edit" size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Согласование ──────────────────────────────────────────────────────────
export function ApprovalsPage() {
  const { snapshot, user, act, openRelease } = useStore();
  const [rejecting, setRejecting] = useState<Release | null>(null);

  if (!snapshot || !user) return null;
  const isDirector = user.role === 'director';

  const queue = snapshot.releases
    .filter((r) => r.status === 'review')
    .filter((r) => isDirector || r.createdBy === user.id || snapshot.products.find((p) => p.id === r.productId)?.ownerId === user.id)
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  const decisions = snapshot.history
    .filter((h) => h.action === 'Согласование' || h.action === 'Отклонение')
    .slice(-8).reverse();

  return (
    <div className="anim-rise mx-auto max-w-[880px]">
      <div className="mb-4">
        <h1 className="font-display text-[22px] font-bold tracking-tight text-ink">Согласование</h1>
        <p className="mt-1 text-[13px] font-semibold text-mute">
          {isDirector
            ? `${queue.length} ${plural(queue.length, 'релиз ожидает', 'релиза ожидают', 'релизов ожидают')} вашего решения`
            : 'Ваши релизы на согласовании и решения директора по ним'}
        </p>
      </div>

      {queue.length === 0 ? (
        <EmptyState icon="queue" title="Очередь пуста"
          text={isDirector ? 'Все отправленные релизы рассмотрены. Новые появятся здесь автоматически.' : 'У вас нет релизов на согласовании. Отправьте черновик из карточки релиза.'} />
      ) : (
        <div className="space-y-3">
          {queue.map((r, i) => {
            const p = snapshot.products.find((x) => x.id === r.productId);
            const author = snapshot.users.find((u) => u.id === r.createdBy);
            return (
              <div key={r.id} className="anim-rise rounded-xl border border-edge bg-white p-5 transition-shadow hover:shadow-[0_10px_28px_rgba(11,37,48,0.08)]"
                style={{ animationDelay: `${i * 50}ms` }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-wide text-mute">
                      <span className="h-2 w-2 rounded-[3px]" style={{ background: lineColor(p?.line ?? '', snapshot.settings.lines) }} />
                      {p?.name} · {p?.line}
                    </p>
                    <button className="mt-1 text-left font-display text-[16px] font-bold text-ink hover:text-brand" onClick={() => openRelease(r.id)}>
                      {r.name}
                    </button>
                    <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[12px] font-semibold text-ink-soft">
                      <Icon name="calendar" size={13} /> {fmtPeriod(r.startMonth, r.releaseMonth)}
                      <span className="text-mute">· релиз: {monthName(r.releaseMonth)}</span>
                    </p>
                  </div>
                  <StatusPill status={r.status} />
                </div>

                <div className="mt-3 grid gap-x-6 gap-y-1 text-[12.5px] sm:grid-cols-2">
                  <p className="text-mute"><span className="font-bold text-ink-soft">ЦА:</span> {r.targetAudience || '—'}</p>
                  <p className="text-mute"><span className="font-bold text-ink-soft">Эффекты:</span> {r.effects || '—'}</p>
                  <p className="text-mute"><span className="font-bold text-ink-soft">Автор:</span> {author?.name ?? r.createdBy} · отправлен {fmtDate(r.updatedAt)}</p>
                  {r.changedAfterApproval && <WarnChip>Изменён после согласования</WarnChip>}
                </div>

                {isDirector && (
                  <div className="mt-4 flex items-center gap-2 border-t border-edge-soft pt-3.5">
                    <Btn variant="success" icon="check" onClick={() => void act.approve(r.id)}>Согласовать</Btn>
                    <Btn variant="danger" icon="cross" onClick={() => setRejecting(r)}>Отклонить</Btn>
                    <Btn variant="ghost" icon="eye" className="ml-auto" onClick={() => openRelease(r.id)}>Карточка и история</Btn>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isDirector && decisions.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-2.5 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">
            <Icon name="clock" size={14} /> Недавние решения
          </h2>
          <div className="overflow-hidden rounded-xl border border-edge bg-white">
            {decisions.map((h, i) => {
              const r = snapshot.releases.find((x) => x.id === h.releaseId);
              const who = snapshot.users.find((u) => u.id === h.userId);
              return (
                <div key={h.id} className={`flex items-center gap-3 px-4 py-2.5 ${i > 0 ? 'border-t border-edge-soft' : ''} ${r ? 'cursor-pointer hover:bg-[#f6faf8]' : ''}`}
                  onClick={() => r && openRelease(r.id)}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full ${h.action === 'Согласование' ? 'bg-[#ddefe5] text-[#115c3f]' : 'bg-[#f9e4df] text-[#8f2f1d]'}`}>
                    <Icon name={h.action === 'Согласование' ? 'check' : 'cross'} size={13} sw={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-ink">{r?.name ?? 'Релиз исключён из Roadmap'}</p>
                    <p className="font-mono text-[10.5px] text-mute">{who?.name} · {fmtDateTime(h.dateTime)}</p>
                  </div>
                  <StatusPill status={h.action === 'Согласование' ? 'approved' : 'rejected'} size="sm" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {rejecting && (
        <RejectModal releaseName={rejecting.name} onClose={() => setRejecting(null)}
          onConfirm={(c) => { const id = rejecting.id; setRejecting(null); void act.reject(id, c); }} />
      )}
    </div>
  );
}

// ─── Аналитика ─────────────────────────────────────────────────────────────
export function AnalyticsPage() {
  const { snapshot, user, setFilters, setRoute, setProductFocus } = useStore();
  const stats = useMemo(() => (snapshot ? computeStats(snapshot) : null), [snapshot]);
  if (!snapshot || !user || !stats) return null;

  if (user.role !== 'director') {
    return <AccessDenied text="Аналитика Roadmap доступна только директору. Ваш статус релизов виден в разделах «Roadmap» и «Согласование»." />;
  }

  const maxQ = Math.max(1, ...QUARTERS.map((q) => stats.byQuarter[q.id]));
  const maxLine = Math.max(1, ...Object.values(stats.byLine));
  const issues: { tone: 'bad' | 'warn' | 'info'; title: string; text: string }[] = [];
  stats.overloadedMonths.forEach((o) => issues.push({ tone: 'bad', title: `Перегружен ${monthName(o.month)}`, text: `Запланировано ${o.count} ${plural(o.count, 'релиз', 'релиза', 'релизов')} при пороге ${snapshot.settings.overloadThreshold}. Рассмотрите перенос части релизов на соседние месяцы.` }));
  if (stats.changedAfterApproval > 0) issues.push({ tone: 'warn', title: 'Изменения после согласования', text: `${stats.changedAfterApproval} ${plural(stats.changedAfterApproval, 'согласованный релиз изменён', 'согласованных релиза изменены', 'согласованных релизов изменены')} без повторного согласования: ${snapshot.releases.filter((r) => r.changedAfterApproval).map((r) => r.name).join(', ')}.` });
  if (stats.productsWithoutReleases.length > 0) issues.push({ tone: 'info', title: 'Продукты без релизов', text: `У ${stats.productsWithoutReleases.length} ${plural(stats.productsWithoutReleases.length, 'продукта', 'продуктов', 'продуктов')} нет релизов в Roadmap 2027: ${stats.productsWithoutReleases.map((p) => p.name).join(', ')}.` });
  if (stats.stale.length > 0) issues.push({ tone: 'bad', title: 'Просроченные статусы', text: `${stats.stale.map((r) => r.name).join(', ')}: месяц релиза прошёл, но статус не обновлён.` });
  if (stats.byStatus.rejected > 0) issues.push({ tone: 'warn', title: 'Отклонённые релизы', text: `${stats.byStatus.rejected} ${plural(stats.byStatus.rejected, 'релиз отклонён', 'релиза отклонены', 'релизов отклонены')} директором — требуют доработки и повторной отправки.` });

  return (
    <div className="anim-rise">
      <div className="mb-4">
        <h1 className="font-display text-[22px] font-bold tracking-tight text-ink">Аналитика Roadmap 2027</h1>
        <p className="mt-1 text-[13px] font-semibold text-mute">Сводные показатели и проблемные места плана релизов</p>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { l: 'Продуктов', v: stats.products, t: 'text-ink' },
          { l: 'Релизов', v: stats.releases, t: 'text-ink' },
          { l: 'Согласовано', v: stats.byStatus.approved, t: 'text-ok' },
          { l: 'На согласовании', v: stats.byStatus.review, t: 'text-[#b06d0a]' },
          { l: 'Отклонено', v: stats.byStatus.rejected, t: 'text-bad' },
          { l: 'Черновиков', v: stats.byStatus.draft, t: 'text-mute' },
        ].map((k) => (
          <div key={k.l} className="rounded-xl border border-edge bg-white px-4 py-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-mute">{k.l}</p>
            <p className={`mt-1 font-display text-[30px] font-bold leading-none ${k.t}`}>{k.v}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Кварталы */}
        <div className="rounded-xl border border-edge bg-white p-5">
          <h2 className="font-display text-[13.5px] font-bold text-ink">Релизы по кварталам</h2>
          <div className="mt-4 space-y-3.5">
            {QUARTERS.map((q) => (
              <div key={q.id}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-mono text-[12px] font-bold text-ink-soft">{q.label} · {MONTHS_FULL[q.months[0] - 1]}–{MONTHS_FULL[q.months[2] - 1]}</span>
                  <span className="font-display text-[14px] font-bold text-ink">{stats.byQuarter[q.id]}</span>
                </div>
                <button className="block h-3.5 w-full overflow-hidden rounded-full bg-[#e7edeb] transition-transform hover:scale-y-110"
                  onClick={() => { setFilters({ line: '', product: '', owner: '', status: '', quarter: q.id, month: 0 }); setRoute('roadmap'); }}
                  title="Показать на Roadmap">
                  <span className="block h-full rounded-full bg-gradient-to-r from-brand to-[#17957f] transition-all duration-700"
                    style={{ width: `${(stats.byQuarter[q.id] / maxQ) * 100}%` }} />
                </button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] text-mute">Клик по полосе — фильтрует Roadmap по кварталу</p>
        </div>

        {/* Статусы */}
        <div className="rounded-xl border border-edge bg-white p-5">
          <h2 className="font-display text-[13.5px] font-bold text-ink">Структура статусов</h2>
          <div className="mt-4 flex h-5 w-full overflow-hidden rounded-full">
            {(['approved', 'review', 'draft', 'rejected'] as const).map((s) => (
              stats.byStatus[s] > 0 ? (
                <span key={s} className="h-full transition-all duration-700" title={`${STATUS_META[s].label}: ${stats.byStatus[s]}`}
                  style={{ width: `${(stats.byStatus[s] / Math.max(1, stats.releases)) * 100}%`, background: STATUS_META[s].hex }} />
              ) : null
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {(['approved', 'review', 'draft', 'rejected'] as const).map((s) => (
              <div key={s} className="flex items-center gap-2 rounded-lg border border-edge-soft px-3 py-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_META[s].hex }} />
                <span className="text-[12px] font-bold text-ink-soft">{STATUS_META[s].label}</span>
                <span className="ml-auto font-mono text-[13px] font-bold text-ink">{stats.byStatus[s]}</span>
              </div>
            ))}
          </div>
          <h2 className="mt-5 font-display text-[13.5px] font-bold text-ink">Релизы по линейкам</h2>
          <div className="mt-3 space-y-2">
            {snapshot.settings.lines.map((line) => {
              const n = stats.byLine[line] ?? 0;
              return (
                <div key={line} className="flex items-center gap-2.5">
                  <span className="w-36 truncate text-[12px] font-bold text-ink-soft">{line}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#e7edeb]">
                    <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${(n / maxLine) * 100}%`, background: lineColor(line, snapshot.settings.lines) }} />
                  </span>
                  <span className="w-6 text-right font-mono text-[12px] font-bold text-ink">{n}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Проблемные места */}
      <div className="mt-4 rounded-xl border border-edge bg-white p-5">
        <h2 className="flex items-center gap-2 font-display text-[13.5px] font-bold text-ink">
          <Icon name="warning" size={16} className="text-[#b97f10]" /> Проблемные места
        </h2>
        {issues.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-[13.5px] font-semibold text-ok">
            <Icon name="check" size={16} sw={2.2} /> Проблем не обнаружено: перегрузок месяцев, изменений после согласования и «пустых» продуктов нет.
          </p>
        ) : (
          <div className="mt-3 grid gap-2.5 md:grid-cols-2">
            {issues.map((it, i) => (
              <div key={i} className={`rounded-lg border px-4 py-3 ${it.tone === 'bad' ? 'border-[#e5b5a9] bg-[#fdf3f0]' : it.tone === 'warn' ? 'border-[#eccf9d] bg-[#fdf8ec]' : 'border-[#bcd9d7] bg-brand-soft/50'}`}>
                <p className={`flex items-center gap-1.5 text-[12.5px] font-bold ${it.tone === 'bad' ? 'text-[#8f2f1d]' : it.tone === 'warn' ? 'text-[#8a5a08]' : 'text-brand'}`}>
                  <Icon name="warning" size={13} sw={2.2} /> {it.title}
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{it.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Без релизов — быстрые действия */}
      {stats.productsWithoutReleases.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {stats.productsWithoutReleases.map((p) => (
            <button key={p.id} onClick={() => { setProductFocus(p.id); setRoute('roadmap'); }}
              className="rounded-lg border border-dashed border-[#b6c4c0] bg-white px-3 py-2 text-[12.5px] font-bold text-ink-soft transition-colors hover:border-brand hover:text-brand">
              {p.name} → открыть
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Настройки ─────────────────────────────────────────────────────────────
export function SettingsPage() {
  const { snapshot, user, act, toast } = useStore();
  const [threshold, setThreshold] = useState<number | null>(null);
  const [newLine, setNewLine] = useState('');
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null);

  if (!snapshot || !user) return null;
  if (user.role !== 'director') return <AccessDenied text="Настройки системы доступны только директору." />;

  const s = snapshot.settings;
  const leads = snapshot.users.filter((u) => u.role === 'lead');
  const thr = threshold ?? s.overloadThreshold;

  return (
    <div className="anim-rise mx-auto max-w-[860px]">
      <div className="mb-4">
        <h1 className="font-display text-[22px] font-bold tracking-tight text-ink">Настройки</h1>
        <p className="mt-1 text-[13px] font-semibold text-mute">Системные параметры Roadmap и справочники</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-edge bg-white p-5">
          <h2 className="font-display text-[13.5px] font-bold text-ink">Параметры Roadmap</h2>
          <div className="mt-4 space-y-4">
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-wide text-mute">Год Roadmap</p>
              <p className="mt-1 inline-flex items-center gap-2 rounded-lg bg-[#eef3f1] px-3 py-1.5 font-display text-[15px] font-bold text-ink">
                2027 <span className="font-sans text-[11px] font-semibold text-mute">фиксированный период</span>
              </p>
            </div>
            <div>
              <p className="text-[11.5px] font-bold uppercase tracking-wide text-mute">Порог перегрузки месяца</p>
              <p className="mt-0.5 text-[12px] text-mute">Сколько релизов в одном месяце считается перегрузкой</p>
              <div className="mt-2 flex items-center gap-2">
                <input type="number" min={2} max={20} className={`${inputCls} w-24`} value={thr}
                  onChange={(e) => setThreshold(Number(e.target.value))} />
                <Btn variant="primary" size="sm" icon="check" disabled={thr === s.overloadThreshold}
                  onClick={() => { void act.saveSettings({ ...s, overloadThreshold: thr }); setThreshold(null); }}>
                  Сохранить
                </Btn>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-edge bg-white p-5">
          <h2 className="font-display text-[13.5px] font-bold text-ink">Линейки продуктов</h2>
          <div className="mt-3 space-y-1.5">
            {s.lines.map((l) => {
              const used = snapshot.products.filter((p) => p.line === l).length;
              return (
                <div key={l} className="flex items-center gap-2 rounded-lg border border-edge-soft px-3 py-2">
                  <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: lineColor(l, s.lines) }} />
                  <span className="text-[13px] font-bold text-ink">{l}</span>
                  <span className="font-mono text-[11px] text-mute">{used} пр.</span>
                  <select
                    className="ml-auto rounded-md border border-edge bg-white px-2 py-1 text-[11.5px] font-bold text-ink-soft outline-none focus:border-brand"
                    value={s.lineLeads[l] ?? ''}
                    onChange={(e) => void act.assignLineLead(l, e.target.value)}
                    title="Руководитель направления">
                    <option value="">Руководитель…</option>
                    {leads.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                  <button
                    className={`rounded-md p-1 transition-colors ${used > 0 ? 'cursor-not-allowed text-[#c9d4d1]' : 'text-mute hover:bg-[#f9e4df] hover:text-bad'}`}
                    title={used > 0 ? 'В линейке есть продукты' : 'Удалить линейку'}
                    onClick={() => { if (used === 0) void act.removeLine(l); else toast('Нельзя удалить линейку, в которой есть продукты', 'warn'); }}>
                    <Icon name="x" size={14} />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-2">
            <input className={inputCls} placeholder="Новая линейка…" value={newLine} onChange={(e) => setNewLine(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && newLine.trim()) { void act.addLine(newLine); setNewLine(''); } }} />
            <Btn variant="soft" icon="plus" onClick={() => { if (newLine.trim()) { void act.addLine(newLine); setNewLine(''); } }}>Добавить</Btn>
          </div>
        </section>

        <section className="rounded-xl border border-edge bg-white p-5">
          <h2 className="font-display text-[13.5px] font-bold text-ink">Демо-данные</h2>
          <p className="mt-2 text-[12.5px] leading-relaxed text-mute">
            При первом запуске система автоматически создала листы Users, Products, Releases, ReleaseHistory и Settings
            с демонстрационными данными. Их можно восстановить или полностью удалить.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Btn variant="soft" icon="refresh" onClick={() => setConfirm('reset')}>Восстановить демо-данные</Btn>
            <Btn variant="warn" icon="archive" onClick={() => setConfirm('clear')}>Удалить демо-данные</Btn>
          </div>
        </section>

        <section className="rounded-xl border border-edge bg-white p-5">
          <h2 className="font-display text-[13.5px] font-bold text-ink">Хранилище и интеграция</h2>
          <div className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-ink-soft">
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-ok" /> Активный адаптер: <b>LocalStorage</b> (демо-режим)</p>
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#d9820f]" /> Продуктивный адаптер: <b>Google Apps Script</b></p>
            <p className="text-mute">
              Код backend для Google Sheets лежит в <span className="rounded bg-[#eef3f1] px-1.5 py-0.5 font-mono text-[11.5px]">google-apps-script/Code.gs</span>:
              доступ к листам, авторизация по корпоративному email и все проверки прав — на стороне Apps Script.
              Данные всегда загружаются одним пакетным снапшотом — без запроса на каждый элемент Roadmap.
            </p>
          </div>
        </section>
      </div>

      {confirm && (
        <Modal
          title={confirm === 'reset' ? 'Восстановить демо-данные?' : 'Удалить демо-данные?'}
          onClose={() => setConfirm(null)}
          width={460}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setConfirm(null)}>Отмена</Btn>
              <Btn variant={confirm === 'clear' ? 'danger' : 'primary'} icon={confirm === 'reset' ? 'refresh' : 'archive'}
                onClick={() => { const c = confirm; setConfirm(null); void (c === 'reset' ? act.resetDemo() : act.clearDemo()); }}>
                {confirm === 'reset' ? 'Восстановить' : 'Удалить'}
              </Btn>
            </>
          }
        >
          <p className="text-[13.5px] leading-relaxed text-ink-soft">
            {confirm === 'reset'
              ? 'Все текущие продукты, релизы и история будут заменены исходным демонстрационным набором. Пользователи и настройки сохранятся из демо-набора.'
              : 'Продукты, релизы и история изменений будут удалены. Пользователи, линейки и настройки останутся — вы начнёте с чистого Roadmap.'}
          </p>
        </Modal>
      )}
    </div>
  );
}

// ─── Доступ запрещён ───────────────────────────────────────────────────────
function AccessDenied({ text }: { text: string }) {
  return (
    <EmptyState icon="lock" title="Недостаточно прав" text={text} />
  );
}

// ─── Логин ─────────────────────────────────────────────────────────────────
export function LoginPage() {
  const { snapshot, act } = useStore();
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr('');
    if (!email.trim()) { setErr('Введите корпоративный email'); return; }
    setBusy(true);
    try {
      await act.login(email);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Не удалось войти');
    } finally {
      setBusy(false);
    }
  };

  const demo = snapshot?.users.filter((u) => u.active) ?? [];

  return (
    <div className="no-print flex min-h-screen bg-petrol">
      {/* брендовая панель */}
      <div className="relative hidden flex-1 flex-col justify-between overflow-hidden p-10 lg:flex">
        <div className="bg-sidelight pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e8b04b] font-display text-[15px] font-bold text-petrol">27</span>
            <span className="font-display text-[17px] font-bold tracking-wide text-white">ROADMAP <span className="text-[#e8b04b]">2027</span></span>
          </div>
        </div>
        <div className="relative max-w-lg">
          <h1 className="font-display text-[38px] font-bold leading-[1.12] text-white">
            Единый план <span className="text-[#e8b04b]">релизов</span> B2B-телекома
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#9db4bc]">
            Линейка → Продукт → Релиз. Один таймлайн на всю компанию: кварталы, месяцы,
            точки фактических запусков и прозрачное согласование с директором.
          </p>
          {/* мини-таймлайн */}
          <div className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <div className="flex gap-1">
              {QUARTERS.map((q) => <span key={q.id} className="flex-1 rounded bg-white/10 py-1 text-center font-mono text-[10px] font-bold text-[#9db4bc]">{q.label}</span>)}
            </div>
            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-2"><span className="w-20 truncate text-[10.5px] font-bold text-[#9db4bc]">ВАТС</span><span className="anim-bar h-3 rounded bg-[#177a55]" style={{ width: '46%' }} /></div>
              <div className="flex items-center gap-2"><span className="w-20 truncate text-[10.5px] font-bold text-[#9db4bc]">Интернет</span><span className="anim-bar h-3 rounded bg-[#d9820f]" style={{ width: '62%', marginLeft: '12%', animationDelay: '0.15s' }} /></div>
              <div className="flex items-center gap-2"><span className="w-20 truncate text-[10.5px] font-bold text-[#9db4bc]">Wi-Fi</span><span className="anim-bar h-3 rounded bg-white/40" style={{ width: '34%', marginLeft: '50%', animationDelay: '0.3s' }} /></div>
            </div>
          </div>
          <div className="mt-6">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#5f7d87]">Попробуйте за 2 минуты</p>
            <div className="mt-3 space-y-2.5">
              {[
                'Войдите как продуктолог — создайте релиз: начало Январь, запуск Апрель',
                'В карточке релиза нажмите «На согласование»',
                'Войдите как директор — релиз уже ждёт решения в разделе «Согласование»',
              ].map((t, i) => (
                <div key={t} className="flex items-start gap-2.5">
                  <span className="mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#e8b04b] font-mono text-[11px] font-bold text-petrol">{i + 1}</span>
                  <span className="text-[12.5px] leading-snug text-[#c3d3d9]">{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="relative font-mono text-[11px] text-[#5f7d87]">Линейка → Продукт → Релиз · минимальная единица — месяц</p>
      </div>

      {/* форма входа */}
      <div className="flex w-full flex-col items-center justify-center bg-paper bg-blueprint p-6 lg:w-[520px]">
        <div className="anim-rise w-full max-w-[400px]">
          <div className="mb-6 lg:hidden">
            <span className="font-display text-[19px] font-bold text-ink">ROADMAP <span className="text-brand">2027</span></span>
          </div>
          <h2 className="font-display text-[21px] font-bold text-ink">Вход в систему</h2>
          <p className="mt-1 text-[13px] font-semibold text-mute">Идентификация — по корпоративному email. Роль определяется таблицей Users.</p>

          <form className="mt-6" onSubmit={(e) => void submit(e)}>
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-bold uppercase tracking-wide text-ink-soft">Корпоративный email</span>
              <input
                className={`${inputCls} py-2.5`} placeholder="ivanov@telecom-b2b.ru" autoFocus
                value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }} />
            </label>
            {err && (
              <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-[#e5b5a9] bg-[#fdf0ec] px-3 py-2 text-[12.5px] font-semibold text-[#8f2f1d] anim-popin">
                <Icon name="warning" size={14} sw={2.2} /> {err}
              </p>
            )}
            <Btn variant="primary" className="mt-4 w-full py-2.5" disabled={busy} type="submit">
              {busy ? 'Проверяем…' : 'Войти'}
            </Btn>
          </form>

          <div className="mt-7">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-mute">Демо-доступы · клик подставит email</p>
            <div className="space-y-1.5">
              {demo.map((u) => (
                <button key={u.id} onClick={() => { setEmail(u.email); setErr(''); }}
                  className="group flex w-full items-center gap-3 rounded-xl border border-edge bg-white px-3.5 py-2.5 text-left transition-all hover:-translate-y-px hover:border-brand hover:shadow-[0_6px_18px_rgba(11,37,48,0.08)]">
                  <Avatar name={u.name} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold text-ink">{u.name}</span>
                    <span className="block truncate font-mono text-[11px] text-mute">{u.email}</span>
                  </span>
                  <span className={`rounded-md px-2 py-1 text-[10.5px] font-bold ${ROLE_META[u.role].tone}`}>{ROLE_META[u.role].label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
