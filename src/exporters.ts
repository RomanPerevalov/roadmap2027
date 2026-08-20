// Экспорт Roadmap: Excel (данные), PowerPoint (визуальный Gantt), PDF — через print-рендер.
import * as XLSX from 'xlsx';
import PptxGenJS from 'pptxgenjs';
import type { Snapshot } from './domain';
import {
  MONTHS_FULL, MONTHS_SHORT, QUARTERS, STATUS_META, STATUS_ORDER,
  monthName, fmtDate, fmtDateTime,
} from './domain';

const userName = (snap: Snapshot, id: string) => snap.users.find((u) => u.id === id)?.name ?? id;
const productName = (snap: Snapshot, id: string) => snap.products.find((p) => p.id === id)?.name ?? id;
const productLine = (snap: Snapshot, id: string) => snap.products.find((p) => p.id === id)?.line ?? '—';

// ─── Excel ─────────────────────────────────────────────────────────────────
export const exportXlsx = (snap: Snapshot) => {
  const wb = XLSX.utils.book_new();

  const products = [
    ['ID', 'Название', 'Линейка', 'Продуктолог', 'Дата создания', 'Автор'],
    ...snap.products.map((p) => [p.id, p.name, p.line, userName(snap, p.ownerId), fmtDate(p.createdAt), userName(snap, p.createdBy)]),
  ];
  const releases = [
    ['ID', 'Название', 'Линейка', 'Продукт', 'Продуктолог', 'Месяц начала', 'Месяц релиза', 'Статус',
      'Изменён после согласования', 'ЦА', 'Эффекты', 'Описание', 'Комментарий', 'Автор', 'Согласовал',
      'Дата согласования', 'Создан', 'Обновлён'],
    ...snap.releases.map((r) => [
      r.id, r.name, productLine(snap, r.productId), productName(snap, r.productId),
      userName(snap, snap.products.find((p) => p.id === r.productId)?.ownerId ?? ''),
      monthName(r.startMonth), monthName(r.releaseMonth), STATUS_META[r.status].label,
      r.changedAfterApproval ? 'Да' : 'Нет', r.targetAudience, r.effects, r.description, r.comment,
      userName(snap, r.createdBy), r.approvedBy ? userName(snap, r.approvedBy) : '',
      r.approvedAt ? fmtDate(r.approvedAt) : '', fmtDate(r.createdAt), fmtDate(r.updatedAt),
    ]),
  ];
  const history = [
    ['ID', 'ID релиза', 'Дата и время', 'Пользователь', 'Действие', 'Поле', 'Старое значение', 'Новое значение'],
    ...snap.history.map((h) => [h.id, h.releaseId, fmtDateTime(h.dateTime), userName(snap, h.userId), h.action, h.field, h.oldValue, h.newValue]),
  ];

  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(products), 'Продукты');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(releases), 'Релизы');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(history), 'История');
  XLSX.writeFile(wb, `roadmap-${snap.settings.year}.xlsx`);
};

// ─── PowerPoint ────────────────────────────────────────────────────────────
const HEX = { ink: '16242A', mute: '6D8088', edge: 'D8E0DD', paper: 'FBFCFB', brand: '0B2530', gold: 'E8B04B' };

