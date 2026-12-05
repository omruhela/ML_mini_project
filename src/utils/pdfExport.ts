import { jsPDF } from 'jspdf';
import type { TeamInfo } from '../types/fitness';
import { buildTenPageReport } from '../data/reportContent';

/**
 * Generates and downloads a clean, multi-page 10-page A4 PDF project report using jsPDF.
 */
export function downloadTenPageReportPdf(team: TeamInfo): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pages = buildTenPageReport(team);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;

  pages.forEach((page, idx) => {
    if (idx > 0) {
      doc.addPage();
    }

    let y = 18;

    // Header bar on every page
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(37, 99, 235); // Cobalt accent
    doc.text(page.chapterTitle.toUpperCase(), marginX, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('FormMate Mini Project Report', pageWidth - marginX, y, { align: 'right' });

    y += 3;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 10;

    // Cover styling on Page 1
    if (page.pageNumber === 1) {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(marginX, y, contentWidth, 34, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(page.heading, contentWidth - 10);
      doc.text(titleLines, marginX + 5, y + 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105);
      doc.text(team.collegeName, marginX + 5, y + 27);
      y += 42;
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(15, 23, 42);
      const headingLines = doc.splitTextToSize(page.heading, contentWidth);
      doc.text(headingLines, marginX, y);
      y += headingLines.length * 7 + 4;
    }

    // Paragraphs
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    for (const para of page.paragraphs) {
      const lines = doc.splitTextToSize(para, contentWidth);
      doc.text(lines, marginX, y);
      y += lines.length * 5.2 + 4;
    }

    // Formula Box
    if (page.formulaBox) {
      y += 2;
      const boxHeight = 12 + page.formulaBox.lines.length * 6;
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(marginX, y, contentWidth, boxHeight, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(page.formulaBox.title, marginX + 4, y + 7);

      doc.setFont('courier', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      page.formulaBox.lines.forEach((line, i) => {
        doc.text(line, marginX + 4, y + 14 + i * 6);
      });
      y += boxHeight + 6;
    }

    // Table
    if (page.table) {
      y += 2;
      const cols = page.table.headers.length;
      const colWidths =
        cols === 3
          ? [contentWidth * 0.2, contentWidth * 0.3, contentWidth * 0.5]
          : [contentWidth * 0.18, contentWidth * 0.24, contentWidth * 0.3, contentWidth * 0.28];

      // Header row
      doc.setFillColor(15, 23, 42);
      doc.rect(marginX, y, contentWidth, 8, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);

      let xCursor = marginX + 2;
      page.table.headers.forEach((h, cIdx) => {
        doc.text(h, xCursor, y + 5.5);
        xCursor += colWidths[cIdx];
      });
      y += 8;

      // Data rows
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      page.table.rows.forEach((row, rIdx) => {
        const wrappedCells = row.map((cell, cIdx) =>
          doc.splitTextToSize(cell, colWidths[cIdx] - 4)
        );
        const maxLines = Math.max(...wrappedCells.map((c) => c.length));
        const rowH = Math.max(7.5, maxLines * 4.4 + 3);

        if (rIdx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(marginX, y, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(226, 232, 240);
        doc.rect(marginX, y, contentWidth, rowH, 'S');

        doc.setTextColor(30, 41, 59);
        let cellX = marginX + 2;
        wrappedCells.forEach((lines, cIdx) => {
          doc.text(lines, cellX, y + 5);
          cellX += colWidths[cIdx];
        });
        y += rowH;
      });
      y += 6;
    }

    // Bullets
    if (page.bullets && page.bullets.length > 0) {
      y += 1;
      for (const b of page.bullets) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(`• ${b.title}:`, marginX, y);
        y += 4.8;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.8);
        doc.setTextColor(51, 65, 85);
        const detailLines = doc.splitTextToSize(b.detail, contentWidth - 4);
        doc.text(detailLines, marginX + 4, y);
        y += detailLines.length * 4.8 + 3.5;
      }
    }

    // Footer on every page
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 16, pageWidth - marginX, pageHeight - 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(team.projectTitle, marginX, pageHeight - 10);
    doc.text(`Page ${page.pageNumber} of ${pages.length}`, pageWidth - marginX, pageHeight - 10, {
      align: 'right',
    });
  });

  doc.save('AI_Fitness_Pose_Corrector_10Page_Report.pdf');
}
