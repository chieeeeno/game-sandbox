/** 湯気・パンくず・紙ふぶきなどの、小さな絵。1 単位四方を 100 目盛りとして描く。 */
import { INK, radial, uid } from './svg';
import type { Art } from './svg';

/** すべての種類。 */
export const PARTICLE_KINDS = ['puff', 'smoke', 'star', 'spark', 'ring', 'glow', 'dot', 'confetti', 'heart', 'crumb', 'corn', 'coin', 'claw', 'streak', 'petal', 'snow', 'leaf', 'bubble'] as const;

/** 粒の種類。 */
export type ParticleKind = (typeof PARTICLE_KINDS)[number];

const plain = (body: string): Art => ({ body, box: { x: -55, y: -55, w: 110, h: 110 }, unit: 100 });

const STAR = 'M0 -46L13 -15L46 -13L20 8L29 41L0 22L-29 41L-20 8L-46 -13L-13 -15Z';

/** 粒の絵を描く。白く描いておき、使うときに色をつける物もある。 */
export function particleArt(kind: ParticleKind): Art {
  switch (kind) {
    case 'puff':
      return plain(`<g fill="#fff" stroke="${INK}" stroke-width="7"><circle cx="-20" cy="6" r="22"/><circle cx="20" cy="8" r="20"/><circle cx="2" cy="-16" r="24"/><circle cx="2" cy="18" r="20"/></g><g fill="#fff"><circle cx="-20" cy="6" r="19"/><circle cx="20" cy="8" r="17"/><circle cx="2" cy="-16" r="21"/><circle cx="2" cy="18" r="17"/></g><path d="M-26 14q18 20 44 8" stroke="#eee4d6" stroke-width="7" fill="none" stroke-linecap="round"/>`);
    case 'smoke': {
      const id = uid('v');
      return plain(`<defs>${radial(id, [[0, '#fff', 0.95], [0.6, '#fff', 0.7], [1, '#fff', 0]])}</defs><circle r="50" fill="url(#${id})"/>`);
    }
    case 'star':
      return plain(`<path d="${STAR}" fill="#ffe066" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`);
    case 'spark':
      return plain('<path d="M0 -50Q5 -5 50 0Q5 5 0 50Q-5 5 -50 0Q-5 -5 0 -50Z" fill="#fff"/>');
    case 'ring':
      return plain('<circle r="46" fill="none" stroke="#fff" stroke-width="8"/>');
    case 'glow': {
      const id = uid('v');
      return plain(`<defs>${radial(id, [[0, '#fff', 1], [0.25, '#fff', 0.75], [1, '#fff', 0]])}</defs><circle r="52" fill="url(#${id})"/>`);
    }
    case 'dot':
      return plain('<circle r="40" fill="#fff"/>');
    case 'confetti':
      return plain('<rect x="-30" y="-17" width="60" height="34" rx="6" fill="#fff"/>');
    case 'heart':
      return plain(`<path d="M0 42C-60 0 -44 -44 -18 -40Q-4 -38 0 -22Q4 -38 18 -40C44 -44 60 0 0 42Z" fill="#ff8fa8" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`);
    case 'crumb':
      // 白く描いて、パンの色に染める
      return plain(`<path d="M-34 -14C-30 -40 6 -44 22 -30C44 -22 40 12 26 26C8 42 -26 36 -36 16Z" fill="#fff" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>`);
    case 'corn':
      return plain(`<path d="M-8 34C-40 38 -48 8 -26 -4C-40 -34 -6 -48 6 -28C28 -46 50 -18 32 0C50 18 28 44 8 28Z" fill="#fffbe6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-14 2Q-4 -8 4 2Q12 -6 18 4M-6 16Q4 10 10 18" fill="none" stroke="#f2c94c" stroke-width="6" stroke-linecap="round"/>`);
    case 'coin':
      return plain(`<circle r="42" fill="#ffc93c" stroke="${INK}" stroke-width="8"/><circle r="29" fill="#ffe38a"/><path d="M-16 6C-20 -14 -8 -20 0 -19C8 -20 20 -14 16 6C15 14 -15 14 -16 6Z" fill="#e79a2c"/>`);
    case 'petal':
      return plain('<path d="M0 -44C-40 -30 -38 26 0 44C38 26 40 -30 0 -44Z" fill="#ffc2d4" stroke="#e58aa8" stroke-width="5" stroke-linejoin="round"/><path d="M0 -30Q-6 4 0 30" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>');
    case 'snow':
      return plain('<circle r="42" fill="#fff"/><circle r="42" fill="none" stroke="#b9d3ea" stroke-width="6" opacity="0.7"/>');
    case 'leaf':
      return plain(`<path d="M0 46L-3 24C-16 32 -30 28 -32 20L-22 14C-38 8 -46 -6 -44 -14L-26 -12C-32 -24 -28 -36 -22 -40L-12 -26C-10 -40 -4 -48 0 -50C4 -48 10 -40 12 -26L22 -40C28 -36 32 -24 26 -12L44 -14C46 -6 38 8 22 14L32 20C30 28 16 32 3 24Z" fill="#ff9d4a" stroke="#a8551f" stroke-width="5" stroke-linejoin="round"/><path d="M0 24V-26M0 6L-20 -6M0 6L20 -6" fill="none" stroke="#d87428" stroke-width="4" stroke-linecap="round"/>`);
    case 'bubble':
      return plain('<circle r="42" fill="#fff" opacity="0.32"/><circle r="42" fill="none" stroke="#fff" stroke-width="6"/><path d="M-26 -12Q-22 -28 -8 -30" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="18" cy="18" r="5" fill="#fff"/>');
    case 'claw':
      return plain('<path d="M-34 -46Q-26 0 -44 44Q-14 4 -34 -46ZM2 -50Q12 0 -8 50Q24 4 2 -50ZM38 -44Q46 0 28 42Q58 4 38 -44Z" fill="#fff"/>');
    case 'streak':
      return plain('<path d="M-52 0Q0 -9 52 0Q0 9 -52 0Z" fill="#fff"/>');
  }
}
