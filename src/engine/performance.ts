export class PerformanceMonitor {
  private frameTimes = new Float32Array(240);
  private cursor = 0;
  private count = 0;
  private renderCPU = 0;
  record(frameSeconds: number, renderMilliseconds: number) {
    this.frameTimes[this.cursor] = frameSeconds * 1000;
    this.cursor = (this.cursor + 1) % this.frameTimes.length;
    this.count = Math.min(this.count + 1, this.frameTimes.length);
    this.renderCPU = this.renderCPU * .9 + renderMilliseconds * .1;
  }
  report() {
    if (!this.count) return 'Collecting frame timing';
    const times = Array.from(this.frameTimes.slice(0, this.count)).sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    const p95 = times[Math.min(times.length - 1, Math.floor(times.length * .95))];
    return (1000 / mean).toFixed(0) + ' fps  |  ' + mean.toFixed(1) + ' ms frame  |  ' +
      p95.toFixed(1) + ' ms P95  |  ' + this.renderCPU.toFixed(1) + ' ms CPU render';
  }
}
