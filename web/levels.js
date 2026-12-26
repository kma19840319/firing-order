// A worker that sets the levels of an engine. On the audio thread that would interrupt the sound.
const anyImport = new Proxy({}, { get: () => new Proxy({}, { get: () => () => 0 }) });
let fo;

function text(at) {
  const bytes = new Uint8Array(fo.memory.buffer, at);
  return new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
}

const numbers = (at, count) => [...new Float64Array(fo.memory.buffer, at, count)];
function limits(i) {
  const [redline, topSpeed, boost, turbo, torque, power, dry] = numbers(fo.limits(i), 7);
  return { redline, topSpeed, boost, turbo, torque, power, dry };
}

onmessage = ({ data }) => {
  if (data instanceof ArrayBuffer) {
    fo = new WebAssembly.Instance(new WebAssembly.Module(data), anyImport).exports;
    fo._initialize();
    postMessage({ engines: Array.from({ length: fo.count() }, (_, i) => ({ name: text(fo.name(i)), blurb: text(fo.blurb(i)), ...limits(i) })) });
  } else {
    postMessage({ pick: [data, ...numbers(fo.levels(data), 3)] });
  }
};
