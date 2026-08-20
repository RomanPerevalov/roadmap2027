import { useEffect, useMemo, useState } from 'react';
import type { HistoryEntry, Release } from '../domain';
import { fmtDate, fmtDateTime, fmtPeriod, monthName } from '../domain';
import { api } from '../backend';
import { useStore } from '../store';
import { Avatar, Btn, Icon, StatusPill, WarnChip } from './ui';
import { ArchiveConfirmModal, RejectModal } from './Modals';

const ACTION_ICON: Record<string, string> = {
  'Создание': 'plus',
  'Изменение': 'edit',
  'Изменение после согласования': 'warning',
  'Отправка на согласование': 'send',
  'Согласование': 'check',
  'Отклонение': 'cross',
  'Архивирование': 'archive',
};
const ACTION_TONE: Record<string, string> = {
  'Создание': 'bg-[#e7edeb] text-ink-soft',
  'Изменение': 'bg-brand-soft text-brand',
  'Изменение после согласования': 'bg-[#fbeed6] text-[#8a5a08]',
  'Отправка на согласование': 'bg-[#fbeed6] text-[#8a5a08]',
  'Согласование': 'bg-[#ddefe5] text-[#115c3f]',
  'Отклонение': 'bg-[#f9e4df] text-[#8f2f1d]',
  'Архивирование': 'bg-[#e7edeb] text-mute',
};

