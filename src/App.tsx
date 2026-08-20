import { useEffect, useMemo, useRef, useState } from 'react';
import { StoreProvider, useStore, type Route } from './store';
import { ROLE_META, lineColor } from './domain';
import type { Product, Release } from './domain';
import { computeStats } from './backend';
import { Avatar, Icon, ToastHost } from './components/ui';
import { RoadmapGantt, type GanttSection } from './components/RoadmapGantt';
import { ReleasePanel } from './components/ReleasePanel';
import { ProductFormModal, ReleaseFormModal } from './components/Modals';
import { RoadmapPage } from './pages/RoadmapPage';
import { AnalyticsPage, ApprovalsPage, LoginPage, ProductsPage, SettingsPage } from './pages/Pages';

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const store = useStore();
  const { booting, snapshot, user } = store;

  if (booting) return <BootSplash />;
  if (!snapshot) return null;
  if (!user) return <><LoginPage /><ToastHost toasts={store.toasts} onDismiss={store.dismissToast} /></>;

  return (
    <>
    <div className="no-print flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <MobileNav />
        <main className="bg-blueprint flex-1 px-4 py-5 md:px-7">
          <div className="mx-auto max-w-[1460px]">
            {store.route === 'roadmap' && <RoadmapPage />}
            {store.route === 'products' && <ProductsPage />}
            {store.route === 'approvals' && <ApprovalsPage />}
            {store.route === 'analytics' && <AnalyticsPage />}
            {store.route === 'settings' && <SettingsPage />}
          </div>
        </main>
      </div>

      <ReleasePanel />
      {store.releaseForm.open && <ReleaseFormModal key={store.releaseForm.seq} />}
      {store.productForm.open && <ProductFormModal key={String(store.productForm.editing?.id ?? 'new')} />}
      <ToastHost toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
    <PrintSheet />
    </>
  );
}

// ─── Загрузка ──────────────────────────────────────────────────────────────
function BootSplash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-petrol">
      <div className="anim-popin flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#e8b04b] font-display text-[17px] font-bold text-petrol">27</span>
        <span className="font-display text-[19px] font-bold tracking-wide text-white">ROADMAP <span className="text-[#e8b04b]">2027</span></span>
      </div>
      <div className="mt-8 w-72 space-y-2.5">
        <div className="skeleton h-3 rounded" style={{ width: '82%' }} />
        <div className="skeleton h-3 rounded" style={{ width: '60%' }} />
        <div className="skeleton h-3 rounded" style={{ width: '71%' }} />
      </div>
      <p className="mt-6 font-mono text-[11.5px] text-[#5f7d87]">загружаем снапшот данных…</p>
    </div>
  );
}

// ─── Сайдбар ───────────────────────────────────────────────────────────────
const NAV: { route: Route; label: string; icon: string }[] = [
  { route: 'roadmap', label: 'Roadmap', icon: 'gantt' },
  { route: 'products', label: 'Продукты', icon: 'box' },
  { route: 'approvals', label: 'Согласование', icon: 'queue' },
  { route: 'analytics', label: 'Аналитика', icon: 'chart' },
  { route: 'settings', label: 'Настройки', icon: 'gear' },
];

