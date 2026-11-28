import {
  AgXToneMapping, DynamicDrawUsage, Group, InstancedMesh, Mesh, Object3D, OrthographicCamera,
  PCFShadowMap, Scene, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import { petalOpening } from './animation.js';
import { createLighting } from './lighting.js';
import { makeMaterials, makeWaterMaterial } from './materials.js';
import { makePetalGeometry, makePetals, petalNormal, petalPoint } from './petals.js';
import { getResolution } from './settings.js';

const up = new Vector3(0, 0, 1);
const dropLayout = [
  [0, -.21, .83, .071], [1, .42, .77, .040], [2, -.4, .86, .060],
  [4, -.51, .78, .055], [5, .31, .82, .035], [6, -.13, .88, .063],
  [8, .29, .82, .049], [10, -.58, .84, .058], [12, .34, .84, .035],
  [14, -.34, .81, .063], [15, .51, .85, .029], [17, -.31, .82, .041],
  [20, .30, .89, .068], [22, .10, .86, .044], [24, -.37, .82, .036],
  [27, .42, .78, .047], [31, -.41, .75, .033], [36, .22, .81, .042],
  [39, .27, .86, .027], [44, -.24, .85, .043], [46, .57, .87, .031],
  [53, -.32, .86, .032], [59, .21, .87, .031], [67, -.14, .87, .027],
];

export function createRose(canvas, gl, settings) {
  const low = settings.quality === 'low';
  const ultra = settings.quality === 'ultra';
  const dpr = window.devicePixelRatio || 1;
  const shadowSize = low ? 0 : ultra ? 2048 : 1024;
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = Boolean(shadowSize);
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new OrthographicCamera(-3, 3, 3, -3, .1, 27);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  const uniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uLight: { value: 0 },
    uTouch: { value: new Vector3() },
  };
  const petals = makePetals();
  const materials = makeMaterials(uniforms, low);
  const detailed = !low && (ultra || !matchMedia('(pointer: coarse)').matches);
  const geometry = makePetalGeometry(petals, !detailed);
  let compactGeometry;
  const bloom = new Mesh(geometry, materials.petal);
  bloom.customDepthMaterial = materials.depth;
  bloom.castShadow = true;
  bloom.receiveShadow = true;
  const flower = new Group();
  flower.add(bloom);
  scene.add(flower);

  const dropMesh = new InstancedMesh(
    new SphereGeometry(1, low ? 12 : 20, low ? 8 : 14),
    makeWaterMaterial(uniforms),
    dropLayout.length,
  );
  dropMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  dropMesh.frustumCulled = false;
  flower.add(dropMesh);
  const singleDrop = new Object3D();
  const position = new Vector3();
  const normal = new Vector3();
  const bend = new Vector3();
  const drops = dropLayout.map(([index, u, t, size]) => {
    const petal = petals[index];
    return {
      petal, u, t, size,
      closedPoint: petalPoint(petal, u, t, false),
      openPoint: petalPoint(petal, u, t, true),
      closedNormal: petalNormal(petal, u, t, false),
      openNormal: petalNormal(petal, u, t, true),
    };
  });

  const lighting = createLighting(scene, shadowSize);
  const maximum = low ? 1 : ultra ? Math.max(dpr, 2) : Math.max(1.35, Math.min(dpr, 2));
  const densityLevels = [...new Set([maximum, Math.min(maximum, 1.35), Math.min(maximum, 1), .75])];
  let previousWidth = 0;
  let previousHeight = 0;
  let pixels = -1;
  let qualityLevel = 0;

  function resize(width, height) {
    const ratio = getResolution(width, height, densityLevels[qualityLevel]);
    if (width === previousWidth && height === previousHeight && ratio === pixels) return;
    previousWidth = width;
    previousHeight = height;
    pixels = ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const half = 3.08;
    const aspect = width / height;
    camera.left = -half * Math.max(1, aspect);
    camera.right = -camera.left;
    camera.top = half * Math.max(1, 1 / aspect);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
  }

  return {
    resize,
    setQuality(level) {
      const next = Math.min(Math.max(0, level), densityLevels.length - 1);
      if (next === qualityLevel) return false;
      qualityLevel = next;
      const simplify = next >= 2;
      renderer.shadowMap.enabled = Boolean(shadowSize && !simplify);
      lighting.setShadows(!simplify);
      if (detailed && simplify) compactGeometry ??= makePetalGeometry(petals, true);
      bloom.geometry = detailed && simplify ? compactGeometry : geometry;
      if (previousWidth && previousHeight) resize(previousWidth, previousHeight);
      return true;
    },
    render({ progress, light, seconds }, pointer) {
      uniforms.uProgress.value = progress;
      uniforms.uTime.value = seconds;
      uniforms.uLight.value = light;
      uniforms.uTouch.value.set(pointer.x, pointer.y, pointer.pressure);
      lighting.update(light, progress, seconds, pointer.x, pointer.y);

      dropMesh.visible = light > .002;
      if (dropMesh.visible) drops.forEach((drop, index) => {
        const { petal, u, t, size } = drop;
        const open = petalOpening(petal, progress);
        const arch = Math.sin(open * Math.PI);
        const breath = Math.sin(seconds * .95 + petal.phase + u * 1.7)
          + .48 * Math.sin(seconds * 1.58 - petal.phase * 2 + t * 4.2);
        const envelope = .0032 + .0068 * (Math.max(0, (progress - .91) / .09) ** 2);
        position.lerpVectors(drop.closedPoint, drop.openPoint, open);
        position.x *= 1 + .192 * arch * t;
        position.y *= 1 + .192 * arch * t;
        position.z += .175 * arch * t * t;

        const touch = Math.exp(-2.25 * ((position.x - pointer.x) ** 2 + (position.y - pointer.y) ** 2)) * pointer.pressure;
        bend.set(position.x + .0001, position.y + .0001, 0).normalize();
        position.addScaledVector(bend, t ** 3 * (.008 * breath + .037 * touch));
        position.z += t ** 3 * (envelope * breath - .087 * touch);
        normal.lerpVectors(drop.closedNormal, drop.openNormal, open).normalize();
        singleDrop.position.copy(position).addScaledVector(normal, petal.thickness * .22 + size * .03);
        singleDrop.quaternion.setFromUnitVectors(up, normal);
        singleDrop.scale.set(size * (1.04 + .15 * Math.sin(index * 1.9)), size * .87, size * .54);
        singleDrop.updateMatrix();
        dropMesh.setMatrixAt(index, singleDrop.matrix);
      });
      if (dropMesh.visible) dropMesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    },
    dispose() {
      lighting.dispose();
      geometry.dispose();
      compactGeometry?.dispose();
      materials.depth.dispose();
      materials.petal.dispose();
      dropMesh.geometry.dispose();
      dropMesh.material.dispose();
      dropMesh.dispose();
      renderer.dispose();
    },
  };
}
