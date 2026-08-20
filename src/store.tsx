import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Release, Product, ReleaseStatus, Snapshot, User } from './domain';
import { api, ApiError, DuplicateError } from './backend';
import { exportXlsx, exportPptx, exportPdf } from './exporters';

export type Route = 'roadmap' | 'products' | 'approvals' | 'analytics' | 'settings';

export interface Filters {
  line: string;
  product: string;
  owner: string;
  status: ReleaseStatus | '';
  quarter: number;
  month: number;
}
export const EMPTY_FILTERS: Filters = { line: '', product: '', owner: '', status: '', quarter: 0, month: 0 };

export interface Toast { id: number; kind: 'ok' | 'err' | 'warn'; text: string; }

interface ReleaseFormState { open: boolean; editing: Release | null; presetProductId: string; seq: number; }
interface ProductFormState { open: boolean; editing: Product | null; }

interface Store {
  booting: boolean;
  snapshot: Snapshot | null;
  user: User | null;
  route: Route;
  setRoute: (r: Route) => void;
  productFocus: string | null;
  setProductFocus: (id: string | null) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  resetFilters: () => void;
  search: string;
  setSearch: (s: string) => void;
  panelReleaseId: string | null;
  openRelease: (id: string) => void;
  closePanel: () => void;
  releaseForm: ReleaseFormState;
  openReleaseForm: (presetProductId?: string, editing?: Release | null) => void;
  closeReleaseForm: () => void;
  productForm: ProductFormState;
  openProductForm: (editing?: Product | null) => void;
  closeProductForm: () => void;
  toasts: Toast[];
  toast: (text: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
  act: {
    login: (email: string) => Promise<void>;
    logout: () => void;
    saveRelease: (data: { id?: string; values: import('./domain').ReleaseInput }, force?: boolean) => Promise<Release | null>;
    submit: (id: string) => Promise<void>;
    approve: (id: string) => Promise<void>;
    reject: (id: string, comment: string) => Promise<void>;
    archive: (id: string) => Promise<void>;
    saveProduct: (data: { id?: string; values: import('./domain').ProductInput }) => Promise<Product | null>;
    saveSettings: (patch: import('./domain').Settings) => Promise<void>;
    addLine: (name: string) => Promise<void>;
    assignLineLead: (line: string, userId: string) => Promise<void>;
    removeLine: (name: string) => Promise<void>;
    resetDemo: () => Promise<void>;
    clearDemo: () => Promise<void>;
    exportXlsx: () => void;
    exportPptx: () => void;
    exportPdf: () => void;
  };
}

const Ctx = createContext<Store | null>(null);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let toastSeq = 1;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [route, setRoute] = useState<Route>('roadmap');
  const [productFocus, setProductFocus] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [search, setSearch] = useState('');
  const [panelReleaseId, setPanelReleaseId] = useState<string | null>(null);
  const [releaseForm, setReleaseForm] = useState<ReleaseFormState>({ open: false, editing: null, presetProductId: '', seq: 0 });
  const [productForm, setProductForm] = useState<ProductFormState>({ open: false, editing: null });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const snapRef = useRef<Snapshot | null>(null);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = toastSeq++;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4600);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      await wait(650);
      if (!alive) return;
      const snap = api.snapshot();
      snapRef.current = snap;
      setSnapshot(snap);
      setUser(api.currentUser());
      setBooting(false);
    })();
    return () => { alive = false; };
  }, []);

  const apply = useCallback((snap: Snapshot) => {
    snapRef.current = snap;
    setSnapshot(snap);
  }, []);

  const guard = useCallback(async <T,>(fn: () => T, okText?: string): Promise<T | null> => {
    try {
      await wait(140);
      const res = fn();
      if (res && typeof res === 'object' && 'settings' in (res as object)) apply(res as unknown as Snapshot);
      if (okText) toast(okText, 'ok');
      return res;
    } catch (e) {
      if (e instanceof DuplicateError) throw e;
      toast(e instanceof ApiError ? e.message : 'Не удалось выполнить действие', 'err');
      return null;
    }
  }, [apply, toast]);

  const act: Store['act'] = useMemo(() => ({
    login: async (email) => {
      await wait(400);
      const u = api.login(email);
      setUser(u);
      setRoute('roadmap');
      toast(`Добро пожаловать, ${u.name.split(' ')[0]}!`, 'ok');
    },
    logout: () => {
      api.logout();
      setUser(null);
      setPanelReleaseId(null);
      setRoute('roadmap');
    },
    saveRelease: async ({ id, values }, force) => {
      let snap: Snapshot;
      try {
        await wait(160);
        snap = id ? api.updateRelease(id, values) : api.createRelease(values, force);
      } catch (e) {
        if (e instanceof DuplicateError) throw e;
        toast(e instanceof ApiError ? e.message : 'Не удалось сохранить релиз', 'err');
        return null;
      }
      apply(snap);
      const rel = snap.releases.find((r) => (id ? r.id === id : r.name === values.name));
      toast(id ? 'Релиз обновлён' : 'Релиз создан — статус «Черновик»', 'ok');
      const thr = snapRef.current?.settings.overloadThreshold ?? 4;
      const inMonth = snap.releases.filter((r) => r.releaseMonth === values.releaseMonth).length;
      if (inMonth >= thr) {
        const m = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'][values.releaseMonth - 1];
        toast(`Внимание: в ${m.toLowerCase()}е уже ${inMonth} релизов — месяц перегружен`, 'warn');
      }
      return rel ?? null;
    },
    submit: async (id) => { await guard(() => api.submitRelease(id), 'Релиз отправлен на согласование'); },
    approve: async (id) => { await guard(() => api.approveRelease(id), 'Релиз согласован'); },
    reject: async (id, comment) => { await guard(() => api.rejectRelease(id, comment), 'Релиз отклонён'); },
    archive: async (id) => {
      const ok = await guard(() => api.archiveRelease(id), 'Релиз исключён из Roadmap (история сохранена)');
      if (ok) { setPanelReleaseId(null); }
    },
    saveProduct: async ({ id, values }) => {
      let snap: Snapshot;
      try {
        await wait(160);
        snap = id ? api.updateProduct(id, values) : api.createProduct(values);
      } catch (e) {
        toast(e instanceof ApiError ? e.message : 'Не удалось сохранить продукт', 'err');
        return null;
      }
      apply(snap);
      toast(id ? 'Продукт обновлён' : 'Продукт создан — можно добавлять релизы', 'ok');
      return snap.products.find((p) => (id ? p.id === id : p.name === values.name)) ?? null;
    },
    saveSettings: async (patch) => { await guard(() => api.updateSettings(patch), 'Настройки сохранены'); },
    addLine: async (name) => { await guard(() => api.addLine(name), 'Линейка добавлена'); },
    assignLineLead: async (line, userId) => { await guard(() => api.assignLineLead(line, userId), 'Руководитель направления назначен'); },
    removeLine: async (name) => { await guard(() => api.removeLine(name), 'Линейка удалена'); },
    resetDemo: async () => { await guard(() => api.resetDemo(), 'Демо-данные восстановлены'); },
    clearDemo: async () => { await guard(() => api.clearDemo(), 'Демо-данные удалены'); },
    exportXlsx: () => { if (snapRef.current) { exportXlsx(snapRef.current); toast('Файл Excel сформирован', 'ok'); } },
    exportPptx: () => { if (snapRef.current) { exportPptx(snapRef.current); toast('Презентация PowerPoint сформирована', 'ok'); } },
    exportPdf: () => { toast('В диалоге печати выберите «Сохранить как PDF»', 'ok'); exportPdf(); },
  }), [apply, guard, toast]);

  const value: Store = useMemo(() => ({
    booting, snapshot, user, route, setRoute, productFocus, setProductFocus,
    filters, setFilters,
    resetFilters: () => setFilters(EMPTY_FILTERS),
    search, setSearch,
    panelReleaseId,
    openRelease: (id) => setPanelReleaseId(id),
    closePanel: () => setPanelReleaseId(null),
    releaseForm,
    openReleaseForm: (presetProductId = '', editing = null) => setReleaseForm((s) => ({ open: true, editing, presetProductId, seq: s.seq + 1 })),
    closeReleaseForm: () => setReleaseForm((s) => ({ ...s, open: false })),
    productForm,
    openProductForm: (editing = null) => setProductForm({ open: true, editing }),
    closeProductForm: () => setProductForm((s) => ({ ...s, open: false })),
    toasts, toast,
    dismissToast: (id) => setToasts((t) => t.filter((x) => x.id !== id)),
    act,
  }), [booting, snapshot, user, route, productFocus, filters, search, panelReleaseId, releaseForm, productForm, toasts, toast, act]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
