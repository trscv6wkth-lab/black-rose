import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { smooth } from './animation.js';

const tau = Math.PI * 2;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

// The outside guard petals are nearly flat. Successive whorls grow more upright
// and end in an irregular, offset spiral of narrow, tightly cupped petals.
const whorls = [
  { count: 7,  root: .27, reach: 2.27, width: 1.12, rise: .59, curl: .33, cup: .24, height: -.52, base: .45, bud: 1.23, start: .167, end: .400 },
  { count: 9,  root: .22, reach: 2.04, width: .91, rise: .64, curl: .30, cup: .24, height: -.23, base: .38, bud: 1.38, start: .205, end: .451 },
  { count: 11, root: .17, reach: 1.80, width: .75, rise: .68, curl: .28, cup: .23, height: .03, base: .31, bud: 1.52, start: .361, end: .584 },
  { count: 12, root: .13, reach: 1.52, width: .62, rise: .67, curl: .25, cup: .21, height: .28, base: .25, bud: 1.63, start: .441, end: .666 },
  { count: 11, root: .09, reach: 1.19, width: .53, rise: .64, curl: .22, cup: .19, height: .51, base: .20, bud: 1.72, start: .596, end: .811 },
  { count: 10, root: .05, reach: .93, width: .41, rise: .59, curl: .19, cup: .16, height: .71, base: .16, bud: 1.79, start: .669, end: .898 },
  { count: 8,  root: .01, reach: .65, width: .31, rise: .52, curl: .14, cup: .136, height: .86, base: .11, bud: 1.84, start: .745, end: .955 },
  { count: 6,  root: -.10, reach: .43, width: .22, rise: .43, curl: .12, cup: .105, height: .98, base: .06, bud: 1.88, start: .824, end: .971 },
];

function randomGenerator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function makePetals() {
  const random = randomGenerator(906123);
  const jitter = (amount) => (random() * 2 - 1) * amount;

  return whorls.flatMap((whorl, layer) => {
    const offset = layer * goldenAngle * .44 + jitter(.31);
    return Array.from({ length: whorl.count }, (_, index) => {
      const id = layer * 13 + index;
      const stagger = jitter(.047) + .012 * Math.sin(index * 1.7 + layer);
      const angle = index / whorl.count * tau + offset + jitter(.12);
      return {
        ...whorl,
        angle,
        layer,
        id,
        crown: layer === 7 && index === 5,
        reach: whorl.reach * (1 + jitter(.072)),
        width: whorl.width * (1 + jitter(.145)),
        rise: whorl.rise * (1 + jitter(.10)),
        curl: whorl.curl * (1 + jitter(.38)),
        cup: whorl.cup * (1 + jitter(.21)),
        height: whorl.height + jitter(.044),
        bud: whorl.bud + jitter(.12),
        twist: .15 + jitter(.205) + layer * .021,
        sides: -.078 + jitter(.19),
        tip: jitter(.095),
        notch: .008 + random() * .031,
        lip: .047 + random() * .057,
        coarse: 2 + Math.floor(random() * 4),
        phase: random() * tau,
        shade: .83 + random() * .33,
        thickness: (.008 + random() * .012) * (1 - layer * .053),
        start: Math.max(.147 + id * .000031, whorl.start + stagger),
        end: layer === 7 && index === 5 ? 1 : Math.min(.996, whorl.end + stagger * .76),
      };
    });
  });
}

