/** 煙・破片・花びらなどの、小さな絵。1 メートル四方を 100 目盛りとして描く。 */
import { INK, radial, uid } from './svg';
import type { Art } from './svg';

/** 粒の種類。 */
export type ParticleKind =
  | 'puff' | 'smoke' | 'star' | 'spark' | 'leaf' | 'splinter' | 'shard' | 'chip' | 'petal' | 'sprig' | 'ring' | 'flake' | 'glow' | 'dot' | 'streak' | 'confetti' | 'heart' | 'bubble' | 'wedge' | 'maple' | 'drop' | 'stalk' | 'yolk';

const box = { x: -55, y: -55, w: 110, h: 110 };
const plain = (body: string): Art => ({ body, box, unit: 100 });

const STAR = 'M0 -46L13 -15L46 -13L20 8L29 41L0 22L-29 41L-20 8L-46 -13L-13 -15Z';

/** 粒の絵を描く。白く描いておき、使うときに色をつける物もある。 */
export function particleArt(kind: ParticleKind): Art {
  switch (kind) {
    case 'puff':
      return plain(`<g fill="#fff" stroke="${INK}" stroke-width="7"><circle cx="-20" cy="6" r="22"/><circle cx="20" cy="8" r="20"/><circle cx="2" cy="-16" r="24"/><circle cx="2" cy="18" r="20"/></g><g fill="#fff"><circle cx="-20" cy="6" r="19"/><circle cx="20" cy="8" r="17"/><circle cx="2" cy="-16" r="21"/><circle cx="2" cy="18" r="17"/></g><path d="M-26 14q18 20 44 8" stroke="#dfe7ee" stroke-width="7" fill="none" stroke-linecap="round"/>`);
    case 'smoke': {
      const id = uid('v');
      return plain(`<defs>${radial(id, [[0, '#fff', 0.95], [0.6, '#fff', 0.7], [1, '#fff', 0]])}</defs><circle r="50" fill="url(#${id})"/>`);
    }
    case 'star':
      return plain(`<path d="${STAR}" fill="#ffe066" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`);
    case 'spark':
      return plain('<path d="M0 -50Q5 -5 50 0Q5 5 0 50Q-5 5 -50 0Q-5 -5 0 -50Z" fill="#fff"/>');
    case 'leaf':
      return plain(`<path d="M-40 26Q-46 -34 34 -40Q40 34 -26 30Z" fill="#7cc653" stroke="#47802f" stroke-width="7" stroke-linejoin="round"/><path d="M-46 38Q-14 6 18 -24" stroke="#47802f" stroke-width="6" fill="none" stroke-linecap="round"/>`);
    case 'splinter':
      return plain('<path d="M-46 -8L30 -17L47 -3L26 14L-38 13Z" fill="#e6ad68" stroke="#8a552e" stroke-width="7" stroke-linejoin="round"/>');
    case 'shard':
      return plain('<path d="M-28 -30L20 -40L38 6L-6 42Z" fill="#cdf1fb" fill-opacity="0.92" stroke="#5aa9cd" stroke-width="6" stroke-linejoin="round"/><path d="M-10 -20L6 12" stroke="#fff" stroke-width="8" stroke-linecap="round"/>');
    case 'chip':
      return plain('<path d="M-32 -20L10 -36L38 -6L22 30L-26 26Z" fill="#b3b5c6" stroke="#5e6179" stroke-width="7" stroke-linejoin="round"/>');
    case 'petal':
      return plain('<path d="M0 44C-42 18 -36 -34 -10 -42L0 -30L10 -42C36 -34 42 18 0 44Z" fill="#ffc1d1"/><path d="M0 34Q-4 4 0 -20" stroke="#ff9db5" stroke-width="5" fill="none" stroke-linecap="round"/>');
    case 'sprig':
      return plain('<path d="M-6 44Q-40 0 0 -46Q40 0 6 44Z" fill="#a8d983" stroke="#5c9a3c" stroke-width="6"/><path d="M0 40V-24" stroke="#5c9a3c" stroke-width="5"/>');
    case 'ring':
      return plain('<circle r="46" fill="none" stroke="#fff" stroke-width="8"/>');
    case 'flake':
      return plain('<circle r="38" fill="#fff"/>');
    case 'glow': {
      const id = uid('v');
      return plain(`<defs>${radial(id, [[0, '#fff', 1], [0.25, '#fff', 0.75], [1, '#fff', 0]])}</defs><circle r="52" fill="url(#${id})"/>`);
    }
    case 'dot':
      return plain(`<circle r="42" fill="#fff" stroke="${INK}" stroke-width="12" stroke-opacity="0.55"/>`);
    case 'streak':
      return plain('<path d="M-52 0Q0 -9 52 0Q0 9 -52 0Z" fill="#fff"/>');
    case 'bubble': {
      const id = uid('v');
      return plain(`<defs>${radial(id, [[0, '#fff', 0.05], [0.72, '#d8f4ff', 0.18], [1, '#fff', 0.75]])}</defs><circle r="46" fill="url(#${id})" stroke="#fff" stroke-width="4" stroke-opacity="0.8"/><path d="M-28 -14Q-24 -30 -8 -34" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="20" cy="22" r="4" fill="#fff"/>`);
    }
    case 'wedge':
      // スイカのかけら
      return plain('<path d="M-42 -22L42 -30Q34 34 -6 40Q-34 24 -42 -22Z" fill="#ff6f6f" stroke="#2c5f35" stroke-width="7" stroke-linejoin="round"/><path d="M38 -14Q28 26 -4 34Q-26 20 -34 -4" fill="none" stroke="#c9f0a8" stroke-width="7" stroke-linecap="round"/><g fill="#43291f"><circle cx="-14" cy="-8" r="4"/><circle cx="8" cy="-10" r="4"/><circle cx="-2" cy="10" r="4"/></g>');
    case 'maple':
      // 色をつけて使うので、白く描く
      return plain('<path d="M0 44L-5 19L-25 29L-21 13L-46 8L-33 -4L-44 -25L-21 -19L-15 -33L-8 -23L0 -50L8 -23L15 -33L21 -19L44 -25L33 -4L46 8L21 13L25 29L5 19Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M0 36V-30M0 6L-26 -9M0 6L26 -9" fill="none" stroke="#000" stroke-opacity="0.2" stroke-width="4" stroke-linecap="round"/>');
    case 'drop':
      // お湯のしずく
      return plain('<path d="M0 -44Q34 4 18 28Q0 46 -18 28Q-34 4 0 -44Z" fill="#d9f7ff" stroke="#6fc4e0" stroke-width="7" stroke-linejoin="round"/><path d="M-10 14q-2 10 8 14" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>');
    case 'stalk':
      // わらくず
      return plain('<path d="M-46 8Q0 -14 46 -6" fill="none" stroke="#9a6f22" stroke-width="17" stroke-linecap="round"/><path d="M-46 8Q0 -14 46 -6" fill="none" stroke="#f8dc7c" stroke-width="8" stroke-linecap="round"/>');
    case 'yolk':
      // 温泉たまごのかけら。白身から黄身がのぞく
      return plain('<path d="M-40 -8C-44 -34 -14 -44 6 -38C34 -36 46 -12 38 10C34 34 6 42 -14 34C-36 32 -46 12 -40 -8Z" fill="#fffaf0" stroke="#a07a55" stroke-width="7" stroke-linejoin="round"/><circle cx="2" cy="0" r="18" fill="#ffb52e"/><path d="M-6 -8q4 -5 10 -4" fill="none" stroke="#fff3c0" stroke-width="5" stroke-linecap="round"/>');
    case 'confetti':
      return plain('<rect x="-30" y="-17" width="60" height="34" rx="6" fill="#fff"/>');
    case 'heart':
      return plain(`<path d="M0 42C-60 0 -44 -44 -18 -40Q-4 -38 0 -22Q4 -38 18 -40C44 -44 60 0 0 42Z" fill="#ff8fa8" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`);
  }
}

/** すべての種類。 */
export const PARTICLE_KINDS: readonly ParticleKind[] = ['puff', 'smoke', 'star', 'spark', 'leaf', 'splinter', 'shard', 'chip', 'petal', 'sprig', 'ring', 'flake', 'glow', 'dot', 'streak', 'confetti', 'heart', 'bubble', 'wedge', 'maple', 'drop', 'stalk', 'yolk'];
