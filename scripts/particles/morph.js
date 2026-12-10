const duration = 2.05;

// The shader computes every pose from these four weights plus one curl field.
// Together they describe the displayed pose exactly, even halfway through a turn.
export class ParticleMorph {
  weights = new Float32Array([1, 0, 0, 0]);
  origin = new Float32Array(4);
  scatter = 0;
  initialScatter = 0;
  target = 0;
  start = null;

  select(shape, time, instant = false) {
    if (instant) {
      this.target = shape;
      this.weights.fill(0);
      this.weights[shape] = 1;
      this.scatter = 0;
      this.start = null;
    } else if (shape !== this.target) {
      this.update(time);
      this.origin.set(this.weights);
      this.initialScatter = this.scatter;
      this.start = time;
      this.target = shape;
    }
  }

  update(time) {
    if (this.start === null) return;
    const t = Math.min(1, Math.max(0, (time - this.start) / duration));
    const eased = t * t * t * (10 + t * (6 * t - 15));
    for (let i = 0; i < 4; i++) {
      this.weights[i] = this.origin[i] * (1 - eased) + (i === this.target ? eased : 0);
    }
    const remaining = this.initialScatter * (1 - eased);
    this.scatter = remaining + (1 - remaining) * Math.sin(Math.PI * t) ** 2;
    if (t === 1) {
      this.scatter = 0;
      this.start = null;
    }
  }
}
