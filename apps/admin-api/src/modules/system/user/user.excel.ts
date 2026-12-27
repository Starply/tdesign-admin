import { buildExcelBuffer, readExcelRows, type ExcelColumn } from '../../../common/utils/excel.util';

/** 用户导入行，对应芋道 UserImportExcelVO */
export interface UserImportRow {
  username: string;
  nickname?: string;
  deptId?: number;
  email?: string;
  mobile?: string;
  sex?: number;
  status?: number;
}

const SEX_LABEL_TO_VALUE: Record<string, number> = { 男: 1, 女: 2, 未知: 0 };
const STATUS_LABEL_TO_VALUE: Record<string, number> = { 开启: 0, 关闭: 1 };

/** 生成用户导入模板，与 Java UserController.importTemplate 保持一致 */
export async function buildUserImportTemplate(): Promise<Buffer> {
  const columns: ExcelColumn<Record<string, unknown>>[] = [
    { header: '登录名称', key: 'username', width: 20 },
    { header: '用户名称', key: 'nickname', width: 20 },
    { header: '部门编号', key: 'deptId', width: 14 },
    { header: '用户邮箱', key: 'email', width: 26 },
    { header: '手机号码', key: 'mobile', width: 18 },
    { header: '用户性别', key: 'sex', width: 12 },
    { header: '账号状态', key: 'status', width: 12 },
  ];
  const rows = [
    {
      username: 'yunai',
      nickname: '芋道',
      deptId: 1,
      email: 'yunai@iocoder.cn',
      mobile: '15601691300',
      sex: '男',
      status: '开启',
    },
    {
      username: 'yuanma',
      nickname: '源码',
      deptId: 2,
      email: 'yuanma@iocoder.cn',
      mobile: '15601701300',
      sex: '女',
      status: '关闭',
    },
  ];
  return buildExcelBuffer('用户列表', columns, rows);
}

/** 解析用户导入 Excel 文件内容 */
export async function parseUserImportFile(buffer: Buffer): Promise<UserImportRow[]> {
  const rawRows = await readExcelRows(buffer);
  return rawRows.map((record) => ({
    username: (record['登录名称'] ?? '').trim(),
    nickname: record['用户名称'],
    deptId: parseOptionalInt(record['部门编号']),
    email: record['用户邮箱'],
    mobile: record['手机号码'],
    sex: parseDictValue(record['用户性别'], SEX_LABEL_TO_VALUE),
    status: parseDictValue(record['账号状态'], STATUS_LABEL_TO_VALUE),
  }));
}

function parseOptionalInt(value: string | undefined): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const text = value.trim();
  if (!text) {
    return undefined;
  }
  if (!/^-?\d+$/.test(text)) {
    return undefined;
  }
  return Number(text);
}

function parseDictValue(
  value: string | undefined,
  labels: Record<string, number>,
): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const text = value.trim();
  if (!text) {
    return undefined;
  }
  if (text in labels) {
    return labels[text];
  }
  if (/^-?\d+$/.test(text)) {
    return Number(text);
  }
  return undefined;
}
