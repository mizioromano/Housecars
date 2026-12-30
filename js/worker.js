import { generate } from './track.js';
import { validate } from './slotcar.js';
export function make(room, seed) {
  let tr = null; for (let k = 0; k < 4 && !tr; k++) tr = generate(room, seed + k * 101, validate);
  return tr || generate({ ...room, obstacles: room.obstacles.filter(o => o.tall), player: null }, seed, validate); // stanza difficile: ignora i mobili bassi
}
if (typeof document === 'undefined') onmessage = ({ data: { room, seed, id } }) => postMessage({ id, tr: make(room, seed) });
