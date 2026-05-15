import fs from 'fs/promises';
import path from 'path';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle,
} from 'docx';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import { prisma } from '../app';

export interface OfferDocxData {
  candidateName: string;
  jobTitle: string;
  baseSalary: number;
  bonus?: number;
  equity?: number;
  currency: string;
  startDate?: string;
  expiresAt?: string;
  companyName: string;
  offerLetterBody?: string;
}

export async function generateOfferDocx(data: OfferDocxData): Promise<Buffer> {
  const activeTemplate = await prisma.offerLetterTemplate.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
  });

  if (activeTemplate) {
    return fillCustomTemplate(activeTemplate.storedPath, data);
  }
  return buildDefaultDocx(data);
}

async function fillCustomTemplate(storedPath: string, data: OfferDocxData): Promise<Buffer> {
  const content = await fs.readFile(storedPath);
  const zip = new PizZip(content);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
  });

  doc.render({
    candidateName: data.candidateName,
    jobTitle:      data.jobTitle,
    baseSalary:    data.baseSalary.toLocaleString(),
    currency:      data.currency,
    bonus:         data.bonus != null ? data.bonus.toLocaleString() : 'N/A',
    equity:        data.equity != null ? `${(data.equity * 100).toFixed(2)}%` : 'N/A',
    startDate:     data.startDate ?? 'To be confirmed',
    companyName:   data.companyName,
    offerLetterBody: data.offerLetterBody ?? '',
  });

  return doc.getZip().generate({ type: 'nodebuffer' }) as Buffer;
}

function buildDefaultDocx(data: OfferDocxData): Promise<Buffer> {
  const fmt = (n: number) => `${data.currency} ${n.toLocaleString()}`;

  const bodyParagraphs: Paragraph[] = [];

  if (data.offerLetterBody) {
    for (const line of data.offerLetterBody.split('\n')) {
      bodyParagraphs.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 24 })],
          spacing: { after: 200 },
        }),
      );
    }
  } else {
    bodyParagraphs.push(
      new Paragraph({
        children: [new TextRun({
          text: `Dear ${data.candidateName},`,
          size: 24,
        })],
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [new TextRun({
          text: `We are delighted to offer you the position of ${data.jobTitle} at ${data.companyName}. After careful consideration, we believe your skills and experience make you an excellent fit for our team.`,
          size: 24,
        })],
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [new TextRun({
          text: 'Please review the offer details summarised below and do not hesitate to reach out if you have any questions.',
          size: 24,
        })],
        spacing: { after: 400 },
      }),
    );
  }

  const doc = new Document({
    sections: [{
      properties: {},
      children: [
        // Header
        new Paragraph({
          text: data.companyName,
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.LEFT,
          spacing: { after: 100 },
        }),
        new Paragraph({
          children: [new TextRun({ text: 'Employment Offer Letter', bold: true, size: 32, color: '4F46E5' })],
          spacing: { after: 400 },
        }),

        // Offer details table
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            tableRow('Position', data.jobTitle),
            tableRow('Candidate', data.candidateName),
            tableRow('Base Salary', fmt(data.baseSalary)),
            ...(data.bonus != null ? [tableRow('Bonus', fmt(data.bonus))] : []),
            ...(data.equity != null ? [tableRow('Equity', `${(data.equity * 100).toFixed(2)}%`)] : []),
            ...(data.startDate ? [tableRow('Start Date', data.startDate)] : []),
            ...(data.expiresAt ? [tableRow('Offer Expires', data.expiresAt)] : []),
          ],
        }),

        new Paragraph({ text: '', spacing: { after: 400 } }),

        ...bodyParagraphs,

        new Paragraph({ text: '', spacing: { after: 600 } }),
        new Paragraph({
          children: [new TextRun({ text: 'We look forward to welcoming you to the team.', size: 24 })],
          spacing: { after: 200 },
        }),
        new Paragraph({
          children: [new TextRun({ text: `Warm regards,`, size: 24 })],
          spacing: { after: 100 },
        }),
        new Paragraph({
          children: [new TextRun({ text: data.companyName, bold: true, size: 24 })],
        }),
      ],
    }],
  });

  return Packer.toBuffer(doc);
}

function tableRow(label: string, value: string): TableRow {
  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
    bottom: { style: BorderStyle.SINGLE, size: 1, color: 'E2E8F0' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 30, type: WidthType.PERCENTAGE },
        borders: cellBorder,
        children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 22, color: '64748B' })] })],
      }),
      new TableCell({
        width: { size: 70, type: WidthType.PERCENTAGE },
        borders: cellBorder,
        children: [new Paragraph({ children: [new TextRun({ text: value, size: 22 })] })],
      }),
    ],
  });
}
