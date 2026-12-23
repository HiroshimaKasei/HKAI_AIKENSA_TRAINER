/* Colours and selection geometry of the annotation editor; no page access, so it is tested on its own. */
var labelSelection = (() => {
  // Same palette and order as run-results.js: classes are sorted by name in both, so a label normally has
  // the same colour while annotating and in the results of a model trained on it.
  const COLORS = ["#4cc9f0", "#f72585", "#ffd166", "#06d6a0", "#f8961e", "#b388ff", "#90be6d", "#ef476f", "#4895ef", "#ff9f1c"];
  const colorOf = (label, labels) => COLORS[Math.max(0, labels.indexOf(label)) % COLORS.length];

  function bounds({shape_type: kind, points}) {
    if (kind === "circle") {
      const [[x, y], edge] = points, r = Math.hypot(edge[0] - x, edge[1] - y);
      return [x - r, y - r, x + r, y + r];
    }
    const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  // Indices of the shapes a selection box touches; they need not be fully inside.
  function inBox(shapes, a, b) {
    const box = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
    return shapes.flatMap((shape, index) => {
      const [left, top, right, bottom] = bounds(shape);
      return left <= box[2] && right >= box[0] && top <= box[3] && bottom >= box[1] ? [index] : [];
    });
  }

  // Where a shape can be grabbed to reshape it; x and y are the indices of the points that hold these coordinates.
  // A rectangle is stored as two points, but all four corners can be dragged.
  function handles({shape_type: kind, points}) {
    if (kind !== "rectangle") return points.map((point, index) => ({x: index, y: index, point}));
    return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => ({x, y, point: [points[x][0], points[y][1]]}));
  }

  // The nearest handle within reach, or null. On a small box the reach is shorter, so the box can still be moved.
  function handleAt(shape, point, reach) {
    if (shape.shape_type === "rectangle") {
      const [left, top, right, bottom] = bounds(shape);
      reach = Math.min(reach, Math.min(right - left, bottom - top) / 4);
    }
    const distance = handle => Math.hypot(point[0] - handle.point[0], point[1] - handle.point[1]);
    const nearest = handles(shape).reduce((a, b) => distance(b) < distance(a) ? b : a);
    return distance(nearest) <= reach ? nearest : null;
  }

  // How far shapes can move together before one of their points would leave the image.
  function limitMove(shapes, dx, dy, width, height) {
    const xs = shapes.flatMap(shape => shape.points.map(point => point[0]));
    const ys = shapes.flatMap(shape => shape.points.map(point => point[1]));
    const limit = (delta, values, size) => Math.max(-Math.min(...values), Math.min(size - 1 - Math.max(...values), delta));
    return [limit(dx, xs, width), limit(dy, ys, height)];
  }

  // Selected indices after some shapes were removed.
  function afterRemoval(selected, removed) {
    const gone = new Set(removed);
    return selected.filter(index => !gone.has(index)).map(index => index - removed.filter(other => other < index).length);
  }

  return {COLORS, colorOf, bounds, inBox, handles, handleAt, limitMove, afterRemoval};
})();
if (typeof module !== "undefined") module.exports = labelSelection;