export const exportPptx = (snap: Snapshot) => {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'Roadmap 2027';
  pptx.title = `Roadmap ${snap.settings.year} · B2B Телеком`;

  const groups: { name: string; line: string; releases: typeof snap.releases }[] = snap.products
    .map((p) => ({ name: p.name, line: p.line, releases: snap.releases.filter((r) => r.productId === p.id) }))
    .filter((g) => g.releases.length > 0 || true);

  const PER_SLIDE = 15;
  const x0 = 2.35, x1 = 13.15, colW = (x1 - x0) / 12;

  const drawChrome = (slide: PptxGenJS.Slide, page: number, total: number) => {
    slide.background = { color: HEX.paper };
    slide.addShape('rect', { x: 0, y: 0, w: 13.33, h: 0.62, fill: { color: HEX.brand } });
    slide.addText(`ROADMAP ${snap.settings.year}`, { x: 0.3, y: 0.12, w: 4, h: 0.38, fontFace: 'Arial Black', fontSize: 16, bold: true, color: 'FFFFFF' });
    slide.addText(`B2B Телеком${total > 1 ? ` · лист ${page}/${total}` : ''}`, { x: 8.4, y: 0.18, w: 4.6, h: 0.3, align: 'right', fontSize: 11, color: HEX.gold });

    QUARTERS.forEach((q, i) => {
      slide.addShape('rect', { x: x0 + i * 3 * colW, y: 0.78, w: 3 * colW, h: 0.26, fill: { color: 'E9EFED' }, line: { color: HEX.edge, width: 0.5 } });
      slide.addText(q.label, { x: x0 + i * 3 * colW, y: 0.78, w: 3 * colW, h: 0.26, align: 'center', fontSize: 10, bold: true, color: HEX.ink });
    });
    MONTHS_SHORT.forEach((m, i) => {
      slide.addText(m, { x: x0 + i * colW, y: 1.06, w: colW, h: 0.22, align: 'center', fontSize: 8, color: HEX.mute });
    });

    let lx = x0;
    STATUS_ORDER.forEach((s) => {
      const meta = STATUS_META[s];
      slide.addShape('rect', { x: lx, y: 7.08, w: 0.18, h: 0.18, fill: { color: meta.hex.replace('#', '') } });
      slide.addText(meta.label, { x: lx + 0.24, y: 7.02, w: 1.6, h: 0.26, fontSize: 9, color: HEX.ink });
      lx += 1.9;
    });
    slide.addText('◆ — точка фактического релиза', { x: 9.6, y: 7.02, w: 3.4, h: 0.26, fontSize: 9, color: HEX.mute, align: 'right' });
  };

  const drawRows = (slide: PptxGenJS.Slide, slice: typeof groups, yStart: number) => {
    const rowH = (6.85 - yStart) / Math.max(slice.length, 1);
    slice.forEach((g, gi) => {
      const y = yStart + gi * rowH;
      slide.addShape('rect', { x: 0.25, y: y + 0.02, w: 12.9, h: rowH - 0.04, fill: { color: gi % 2 ? 'F2F5F4' : 'FFFFFF' }, line: { color: HEX.edge, width: 0.5 } });
      slide.addText(g.name, { x: 0.35, y, w: 1.95, h: rowH, fontSize: 9.5, bold: true, color: HEX.ink, valign: 'middle' });
      MONTHS_SHORT.forEach((_, mi) => {
        slide.addShape('line', { x: x0 + mi * colW, y: y + 0.05, w: 0, h: rowH - 0.1, line: { color: 'E7EDEB', width: 0.5 } });
      });
      g.releases.forEach((r, ri) => {
        const meta = STATUS_META[r.status];
        const inner = rowH / (g.releases.length + 1);
        const by = y + inner * (ri + 1) - 0.09;
        const bx = x0 + (r.startMonth - 1) * colW + 0.03;
        const bw = (r.releaseMonth - r.startMonth + 1) * colW - 0.1;
        slide.addShape('roundRect', { x: bx, y: by, w: bw, h: 0.18, rectRadius: 0.05, fill: { color: meta.hex.replace('#', '') }, line: { color: HEX.ink, width: 0 } });
        slide.addText('◆', { x: bx + bw - 0.06, y: by - 0.06, w: 0.24, h: 0.3, fontSize: 11, color: meta.hex.replace('#', ''), align: 'center' });
      });
    });
  };

  const pages = Math.max(1, Math.ceil(groups.length / PER_SLIDE));
  for (let p = 0; p < pages; p++) {
    const slide = pptx.addSlide();
    drawChrome(slide, p + 1, pages);
    drawRows(slide, groups.slice(p * PER_SLIDE, p * PER_SLIDE + PER_SLIDE), 1.4);
  }

  pptx.writeFile({ fileName: `roadmap-${snap.settings.year}.pptx` });
};

// ─── PDF: print-рендер визуального Roadmap (браузер → «Сохранить как PDF») ─
export const exportPdf = () => {
  window.print();
};

export const monthLabel = (m: number) => MONTHS_FULL[m - 1];