export function petalPoint(petal, u, t, open) {
  const edge = Math.abs(u);
  const cross = u * u;
  const shoulder = Math.sin(Math.PI * t ** 1.53);
  const profile = .012 + .996 * Math.pow(Math.max(0, shoulder), .59);
  const wave = Math.sin(u * 9.7 + petal.phase) * .048
    + Math.sin(u * (22 + petal.coarse) - petal.phase * 1.6) * .014;
  const rim = t ** 3;
  const cleft = petal.notch * Math.exp(-((u - petal.tip) ** 2) * 13) * rim * profile;
  const length = t * (1 - .073 * edge ** 2 * profile - cleft + rim * wave * profile * .28);
  const spread = petal.width * profile * u * (1 + petal.sides * u * t);
  const sideBend = petal.width * petal.twist * t ** 1.6;
  const margin = Math.exp(-(1 - t) * 7);
  const sideRoll = edge ** 3.8 * profile;
  const turnover = margin + sideRoll * .68;
  const ripples = wave * turnover * profile + .18 * Math.sin(t * 11.2 + u * 7 + petal.phase) * profile;
  const roll = (sideRoll * (.28 + .70 * smooth(.04, .97, u)) + margin * .24) * petal.cup * t;
  const shoulderFold = .06 * Math.sin(t * 4.6 + u * 3.8 + petal.phase) * cross * profile;

  let x;
  let y;
  let z;
  let angle;
  if (open) {
    x = spread + sideBend + petal.lip * .39 * Math.sin(t * 5.3 + petal.phase) * profile;
    y = petal.root + petal.reach * (length - .012 * length ** 9);
    z = petal.height + petal.rise * (1 - Math.max(0, 1 - length) ** 1.8)
      - petal.curl * length ** 5.7 + petal.cup * cross * profile * .31
      + roll + petal.lip * ripples + shoulderFold - .19 * u * profile * t;
    angle = petal.angle + (.14 + petal.twist * .25) * t;
  } else {
    const lat = Math.PI * length * .86;
    const taper = (petal.layer >= 6 ? .27 : .24) * t ** 3.7;
    const belly = .5 * petal.base + (.23 + petal.width * .42) * Math.sin(lat) - taper;
    const wrap = spread / (.19 + .48 * petal.width) * (1.26 - .13 * t);
    const crown = petal.crown ? smooth(.57, .99, t) : 0;
    x = belly * Math.sin(wrap) + sideBend * .26 + .028 * crown;
    y = belly * Math.cos(wrap) + .055 * cross * profile - .23 * crown;
    z = -.31 + petal.bud * (length ** .83) + .23 * smooth(.55, 1, length)
      + petal.lip * ripples * .6 - .13 * cross * profile + petal.height * .17
      + .18 * crown;
    angle = petal.angle + .43 * t + petal.twist * t * .12;
  }

  return new Vector3(
    Math.cos(angle) * y - Math.sin(angle) * x,
    Math.sin(angle) * y + Math.cos(angle) * x,
    z,
  );
}

export function petalNormal(petal, u, t, open) {
  const step = .001;
  const du = petalPoint(petal, Math.min(1, u + step), t, open)
    .sub(petalPoint(petal, Math.max(-1, u - step), t, open));
  const dt = petalPoint(petal, u, Math.min(1, t + step), open)
    .sub(petalPoint(petal, u, Math.max(0, t - step), open));
  return dt.cross(du).normalize();
}

export function makePetalGeometry(petals, low) {
  const across = low ? 14 : 24;
  const along = low ? 19 : 36;
  const columns = across + 1;
  const surface = columns * (along + 1);
  const count = petals.length * surface * 2;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const bud = new Float32Array(count * 3);
  const budNormal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const traits = new Float32Array(count * 4);
  const identity = new Float32Array(count * 3);
  const indices = [];
  let vertex = 0;

  for (const petal of petals) {
    const start = vertex;
    for (const side of [1, -1]) {
      for (let row = 0; row <= along; row++) {
        const t = (1 - Math.cos(Math.PI * row / along)) * .5;
        for (let column = 0; column <= across; column++) {
          const u = column / across * 2 - 1;
          const openPoint = petalPoint(petal, u, t, true);
          const openNormal = petalNormal(petal, u, t, true);
          const closedPoint = petalPoint(petal, u, t, false);
          const closedNormal = petalNormal(petal, u, t, false);
          const thickness = petal.thickness * (.29 + .71 * (1 - t) * (1 - u ** 4));
          openPoint.addScaledVector(openNormal, thickness * side * .5).toArray(position, vertex * 3);
          closedPoint.addScaledVector(closedNormal, thickness * side * .5).toArray(bud, vertex * 3);
          openNormal.multiplyScalar(side).toArray(normal, vertex * 3);
          closedNormal.multiplyScalar(side).toArray(budNormal, vertex * 3);
          uv.set([u * .5 + .5, t], vertex * 2);
          traits.set([petal.start, petal.end, petal.phase, petal.shade], vertex * 4);
          identity.set([petal.id, side, petal.layer / (whorls.length - 1)], vertex * 3);
          vertex++;
        }
      }
      const offset = start + (side < 0 ? surface : 0);
      for (let row = 0; row < along; row++) {
        for (let column = 0; column < across; column++) {
          const a = offset + row * columns + column;
          const b = a + 1;
          const c = a + columns;
          const d = c + 1;
          if (side === 1) indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, b, d, c);
        }
      }
    }

    const boundary = [];
    for (let i = across; i >= 0; i--) boundary.push(i);
    for (let row = 1; row <= along; row++) boundary.push(row * columns);
    for (let i = 1; i <= across; i++) boundary.push(along * columns + i);
    for (let row = along - 1; row > 0; row--) boundary.push(row * columns + across);
    boundary.forEach((point, index) => {
      const a = start + point;
      const b = start + boundary[(index + 1) % boundary.length];
      indices.push(b, a, a + surface, b, a + surface, b + surface);
    });
  }

  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(new Uint32Array(indices), 1));
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('budPosition', new BufferAttribute(bud, 3));
  geometry.setAttribute('budNormal', new BufferAttribute(budNormal, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('traits', new BufferAttribute(traits, 4));
  geometry.setAttribute('identity', new BufferAttribute(identity, 3));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += .6;
  return geometry;
}
