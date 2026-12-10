const mobileLimit = 12;
const pointerLimit = 13;
const damping = .08;
const settleDistance = .02;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const angleDelta = (value, initial) => ((value - initial + 540) % 360) - 180;
const screenAngle = () => ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;

export function initPortraitTilt(card, enableLabel) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const handheld = matchMedia('(hover: none) and (pointer: coarse)');
  const orientation = window.DeviceOrientationEvent;
  const hasSensorAPI = window.isSecureContext && typeof orientation === 'function';
  const needsPermission = hasSensorAPI && typeof orientation.requestPermission === 'function';
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  let access = needsPermission ? 'prompt' : 'granted';
  let visible = false;
  let suspended = false;
  let sensors;
  let baseline;
  let touchId;
  let mode = 'pointer';
  let frame = 0;
  let pitch = 0;
  let yaw = 0;
  let targetPitch = 0;
  let targetYaw = 0;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'portrait-tilt-enable';
  button.textContent = enableLabel;
  button.hidden = true;
  if (needsPermission) card.append(button);

  function canAnimate() {
    return visible && !suspended && !document.hidden && !reduced.matches &&
      document.documentElement.dataset.motion !== 'paused';
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    pitch = targetPitch = yaw = targetYaw = 0;
    touchId = undefined;
    card.classList.remove('holo-active', 'holo-mobile');
    for (const property of ['--px', '--py', '--card-pitch', '--card-yaw', '--holo-strength', '--shadow-x']) {
      card.style.removeProperty(property);
    }
  }

  function draw() {
    frame = 0;
    if (!canAnimate()) return;
    const mobile = mode !== 'pointer';
    const settle = value => Math.abs(value) < settleDistance;
    pitch = !mobile || settle(targetPitch - pitch) ? targetPitch : pitch + (targetPitch - pitch) * damping;
    yaw = !mobile || settle(targetYaw - yaw) ? targetYaw : yaw + (targetYaw - yaw) * damping;
    const limit = mobile ? mobileLimit : pointerLimit;
    const x = .5 + yaw / (limit * 2);
    const y = .5 - pitch / (limit * 2);
    card.classList.toggle('holo-mobile', mobile);
    card.classList.add('holo-active');
    card.style.setProperty('--px', x * 100 + '%');
    card.style.setProperty('--py', y * 100 + '%');
    card.style.setProperty('--shadow-x', (.5 - x) * 20 + 'px');
    card.style.setProperty('--card-yaw', yaw + 'deg');
    card.style.setProperty('--card-pitch', pitch + 'deg');
    card.style.setProperty('--holo-strength', Math.min(1, Math.hypot(x - .5, y - .5) * 1.42).toFixed(3));
    if (pitch !== targetPitch || yaw !== targetYaw) frame = requestAnimationFrame(draw);
    else if (mode === 'touch' && touchId === undefined) reset();
  }

  function aim(nextPitch, nextYaw, source) {
    const unchanged = mode === source && targetPitch === nextPitch && targetYaw === nextYaw;
    mode = source;
    targetPitch = nextPitch;
    targetYaw = nextYaw;
    if (!frame && (!unchanged || !card.classList.contains('holo-active'))) frame = requestAnimationFrame(draw);
  }

  function calibrate() {
    baseline = undefined;
    reset();
  }

  function orient({ beta, gamma }) {
    if (!canAnimate()) return;
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) {
      if (baseline) calibrate();
      return;
    }
    const angle = screenAngle();
    if (!baseline || baseline.angle !== angle) {
      calibrate();
      baseline = { beta, gamma, angle };
      return;
    }
    const radians = angle * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const x = angleDelta(beta, baseline.beta);
    const y = angleDelta(gamma, baseline.gamma);
    aim(clamp(x * cos + y * sin, -mobileLimit, mobileLimit),
      clamp(y * cos - x * sin, -mobileLimit, mobileLimit), 'gyro');
  }

  function sync() {
    const active = canAnimate();
    button.hidden = !(needsPermission && handheld.matches && active && access === 'prompt');
    if (!active) reset();
    if (active && handheld.matches && hasSensorAPI && access === 'granted') {
      if (sensors) return;
      sensors = new AbortController();
      const options = { signal: sensors.signal, passive: true };
      window.addEventListener('deviceorientation', orient, options);
      if (screen.orientation?.addEventListener) screen.orientation.addEventListener('change', calibrate, options);
      else window.addEventListener('orientationchange', calibrate, options);
    } else if (sensors) {
      sensors.abort();
      sensors = undefined;
      calibrate();
    }
  }

  async function requestAccess() {
    if (access !== 'prompt') return;
    access = 'requesting';
    button.setAttribute('aria-disabled', 'true');
    try {
      access = await orientation.requestPermission();
    } catch {
      access = 'denied';
    }
    if (!signal.aborted) sync();
  }

  function move(event) {
    if (!canAnimate() || baseline) return;
    const touch = event.pointerType === 'touch';
    if (touch && event.pointerId !== touchId) return;
    const rect = card.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    const limit = touch || handheld.matches ? mobileLimit : pointerLimit;
    const source = touch ? 'touch' : handheld.matches ? 'mobile-pointer' : 'pointer';
    aim((.5 - y) * limit * 2, (x - .5) * limit * 2, source);
  }

  function release(event) {
    if (baseline) return;
    if (event.pointerType !== 'touch') {
      if (mode === 'pointer' || mode === 'mobile-pointer') reset();
      return;
    }
    if (event.pointerId !== touchId) return;
    touchId = undefined;
    if (pitch || yaw) aim(0, 0, 'touch');
    else reset();
  }

  button.addEventListener('click', requestAccess, { signal });
  card.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary || !canAnimate() || baseline ||
        button.contains(event.target)) return;
    touchId = event.pointerId;
    move(event);
  }, { signal, passive: true });
  card.addEventListener('pointermove', move, { signal, passive: true });
  card.addEventListener('pointerleave', release, { signal, passive: true });
  window.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch') release(event);
  }, { signal, passive: true });
  window.addEventListener('pointercancel', release, { signal, passive: true });

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(card);
  const motion = new MutationObserver(sync);
  motion.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  reduced.addEventListener('change', sync, { signal });
  handheld.addEventListener('change', sync, { signal });
  document.addEventListener('visibilitychange', sync, { signal });
  window.addEventListener('pageshow', () => {
    suspended = false;
    sync();
  }, { signal });
  window.addEventListener('pagehide', event => {
    suspended = true;
    sync();
    if (event.persisted) return;
    lifecycle.abort();
    observer.disconnect();
    motion.disconnect();
    button.remove();
  }, { signal });
}
