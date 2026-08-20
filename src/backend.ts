// ───────────────────────────────────────────────────────────────────────────
// API-слой (backend). Вся бизнес-логика, авторизация и проверка прав
// выполняются здесь — UI лишь скрывает недоступные действия.
// Слой данных (StorageAdapter) изолирован: сейчас LocalStorageAdapter,
// в production — GoogleAppsScriptAdapter (см. google-apps-script/Code.gs).
// ───────────────────────────────────────────────────────────────────────────

import type {
  User, Product, Release, HistoryEntry, Settings, Snapshot, ReleaseInput, ProductInput, ReleaseStatus,
} from './domain';
import {
  monthName, uid, STATUS_META, RELEASE_FIELD_LABELS, displayValue, quarterOf,
} from './domain';
import { seedState, type DBShape } from './seed';

const DB_KEY = 'rm27.db.v1';
const SESSION_KEY = 'rm27.session.v1';

export class ApiError extends Error {}
export class DuplicateError extends ApiError {
  candidates: Release[];
  constructor(candidates: Release[]) {
    super('Найдены потенциальные дубликаты релиза');
    this.candidates = candidates;
  }
}

// ─── Data access layer ─────────────────────────────────────────────────────
interface StorageAdapter { load(): DBShape | null; save(db: DBShape): void; }

const LocalStorageAdapter: StorageAdapter = {
  load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      return raw ? (JSON.parse(raw) as DBShape) : null;
    } catch { return null; }
  },
  save(db) {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* quota */ }
  },
};

let db: DBShape = LocalStorageAdapter.load() ?? seedState();
if (!LocalStorageAdapter.load()) LocalStorageAdapter.save(db);

const persist = () => LocalStorageAdapter.save(db);
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

// ─── Сессия и авторизация ──────────────────────────────────────────────────
// Роль всегда читается из таблицы Users — клиент не может её подменить.

const sessionUser = (): User => {
  const id = localStorage.getItem(SESSION_KEY);
  const u = db.users.find((x) => x.id === id);
  if (!u || !u.active) throw new ApiError('Сессия недействительна. Войдите заново.');
  return u;
};

