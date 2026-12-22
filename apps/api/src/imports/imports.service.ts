import { Injectable, NotFoundException } from '@nestjs/common';
import { Queue } from 'bullmq';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { importConfirmSchema } from '@examprep/validation';

export function sanitizeCsvCell(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

@Injectable()
export class ImportsService {
  private readonly importQueue: Queue;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {
    this.importQueue = new Queue('excel-import', {
      connection: this.redis.client,
    });
  }

  async generateTemplateBuffer(questionsOnly = false): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();

    if (!questionsOnly) {
      // 1. Exam Info Sheet
    const infoSheet = workbook.addWorksheet('Exam Info');
    infoSheet.columns = [
      { width: 42 },
      { width: 28 },
      { width: 32 },
    ];

    infoSheet.mergeCells('A1:C1');
    infoSheet.getCell('A1').value = 'EXAM CONFIGURATION — Fill Columns B & C';
    infoSheet.getCell('A1').font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    infoSheet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };

    infoSheet.mergeCells('A2:C2');
    infoSheet.getCell('A2').value = 'Yellow cells are editable. Pick Date (Col B dropdown) & Time (Col C dropdown).';
    infoSheet.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF475569' } };
    infoSheet.getCell('A2').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };

    const todayStr = new Date().toISOString().slice(0, 10);
    const infoRows: Array<[string, string | number, string]> = [
      ['Exam Name *', '', '(e.g. MPSC Group C Mock Test 01)'],
      ['Subject / Course *', '', '(e.g. General Studies)'],
      ['Category * (select from dropdown)', '', '(Select from dropdown)'],
      ['Mode * (select from dropdown)', 'MOCK_TEST', '(Select from dropdown)'],
      ['Duration (minutes) *', 45, '(Minutes, e.g. 45 or 60)'],
      ['Schedule Start Date * (Col B=Date, Col C=Time)', todayStr, '10:00 AM'],
      ['Schedule End Date   * (Col B=Date, Col C=Time)', todayStr, '11:00 AM'],
      ['Total Questions *', 25, '(e.g. 25 or 30 questions)'],
      ['Passing Percentage % (e.g. 40)', 40, '(Minimum % to pass)'],
      ['Positive Marks per Question *', 2, '(Marks awarded for correct answer)'],
      ['Negative Marks per Question *', 0.5, '(Marks deducted for wrong answer, e.g. 0 or 0.5)'],
    ];

    infoRows.forEach((rowVals, i) => {
      const rIdx = i + 3;
      const row = infoSheet.getRow(rIdx);
      row.getCell(1).value = rowVals[0];
      row.getCell(1).font = { bold: true, size: 10 };
      row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCE6F1' } };

      row.getCell(2).value = rowVals[1];
      row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };

      row.getCell(3).value = rowVals[2];
      if (rIdx === 8 || rIdx === 9) {
        row.getCell(3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
      } else {
        row.getCell(3).font = { italic: true, color: { argb: 'FF64748B' }, size: 10 };
      }
    });

    // 2. Hidden Lists Sheet for Dropdowns
    const listsSheet = workbook.addWorksheet('Lists', { state: 'hidden' });
    const dbCategories = await this.prisma.category.findMany({
      where: { isEnabled: true },
      include: { translations: true },
      orderBy: { displayOrder: 'asc' },
    });
    const catNames =
      dbCategories.length > 0
        ? dbCategories.map((c) => c.translations[0]?.name ?? c.slug)
        : ['General Studies', 'Mock Tests', 'Previous Year Papers'];

    const modes = ['MOCK_TEST', 'PREVIOUS_YEAR', 'DAILY_QUIZ', 'STANDARD', 'PRACTICE'];
    const timeSlots: string[] = [];
    for (let h = 7; h <= 20; h++) {
      for (let m = 0; m < 60; m += 15) {
        if (h === 20 && m > 0) break;
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        timeSlots.push(`${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`);
      }
    }

    const dateSlots: string[] = [];
    const baseDate = new Date();
    baseDate.setDate(baseDate.getDate() - 7);
    for (let i = 0; i < 180; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      dateSlots.push(d.toISOString().slice(0, 10));
    }

    const maxLen = Math.max(catNames.length, modes.length, timeSlots.length, dateSlots.length);
    for (let i = 0; i < maxLen; i++) {
      const r = listsSheet.getRow(i + 1);
      if (catNames[i]) r.getCell(1).value = catNames[i];
      if (modes[i]) r.getCell(2).value = modes[i];
      if (timeSlots[i]) r.getCell(3).value = timeSlots[i];
      if (dateSlots[i]) r.getCell(4).value = dateSlots[i];
    }

    // Apply Excel dropdowns on Exam Info
    infoSheet.getCell('B5').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Lists!$A$1:$A$${catNames.length}`],
    };
    infoSheet.getCell('B6').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Lists!$B$1:$B$${modes.length}`],
    };
    infoSheet.getCell('B8').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Lists!$D$1:$D$${dateSlots.length}`],
    };
    infoSheet.getCell('B9').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Lists!$D$1:$D$${dateSlots.length}`],
    };
    infoSheet.getCell('C8').dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Lists!$C$1:$C$${timeSlots.length}`],
    };
      infoSheet.getCell('C9').dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [`Lists!$C$1:$C$${timeSlots.length}`],
      };
    }

    // 3. Single Questions Sheet
    const sheet = workbook.addWorksheet('Questions', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    sheet.columns = [
      { header: 'No.', key: 'no', width: 8 },
      { header: 'Question Text *', key: 'q', width: 45 },
      { header: 'Option A *', key: 'a', width: 24 },
      { header: 'Option B *', key: 'b', width: 24 },
      { header: 'Option C *', key: 'c', width: 24 },
      { header: 'Option D *', key: 'd', width: 24 },
      { header: 'Correct (1-4) *', key: 'ans', width: 16 },
      { header: 'Reason / Explanation', key: 'reason', width: 35 },
    ];

    const headerRow = sheet.getRow(1);
    for (let c = 1; c <= 8; c++) {
      const cell = headerRow.getCell(c);
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
    }

    for (let n = 1; n <= 100; n++) {
      sheet.getRow(n + 1).getCell(1).value = n;
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async listBatches() {
    return this.prisma.importBatch.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getBatch(batchId: string) {
    const batch = await this.prisma.importBatch.findUnique({
      where: { id: batchId },
      include: { errors: { take: 100, orderBy: { rowNumber: 'asc' } } },
    });
    if (!batch) throw new NotFoundException('Import batch not found');
    return batch;
  }

  async createBatchFromRows(
    fileName: string,
    uploadedBy: string,
    rows: Record<string, unknown>[],
  ) {
    return this.prisma.importBatch.create({
      data: {
        fileName,
        uploadedBy,
        status: 'UPLOADED',
        totalRows: rows.length,
        rows: {
          create: rows.map((rawJson, idx) => ({
            rowNumber: idx + 1,
            rawJson: rawJson as never,
            status: 'PENDING',
          })),
        },
      },
    });
  }

  async confirmBatch(batchId: string, rawBody: unknown) {
    const input = importConfirmSchema.parse(rawBody);
    const batch = await this.prisma.importBatch.update({
      where: { id: batchId },
      data: { status: 'QUEUED' },
    });

    await this.importQueue.add(
      'process-import',
      { batchId: batch.id, config: input },
      { jobId: `import-${batch.id}`, attempts: 3, backoff: { type: 'exponential', delay: 2000 } },
    );

    return batch;
  }

  async rollbackBatch(batchId: string) {
    const rows = await this.prisma.importRow.findMany({
      where: { batchId, questionId: { not: null } },
      select: { questionId: true },
    });

    const questionIds = rows
      .map((r) => r.questionId)
      .filter((id): id is string => Boolean(id));

    let deletedCount = 0;
    let preservedCount = 0;

    for (const qId of questionIds) {
      const usedInExam = await this.prisma.examQuestion.findFirst({
        where: { questionVersion: { questionId: qId } },
      });

      if (usedInExam) {
        await this.prisma.question.update({
          where: { id: qId },
          data: { publicationStatus: 'ARCHIVED' },
        });
        preservedCount++;
      } else {
        await this.prisma.question.delete({ where: { id: qId } });
        deletedCount++;
      }
    }

    await this.prisma.importBatch.update({
      where: { id: batchId },
      data: { status: 'ROLLED_BACK' },
    });

    return { deletedCount, preservedCount };
  }

  async exportErrorsCsv(batchId: string): Promise<string> {
    const errors = await this.prisma.importError.findMany({
      where: { batchId },
      orderBy: { rowNumber: 'asc' },
    });

    const lines = ['RowNumber,Field,Message'];
    for (const err of errors) {
      const field = sanitizeCsvCell(err.field ?? '');
      const msg = sanitizeCsvCell(err.message).replace(/"/g, '""');
      lines.push(`${err.rowNumber},"${field}","${msg}"`);
    }
    return lines.join('\n');
  }

  async listPresets() {
    return this.prisma.importMappingPreset.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async savePreset(name: string, mappingJson: Record<string, string>, createdBy: string) {
    return this.prisma.importMappingPreset.upsert({
      where: { name },
      update: { mappingJson },
      create: { name, mappingJson, createdBy },
    });
  }
}
