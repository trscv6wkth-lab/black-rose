export function getSettings(search) {
  const params = new URLSearchParams(search);
  const duration = Number(params.get('duration'));
  const quality = params.get('quality');

  return {
    duration: Number.isFinite(duration) && duration > 0 ? duration : 60,
    transparent: params.get('background') === 'transparent',
    quality: quality === 'low' || quality === 'ultra' ? quality : 'auto',
    interactive: params.get('interactive') !== 'false',
    autoplay: params.get('autoplay') !== 'false',
    loop: params.get('loop') === 'true',
  };
}

export function getResolution(width, height, pixelRatio) {
  // The 4K cap follows the viewport orientation and preserves its aspect ratio.
  const limit = width >= height ? [3840, 2160] : [2160, 3840];
  return Math.min(pixelRatio, limit[0] / width, limit[1] / height);
}