export function ReleasePanel() {
  const { panelReleaseId, closePanel, snapshot, user, act, openReleaseForm, setProductFocus, setRoute, openProductForm } = useStore();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const rel = useMemo(() => snapshot?.releases.find((r) => r.id === panelReleaseId) ?? null, [snapshot, panelReleaseId]);

  useEffect(() => { setRejectOpen(false); setArchiveOpen(false); }, [panelReleaseId]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') closePanel(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [closePanel]);

  if (!panelReleaseId || !snapshot || !user) return null;
  if (!rel) {
    return (
      <aside className="panel-shadow fixed inset-y-0 right-0 z-[60] flex w-[500px] max-w-full flex-col bg-white anim-slidein">
        <div className="flex items-center justify-between border-b border-edge-soft px-6 py-4">
          <span className="font-display text-[14px] font-bold">Карточка релиза</span>
          <button onClick={closePanel} className="rounded-md p-1.5 text-mute hover:bg-[#eef2f1] hover:text-ink"><Icon name="x" /></button>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-mute">
          <Icon name="info" size={28} />
          <p className="text-[13.5px] font-semibold">Релиз не найден — возможно, он был исключён из Roadmap.</p>
        </div>
      </aside>
    );
  }

  const product = snapshot.products.find((p) => p.id === rel.productId);
  const owner = snapshot.users.find((u) => u.id === product?.ownerId);
  const author = snapshot.users.find((u) => u.id === rel.createdBy);
  const approver = snapshot.users.find((u) => u.id === rel.approvedBy);
  const history = snapshot.history.filter((h) => h.releaseId === rel.id).slice().reverse();
  const canEdit = product ? api.canEditProduct(user, product) : false;
  const isDirector = user.role === 'director';
  const userName = (id: string) => snapshot.users.find((u) => u.id === id)?.name ?? id;

  const rejectionNote = rel.status === 'rejected'
    ? snapshot.history.filter((h) => h.releaseId === rel.id && h.action === 'Отклонение').slice(-1)[0]
    : null;

  const MetaRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-edge-soft py-2">
      <span className="text-[11.5px] font-bold uppercase tracking-wide text-mute">{label}</span>
      <span className="text-right text-[13px] font-semibold text-ink">{children}</span>
    </div>
  );

  return (
    <>
      <div className="no-print fixed inset-0 z-[55] bg-petrol/25 anim-fadein" onClick={closePanel} />
      <aside className="no-print panel-shadow fixed inset-y-0 right-0 z-[60] flex w-[520px] max-w-full flex-col bg-white anim-slidein">
        {/* шапка */}
        <div className="border-b border-edge-soft bg-[#f7f9f8] px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={rel.status} />
                {rel.changedAfterApproval && <WarnChip>Изменён после согласования</WarnChip>}
              </div>
              <h2 className="mt-2 font-display text-[17px] font-bold leading-snug text-ink">{rel.name}</h2>
              <p className="mt-1 font-mono text-[11px] text-mute">
                {rel.id} · создан {fmtDate(rel.createdAt)} · обновлён {fmtDate(rel.updatedAt)}
              </p>
            </div>
            <button onClick={closePanel} className="rounded-md p-1.5 text-mute transition-colors hover:bg-[#e7edeb] hover:text-ink" aria-label="Закрыть">
              <Icon name="x" />
            </button>
          </div>
        </div>

        {/* тело */}
        <div className="scroll-thin flex-1 overflow-y-auto px-6 py-4">
          {rejectionNote && (
            <div className="mb-4 rounded-lg border border-[#e5b5a9] bg-[#fdf0ec] px-4 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[#8f2f1d]">
                <Icon name="cross" size={13} sw={2.2} /> Комментарий директора при отклонении
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#7c3a2a]">«{rejectionNote.newValue}»</p>
              <p className="mt-1 text-[11.5px] font-semibold text-[#a06a5b]">{userName(rejectionNote.userId)} · {fmtDateTime(rejectionNote.dateTime)}</p>
            </div>
          )}

          <div className="rounded-xl border border-edge-soft px-4 py-1">
            <MetaRow label="Продукт">
              <button className="font-bold text-brand underline-offset-2 hover:underline"
                onClick={() => { setProductFocus(rel.productId); setRoute('roadmap'); closePanel(); }}>
                {product?.name ?? '—'}
              </button>
            </MetaRow>
            <MetaRow label="Линейка">{product?.line ?? '—'}</MetaRow>
            <MetaRow label="Продуктолог">
              <span className="inline-flex items-center gap-2">
                {owner && <Avatar name={owner.name} size={22} />}{owner?.name ?? '—'}
              </span>
            </MetaRow>
            <MetaRow label="Период">
              <span className="font-mono text-[12.5px]">{monthName(rel.startMonth)} → {monthName(rel.releaseMonth)} 2027</span>
            </MetaRow>
            <MetaRow label="Месяц релиза">
              <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px]">
                <span className={`h-2 w-2 rotate-45 rounded-[2px] ${rel.status === 'approved' ? 'bg-ok' : 'bg-ink'}`} />
                {monthName(rel.releaseMonth)} 2027
              </span>
            </MetaRow>
            <MetaRow label="Целевая аудитория">{rel.targetAudience || '—'}</MetaRow>
            <MetaRow label="Автор">{author?.name ?? userName(rel.createdBy)}</MetaRow>
            {rel.approvedBy && (
              <MetaRow label="Согласовал">{approver?.name ?? userName(rel.approvedBy)} · {fmtDate(rel.approvedAt)}</MetaRow>
            )}
          </div>

          <InfoBlock icon="zap" title="Эффекты" text={rel.effects} />
          <InfoBlock icon="doc" title="Описание" text={rel.description} />
          <InfoBlock icon="edit" title="Комментарий" text={rel.comment} muted />

          {/* история */}
          <h3 className="mt-5 mb-2.5 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">
            <Icon name="clock" size={14} /> История изменений
            <span className="rounded-full bg-[#e7edeb] px-2 py-0.5 font-mono text-[10.5px] text-mute">{history.length}</span>
          </h3>
          <div className="space-y-0.5">
            {history.length === 0 && <p className="text-[13px] text-mute">Записей пока нет</p>}
            {history.map((h, i) => <HistoryRow key={h.id} h={h} userName={userName} last={i === history.length - 1} />)}
          </div>
        </div>

        {/* действия */}
        <div className="border-t border-edge bg-[#f7f9f8] px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {isDirector && rel.status === 'review' && (
              <>
                <Btn variant="success" icon="check" onClick={() => void act.approve(rel.id)}>Согласовать</Btn>
                <Btn variant="danger" icon="cross" onClick={() => setRejectOpen(true)}>Отклонить</Btn>
              </>
            )}
            {canEdit && (
              <>
                <Btn variant="soft" icon="edit" onClick={() => openReleaseForm(rel.productId, rel)}>Редактировать</Btn>
                {(rel.status === 'draft' || rel.status === 'rejected') && (
                  <Btn variant="brand" icon="send" onClick={() => void act.submit(rel.id)}>
                    {rel.status === 'rejected' ? 'Повторно на согласование' : 'На согласование'}
                  </Btn>
                )}
                <Btn variant="ghost" icon="archive" className="ml-auto text-mute" onClick={() => setArchiveOpen(true)}>
                  Исключить
                </Btn>
              </>
            )}
            {isDirector && rel.status !== 'review' && !canEdit && (
              <span className="text-[12.5px] font-semibold text-mute">
                {rel.status === 'approved' ? 'Релиз согласован — решения больше не требуются' :
                  rel.status === 'draft' ? 'Черновик продуктолога — ожидает отправки на согласование' :
                  'Отклонён — ожидает доработки продуктологом'}
              </span>
            )}
            {isDirector && product && (
              <Btn variant="ghost" icon="eye" onClick={() => { setProductFocus(product.id); setRoute('roadmap'); closePanel(); }}>
                Roadmap продукта
              </Btn>
            )}
            {canEdit && product && !isDirector && (
              <Btn variant="ghost" icon="box" onClick={() => openProductForm(product)}>Продукт</Btn>
            )}
          </div>
        </div>
      </aside>

      {rejectOpen && (
        <RejectModal
          releaseName={rel.name}
          onClose={() => setRejectOpen(false)}
          onConfirm={(c) => { setRejectOpen(false); void act.reject(rel.id, c); }}
        />
      )}
      {archiveOpen && (
        <ArchiveConfirmModal release={rel} onClose={() => setArchiveOpen(false)}
          onConfirm={() => { setArchiveOpen(false); void act.archive(rel.id); }} />
      )}
    </>
  );
}

