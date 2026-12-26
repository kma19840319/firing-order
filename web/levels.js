// A worker that sets the levels of an engine. On the audio thread that would interrupt the sound.
const anyImport = new Proxy({}, { get: () => new Proxy({}, { get: () => () => 0 }) });
let fo;

function text(at) {
  const bytes = new Uint8Array(fo.memory.buffer, at);
  return new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
}

onmessage = ({ data }) => {
  if (data instanceof ArrayBuffer) {
    fo = new WebAssembly.Instance(new WebAssembly.Module(data), anyImport).exports;
    fo._initialize();
    postMessage({ engines: Array.from({ length: fo.count() }, (_, i) => ({ name: text(fo.name(i)), blurb: text(fo.blurb(i)) })) });
  } else {
    const at = fo.levels(data);                              // first, because a call can replace memory.buffer
    postMessage({ pick: [data, ...new Float64Array(fo.memory.buffer, at, 3)] });
  }
};
