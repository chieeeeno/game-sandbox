/** ゲームの入口。 */
import { startViewer } from './dev/viewer';

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (canvas) startViewer(canvas, window.location.hash.replace('#viewer-', '') || 'player');