export const api = {
  login(email: string): User {
    const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u) throw new ApiError('Пользователь с таким корпоративным email не найден в системе');
    if (!u.active) throw new ApiError('Учётная запись деактивирована. Обратитесь к администратору.');
    localStorage.setItem(SESSION_KEY, u.id);
    return clone(u);
  },

  logout() { localStorage.removeItem(SESSION_KEY); },

  currentUser(): User | null {
    try { return clone(sessionUser()); } catch { return null; }
  },

  snapshot(): Snapshot {
    return {
      users: clone(db.users.filter((u) => u.active)),
      products: clone(db.products),
      releases: clone(db.releases.filter((r) => !r.deleted)),
      archivedCount: db.releases.filter((r) => r.deleted).length,
      history: clone(db.history),
      settings: clone(db.settings),
    };
  },

  // ─── Права ─────────────────────────────────────────────────────────────
  canEditProduct(user: User, product: Product): boolean {
    if (user.role === 'director') return true;
    if (product.ownerId === user.id) return true;
    if (user.role === 'lead' && db.settings.lineLeads[product.line] === user.id) return true;
    return false;
  },

  // ─── Продукты ──────────────────────────────────────────────────────────
  createProduct(input: ProductInput): Snapshot {
    const u = sessionUser();
    if (u.role === 'director') throw new ApiError('Директор не создаёт продукты — это зона продуктологов');
    if (!input.name.trim()) throw new ApiError('Укажите название продукта');
    if (!input.line.trim()) throw new ApiError('Укажите линейку');
    const owner = db.users.find((x) => x.id === input.ownerId && x.active);
    if (!owner) throw new ApiError('Выберите продуктолога');
    if (!db.settings.lines.includes(input.line)) throw new ApiError('Такой линейки нет в справочнике');
    db.products.push({
      id: uid('prd'), name: input.name.trim(), line: input.line, ownerId: owner.id,
      createdAt: new Date().toISOString(), createdBy: u.id,
    });
    persist();
    return this.snapshot();
  },

  updateProduct(id: string, patch: Partial<ProductInput>): Snapshot {
    const u = sessionUser();
    const p = db.products.find((x) => x.id === id);
    if (!p) throw new ApiError('Продукт не найден');
    if (!this.canEditProduct(u, p)) throw new ApiError('Недостаточно прав для редактирования этого продукта');
    if (patch.name !== undefined) {
      if (!patch.name.trim()) throw new ApiError('Название продукта не может быть пустым');
      p.name = patch.name.trim();
    }
    if (patch.line !== undefined) {
      if (!db.settings.lines.includes(patch.line)) throw new ApiError('Такой линейки нет в справочнике');
      p.line = patch.line;
    }
    if (patch.ownerId !== undefined) {
      const owner = db.users.find((x) => x.id === patch.ownerId && x.active);
      if (!owner) throw new ApiError('Выберите продуктолога');
      p.ownerId = owner.id;
    }
    persist();
    return this.snapshot();
  },

  // ─── Релизы ────────────────────────────────────────────────────────────
  createRelease(input: ReleaseInput, force = false): Snapshot {
    const u = sessionUser();
    const p = db.products.find((x) => x.id === input.productId);
    if (!p) throw new ApiError('Выберите продукт для релиза');
    if (!this.canEditProduct(u, p)) throw new ApiError('Вы можете создавать релизы только своих продуктов');
    validateReleaseInput(input);
    if (!force) {
      const dups = findDuplicates(input, db.releases.filter((r) => !r.deleted));
      if (dups.length) throw new DuplicateError(clone(dups));
    }
    const now = new Date().toISOString();
    const rel: Release = {
      id: uid('rel'), name: input.name.trim(), productId: p.id,
      description: input.description.trim(), comment: input.comment.trim(),
      targetAudience: input.targetAudience.trim(), effects: input.effects.trim(),
      startMonth: input.startMonth, releaseMonth: input.releaseMonth,
      status: 'draft', changedAfterApproval: false, deleted: false,
      createdAt: now, createdBy: u.id, updatedAt: now, updatedBy: u.id,
      approvedBy: '', approvedAt: '',
    };
    db.releases.push(rel);
    pushHistory(rel.id, u.id, 'Создание', '', '', 'Релиз создан в статусе «Черновик»');
    persist();
    return this.snapshot();
  },

  updateRelease(id: string, patch: Partial<ReleaseInput>): Snapshot {
    const u = sessionUser();
    const r = db.releases.find((x) => x.id === id && !x.deleted);
    if (!r) throw new ApiError('Релиз не найден');
    const p = db.products.find((x) => x.id === r.productId);
    if (!p || !this.canEditProduct(u, p)) throw new ApiError('Недостаточно прав для редактирования этого релиза');

    const next = { ...r, ...patch } as Release;
    validateReleaseInput(next);
    if (patch.productId && patch.productId !== r.productId) {
      const np = db.products.find((x) => x.id === patch.productId);
      if (!np) throw new ApiError('Продукт не найден');
      if (!this.canEditProduct(u, np)) throw new ApiError('Недостаточно прав для переноса в этот продукт');
    }

    const wasApproved = r.status === 'approved';
    const contentKeys = Object.keys(patch) as (keyof ReleaseInput)[];
    const changedContent = contentKeys.some((k) => String(r[k]) !== String(patch[k]));

    contentKeys.forEach((key) => {
      const oldV = r[key], newV = patch[key];
      if (String(oldV) === String(newV)) return;
      (r as unknown as Record<string, unknown>)[key] = newV;
      pushHistory(
        r.id, u.id,
        wasApproved ? 'Изменение после согласования' : 'Изменение',
        RELEASE_FIELD_LABELS[key] ?? key,
        displayValue(key, oldV as string | number),
        displayValue(key, newV as string | number),
      );
    });

    if (wasApproved && changedContent) r.changedAfterApproval = true;
    r.updatedAt = new Date().toISOString();
    r.updatedBy = u.id;
    persist();
    return this.snapshot();
  },

  submitRelease(id: string): Snapshot {
    const u = sessionUser();
    const r = needRelease(id);
    const p = db.products.find((x) => x.id === r.productId);
    if (!p || !this.canEditProduct(u, p)) throw new ApiError('Недостаточно прав для отправки на согласование');
    if (r.status !== 'draft' && r.status !== 'rejected')
      throw new ApiError('Отправить на согласование можно только черновик или отклонённый релиз');
    if (!r.name.trim()) throw new ApiError('У релиза нет названия');
    changeStatus(r, u, 'review', 'Отправка на согласование');
    persist();
    return this.snapshot();
  },

  approveRelease(id: string): Snapshot {
    const u = sessionUser();
    if (u.role !== 'director') throw new ApiError('Согласовывать релизы может только директор');
    const r = needRelease(id);
    if (r.status !== 'review') throw new ApiError('Релиз не находится на согласовании');
    r.approvedBy = u.id;
    r.approvedAt = new Date().toISOString();
    r.changedAfterApproval = false;
    changeStatus(r, u, 'approved', 'Согласование');
    persist();
    return this.snapshot();
  },

  rejectRelease(id: string, comment: string): Snapshot {
    const u = sessionUser();
    if (u.role !== 'director') throw new ApiError('Отклонять релизы может только директор');
    if (!comment.trim()) throw new ApiError('При отклонении директор обязан указать комментарий');
    const r = needRelease(id);
    if (r.status !== 'review') throw new ApiError('Релиз не находится на согласовании');
    pushHistory(r.id, u.id, 'Отклонение', 'Комментарий директора', '', comment.trim());
    changeStatus(r, u, 'rejected', 'Отклонение');
    persist();
    return this.snapshot();
  },

  archiveRelease(id: string): Snapshot {
    const u = sessionUser();
    const r = needRelease(id);
    const p = db.products.find((x) => x.id === r.productId);
    if (!p || !this.canEditProduct(u, p)) throw new ApiError('Недостаточно прав для архивирования');
    r.deleted = true;
    r.updatedAt = new Date().toISOString();
    r.updatedBy = u.id;
    pushHistory(r.id, u.id, 'Архивирование', '', '', `Релиз «${r.name}» исключён из Roadmap (soft delete, история сохранена)`);
    persist();
    return this.snapshot();
  },

  // ─── Настройки (только директор) ───────────────────────────────────────
  updateSettings(patch: Partial<Settings>): Snapshot {
    const u = sessionUser();
    if (u.role !== 'director') throw new ApiError('Настройки доступны только директору');
    if (patch.overloadThreshold !== undefined) {
      const t = Math.round(patch.overloadThreshold);
      if (!Number.isFinite(t) || t < 2 || t > 20) throw new ApiError('Порог перегрузки должен быть от 2 до 20');
      db.settings.overloadThreshold = t;
    }
    persist();
    return this.snapshot();
  },

  addLine(name: string): Snapshot {
    const u = sessionUser();
    if (u.role !== 'director') throw new ApiError('Справочники редактирует директор');
    const n = name.trim();
    if (!n) throw new ApiError('Укажите название линейки');
    if (db.settings.lines.includes(n)) throw new ApiError('Такая линейка уже есть');
    db.settings.lines.push(n);
    persist();
    return this.snapshot();
  },

  assignLineLead(line: string, userId: string): Snapshot {
    const u = sessionUser();
    if (u.role !== 'director') throw new ApiError('Назначать руководителей направлений может директор');
    if (userId) {
      const lead = db.users.find((x) => x.id === userId && x.role === 'lead' && x.active);
      if (!lead) throw new ApiError('Выберите активного руководителя направления');
      db.settings.lineLeads[line] = userId;
    } else {
      delete db.settings.lineLeads[line];
    }
    persist();
    return this.snapshot();
  },

  removeLine(name: string): Snapshot {
    const u = sessionUser();
    if (u.role !== 'director') throw new ApiError('Справочники редактирует директор');
    if (db.products.some((p) => p.line === name)) throw new ApiError('Нельзя удалить линейку, в которой есть продукты');
    db.settings.lines = db.settings.lines.filter((l) => l !== name);
    delete db.settings.lineLeads[name];
    persist();
    return this.snapshot();
  },

  // ─── Демо-данные ───────────────────────────────────────────────────────
  resetDemo(): Snapshot {
    sessionUser(); // требуется активная сессия
    db = seedState();
    persist();
    return this.snapshot();
  },

  clearDemo(): Snapshot {
    const u = sessionUser();
    if (u.role !== 'director') throw new ApiError('Очистку базы может выполнить только директор');
    db.products = [];
    db.releases = [];
    db.history = [];
    db.settings.demo = false;
    persist();
    return this.snapshot();
  },
};

