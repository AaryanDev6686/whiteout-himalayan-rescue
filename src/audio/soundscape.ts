import type { Settings } from '../systems/settings';

// All buffers and notes are generated locally. Audio starts after a user gesture.
export class Soundscape {
  private ctx?: AudioContext;
  private master?: GainNode;
  private wind?: GainNode;
  private windFilter?: BiquadFilterNode;
  private musicBus?: GainNode;
  private noise?: AudioBuffer;
  private nextChord = 0;
  private chord = 0;
  private gust?: OscillatorNode;
  private gustGain?: GainNode;
  private nextBreath = 0;
  private nextSignal = 0;
  private signalPan?: PannerNode;
  constructor(private settings: Settings) {}
  async start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') await this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext();
    this.master = c.createGain(); this.master.gain.value = this.settings.volume; this.master.connect(c.destination);
    const buffer = c.createBuffer(2, c.sampleRate * 4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < data.length; i++) { last = .96 * last + .04 * (Math.random() * 2 - 1); data[i] = last * 2.5; }
    }
    const transient = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const grains = transient.getChannelData(0);
    for (let i = 0; i < grains.length; i++) grains[i] = (Math.random() * 2 - 1) * (.65 + Math.random() * .35);
    this.noise = transient;
    const source = c.createBufferSource(); source.buffer = buffer; source.loop = true;
    this.windFilter = c.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 520; this.windFilter.Q.value = .5;
    this.wind = c.createGain(); this.wind.gain.value = .1;
    source.connect(this.windFilter); this.windFilter.connect(this.wind); this.wind.connect(this.master); source.start();
    this.gust = c.createOscillator(); this.gust.frequency.value = .11;
    this.gustGain = c.createGain(); this.gustGain.gain.value = 90;
    this.gust.connect(this.gustGain); this.gustGain.connect(this.windFilter.frequency); this.gust.start();
    this.musicBus = c.createGain(); this.musicBus.gain.value = this.settings.music * .13; this.musicBus.connect(this.master);
    this.signalPan = c.createPanner(); this.signalPan.panningModel = 'HRTF';
    this.signalPan.distanceModel = 'inverse'; this.signalPan.refDistance = 3;
    this.signalPan.maxDistance = 80; this.signalPan.rolloffFactor = 1.7;
    this.signalPan.positionX.value = 26; this.signalPan.positionY.value = 8; this.signalPan.positionZ.value = 235;
    this.signalPan.connect(this.master);
    this.nextChord = c.currentTime + 1;
    if (c.state === 'suspended') await c.resume();
  }
  update(snow: number, indoors: boolean, playing: boolean) {
    const c = this.ctx;
    if (!c || !this.master || !this.wind || !this.windFilter || !this.musicBus) return;
    const t = c.currentTime;
    this.master.gain.setTargetAtTime(this.settings.volume, t, .2);
    this.wind.gain.setTargetAtTime((.08 + snow * .40) * this.settings.ambience * (indoors ? .23 : 1), t, .8);
    this.windFilter.frequency.setTargetAtTime(indoors ? 160 : 420 + snow * 290, t, 1);
    this.musicBus.gain.setTargetAtTime(this.settings.music * .13 * (playing ? 1 : .65), t, .6);
    if (t >= this.nextChord) {
      const chords = [[49, 56, 61, 68], [46, 53, 58, 65], [44, 51, 56, 63], [49, 56, 63, 67]];
      const notes = chords[this.chord++ % chords.length];
      notes.forEach((n, i) => this.note(440 * Math.pow(2, (n - 69) / 12), t + i * .34, 11, this.musicBus!));
      this.nextChord = t + 10;
    }
  }
  private note(freq: number, start: number, duration: number, bus: AudioNode) {
    const c = this.ctx!;
    const osc = c.createOscillator(), overtone = c.createOscillator(), gain = c.createGain(), mix = c.createGain();
    osc.type = 'sine'; osc.frequency.value = freq; overtone.type = 'sine'; overtone.frequency.value = freq * 2.002;
    mix.gain.value = .10; overtone.connect(mix); mix.connect(gain); osc.connect(gain); gain.connect(bus);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(.11, start + 2.5);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.start(start); overtone.start(start); osc.stop(start + duration + .1); overtone.stop(start + duration + .1);
    osc.onended = () => { osc.disconnect(); overtone.disconnect(); mix.disconnect(); gain.disconnect(); };
  }
  private burst(duration: number, frequency: number, level: number, type: BiquadFilterType) {
    const c = this.ctx;
    if (!c || !this.noise || !this.master) return;
    const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    source.buffer = this.noise; filter.type = type; filter.frequency.value = frequency; filter.Q.value = .8;
    const t = c.currentTime;
    gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(Math.max(.0002, level), t + .018);
    gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
    source.connect(filter); filter.connect(gain); gain.connect(this.master);
    source.start(t, Math.random() * 2); source.stop(t + duration + .01);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }
  footstep() { this.burst(.22, 650 + Math.random() * 450, .22 * this.settings.ambience, 'lowpass'); }
  radio() { this.burst(.55, 1800, .16 * this.settings.ambience, 'bandpass'); }
  fieldAudio(dt: number, effort: number, warmth: number, x: number, y: number, z: number, yaw: number, powered: boolean) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime, l = c.listener;
    l.positionX.setTargetAtTime(x, t, .05); l.positionY.setTargetAtTime(y, t, .05); l.positionZ.setTargetAtTime(z, t, .05);
    l.forwardX.setTargetAtTime(Math.sin(yaw), t, .05); l.forwardZ.setTargetAtTime(Math.cos(yaw), t, .05);
    l.upY.setTargetAtTime(1, t, .05);
    this.nextBreath -= dt;
    if (this.nextBreath <= 0) {
      this.burst(.60, 720, (.045 + effort * .055 + (100 - warmth) * .0003) * this.settings.ambience, 'bandpass');
      this.nextBreath = effort ? 1.6 : 3.8;
    }
    this.nextSignal -= dt;
    if (powered && this.nextSignal <= 0 && this.signalPan) {
      const osc = c.createOscillator(), gain = c.createGain();
      osc.type = 'sine'; osc.frequency.value = 740;
      gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(.035 * Math.max(.01, this.settings.ambience), t + .025);
      gain.gain.exponentialRampToValueAtTime(.0001, t + .28);
      osc.connect(gain); gain.connect(this.signalPan); osc.start(t); osc.stop(t + .3);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      this.nextSignal = 7;
    }
  }
  dispose() { this.gust?.stop(); void this.ctx?.close(); this.ctx = undefined; }
}
