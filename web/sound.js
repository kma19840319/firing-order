// The audio thread: runs the simulation and hands its samples to the browser.
const anyImport = new Proxy({}, { get: () => new Proxy({}, { get: () => () => 0 }) });     // the simulation needs nothing from outside

class FiringOrder extends AudioWorkletProcessor {
  constructor({ processorOptions: { bytes } }) {
    super();
    this.fo = new WebAssembly.Instance(new WebAssembly.Module(bytes), anyImport).exports;
    this.fo._initialize();
    this.blocks = 0;
    this.port.onmessage = ({ data: [call, ...args] }) => this.fo[call](...args);
  }
  process(_, [[left, right]]) {
    const { fo } = this;
    const at = fo.render();                                  // first, because a call can replace memory.buffer
    const samples = new Float32Array(fo.memory.buffer, at, left.length * 2);
    for (let i = 0; i < left.length; ++i) { left[i] = samples[2 * i]; right[i] = samples[2 * i + 1]; }
    if (++this.blocks % 19 === 0) {                          // 20 times a second
      const state = fo.state();
      this.port.postMessage(new Float64Array(fo.memory.buffer, state, 4).slice());
    }
    return true;
  }
}
registerProcessor('firing-order', FiringOrder);
