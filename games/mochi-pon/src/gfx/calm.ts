/** 端末で「視差効果を減らす」が選ばれているか。画面の揺れや急な寄りで酔う人のために、控えめな演出に切り替える。 */
export function prefersCalm(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