// ─── Внутренние функции ────────────────────────────────────────────────────

const needRelease = (id: string): Release => {
  const r = db.releases.find((x) => x.id === id && !x.deleted);
  if (!r) throw new ApiError('Релиз не найден');
  return r;
};

const validateReleaseInput = (input: { name: string; productId: string; startMonth: number; releaseMonth: number }) => {
  if (!input.name || !input.name.trim()) throw new ApiError('Название релиза обязательно');
  if (!input.productId) throw new ApiError('Продукт обязателен');
  if (!input.startMonth || !input.releaseMonth) throw new ApiError('Укажите месяц начала и месяц релиза');
  if (input.startMonth < 1 || input.startMonth > 12 || input.releaseMonth < 1 || input.releaseMonth > 12)
    throw new ApiError('Месяц должен быть в диапазоне Январь–Декабрь');
  if (input.releaseMonth < input.startMonth)
    throw new ApiError(`Месяц релиза (${monthName(input.releaseMonth)}) не может быть раньше месяца начала (${monthName(input.startMonth)})`);
};

const pushHistory = (releaseId: string, userId: string, action: string, field = '', oldValue = '', newValue = '') => {
  db.history.push({ id: uid('hst'), releaseId, dateTime: new Date().toISOString(), userId, action, field, oldValue, newValue });
};

