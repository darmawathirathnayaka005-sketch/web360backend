import ExcelJS from 'exceljs';
import type { EnquiryRecord } from '../src/types/cms';

/**
 * Prevents spreadsheet formula injection (CSV/XLSX injection) by prefixing cells starting with
 * `=`, `+`, `-`, `@`, tab, or carriage return with a single apostrophe.
 */
export function sanitizeExcelCellValue(value: string | undefined | null): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export async function generateEnquiriesExcelBuffer(enquiries: EnquiryRecord[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = '360 Management CMS';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Corporate Enquiries', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = [
    { header: 'Reference ID', key: 'referenceId', width: 22 },
    { header: 'Submitted At', key: 'submittedAt', width: 24 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Full Name', key: 'fullName', width: 24 },
    { header: 'Company', key: 'companyName', width: 26 },
    { header: 'Email', key: 'corporateEmail', width: 28 },
    { header: 'Phone', key: 'phoneNumber', width: 18 },
    { header: 'Interested Service', key: 'interestedService', width: 24 },
    { header: 'Message', key: 'message', width: 48 },
    { header: 'Internal Notes', key: 'notes', width: 32 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE51B2A' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const enq of enquiries) {
    sheet.addRow({
      referenceId: sanitizeExcelCellValue(enq.referenceId),
      submittedAt: sanitizeExcelCellValue(enq.submittedAtIso),
      status: sanitizeExcelCellValue(enq.status),
      fullName: sanitizeExcelCellValue(enq.fullName),
      companyName: sanitizeExcelCellValue(enq.companyName),
      corporateEmail: sanitizeExcelCellValue(enq.corporateEmail),
      phoneNumber: sanitizeExcelCellValue(enq.phoneNumber),
      interestedService: sanitizeExcelCellValue(enq.interestedService),
      message: sanitizeExcelCellValue(enq.message),
      notes: sanitizeExcelCellValue(enq.notes),
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
