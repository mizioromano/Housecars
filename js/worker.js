import { generate } from './track.js?v=6';
import { validate } from './slotcar.js?v=6';
export function make(room, seed) { let tr = null; for (let k = 0; k < 2 && !tr; k++) tr = generate(room, seed + k * 101, validate); return tr; }
if (typeof document === 'undefined') onmessage = ({ data: { room, seed, id } }) => postMessage({ id, tr: make(room, seed) });
