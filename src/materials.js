import { Color, FrontSide, MeshDepthMaterial, MeshPhysicalMaterial, RGBADepthPacking, ShaderMaterial } from 'three';
import deformation from './shaders/deform.glsl?raw';
import velvet from './shaders/velvet.glsl?raw';

export function makeMaterials(uniforms, low) {
  const petal = new MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: .76,
    metalness: 0,
    sheen: 1,
    specularIntensity: .42,
    sheenColor: new Color('#594454'),
    sheenRoughness: .79,
    side: FrontSide,
    shadowSide: FrontSide,
  });
  petal.defines = { ...petal.defines, USE_UV: '' };
  petal.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        ${deformation}
        attribute vec3 budNormal;
        varying vec2 vPetal;
        varying vec4 vRoseTraits;
        varying vec3 vRoseId;
        varying vec3 vRosePos;
      `)
      .replace('#include <beginnormal_vertex>', `
        float open = bloomFactor();
        vec3 objectNormal = normalize(mix(budNormal, normal, open));
        vPetal = uv;
        vRoseTraits = traits;
        vRoseId = identity;
      `)
      .replace('#include <begin_vertex>', `
        vec3 transformed = bloomPosition(position, open);
        vRosePos = transformed;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${velvet}
        uniform float uLight;
        varying vec3 vRosePos;
      `)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fiber = fibersRose(vPetal, vRoseId.x);
        float crossPetal = abs(vPetal.x * 2.0 - 1.0);
        float mouth = min(1.0 - vPetal.y, (1.0 - crossPetal) * 0.75);
        float rim = exp(-mouth * 30.0) * smoothstep(0.24, 0.66, vPetal.y);
        float pigment = noiseRose(vPetal * vec2(6.0, 8.0) + vRoseId.x);
        float density = mix(0.30, 1.0, smoothstep(0.11, 0.83, vPetal.y));
        density *= vRoseTraits.w * (0.76 + 0.24 * pigment + 0.31 * fiber);
        vec3 velvetPigment = mix(vec3(.0043, .0031, .0048), vec3(.0128, .0062, .0094), pigment);
        diffuseColor.rgb *= (velvetPigment * density + vec3(.0046, .0016, .0033) * rim)
          * mix(0.71, 1.0, step(0.0, vRoseId.y));
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= .90 + .135 * fiber - .105 * rim;
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${low ? '' : `
          float finish = (fiber - 0.31) * (0.31 + 0.45 * smoothstep(0.23, 1.0, vPetal.y));
          vec3 dpdx = dFdx(-vViewPosition);
          vec3 dpdy = dFdy(-vViewPosition);
          vec3 rx = cross(dpdy, normal);
          vec3 ry = cross(normal, dpdx);
          float det = dot(dpdx, rx);
          normal = normalize(max(abs(det), 0.0000001) * normal -
            sign(det) * (dFdx(finish) * rx + dFdy(finish) * ry) * 0.00104);
        `}
      `)
      .replace('#include <opaque_fragment>', `
        float grazing = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4);
        vec3 bounceLight = uLight * density * (0.25 + 0.75 * pigment) * vec3(.0013, .0009, .0013);
        float pinkField = smoothstep(-0.75, 2.6, vRosePos.x * 0.84 + vRosePos.y * 0.36);
        float plumField = smoothstep(-0.95, 2.4, -0.54 * vRosePos.x - vRosePos.y * 0.66);
        vec3 coloredRim = vec3(.037, .0091, .019) * pinkField + vec3(.009, .004, .019) * plumField;
        float keyFacing = max(0.0, dot(normal, normalize(vec3(-.42, .59, .44))));
        float keyField = smoothstep(-1.25, 2.5, -.66 * vRosePos.x + .67 * vRosePos.y);
        float nap = (0.59 + 0.59 * fiber) * density * keyFacing * keyField;
        vec3 satin = nap * vec3(.012, .0090, .0121) * (0.50 + 0.50 * grazing);
        outgoingLight += bounceLight + uLight * (satin + coloredRim * rim * (0.18 + 0.82 * grazing));
        #include <opaque_fragment>
      `);
  };
  petal.customProgramCacheKey = () => (low ? 'rose-velvet-low' : 'rose-velvet');

  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: FrontSide });
  depth.defines = { USE_UV: '' };
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${deformation}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bloomPosition(position, bloomFactor());');
  };

  return { petal, depth };
}

export function makeWaterMaterial(uniforms) {
  return new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDropletNormal;
      varying vec3 vDropletView;
      void main() {
        vec4 inView = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        mat3 placement = mat3(instanceMatrix);
        vec3 correctNormal = normal / vec3(dot(placement[0], placement[0]), dot(placement[1], placement[1]), dot(placement[2], placement[2]));
        vDropletNormal = normalize(normalMatrix * placement * correctNormal);
        vDropletView = -inView.xyz;
        gl_Position = projectionMatrix * inView;
      }
    `,
    fragmentShader: `
      uniform float uLight;
      uniform vec3 uTouch;
      varying vec3 vDropletNormal;
      varying vec3 vDropletView;
      void main() {
        vec3 n = normalize(vDropletNormal);
        vec3 v = normalize(vDropletView);
        vec3 key = normalize(vec3(-0.56 + uTouch.x * 0.09, 0.57 + uTouch.y * 0.08, 0.78));
        vec3 rim = normalize(vec3(0.62, -0.47, 0.57));
        float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.3);
        float broad = pow(max(dot(n, normalize(key + v)), 0.0), 20.0);
        float studio = pow(max(dot(n, normalize(key + v)), 0.0), 120.0);
        float bounce = pow(max(dot(n, normalize(rim + v)), 0.0), 38.0);
        vec3 color = vec3(.009, .004, .011)
          + broad * vec3(.08, .060, .086)
          + studio * vec3(.83, .66, .81)
          + bounce * vec3(.23, .045, .124)
          + fresnel * vec3(.036, .014, .036);
        float alpha = clamp(.11 + .46 * fresnel + .31 * broad + .86 * studio + .3 * bounce, 0.0, 1.0);
        gl_FragColor = vec4(color * uLight, alpha * uLight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
