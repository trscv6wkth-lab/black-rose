import { createTimeline } from './animation.js';
import { getSettings } from './settings.js';

const stage = document.querySelector('#rose');
const settings = getSettings(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const frameParam = new URLSearchParams(location.search).get('frame');
const fixedFrame = frameParam !== null && frameParam.trim() !== '' && Number.isFinite(Number(frameParam))
  ? Math.max(0, Math.min(settings.duration, Number(frameParam)))
  : null;

const canvas = document.createElement('canvas');
canvas.setAttribute('aria-hidden', 'true');
boot();

async function boot() {
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: settings.quality !== 'low',
      powerPreference: settings.quality === 'low' ? 'low-power' : 'default',
      depth: true,
      stencil: false,
      premultipliedAlpha: true,
    });
    if (!gl) {
      delete document.documentElement.dataset.intro;
      return;
    }
    const { createRose } = await import('./rose.js');
    mount(createRose(canvas, gl, settings));
  } catch (error) {
    delete document.documentElement.dataset.intro;
    console.error('BLACK ROSE', error);
    canvas.remove();
  }
}

function mount(rose) {
  stage.append(canvas);

  const timeline = createTimeline(settings.duration, settings.autoplay, settings.loop);
  const pointer = { x: 0, y: 0, pressure: 0 };
  const target = { x: 0, y: 0, pressure: 0 };
  const abort = new AbortController();
  const { signal } = abort;
  let width = stage.clientWidth;
  let height = stage.clientHeight;
  let visible = false;
  let lost = false;
  let renderId = 0;
  let last = null;
  let previousLight = -1;
  let viewportTime = 0;
  let samples = 0;
  let slow = 0;
  let quality = 0;
  let fastestWindows = 0;
  let lastTap = null;
  let down = null;

  function canRender() {
    return width > 0 && height > 0 && visible && !document.hidden && !lost;
  }

  function schedule() {
    if (canRender() && !renderId) renderId = requestAnimationFrame(render);
  }

  function pauseOrRender() {
    if (canRender()) {
      schedule();
    } else {
      cancelAnimationFrame(renderId);
      renderId = 0;
      last = null;
      viewportTime = samples = slow = 0;
    }
  }

  function adjustQuality(delta) {
    viewportTime += delta;
    samples++;
    if (delta > .024) slow++;
    if (viewportTime < 1.8) return;
    if (slow / samples > .37) {
      if (rose.setQuality(quality + 1)) quality++;
      fastestWindows = 0;
    } else if (viewportTime / samples < .0178 && ++fastestWindows >= 4) {
      if (rose.setQuality(quality - 1)) quality--;
      fastestWindows = 0;
    } else if (viewportTime / samples >= .0178) {
      fastestWindows = 0;
    }
    viewportTime = samples = slow = 0;
  }

  function render(now) {
    renderId = 0;
    if (!canRender()) return;
    const delta = last === null ? 0 : (now - last) / 1000;
    last = now;

    const staticPose = reduced.matches || fixedFrame !== null;
    if (fixedFrame !== null) timeline.elapsed = fixedFrame;
    else if (!staticPose) timeline.tick(delta);
    if (!staticPose && delta > 0 && settings.quality === 'auto' && timeline.elapsed > 1.65) adjustQuality(delta);

    const lag = 1 - Math.exp(-delta * 5.8);
    pointer.x += (target.x - pointer.x) * lag;
    pointer.y += (target.y - pointer.y) * lag;
    pointer.pressure += (target.pressure - pointer.pressure) * lag;
    const pose = timeline.sample(reduced.matches && fixedFrame === null);
    // A manually armed scene presents a visible closed bud until activation.
    if (fixedFrame === null && !reduced.matches && !timeline.playing) pose.light = .68;
    rose.render(pose, staticPose ? { x: 0, y: 0, pressure: 0 } : pointer);
    if (pose.light !== previousLight) {
      stage.style.setProperty('--light', pose.light.toFixed(4));
      stage.style.setProperty('--scene-opacity', Math.min(1, pose.light * 2).toFixed(4));
      previousLight = pose.light;
    }
    if (!stage.hasAttribute('data-rendered')) {
      delete document.documentElement.dataset.intro;
      stage.dataset.rendered = '';
    }
    if (!staticPose) schedule();
    else last = null;
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio > 0;
    pauseOrRender();
  });
  intersection.observe(stage);

  const resize = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    if (width > 0 && height > 0 && !lost) rose.resize(width, height);
    pauseOrRender();
  });
  resize.observe(stage);
  if (width > 0 && height > 0) rose.resize(width, height);

  function clearPointer() {
    target.x = target.y = target.pressure = 0;
  }

  function move(event) {
    const bounds = stage.getBoundingClientRect();
    const unitsPerPixel = 6.16 / Math.min(bounds.width, bounds.height);
    target.x = Math.max(-2.9, Math.min(2.9, (event.clientX - bounds.left - bounds.width * .5) * unitsPerPixel));
    target.y = Math.max(-2.9, Math.min(2.9, (bounds.top + bounds.height * .5 - event.clientY) * unitsPerPixel));
  }

  function restart() {
    clearPointer();
    timeline.restart();
    last = null;
    schedule();
  }

  if (settings.interactive) {
    stage.addEventListener('pointermove', move, { signal, passive: true });
    stage.addEventListener('pointerleave', clearPointer, { signal, passive: true });
    stage.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      down = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
      move(event);
      target.pressure = 1;
    }, { signal, passive: true });
    window.addEventListener('pointerup', (event) => {
      if (down?.id !== event.pointerId || (event.pointerType === 'mouse' && event.button !== 0)) return;
      target.pressure = 0;
      if (event.pointerType !== 'mouse') clearPointer();
      const at = event.timeStamp;
      const x = event.clientX;
      const y = event.clientY;
      const tap = at - down.time < 430 && Math.hypot(x - down.x, y - down.y) < 17;
      down = null;
      if (!tap) {
        lastTap = null;
        return;
      }
      if (lastTap && at - lastTap.time < 550 && Math.hypot(x - lastTap.x, y - lastTap.y) < 35) {
        lastTap = null;
        restart();
      } else {
        lastTap = { x, y, time: at };
      }
    }, { signal, passive: true });
    window.addEventListener('pointercancel', () => {
      down = lastTap = null;
      clearPointer();
    }, { signal, passive: true });
  }

  document.addEventListener('visibilitychange', pauseOrRender, { signal });
  reduced.addEventListener('change', () => {
    last = null;
    pauseOrRender();
  }, { signal });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    stage.dataset.contextLost = '';
    pauseOrRender();
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    delete stage.dataset.contextLost;
    if (width > 0 && height > 0) rose.resize(width, height);
    pauseOrRender();
  }, { signal });
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) {
      cancelAnimationFrame(renderId);
      renderId = 0;
      last = null;
      return;
    }
    cancelAnimationFrame(renderId);
    intersection.disconnect();
    resize.disconnect();
    abort.abort();
    rose.dispose();
  }, { signal });
  window.addEventListener('pageshow', pauseOrRender, { signal });
}
