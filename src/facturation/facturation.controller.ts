import {
  Controller,
  Get,
  Query,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { RolesGuard } from '../commun/auth/garde-roles';
import { Roles } from '../commun/auth/roles.decorateur';
import { Role } from '../commun/auth/role.enum';
import { BillingService, TeacherBillingSummary } from './facturation.service';
import PDFDocument from 'pdfkit';

@Controller('facturation')
@UseGuards(RolesGuard)
@Roles(Role.ADMIN, Role.MANAGER)
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('bulletin.pdf')
  async downloadPdf(
    @Query('teacherId') teacherId: string | undefined,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const fromDate = from ?? new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const toDate = to ?? new Date().toISOString().slice(0, 10);

    let summaries: TeacherBillingSummary[];
    if (teacherId) {
      summaries = [await this.billing.computeForTeacher(teacherId, fromDate, toDate)];
    } else {
      summaries = await this.billing.computeAll(fromDate, toDate);
    }

    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="bulletins-${fromDate}-${toDate}.pdf"`,
    );
    doc.pipe(res);

    for (const [idx, summary] of summaries.entries()) {
      if (idx > 0) doc.addPage();

      // Header
      doc
        .fontSize(18)
        .font('Helvetica-Bold')
        .text('Bulletin de salaire', { align: 'center' });
      doc
        .fontSize(11)
        .font('Helvetica')
        .text(
          `Professeur : ${summary.teacherFirstName} ${summary.teacherLastName}`,
          { align: 'center' },
        );
      doc
        .fontSize(10)
        .text(`Période : du ${fromDate} au ${toDate}`, { align: 'center' });
      doc.moveDown(1.5);

      // Table header
      const tableX = 40;
      const colWidths = [80, 160, 60, 70, 70, 75];
      const headers = ['Date', 'Cours', 'Durée (h)', 'Taux/h', 'Montant', ''];
      const rowHeight = 20;
      let y = doc.y;

      doc.fontSize(9).font('Helvetica-Bold');
      headers.forEach((h, i) => {
        const x = tableX + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
        doc.text(h, x, y, { width: colWidths[i], align: 'left' });
      });
      y += rowHeight;
      doc
        .moveTo(tableX, y - 2)
        .lineTo(tableX + colWidths.reduce((a, b) => a + b, 0), y - 2)
        .stroke();

      // Table rows
      doc.font('Helvetica').fontSize(9);
      for (const line of summary.lines) {
        const hours = (line.durationMinutes / 60).toFixed(2);
        const rate = line.hourlyRate.toLocaleString('fr-FR');
        const amount = line.amountFcfa.toLocaleString('fr-FR');
        const cols = [line.clockingDate, line.courseTitle, hours, `${rate} F`, `${amount} F`, ''];
        cols.forEach((c, i) => {
          const x = tableX + colWidths.slice(0, i).reduce((a, b) => a + b, 0);
          doc.text(c, x, y, { width: colWidths[i], align: 'left' });
        });
        y += rowHeight;
        if (y > 750) {
          doc.addPage();
          y = 50;
        }
      }

      // Total line
      doc
        .moveTo(tableX, y)
        .lineTo(tableX + colWidths.reduce((a, b) => a + b, 0), y)
        .stroke();
      y += 8;
      doc.font('Helvetica-Bold').fontSize(10);
      doc.text('Total', tableX, y);
      doc.text(
        `${(summary.totalMinutes / 60).toFixed(2)} h`,
        tableX + colWidths[0] + colWidths[1],
        y,
        { width: colWidths[2] },
      );
      doc.text(
        `${summary.totalAmountFcfa.toLocaleString('fr-FR')} FCFA`,
        tableX + colWidths.slice(0, 4).reduce((a, b) => a + b, 0),
        y,
        { width: colWidths[4] },
      );
    }

    doc.end();
  }
}