const changeStatus = (r: Release, u: User, to: ReleaseStatus, action: string) => {
  const from = r.status;
  pushHistory(r.id, u.id, action, 'Статус', STATUS_META[from].label, STATUS_META[to].label);
  r.status = to;
  r.updatedAt = new Date().toISOString();
  r.updatedBy = u.id;
};

export const findDuplicates = (input: ReleaseInput, releases: Release[]): Release[] =>
  releases.filter((r) =>
    r.productId === input.productId && (
      r.name.trim().toLowerCase() === input.name.trim().toLowerCase() ||
      (r.startMonth === input.startMonth && r.releaseMonth === input.releaseMonth &&
        levenshteinClose(r.name, input.name))
    ));

const levenshteinClose = (a: string, b: string) => {
  const x = a.trim().toLowerCase(), y = b.trim().toLowerCase();
  if (!x || !y || Math.abs(x.length - y.length) > 4) return false;
  const dp: number[] = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= y.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (x[i - 1] === y[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[y.length] <= 3;
};

// ─── Селекторы аналитики и проверок ────────────────────────────────────────

export interface RoadmapStats {
  products: number;
  releases: number;
  byStatus: Record<ReleaseStatus, number>;
  byQuarter: Record<number, number>;
  byMonth: Record<number, number>;
  byLine: Record<string, number>;
  changedAfterApproval: number;
  productsWithoutReleases: Product[];
  overloadedMonths: { month: number; count: number }[];
  stale: Release[];
}

export const computeStats = (snap: Snapshot): RoadmapStats => {
  const rel = snap.releases;
  const byStatus: Record<ReleaseStatus, number> = { draft: 0, review: 0, approved: 0, rejected: 0 };
  const byQuarter: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const byMonth: Record<number, number> = {};
  const byLine: Record<string, number> = {};
  for (let m = 1; m <= 12; m++) byMonth[m] = 0;

  const productOf = new Map(snap.products.map((p) => [p.id, p]));
  rel.forEach((r) => {
    byStatus[r.status]++;
    byQuarter[quarterOf(r.releaseMonth)]++;
    byMonth[r.releaseMonth]++;
    const line = productOf.get(r.productId)?.line ?? '—';
    byLine[line] = (byLine[line] ?? 0) + 1;
  });

  const used = new Set(rel.map((r) => r.productId));
  const now = new Date();
  const stale = rel.filter((r) =>
    (r.status === 'draft' || r.status === 'review') &&
    (snap.settings.year < now.getFullYear() ||
      (snap.settings.year === now.getFullYear() && r.releaseMonth < now.getMonth() + 1)));

  return {
    products: snap.products.length,
    releases: rel.length,
    byStatus,
    byQuarter,
    byMonth,
    byLine,
    changedAfterApproval: rel.filter((r) => r.changedAfterApproval).length,
    productsWithoutReleases: snap.products.filter((p) => !used.has(p.id)),
    overloadedMonths: Object.entries(byMonth)
      .filter(([, c]) => c >= snap.settings.overloadThreshold)
      .map(([m, c]) => ({ month: Number(m), count: c }))
      .sort((a, b) => b.count - a.count),
    stale,
  };
};
