varying vec2 vPetal;
varying vec4 vRoseTraits;
varying vec3 vRoseId;

float hashRose(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float noiseRose(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashRose(i), hashRose(i + vec2(1, 0)), f.x),
    mix(hashRose(i + vec2(0, 1)), hashRose(i + vec2(1, 1)), f.x), f.y);
}

float fibersRose(vec2 uv, float id) {
  float u = uv.x - 0.5;
  float t = uv.y;
  float drift = 0.052 * sin(t * 4.7 + id) + 0.045 * sin(t * 2.4 + u * 6.3 - id);
  float fan = (u + drift) * (0.70 + t * 0.43) + 0.014 * sin(t * 14.0 + u * 6.1);
  float width = max(fwidth(fan), 0.0001);
  float lobes = sin(fan * 58.0 + 0.82 * sin(t * 12.0 + id));
  float broad = pow(0.5 + 0.5 * lobes, 8.0) * (1.0 - smoothstep(0.008, 0.03, width));
  float split = sin(fan * 159.0 + lobes * 0.65 + t * 8.0);
  float branches = pow(0.5 + 0.5 * split, 8.0) * (1.0 - smoothstep(0.003, 0.014, width));
  float narrow = noiseRose(vec2(fan * 198.0, t * 23.0 + id * 5.0));
  float grain = noiseRose(uv * vec2(258.0, 281.0) + id * 27.71);
  return 0.40 * broad + 0.22 * branches + 0.34 * narrow + 0.24 * grain;
}
