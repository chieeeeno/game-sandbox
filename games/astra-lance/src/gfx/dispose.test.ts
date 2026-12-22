/** 後始末のテスト。 */
import { BoxGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { disposeTree } from './dispose';

describe('disposeTree', () => {
  it('子孫も含めて、形状と質感をすべて解放する', () => {
    const released: string[] = [];
    const watch = <T extends BoxGeometry | MeshBasicMaterial>(item: T, name: string): T => {
      item.addEventListener('dispose', () => released.push(name));
      return item;
    };
    const root = new Group();
    const child = new Group();
    child.add(new Mesh(watch(new BoxGeometry(), '形状A'), watch(new MeshBasicMaterial(), '質感A')));
    root.add(child, new InstancedMesh(watch(new BoxGeometry(), '形状B'), watch(new MeshBasicMaterial(), '質感B'), 3));
    disposeTree(root);
    expect(released.sort()).toEqual(['形状A', '形状B', '質感A', '質感B'].sort());
  });
});
