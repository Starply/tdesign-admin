import type { Response } from 'express';
import * as ExcelJS from 'exceljs';

/** Excel 列定义 */
export interface ExcelColumn<T> {
  header: string;
  key: keyof T & string;
  width?: number;
  /** 自定义单元格输出值，默认为行对象同名字段 */
  value?: (row: T) => unknown;
}

/** 生成 xlsx 文件内容，对应芋道 ExcelUtils.write（默认写出 xlsx 格式） */
export async function buildExcelBuffer<T>(
  sheetName: string,
  columns: ExcelColumn<T>[],
  rows: T[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = columns.map((column) => ({
    header: column.header,
    key: column.key,
    width: column.width ?? 20,
  }));
  for (const row of rows) {
    const record: Record<string, unknown> = {};
    for (const column of columns) {
      const value = column.value ? column.value(row) : row[column.key];
      if (value === null || value === undefined) {
        record[column.key] = '';
      } else if (typeof value === 'bigint') {
        record[column.key] = Number(value);
      } else if (value instanceof Date) {
        record[column.key] = value.toISOString();
      } else {
        record[column.key] = value;
      }
    }
    sheet.addRow(record);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/** 以附件形式输出 Excel，文件头与 Java ExcelUtils 保持一致 */
export function sendExcel(response: Response, filename: string, buffer: Buffer): void {
  response.setHeader('Content-Disposition', `attachment;filename=${encodeURIComponent(filename)}`);
  response.setHeader('Content-Type', 'application/vnd.ms-excel;charset=UTF-8');
  response.setHeader('Content-Length', String(buffer.length));
  response.end(buffer);
}

/** 读取 Excel 首个工作表，按表头中文名转为键值对，并跳过完全空行 */
export async function readExcelRows(
  buffer: Buffer,
): Promise<Array<Record<string, string>>> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return [];
  }
  const headers = new Map<number, string>();
  const headerRow = sheet.getRow(1);
  headerRow.eachCell((cell, colNumber) => {
    const text = cellText(cell).trim();
    if (text) {
      headers.set(colNumber, text);
    }
  });
  const rows: Array<Record<string, string>> = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      return;
    }
    const record: Record<string, string> = {};
    let hasValue = false;
    for (const [colNumber, header] of headers) {
      const value = cellText(row.getCell(colNumber)).trim();
      record[header] = value;
      if (value) {
        hasValue = true;
      }
    }
    if (hasValue) {
      rows.push(record);
    }
  });
  return rows;
}

function cellText(cell: ExcelJS.Cell): string {
  const value = cell.value;
  if (value === null || value === undefined) {
    return '';
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') {
      return value.text;
    }
    if ('result' in value && value.result !== undefined && value.result !== null) {
      return String(value.result);
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((item) => item.text).join('');
    }
    return String(cell.text ?? '');
  }
  return String(value);
}
