/* Perspective-correct picks on actual compiled assembly triangles. */
(function (root) {
  'use strict';
  function point(value) {
    return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
  }
  function pick(assembly, projected, x, y) {
    if (assembly?.kind !== 'adigun-live-native-assembly' || assembly.version !== 1 || assembly.units !== 'mm' ||
        !Array.isArray(assembly.vertices) || assembly.vertices.length > 100000 ||
        !Array.isArray(assembly.triangles) || assembly.triangles.length > 200000 ||
        !Array.isArray(assembly.instances) || assembly.instances.length > 10000 ||
        !Array.isArray(projected) || projected.length !== assembly.vertices.length || !Number.isFinite(x) || !Number.isFinite(y)) {
      throw Error('Invalid source surface-pick context');
    }
    let best = null;
    for (let index = 0; index < assembly.triangles.length; index++) {
      const triangle = assembly.triangles[index];
      if (!Array.isArray(triangle) || triangle.length !== 3 || triangle.some(i => !Number.isSafeInteger(i) || i < 0 || i >= projected.length)) {
        throw Error('Invalid source triangle index');
      }
      const [a, b, c] = triangle.map(i => projected[i]);
      if (![a, b, c].every(p => point(p) && p[2] > 0)) continue;
      const denominator = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (!Number.isFinite(denominator) || Math.abs(denominator) < 1e-10) continue;
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / denominator;
      const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / denominator;
      const w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      const inverse = [u / a[2], v / b[2], w / c[2]], sum = inverse.reduce((n, v) => n + v, 0), depth = 1 / sum;
      if (!(Number.isFinite(depth) && depth > 0) || best && depth >= best.depth_mm) continue;
      best = {global_triangle: index, depth_mm: depth, barycentric: inverse.map(n => n / sum)};
    }
    if (!best) return null;
    // Keep an occluding authored plate in the nearest-hit calculation. It is
    // not a component: never pick a component through that plate.
    const owners = assembly.instances.filter(row => Number.isSafeInteger(row.first_triangle) && Number.isSafeInteger(row.triangle_count) &&
      row.first_triangle >= 0 && row.triangle_count > 0 && best.global_triangle >= row.first_triangle && best.global_triangle < row.first_triangle + row.triangle_count);
    if (!owners.length) return null;
    if (owners.length !== 1) throw Error('Ambiguous source triangle ownership');
    const owner = owners[0], vertices = assembly.triangles[best.global_triangle].map(i => assembly.vertices[i]);
    if (!vertices.every(point)) throw Error('Invalid source world vertices');
    const world_mm = [0, 1, 2].map(axis => vertices.reduce((n, p, i) => n + p[axis] * best.barycentric[i], 0));
    const ab = vertices[1].map((n, i) => n - vertices[0][i]), ac = vertices[2].map((n, i) => n - vertices[0][i]);
    const normal = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]], length = Math.hypot(...normal);
    if (!world_mm.every(Number.isFinite) || !(Number.isFinite(length) && length > 0)) throw Error('Degenerate source surface');
    return {...best, instance_uuid: owner.instance_uuid, catalog_id: owner.catalog_id, source_sha256: owner.source_sha256,
      mesh_sha256: owner.mesh_sha256, triangle_index: best.global_triangle - owner.first_triangle, world_mm,
      normal_world: normal.map(n => n / length)};
  }
  const api = {pick};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AdigunSurfaceHit = api;
})(globalThis);
