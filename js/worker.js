import { generate, survey } from './track.js?v=16';
import { validate } from './slotcar.js?v=16';
export function make(room, seed) { return generate(room, seed, validate); }
if (typeof document === 'undefined') globalThis.onmessage = ({ data: { room, seed, id } }) => { const tr = make(room, seed); postMessage({ id, tr, why: tr ? null : survey(room) }); };
