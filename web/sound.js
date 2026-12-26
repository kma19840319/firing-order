// The audio thread: runs the simulation and hands its samples to the browser.
const anyImport = new Proxy({}, { get: () => new Proxy({}, { get: () => () => 0 }) });     // the simulation needs nothing from outside

const readings = ['rpm', 'kmh', 'gear', 'running', 'gas', 'brake', 'g', 'gMost', 'gLeast', 'pressure', 'turbo', 'torque', 'power', 'warning', 'burner'];

class FiringOrder extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return ['gas', 'brake'].map(name => ({ name, defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }));
  }
  constructor({ processorOptions: { bytes } }) {
    super();
    this.fo = new WebAssembly.Instance(new WebAssembly.Module(bytes), anyImport).exports;
    this.fo._initialize();
    this.blocks = 0;
    this.port.onmessage = ({ data: [call, ...args] }) => this.fo[call](...args);
  }
  process(_, [[left, right]], { gas, brake }) {
    const { fo } = this;
    fo.pedals(gas[0], brake[0]);
    const at = fo.render();                                  // first, because a call can replace memory.buffer
    const samples = new Float32Array(fo.memory.buffer, at, left.length * 2);
    for (let i = 0; i < left.length; ++i) { left[i] = samples[2 * i]; right[i] = samples[2 * i + 1]; }
    if (++this.blocks % 12 === 0) {                          // 31 times a second
      const at = fo.state(), state = new Float64Array(fo.memory.buffer, at, readings.length);
      this.port.postMessage(Object.fromEntries(readings.map((name, i) => [name, state[i]])));
    }
    return true;
  }
}
registerProcessor('firing-order', FiringOrder);