function InfoBlock({ icon, title, text, muted }: { icon: string; title: string; text: string; muted?: boolean }) {
  return (
    <div className="mt-4">
      <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-ink-soft">
        <Icon name={icon} size={14} /> {title}
      </h3>
      <p className={`mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed ${text ? 'text-ink' : 'text-[#9aaba9]'} ${muted && text ? 'text-ink-soft' : ''}`}>
        {text || 'Не заполнено'}
      </p>
    </div>
  );
}

function HistoryRow({ h, userName, last }: { h: HistoryEntry; userName: (id: string) => string; last: boolean }) {
  return (
    <div className="relative flex gap-3 pb-3">
      {!last && <span className="absolute left-[13px] top-7 h-full w-px bg-edge-soft" />}
      <span className={`z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${ACTION_TONE[h.action] ?? 'bg-[#e7edeb] text-ink-soft'}`}>
        <Icon name={ACTION_ICON[h.action] ?? 'info'} size={13} sw={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-bold text-ink">
          {h.action}
          {h.field && <span className="font-semibold text-mute"> · {h.field}</span>}
        </p>
        {(h.oldValue || h.newValue) && h.field !== 'Комментарий директора' && (
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px]">
            {h.oldValue && <span className="rounded bg-[#f3e4df] px-1.5 py-0.5 font-mono text-[11.5px] text-[#8f5342] line-through decoration-[#c2452f]/50">{h.oldValue}</span>}
            {h.oldValue && h.newValue && <Icon name="arrowR" size={12} className="text-mute" />}
            {h.newValue && <span className="rounded bg-[#e2efe8] px-1.5 py-0.5 font-mono text-[11.5px] text-[#115c3f]">{h.newValue}</span>}
          </p>
        )}
        {h.field === 'Комментарий директора' && h.newValue && (
          <p className="mt-0.5 text-[12.5px] italic leading-relaxed text-ink-soft">«{h.newValue}»</p>
        )}
        {!h.field && h.newValue && <p className="mt-0.5 text-[12px] text-mute">{h.newValue}</p>}
        <p className="mt-0.5 font-mono text-[10.5px] text-mute">{userName(h.userId)} · {fmtDateTime(h.dateTime)}</p>
      </div>
    </div>
  );
}
