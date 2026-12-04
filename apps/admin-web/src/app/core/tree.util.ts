/** 树形节点最小结构：与后端 `parentId` 扁平列表对齐。 */
export interface TreeNode {
  id: number;
  parentId: number;
  sort?: number;
  children?: TreeNode[];
}

/**
 * 把后端返回的扁平列表组装成树。
 *
 * 芋道的 `/system/menu/list`、`/system/dept/list` 等接口返回的都是扁平数组，
 * 旧 Vue 前端用 `handleTree` 在前端组装，这里保持同样的做法。
 * 同一层级按 `sort` 升序、再按 `id` 升序排列。
 */
export function buildTree<T extends TreeNode>(list: T[]): T[] {
  const nodes = new Map<number, T>();
  for (const item of list) {
    nodes.set(item.id, { ...item, children: [] });
  }

  const roots: T[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children!.push(node);
    else roots.push(node);
  }

  const compare = (a: T, b: T) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id;
  for (const node of nodes.values()) {
    const children = node.children as T[] | undefined;
    if (children?.length) children.sort(compare);
    else delete node.children;
  }

  return roots.sort(compare);
}
