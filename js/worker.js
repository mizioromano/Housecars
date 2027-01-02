import { generate, survey } from './track.js?v=13';
import { validate } from './slotcar.js?v=13';
export function make(room, seed) { return generate(room, seed, validate); }
if (typeof document === 'undefined') globalThis.onmessage = ({ data: { room, seed, id } }) => { const tr = make(room, seed); postMessage({ id, tr, why: tr ? null : survey(room) }); };
