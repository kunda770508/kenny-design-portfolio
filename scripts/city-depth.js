export function addCityDepth(timeline, plate, compact) {
  const layers = [];
  for (const name of compact ? ['mid'] : ['mid', 'near']) {
    const layer = document.createElement('div');
    layer.className = 'city-depth-layer city-depth-' + name;
    for (const image of plate.querySelectorAll(':scope > img')) layer.append(image.cloneNode());
    plate.insertBefore(layer, plate.querySelector('.city-fog'));
    layers.push(layer);
  }

  timeline.fromTo(plate, {yPercent:0}, {yPercent:compact ? -4 : -7, duration:1}, 0);
  layers.forEach((layer, index) => {
    timeline.fromTo(layer, {yPercent:0}, {yPercent:compact ? -1 : -1.5 * (index + 1), duration:1}, 0);
  });
  return () => layers.forEach(layer => layer.remove());
}
