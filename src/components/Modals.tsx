import { useMemo, useState } from 'react';
import type { Release, ReleaseInput, ProductInput } from '../domain';
import { MONTHS_FULL, fmtPeriod } from '../domain';
import { api, DuplicateError } from '../backend';
import { useStore } from '../store';
import { Btn, Field, Icon, Modal, StatusPill, inputCls } from './ui';

const monthOptions = MONTHS_FULL.map((m, i) => ({ v: i + 1, label: m }));

// ─── Форма релиза ──────────────────────────────────────────────────────────
export function ReleaseFormModal() {
  const { releaseForm, closeReleaseForm, snapshot, user, act, openRelease } = useStore();
  const editing = releaseForm.editing;

  const [values, setValues] = useState<ReleaseInput>(() => initValues(editing, releaseForm.presetProductId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dupCandidates, setDupCandidates] = useState<Release[] | null>(null);
  const [saving, setSaving] = useState(false);

  const editableProducts = useMemo(() => {
    if (!snapshot || !user) return [];
    return snapshot.products.filter((p) => api.canEditProduct(user, p));
  }, [snapshot, user]);

  const set = (patch: Partial<ReleaseInput>) => setValues((v) => ({ ...v, ...patch }));

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!values.name.trim()) e.name = 'Название обязательно';
    if (!values.productId) e.productId = 'Выберите продукт';
    if (values.releaseMonth < values.startMonth)
      e.releaseMonth = `Не может быть раньше месяца начала (${MONTHS_FULL[values.startMonth - 1]})`;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const doSave = async (force: boolean) => {
    if (!validate()) return;
    setSaving(true);
    try {
      const rel = await act.saveRelease({ id: editing?.id, values }, force);
      setSaving(false);
      closeReleaseForm();
      if (rel) openRelease(rel.id);
    } catch (err) {
      setSaving(false);
      if (err instanceof DuplicateError) setDupCandidates(err.candidates);
    }
  };

  return (
    <>
      <Modal
        title={editing ? 'Редактирование релиза' : 'Новый релиз'}
        subtitle={editing ? `${editing.name} · статус сохранится` : 'Релиз создаётся в статусе «Черновик» — отправить на согласование можно позже'}
        onClose={closeReleaseForm}
        width={640}
        footer={
          <>
            <Btn variant="ghost" onClick={closeReleaseForm}>Отмена</Btn>
            <Btn variant="primary" icon="check" onClick={() => doSave(false)} disabled={saving}>
              {saving ? 'Сохраняем…' : editing ? 'Сохранить изменения' : 'Создать релиз'}
            </Btn>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Продукт" required error={errors.productId}>
              <select className={inputCls} value={values.productId} onChange={(e) => set({ productId: e.target.value })}>
                <option value="">— выберите продукт —</option>
                {editableProducts.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {p.line}</option>
                ))}
              </select>
              {editableProducts.length === 0 && (
                <span className="mt-1 block text-[12px] font-semibold text-[#8a5a08]">
                  У вас пока нет доступных продуктов — создайте продукт кнопкой «Добавить продукт».
                </span>
              )}
            </Field>
          </div>

          <div className="sm:col-span-2">
            <Field label="Название релиза" required error={errors.name}>
              <input className={inputCls} value={values.name} placeholder="Например: Интеграция с CRM"
                onChange={(e) => set({ name: e.target.value })} autoFocus />
            </Field>
          </div>

          <Field label="Месяц начала" required hint="старт подготовки">
            <select className={inputCls} value={values.startMonth} onChange={(e) => set({ startMonth: Number(e.target.value) })}>
              {monthOptions.map((o) => <option key={o.v} value={o.v}>{o.label} 2027</option>)}
            </select>
          </Field>
          <Field label="Месяц релиза" required error={errors.releaseMonth} hint="фактический выпуск">
            <select className={inputCls} value={values.releaseMonth} onChange={(e) => set({ releaseMonth: Number(e.target.value) })}>
              {monthOptions.map((o) => <option key={o.v} value={o.v}>{o.label} 2027</option>)}
            </select>
          </Field>

          <div className="rounded-lg border border-edge-soft bg-[#f7f9f8] px-3 py-2 text-[12px] font-semibold text-ink-soft sm:col-span-2">
            <Icon name="gantt" size={13} className="mr-1.5 inline text-brand" />
            На Roadmap релиз отобразится одной полосой: {fmtPeriod(values.startMonth, values.releaseMonth)}.
            Исследования, разработка и тестирование подразумеваются внутри периода.
          </div>

          <Field label="Целевая аудитория" hint="свободный текст">
            <input className={inputCls} value={values.targetAudience} placeholder="Средний и крупный бизнес"
              onChange={(e) => set({ targetAudience: e.target.value })} />
          </Field>
          <Field label="Эффекты" hint="свободный текст">
            <input className={inputCls} value={values.effects} placeholder="Рост выручки, конверсия подключения…"
              onChange={(e) => set({ effects: e.target.value })} />
          </Field>

          <div className="sm:col-span-2">
            <Field label="Описание">
              <textarea className={`${inputCls} min-h-[84px] resize-y`} value={values.description}
                placeholder="Что входит в релиз и какую проблему он решает" onChange={(e) => set({ description: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Комментарий" hint="внутренний, не виден в экспорте директору">
              <textarea className={`${inputCls} min-h-[56px] resize-y`} value={values.comment}
                placeholder="Зависимости, риски, договорённости" onChange={(e) => set({ comment: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      {/* подтверждение дубликата */}
      {dupCandidates && (
        <Modal
          title="Возможный дубликат релиза"
          subtitle="Система нашла похожие релизы у этого продукта"
          onClose={() => setDupCandidates(null)}
          width={520}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setDupCandidates(null)}>Вернуться к редактированию</Btn>
              <Btn variant="warn" icon="warning" onClick={() => { setDupCandidates(null); void doSave(true); }}>
                Создать всё равно
              </Btn>
            </>
          }
        >
          <div className="space-y-2">
            {dupCandidates.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-3 rounded-lg border border-edge bg-[#f7f9f8] px-3 py-2.5">
                <div>
                  <p className="text-[13px] font-bold text-ink">{d.name}</p>
                  <p className="font-mono text-[11.5px] text-mute">{fmtPeriod(d.startMonth, d.releaseMonth)}</p>
                </div>
                <StatusPill status={d.status} size="sm" />
              </div>
            ))}
            <p className="text-[12.5px] leading-relaxed text-mute">
              Создание не блокируется: если это действительно отдельный релиз — подтвердите создание.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}

const initValues = (editing: Release | null, presetProductId: string): ReleaseInput =>
  editing
    ? {
        name: editing.name, productId: editing.productId, description: editing.description,
        comment: editing.comment, targetAudience: editing.targetAudience, effects: editing.effects,
        startMonth: editing.startMonth, releaseMonth: editing.releaseMonth,
      }
    : {
        name: '', productId: presetProductId, description: '', comment: '',
        targetAudience: '', effects: '', startMonth: 1, releaseMonth: 1,
      };

// ─── Форма продукта ────────────────────────────────────────────────────────
export function ProductFormModal() {
  const { productForm, closeProductForm, snapshot, user, act, setProductFocus, setRoute } = useStore();
  const editing = productForm.editing;
  const [values, setValues] = useState<ProductInput>(() =>
    editing
      ? { name: editing.name, line: editing.line, ownerId: editing.ownerId }
      : { name: '', line: snapshot?.settings.lines[0] ?? '', ownerId: user?.id ?? '' });

  const pms = snapshot?.users.filter((u) => u.role === 'pm' || u.role === 'lead') ?? [];
  const lines = snapshot?.settings.lines ?? [];

  const save = async () => {
    if (!values.name.trim()) return;
    const p = await act.saveProduct({ id: editing?.id, values });
    closeProductForm();
    if (p && !editing) { setProductFocus(p.id); setRoute('roadmap'); }
  };

  return (
    <Modal
      title={editing ? 'Редактирование продукта' : 'Новый продукт'}
      subtitle={editing ? undefined : 'Продукт сразу появится в системе — согласование создания не требуется'}
      onClose={closeProductForm}
      width={480}
      footer={
        <>
          <Btn variant="ghost" onClick={closeProductForm}>Отмена</Btn>
          <Btn variant="primary" icon="check" onClick={() => void save()} disabled={!values.name.trim()}>
            {editing ? 'Сохранить' : 'Создать продукт'}
          </Btn>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Название продукта" required>
          <input className={inputCls} value={values.name} placeholder="Например: ВАТС" autoFocus
            onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} />
        </Field>
        <Field label="Линейка" required>
          <select className={inputCls} value={values.line} onChange={(e) => setValues((v) => ({ ...v, line: e.target.value }))}>
            {lines.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Продуктолог" required hint="отвечает за продукт">
          <select className={inputCls} value={values.ownerId} onChange={(e) => setValues((v) => ({ ...v, ownerId: e.target.value }))}>
            {pms.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.role === 'lead' ? 'руководитель направления' : 'продуктолог'}</option>)}
          </select>
        </Field>
      </div>
    </Modal>
  );
}

// ─── Отклонение директором ─────────────────────────────────────────────────
export function RejectModal({ releaseName, onClose, onConfirm }: { releaseName: string; onClose: () => void; onConfirm: (comment: string) => void }) {
  const [comment, setComment] = useState('');
  return (
    <Modal
      title="Отклонить релиз"
      subtitle={releaseName}
      onClose={onClose}
      width={500}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>Отмена</Btn>
          <Btn variant="danger" icon="cross" onClick={() => onConfirm(comment)} disabled={!comment.trim()}>
            Отклонить релиз
          </Btn>
        </>
      }
    >
      <Field label="Комментарий директора" required hint="обязателен при отклонении">
        <textarea
          className={`${inputCls} min-h-[110px] resize-y`} autoFocus
          placeholder="Например: Необходимо перенести релиз на Q3 и уточнить ожидаемый бизнес-эффект."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </Field>
      <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-relaxed text-mute">
        <Icon name="info" size={14} className="mt-px shrink-0 text-brand" />
        Релиз получит статус «Отклонён». Продуктолог увидит комментарий, вернёт релиз в черновик и сможет отправить его повторно.
      </p>
    </Modal>
  );
}

// ─── Архивирование (soft delete) ───────────────────────────────────────────
export function ArchiveConfirmModal({ release, onClose, onConfirm }: { release: Release; onClose: () => void; onConfirm: () => void }) {
  const approved = release.status === 'approved';
  return (
    <Modal
      title="Исключить релиз из Roadmap?"
      subtitle={release.name}
      onClose={onClose}
      width={460}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>Отмена</Btn>
          <Btn variant={approved ? 'danger' : 'primary'} icon="archive" onClick={onConfirm}>
            {approved ? 'Да, исключить согласованный релиз' : 'Исключить релиз'}
          </Btn>
        </>
      }
    >
      <p className="text-[13.5px] leading-relaxed text-ink-soft">
        Релиз будет скрыт с Roadmap (soft delete). Полная история изменений сохранится в системе.
      </p>
      {approved && (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-[#e5b5a9] bg-[#fdf0ec] px-3 py-2.5 text-[12.5px] font-semibold text-[#8f2f1d]">
          <Icon name="warning" size={15} sw={2.2} className="mt-px shrink-0" />
          Релиз уже согласован директором. Исключение согласованного релиза — необратимая для Roadmap операция, убедитесь в необходимости.
        </p>
      )}
    </Modal>
  );
}
