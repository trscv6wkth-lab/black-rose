import { AmbientLight, DirectionalLight, SpotLight } from 'three';

export function createLighting(scene, shadowSize) {
  const fill = new AmbientLight('#cdbed5', 0);
  const key = new DirectionalLight('#f6e7e7', 0);
  const soft = new DirectionalLight('#bdb0c8', 0);
  const rose = new SpotLight('#d779a5', 0, 16, .65, .87, 1.6);
  const violet = new SpotLight('#8964b2', 0, 14, .70, .92, 1.48);

  soft.position.set(2, -2.3, 6);
  violet.position.set(-3.1, -3.5, 3.2);
  violet.target.position.set(-.3, -.3, .1);
  rose.target.position.set(.50, .07, .05);
  scene.add(fill, key, soft, rose, rose.target, violet, violet.target);

  if (shadowSize) {
    key.castShadow = true;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.left = -3.5;
    key.shadow.camera.right = 3.5;
    key.shadow.camera.top = 3.5;
    key.shadow.camera.bottom = -3.5;
    key.shadow.camera.near = .35;
    key.shadow.camera.far = 14;
    key.shadow.normalBias = .031;
    key.shadow.bias = -.00047;
    key.shadow.radius = shadowSize / 315;
    key.shadow.intensity = .85;
  }

  return {
    setShadows(enabled) {
      key.castShadow = Boolean(shadowSize && enabled);
    },
    update(light, progress, seconds, x, y) {
      const drift = Math.sin(seconds * .17);
      const late = Math.max(0, Math.min(1, (progress - .31) / .65));
      fill.intensity = light * .25;
      key.intensity = light * (2.42 + .11 * drift);
      key.position.set(-3.55 + x * .51, 4.1 + y * .41, 4.45);
      soft.intensity = light * (.33 + .06 * drift);
      rose.intensity = light * (13.3 + late * 8.7 + drift * .9);
      rose.position.set(3.6 + x * .62, 1.5 + y * .42, 2.9);
      violet.intensity = light * (4.8 + 2.1 * late);
    },
    dispose() {
      key.shadow.dispose();
    },
  };
}
