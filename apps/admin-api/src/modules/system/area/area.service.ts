import * as fs from 'node:fs';
import * as path from 'node:path';

import { Injectable } from '@nestjs/common';

/** 地区节点，对应芋道 Area */
interface AreaNode {
  id: number;
  name: string;
  type: number;
  parentId: number;
  parent?: AreaNode;
  children: AreaNode[];
}

/** 地区树响应节点，对应芋道 AreaNodeRespVO */
export interface AreaNodeRespVo {
  id: number;
  name: string;
  children: AreaNodeRespVo[];
}

const ID_GLOBAL = 0;
const ID_CHINA = 1;
const HEADER_LENGTH = 256;
const VECTOR_INDEX_SIZE = 512 * 1024;
const SEGMENT_SIZE = 14;

/**
 * 地区 Service，对应芋道 AreaUtils / IPUtils。
 * 地区数据来自 area.csv，IP 归属地查询使用 ip2region.xdb（数据字段为地区编号）。
 */
@Injectable()
export class AreaService {
  private readonly areas = new Map<number, AreaNode>();

  private readonly xdb: Buffer;

  constructor() {
    this.loadAreas();
    this.xdb = fs.readFileSync(path.join(__dirname, 'ip2region.xdb'));
  }

  /** 获得中国下的地区树 */
  getAreaTree(): AreaNodeRespVo[] {
    const china = this.areas.get(ID_CHINA);
    if (!china) {
      return [];
    }
    return china.children.map((child) => this.convertNode(child));
  }

  /** 获得 IP 对应的地区名，对应芋道 AreaController#getAreaByIp */
  getAreaNameByIp(ip: string): string {
    const areaId = this.searchAreaId(ip);
    if (areaId === null) {
      return '未知';
    }
    const area = this.areas.get(areaId);
    if (!area) {
      return '未知';
    }
    return this.formatArea(area.id) ?? '未知';
  }

  private loadAreas(): void {
    this.areas.set(ID_GLOBAL, {
      id: ID_GLOBAL,
      name: '全球',
      type: 0,
      parentId: -1,
      children: [],
    });
    const content = fs.readFileSync(path.join(__dirname, 'area.csv'), 'utf8');
    const lines = content.split(/\r?\n/).slice(1);
    for (const line of lines) {
      if (!line.trim()) {
        continue;
      }
      const [idText, name, typeText, parentIdText] = line.split(',');
      const area: AreaNode = {
        id: Number(idText),
        name: name ?? '',
        type: Number(typeText),
        parentId: Number(parentIdText),
        children: [],
      };
      this.areas.set(area.id, area);
    }
    for (const area of this.areas.values()) {
      if (area.id === ID_GLOBAL) {
        continue;
      }
      const parent = this.areas.get(area.parentId);
      if (!parent) {
        continue;
      }
      area.parent = parent;
      parent.children.push(area);
    }
  }

  private convertNode(node: AreaNode): AreaNodeRespVo {
    return {
      id: node.id,
      name: node.name,
      children: node.children.map((child) => this.convertNode(child)),
    };
  }

  /** 格式化地区全路径，中国节点不展示，例如：江苏省 南京市 */
  private formatArea(id: number): string | null {
    const area = this.areas.get(id);
    if (!area) {
      return null;
    }
    let current: AreaNode = area;
    let result = '';
    for (let i = 0; i < 10; i += 1) {
      result = `${current.name}${result}`;
      const parent: AreaNode | undefined = current.parent;
      if (!parent || parent.id === ID_GLOBAL || parent.id === ID_CHINA) {
        break;
      }
      result = ` ${result}`;
      current = parent;
    }
    return result;
  }

  /** 查询 IP 对应的地区编号，返回 null 表示未命中或 IP 非法 */
  private searchAreaId(ip: string): number | null {
    const ipValue = this.parseIpv4(ip);
    if (ipValue === null) {
      return null;
    }
    const vectorIndex = this.xdb.subarray(HEADER_LENGTH, HEADER_LENGTH + VECTOR_INDEX_SIZE);
    const il0 = (ipValue >>> 24) & 0xff;
    const il1 = (ipValue >>> 16) & 0xff;
    const vectorOffset = il0 * 256 * 8 + il1 * 8;
    const startPtr = vectorIndex.readUInt32LE(vectorOffset);
    const endPtr = vectorIndex.readUInt32LE(vectorOffset + 4);
    let low = 0;
    let high = Math.floor((endPtr - startPtr) / SEGMENT_SIZE);
    while (low <= high) {
      const mid = (low + high) >> 1;
      const offset = startPtr + mid * SEGMENT_SIZE;
      const startIp = this.xdb.readUInt32LE(offset);
      const endIp = this.xdb.readUInt32LE(offset + 4);
      if (ipValue < startIp) {
        high = mid - 1;
      } else if (ipValue > endIp) {
        low = mid + 1;
      } else {
        const dataLength = this.xdb.readUInt16LE(offset + 8);
        const dataPtr = this.xdb.readUInt32LE(offset + 10);
        const text = this.xdb.subarray(dataPtr, dataPtr + dataLength).toString('utf8').trim();
        if (!/^\d+$/.test(text)) {
          return null;
        }
        return Number(text);
      }
    }
    return null;
  }

  private parseIpv4(ip: string): number | null {
    const parts = ip.trim().split('.');
    if (parts.length !== 4) {
      return null;
    }
    let value = 0;
    for (const part of parts) {
      if (!/^\d{1,3}$/.test(part)) {
        return null;
      }
      const octet = Number(part);
      if (octet > 255) {
        return null;
      }
      value = ((value << 8) | octet) >>> 0;
    }
    return value;
  }
}
