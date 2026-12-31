// Geometria piana di base.
export function insidePoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function distPoly(x, z, poly) {
  let d = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return d;
}

/** Il punto è nel varco della porta? d: centro x,z, normale nx,nz, larghezza w; n0…n1 profondità lungo la normale. */
export function doorAt(d, x, z, n0 = -.3, n1 = .3) { const a = x - d.x, b = z - d.z, n = a * d.nx + b * d.nz; return n > n0 && n < n1 && Math.abs(-a * d.nz + b * d.nx) < d.w / 2; }
/** Muri con i varchi delle porte aperti: [[x,z,x,z]…]. */
export function openWalls(walls, doors) {
  let out = walls;
  for (const d of doors || []) out = out.flatMap(([ax, az, bx, bz]) => {
    const l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l, n = (ax - d.x) * d.nx + (az - d.z) * d.nz, tx = -d.nz, tz = d.nx, k = ux * tx + uz * tz;
    if (Math.abs(k) < .9 || Math.abs(n) > .4) return [[ax, az, bx, bz]];
    const c = ((d.x - ax) * ux + (d.z - az) * uz), a = c - d.w / 2, b = c + d.w / 2; if (b < 0 || a > l) return [[ax, az, bx, bz]]; const r = [];
    if (a > .03) r.push([ax, az, ax + ux * a, az + uz * a]); if (b < l - .03) r.push([ax + ux * b, az + uz * b, bx, bz]); return r;
  });
  return out;
}
