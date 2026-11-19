class DoubaoCapture extends AudioWorkletProcessor {
  constructor() { super(); this.samples = []; this.phase = 0; }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) {
      this.phase += 16000;
      if (this.phase >= sampleRate) { this.phase -= sampleRate; this.samples.push(sample); }
      if (this.samples.length === 320) { this.port.postMessage(new Float32Array(this.samples)); this.samples = []; }
    }
    return true;
  }
}
registerProcessor("doubao-capture", DoubaoCapture);