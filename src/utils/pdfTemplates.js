// PDF templates. The libraries are loaded on demand so they do not slow down the first page load.

const NAVY = [11, 43, 76];
const GREEN = [5, 150, 105];
const RED = [225, 29, 72];
const GREY = [100, 116, 139];

// Built-in PDF fonts only cover Latin text; other characters would print as garbage, so they are replaced
const safeText = (value) => String(value ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

// "BRAC EPL Stock Brokerage Ltd." -> "BE"
export const initials = (name) =>
  String(name || 'DSE').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'DSE';

// Full-page background mark: a monogram and the brokerage name, drawn very faintly
function drawWatermark(doc, name, W, H) {
  const label = safeText(name || 'DSE Portfolio').toUpperCase();
  doc.saveGraphicsState();
  doc.setGState(new doc.GState({ opacity: 0.06, 'stroke-opacity': 0.06 }));
  doc.setDrawColor(...NAVY);
  doc.setTextColor(...NAVY);
  doc.setLineWidth(3);
  doc.circle(W / 2, H / 2 - 8, 45, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(110);
  doc.text(initials(name), W / 2, H / 2 + 6, { align: 'center' });
  doc.setFontSize(Math.min(40, 1100 / label.length));
  doc.text(label, W / 2, H / 2 + 55, { align: 'center' });
  doc.restoreGraphicsState();
}

/** Template: "Buying & Selling Summary" (A4 landscape). Returns a jsPDF document. */
export async function renderSummaryReportPdf(model) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 12;

  // Header band
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, W, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(safeText(model.title), M, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(safeText(`${model.period}  |  ${model.filterLabel}`), M, 18);
  doc.text('DSE Portfolio & Profit-Loss Tracker', W - M, 11, { align: 'right' });
  doc.text(`Generated ${model.generatedAt}`, W - M, 18, { align: 'right' });

  // Account block
  doc.setFontSize(9);
  model.account.forEach(([label, value], i) => {
    const x = M + (i % 2) * ((W - 2 * M) / 2);
    const y = 32 + Math.floor(i / 2) * 6;
    doc.setTextColor(...GREY);
    doc.text(`${label}:`, x, y);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(safeText(value), x + 24, y);
    doc.setFont('helvetica', 'normal');
  });

  // KPI cards
  const gap = 4;
  const cardW = (W - 2 * M - gap * (model.kpis.length - 1)) / model.kpis.length;
  model.kpis.forEach((k, i) => {
    const x = M + i * (cardW + gap);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, 43, cardW, 22, 2, 2, 'FD');
    doc.setTextColor(...GREY);
    doc.setFontSize(8);
    doc.text(safeText(k.label), x + 4, 49);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...(k.tone === 'profit' ? GREEN : k.tone === 'loss' ? RED : [15, 23, 42]));
    doc.text(safeText(k.value), x + 4, 57);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...GREY);
    doc.text(safeText(k.sub), x + 4, 62);
  });

  // Share table
  autoTable(doc, {
    startY: 70,
    margin: { left: M, right: M, bottom: 18 },
    head: [model.columns],
    body: model.rows.length
      ? model.rows.map((r) => r.map(safeText))
      : [[{ content: 'No trades in this period.', colSpan: model.columns.length, styles: { halign: 'center' } }]],
    foot: model.rows.length ? [model.totals] : undefined,
    showFoot: 'lastPage',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 30 },
      2: { halign: 'right' }, 3: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' },
      8: { halign: 'right' }, 9: { halign: 'right' },
      4: { cellWidth: 48 }, 7: { cellWidth: 38 }
    },
    didParseCell: (data) => {
      // Numeric columns are right-aligned in the header, body and total rows alike
      if ([2, 3, 5, 6, 8, 9].includes(data.column.index)) data.cell.styles.halign = 'right';
      if (data.column.index !== 9 || data.section === 'head') return;
      const text = String(data.cell.raw);
      if (text.startsWith('+')) data.cell.styles.textColor = GREEN;
      if (text.startsWith('-') && text.length > 1) data.cell.styles.textColor = RED;
    }
  });

  // Notes sit directly under the share table, on whichever page it ends
  let notesY = doc.lastAutoTable.finalY + 6;
  if (notesY + model.notes.length * 4 > H - 14) {
    doc.addPage();
    notesY = 16;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...GREY);
  model.notes.forEach((n, i) => doc.text(safeText(n), M, notesY + i * 4));

  // Share movement ledger on its own page(s)
  if (model.ledger?.length) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text('Share movement ledger', M, 14);
    autoTable(doc, {
      startY: 19,
      margin: { left: M, right: M, bottom: 18 },
      head: [model.ledgerColumns],
      body: model.ledger.map((r) => r.map(safeText)),
      styles: { fontSize: 8, cellPadding: 1.6 },
      headStyles: { fillColor: NAVY, textColor: 255 },
      columnStyles: { 0: { fontStyle: 'bold' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'center' } },
      didParseCell: (d) => {
        if (d.section === 'body' && /balance$/i.test(d.row.raw[2])) d.cell.styles.fillColor = [241, 245, 249];
        if (d.section === 'body' && d.column.index === 5) d.cell.styles.textColor = d.cell.raw === 'CR' ? GREEN : d.cell.raw === 'DR' ? RED : GREY;
      }
    });
  }

  // Brokerage watermark and page numbers
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    drawWatermark(doc, model.brokerage, W, H);
    doc.setFontSize(7.5);
    doc.setTextColor(...GREY);
    doc.text('Personal report generated by DSE Tracker. Not an official CDBL, DSE or brokerage statement.', M, H - 7);
    doc.setFontSize(8);
    doc.setTextColor(...GREY);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 7, { align: 'right' });
  }
  return doc;
}
