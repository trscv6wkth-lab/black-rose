uniform float uProgress;
uniform float uTime;
uniform vec3 uTouch;

attribute vec3 budPosition;
attribute vec4 traits;
attribute vec3 identity;

float bloomFactor() {
  float t = clamp((uProgress - traits.x) / (traits.y - traits.x), 0.0, 1.0);
  t = t * t * t * (10.0 + t * (-15.0 + 6.0 * t));
  return t * (0.82 + 0.18 * t);
}

vec3 bloomPosition(vec3 target, float open) {
  vec3 curled = mix(budPosition, target, open);
  // The outward arc keeps intermediate poses rounded as the shell unfolds.
  float arch = sin(open * 3.14159265);
  curled.xy *= 1.0 + 0.192 * arch * uv.y;
  curled.z += 0.175 * arch * uv.y * uv.y;
  float side = (uv.x - 0.5) * 2.0;
  float breathing = sin(uTime * 0.95 + traits.z + side * 1.7)
    + 0.48 * sin(uTime * 1.58 - traits.z * 2.0 + uv.y * 4.2);
  float envelope = 0.0032 + 0.0068 * smoothstep(0.91, 1.0, uProgress);
  float touch = exp(-2.25 * dot(curled.xy - uTouch.xy, curled.xy - uTouch.xy)) * uTouch.z;
  float rim = uv.y * uv.y * uv.y;
  curled.xy += normalize(curled.xy + vec2(0.0001, 0.0001)) * rim * (0.008 * breathing + touch * 0.037);
  curled.z += rim * (envelope * breathing - 0.087 * touch);
  return curled;
}
