// ─── Доменная модель: Линейка → Продукт → Релиз ───────────────────────────

export type Role = 'pm' | 'lead' | 'director';
export type ReleaseStatus = 'draft' | 'review' | 'approved' | 'rejected';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

export interface Product {
  id: string;
  name: string;
  line: string;
  ownerId: string;
  createdAt: string;
  createdBy: string;
}

export interface Release {
  id: string;
  name: string;
  productId: string;
  description: string;
  comment: string;
  targetAudience: string;
  effects: string;
  startMonth: number;   // 1..12
  releaseMonth: number; // 1..12
  status: ReleaseStatus;
  changedAfterApproval: boolean;
  deleted: boolean;     // soft delete
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  approvedBy: string;
  approvedAt: string;
}

export interface HistoryEntry {
  id: string;
  releaseId: string;
  dateTime: string;
  userId: string;
  action: string;
  field: string;
  oldValue: string;
  newValue: string;
}

export interface Settings {
  year: number;
  overloadThreshold: number;
  lines: string[];
  lineLeads: Record<string, string>; // линейка → userId руководителя
  demo: boolean;
}

export interface Snapshot {
  users: User[];
  products: Product[];
  releases: Release[];       // только неудалённые
  archivedCount: number;
  history: HistoryEntry[];
  settings: Settings;
}

export interface ReleaseInput {
  name: string;
  productId: string;
  description: string;
  comment: string;
  targetAudience: string;
  effects: string;
  startMonth: number;
  releaseMonth: number;
}

export interface ProductInput {
  name: string;
  line: string;
  ownerId: string;
}

// ─── Константы времени ────────────────────────────────────────────────────

export const MONTHS_FULL = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];
export const MONTHS_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
export const QUARTERS = [
  { id: 1, label: 'Q1', months: [1, 2, 3] },
  { id: 2, label: 'Q2', months: [4, 5, 6] },
  { id: 3, label: 'Q3', months: [7, 8, 9] },
  { id: 4, label: 'Q4', months: [10, 11, 12] },
];

export const quarterOf = (m: number) => Math.ceil(m / 3);

export const monthName = (m: number, short = false) => (short ? MONTHS_SHORT[m - 1] : MONTHS_FULL[m - 1]);
export const fmtPeriod = (s: number, r: number) =>
  s === r ? monthName(s) + ' 2027' : `${monthName(s)} → ${monthName(r)} 2027`;

// ─── Статусы ──────────────────────────────────────────────────────────────

export const STATUS_ORDER: ReleaseStatus[] = ['draft', 'review', 'approved', 'rejected'];

export const STATUS_META: Record<ReleaseStatus, { label: string; pill: string; bar: string; marker: string; dot: string; hex: string; hint: string }> = {
  draft:    { label: 'Черновик',        pill: 'pill-draft',    bar: 'bar-draft',    marker: 'mk-draft',    dot: 'dot-draft',    hex: '#7C8B90', hint: 'Релиз готовится, поля можно заполнять постепенно' },
  review:   { label: 'На согласовании', pill: 'pill-review',   bar: 'bar-review',   marker: 'mk-review',   dot: 'dot-review',   hex: '#D9820F', hint: 'Ожидает решения директора' },
  approved: { label: 'Согласован',      pill: 'pill-approved', bar: 'bar-approved', marker: 'mk-approved', dot: 'dot-approved', hex: '#177A55', hint: 'Подтверждён директором' },
  rejected: { label: 'Отклонён',        pill: 'pill-rejected', bar: 'bar-rejected', marker: 'mk-rejected', dot: 'dot-rejected', hex: '#C2452F', hint: 'Верните в черновик, доработайте и отправьте снова' },
};

export const ROLE_META: Record<Role, { label: string; short: string; tone: string }> = {
  pm:       { label: 'Продуктолог',            short: 'ПМ',  tone: 'bg-brand-soft text-brand' },
  lead:     { label: 'Руководитель направления', short: 'РН', tone: 'bg-[#e8e4f2] text-[#5d4a8a]' },
  director: { label: 'Директор',               short: 'ДР',  tone: 'bg-[#f6e7cf] text-[#8a5a08]' },
};

// ─── Поля релиза (для истории изменений) ─────────────────────────────────

export const RELEASE_FIELD_LABELS: Record<string, string> = {
  name: 'Название',
  productId: 'Продукт',
  description: 'Описание',
  comment: 'Комментарий',
  targetAudience: 'ЦА',
  effects: 'Эффекты',
  startMonth: 'Месяц начала',
  releaseMonth: 'Месяц релиза',
};

const MONTH_FIELDS = new Set(['startMonth', 'releaseMonth']);
export const displayValue = (field: string, v: string | number) =>
  v === '' || v === null || v === undefined ? '—' : MONTH_FIELDS.has(field) ? monthName(Number(v)) : String(v);

// ─── Линейки: цветовые метки групп ───────────────────────────────────────

const LINE_PALETTE = ['#0E6E78', '#8A5A08', '#5D4A8A', '#177A55', '#A63D5F', '#3F5E9E', '#7C5210', '#2F6D60'];
export const lineColor = (line: string, lines: string[]) =>
  LINE_PALETTE[Math.max(0, lines.indexOf(line)) % LINE_PALETTE.length] ?? '#0E6E78';

// ─── Утилиты ──────────────────────────────────────────────────────────────

export const fmtDate = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};
export const fmtDateTime = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${fmtDate(iso)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

let seq = 0;
export const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const initials = (name: string) =>
  name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};
