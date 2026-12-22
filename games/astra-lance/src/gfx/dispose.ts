/** 使い終わった表示物の後始末。 */
import type { Material, Object3D } from 'three';
import { InstancedMesh, Mesh } from 'three';

/**
 * 表示物とその子孫が持つ形状と質感を、GPU のメモリから解放する。
 * 模様（テクスチャ）は使い回しているので解放しない。
 * @param root 対象の表示物
 */
export function disposeTree(root: Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    const materials = (Array.isArray(node.material) ? node.material : [node.material]) as Material[];
    for (const material of materials) material.dispose();
    if (node instanceof InstancedMesh) node.dispose();
  });
}
