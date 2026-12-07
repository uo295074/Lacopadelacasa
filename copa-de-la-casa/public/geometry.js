export const CUTS = [
  [[.09,.25],[.27,.13],[.44,.21],[.55,.14],[.81,.22],[.91,.37],[.75,.52],[.88,.75],[.69,.86],[.48,.72],[.27,.89],[.12,.71],[.22,.49]],
  [[.12,.23],[.39,.14],[.43,.34],[.68,.22],[.88,.34],[.9,.61],[.66,.82],[.52,.68],[.35,.86],[.17,.77],[.23,.54],[.1,.45]],
];

export const COURSES = [
  [[.1,.82],[.32,.82],[.32,.54],[.14,.54],[.14,.23],[.58,.23],[.58,.67],[.79,.67],[.79,.13],[.9,.13]],
  [[.12,.16],[.12,.48],[.38,.48],[.38,.19],[.66,.19],[.66,.41],[.86,.41],[.86,.8],[.54,.8],[.54,.56],[.28,.56],[.28,.82],[.11,.82]],
];

export const CHECKPOINTS = [[0, 3, 6], [0, 3, 6, 9]];
export const CORRIDOR = .073;
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function project(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y)));
  return { gap: distance(p, [a[0] + x * t, a[1] + y * t]), t };
}

export function startTrace(course) {
  return { point: course[0], segment: 0, progress: 0 };
}

export function traceStep(course, trace, point) {
  const steps = Math.max(1, Math.ceil(distance(trace.point, point) / .012));
  let { segment, progress } = trace;
  for (let i = 1; i <= steps; i++) {
    const p = trace.point.map((value, axis) => value + (point[axis] - value) * i / steps);
    let current = project(p, course[segment], course[segment + 1]);
    if (segment + 2 < course.length && distance(p, course[segment + 1]) < CORRIDOR) {
      const next = project(p, course[segment + 1], course[segment + 2]);
      if (next.gap < current.gap && next.t > 0) {
        segment++;
        current = next;
      }
    }
    const previous = segment > 0 ? project(p, course[segment - 1], course[segment]).gap : Infinity;
    if (Math.min(current.gap, previous) > CORRIDOR) return null;
    progress = Math.max(progress, segment + current.t);
  }
  if (segment === course.length - 2 && distance(point, course.at(-1)) < .044) progress = course.length - 1;
  return { point, segment, progress };
}

function area(points) {
  return Math.abs(points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + p[0] * q[1] - p[1] * q[0];
  }, 0)) / 2;
}

export function cutRatio(polygon, [from, to]) {
  const side = p => (to[0] - from[0]) * (p[1] - from[1]) - (to[1] - from[1]) * (p[0] - from[0]);
  const clipped = [];
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i], q = polygon[(i + 1) % polygon.length];
    const a = side(p), b = side(q);
    if (a >= 0) clipped.push(p);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) clipped.push(p.map((value, axis) => value + (q[axis] - value) * a / (a - b)));
  }
  return area(clipped) / area(polygon);
}
