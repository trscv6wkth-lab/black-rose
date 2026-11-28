export function smooth(start, end, time) {
  const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function quintic(start, end, time) {
  const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function createTimeline(duration, autoplay, loop) {
  const loopDelay = 3.5;
  const loopFade = 2;

  return {
    elapsed: 0,
    playing: autoplay,
    restart() {
      this.elapsed = 0;
      this.playing = true;
    },
    tick(delta) {
      if (this.playing) this.elapsed += delta;
      if (loop && this.elapsed >= duration + loopDelay + loopFade) {
        this.elapsed %= duration + loopDelay + loopFade;
      }
      return this.elapsed;
    },
    sample(reduced = false) {
      const seconds = reduced ? duration : this.elapsed;
      const progress = Math.min(1, seconds / duration);
      const reveal = quintic(0, 0.151, progress);
      const fade = loop && !reduced
        ? 1 - smooth(duration + loopDelay, duration + loopDelay + loopFade, seconds)
        : 1;

      return { progress, light: reveal * fade, seconds: reduced ? 0 : seconds };
    },
  };
}

export function petalOpening(petal, progress) {
  const t = quintic(petal.start, petal.end, progress);
  return t * (0.82 + 0.18 * t);
}