function Sidebar() {
  const { route, setRoute, user, snapshot, setProductFocus, act } = useStore();
  const reviewCount = useMemo(() => {
    if (!snapshot || !user) return 0;
    if (user.role === 'director') return snapshot.releases.filter((r) => r.status === 'review').length;
    return snapshot.releases.filter((r) => r.status === 'review' &&
      (r.createdBy === user.id || snapshot.products.find((p) => p.id === r.productId)?.ownerId === user.id)).length;
  }, [snapshot, user]);

  if (!user) return null;

  return (
    <aside className="sticky top-0 hidden h-screen w-[228px] shrink-0 flex-col bg-petrol md:flex">
      <div className="bg-sidelight flex items-center gap-2.5 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e8b04b] font-display text-[13px] font-bold text-petrol">27</span>
        <div>
          <p className="font-display text-[13px] font-bold leading-tight text-white">ROADMAP <span className="text-[#e8b04b]">2027</span></p>
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#5f7d87]">b2b telecom</p>
        </div>
      </div>

      <nav className="mt-2 flex-1 space-y-1 px-3">
        {NAV.map((n) => {
          const active = route === n.route;
          return (
            <button key={n.route}
              onClick={() => { setRoute(n.route); setProductFocus(null); }}
              className={`group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-bold transition-all duration-150
                ${active ? 'bg-white/[0.09] text-white' : 'text-[#8fa8b0] hover:bg-white/[0.05] hover:text-white'}`}>
              <span className={`absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-[#e8b04b] transition-all ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'}`} />
              <Icon name={n.icon} size={17} className={active ? 'text-[#e8b04b]' : ''} />
              {n.label}
              {n.route === 'approvals' && reviewCount > 0 && (
                <span className="ml-auto rounded-full bg-[#d9820f] px-1.5 py-0.5 font-mono text-[10.5px] font-bold leading-none text-white">{reviewCount}</span>
              )}
              {n.route === 'settings' && user.role !== 'director' && <Icon name="lock" size={12} className="ml-auto opacity-60" />}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <Avatar name={user.name} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold text-white">{user.name}</p>
            <p className="text-[10.5px] font-semibold text-[#8fa8b0]">{ROLE_META[user.role].label}</p>
          </div>
          <button onClick={act.logout} title="Выйти" className="rounded-md p-1.5 text-[#8fa8b0] transition-colors hover:bg-white/10 hover:text-white">
            <Icon name="logout" size={16} />
          </button>
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 font-mono text-[9.5px] text-[#5f7d87]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#2c9a6d]" /> local adapter · sheets-ready
        </p>
      </div>
    </aside>
  );
}

// ─── Мобильная навигация ───────────────────────────────────────────────────
function MobileNav() {
  const { route, setRoute, setProductFocus } = useStore();
  return (
    <div className="scroll-thin flex gap-1 overflow-x-auto border-b border-edge bg-petrol px-3 py-2 md:hidden">
      {NAV.map((n) => (
        <button key={n.route} onClick={() => { setRoute(n.route); setProductFocus(null); }}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition-colors ${route === n.route ? 'bg-[#e8b04b] text-petrol' : 'text-[#8fa8b0]'}`}>
          <Icon name={n.icon} size={14} /> {n.label}
        </button>
      ))}
    </div>
  );
}

// ─── Топбар: глобальный поиск + действия ───────────────────────────────────
function Topbar() {
  const { user, snapshot, search, setSearch, openRelease, setProductFocus, setRoute, openReleaseForm, openProductForm, act } = useStore();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', h);
    return () => window.removeEventListener('mousedown', h);
  }, []);

  const results = useMemo(() => {
    if (!snapshot || search.trim().length < 2) return { rels: [] as Release[], prods: [] as Product[] };
    const q = search.trim().toLowerCase();
    const productOf = new Map(snapshot.products.map((p) => [p.id, p]));
    const ownerName = (pid: string) => {
      const p = productOf.get(pid);
      return snapshot.users.find((u) => u.id === p?.ownerId)?.name ?? '';
    };
    const rels = snapshot.releases.filter((r) => {
      const p = productOf.get(r.productId);
      return [r.name, r.targetAudience, r.effects, p?.name ?? '', p?.line ?? '', ownerName(r.productId)]
        .some((s) => s.toLowerCase().includes(q));
    }).slice(0, 6);
    const prods = snapshot.products.filter((p) => {
      const owner = snapshot.users.find((u) => u.id === p.ownerId)?.name ?? '';
      return [p.name, p.line, owner].some((s) => s.toLowerCase().includes(q));
    }).slice(0, 5);
    return { rels, prods };
  }, [snapshot, search]);

  if (!user || !snapshot) return null;
  const productOf = new Map(snapshot.products.map((p) => [p.id, p]));

  return (
    <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-edge bg-surface/90 px-4 py-2.5 backdrop-blur md:px-7">
      <span className="hidden font-display text-[13px] font-bold text-ink lg:block">
        ROADMAP <span className="text-brand">2027</span>
      </span>

      <div className="relative ml-auto w-full max-w-[440px]" ref={boxRef}>
        <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
        <input
          className="w-full rounded-lg border border-edge bg-white py-2 pl-9 pr-8 text-[13px] font-semibold text-ink placeholder:font-medium placeholder:text-[#9aaba9] outline-none transition-all focus:border-brand focus:ring-2 focus:ring-brand/15"
          placeholder="Поиск: релиз, продукт, линейка, продуктолог, ЦА, эффекты…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink" aria-label="Очистить">
            <Icon name="x" size={14} />
          </button>
        )}

        {open && search.trim().length >= 2 && (
          <div className="anim-popin absolute left-0 right-0 z-50 mt-1.5 max-h-[420px] overflow-y-auto rounded-xl border border-edge bg-white shadow-2xl scroll-thin">
            {results.rels.length === 0 && results.prods.length === 0 && (
              <p className="px-4 py-5 text-center text-[13px] font-semibold text-mute">Ничего не найдено по запросу «{search}»</p>
            )}
            {results.rels.length > 0 && (
              <div className="py-1.5">
                <p className="px-4 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute">Релизы</p>
                {results.rels.map((r) => {
                  const p = productOf.get(r.productId);
                  return (
                    <button key={r.id} onClick={() => { setOpen(false); setSearch(''); openRelease(r.id); }}
                      className="flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-[#f2f6f5]">
                      <span className={`h-8 w-1.5 shrink-0 rounded-full ${r.status === 'approved' ? 'bg-ok' : r.status === 'review' ? 'bg-[#d9820f]' : r.status === 'rejected' ? 'bg-bad' : 'bg-draft'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-ink">{r.name}</span>
                        <span className="block truncate text-[11px] text-mute">{p?.name} · {p?.line}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_PILL[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {results.prods.length > 0 && (
              <div className="border-t border-edge-soft py-1.5">
                <p className="px-4 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-mute">Продукты</p>
                {results.prods.map((p) => (
                  <button key={p.id} onClick={() => { setOpen(false); setSearch(''); setProductFocus(p.id); setRoute('roadmap'); }}
                    className="flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-[#f2f6f5]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: lineColor(p.line, snapshot.settings.lines) }}>
                      <Icon name="box" size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-ink">{p.name}</span>
                      <span className="block truncate text-[11px] text-mute">{p.line}</span>
                    </span>
                    <Icon name="arrowR" size={14} className="text-mute" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {user.role !== 'director' && (
        <div className="hidden items-center gap-2 sm:flex">
          <button onClick={() => openProductForm()} className="flex items-center gap-1.5 rounded-lg border border-edge bg-white px-3 py-2 text-[12.5px] font-bold text-ink-soft transition-colors hover:border-brand hover:text-brand">
            <Icon name="plus" size={14} sw={2.2} /> Продукт
          </button>
          <button onClick={() => openReleaseForm()} className="flex items-center gap-1.5 rounded-lg bg-petrol px-3 py-2 text-[12.5px] font-bold text-white shadow-[0_2px_10px_rgba(11,37,48,0.25)] transition-all hover:bg-petrol-2 active:translate-y-px">
            <Icon name="plus" size={14} sw={2.2} /> Релиз
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 border-l border-edge pl-3">
        <Avatar name={user.name} size={30} />
        <div className="hidden leading-tight lg:block">
          <p className="text-[12px] font-bold text-ink">{user.name}</p>
          <p className={`inline-block rounded px-1.5 text-[9.5px] font-bold uppercase tracking-wide ${ROLE_META[user.role].tone}`}>{ROLE_META[user.role].short}</p>
        </div>
        <button onClick={act.logout} title="Выйти из системы" className="rounded-md p-1.5 text-mute transition-colors hover:bg-[#eef2f1] hover:text-bad">
          <Icon name="logout" size={16} />
        </button>
      </div>
    </header>
  );
}

const STATUS_PILL: Record<string, string> = {
  draft: 'pill-draft', review: 'pill-review', approved: 'pill-approved', rejected: 'pill-rejected',
};
const STATUS_LABEL: Record<string, string> = {
  draft: 'Черновик', review: 'Согласование', approved: 'Согласован', rejected: 'Отклонён',
};

// ─── Print-слой (PDF) ──────────────────────────────────────────────────────
function PrintSheet() {
  const { snapshot } = useStore();
  const stats = useMemo(() => (snapshot ? computeStats(snapshot) : null), [snapshot]);
  const sections: GanttSection[] = useMemo(() => {
    if (!snapshot) return [];
    const byRel = new Map<string, Release[]>();
    snapshot.releases.forEach((r) => {
      const arr = byRel.get(r.productId) ?? [];
      arr.push(r);
      byRel.set(r.productId, arr);
    });
    byRel.forEach((arr) => arr.sort((a, b) => a.startMonth - b.startMonth || a.releaseMonth - b.releaseMonth));
    return snapshot.settings.lines.map((line) => ({
      line,
      color: lineColor(line, snapshot.settings.lines),
      items: snapshot.products
        .filter((p) => p.line === line && byRel.has(p.id))
        .map((p) => ({
          product: p,
          ownerName: snapshot.users.find((u) => u.id === p.ownerId)?.name ?? '—',
          releases: byRel.get(p.id) ?? [],
        })),
    })).filter((s) => s.items.length > 0);
  }, [snapshot]);

  if (!snapshot || !stats) return null;
  const overloaded = new Set(stats.overloadedMonths.map((o) => o.month));

  return (
    <div className="print-only">
      <div className="mb-3 flex items-end justify-between border-b-4 border-[#0B2530] pb-2">
        <div>
          <h1 className="font-display text-[20px] font-bold text-[#0B2530]">ROADMAP {snapshot.settings.year} · B2B Телеком</h1>
          <p className="text-[11px] font-semibold text-[#6D8088]">
            Продукты: {stats.products} · Релизы: {stats.releases} · Согласовано: {stats.byStatus.approved} · На согласовании: {stats.byStatus.review} · Отклонено: {stats.byStatus.rejected}
          </p>
        </div>
        <p className="font-mono text-[10px] text-[#6D8088]">сформирован {new Date().toLocaleDateString('ru-RU')}</p>
      </div>
      <RoadmapGantt sections={sections} overloaded={overloaded} monthCounts={stats.byMonth}
        onReleaseClick={() => undefined} compact />
      <div className="mt-2 flex gap-4 text-[10px] font-bold text-[#41565D]">
        <span>■ Черновик</span><span className="text-[#D9820F]">■ На согласовании</span>
        <span className="text-[#177A55]">■ Согласован</span><span className="text-[#C2452F]">■ Отклонён</span>
        <span>◆ — точка фактического релиза</span>
        <span className="text-[#C2452F]">▲ — перегруженный месяц</span>
      </div>
    </div>
  );
}

