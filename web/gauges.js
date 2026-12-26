// The gauges on the page. The coloured part of a dial starts at zero and goes either way.
const $ = id => document.getElementById(id);
const within = (x, low, high) => Math.min(high, Math.max(low, x));

const SWEEP = 270;                                           // degrees from one end of a dial to the other
const onDial = (part, r) => {
  const a = (part - 0.5) * SWEEP * Math.PI / 180;
  return [50 + r * Math.sin(a), 50 - r * Math.cos(a)];
};
const arc = kind => `<path class="${kind}" pathLength="100" d="M ${onDial(0, 44)} A 44 44 0 1 1 ${onDial(1, 44)}"/>`;

// The next round number at or above high, and the steps to get there.
function round(high, parts) {
  const p = 10 ** Math.floor(Math.log10(high / parts));
  const step = p * [1, 2, 5, 10].find(n => n * p * parts >= high);
  return { step, high: Math.ceil(high / step - 1e-9) * step };
}

class Gauge {
  constructor(id, unit) {
    this.box = $(id);
    this.box.innerHTML = `<svg viewBox="0 0 100 94">${['track', 'red', 'fill', 'needle'].map(arc).join('')}<g class="marks"></g>
      <text class="value" x="50" y="53"></text><text class="unit" x="50" y="68">${unit}</text><text class="name" x="50" y="87"></text></svg>`;
    [this.red, this.fill, this.marks, this.needle, this.value, this.name] = ['red', 'fill', 'marks', 'needle', 'value', 'name'].map(c => this.box.querySelector(`.${c}`));
    this.scale(0, 1);
  }
  part(x) { return within((x - this.low) / (this.high - this.low), 0, 1); }
  scale(low, high, { redFrom = Infinity, step = 0, per = 1 } = {}) {
    Object.assign(this, { low, high, redFrom });
    this.red.style.display = redFrom < high ? '' : 'none';
    this.red.style.strokeDasharray = `0 ${100 * this.part(redFrom)} 100 100`;
    this.marks.innerHTML = '';
    for (let x = low; step && x < high + step / 2; x += step) {
      const mark = String(+(x / per).toFixed(1)), [left, top] = onDial(this.part(x), mark.length > 2 ? 32 : 34);
      this.marks.innerHTML += `<text x="${left}" y="${top}">${mark}</text>`;
    }
    this.show(0, '0');
  }
  show(x, text) {
    const zero = this.part(0), now = this.part(x), from = 100 * Math.min(zero, now), to = 100 * Math.max(zero, now);
    this.fill.style.strokeDasharray = `0 ${from} ${to - from} 100`;
    this.needle.style.strokeDasharray = `0 ${within(100 * now - 0.5, 0, 99)} 1 100`;
    this.box.classList.toggle('hot', x >= this.redFrom);
    this.box.classList.toggle('below', x < 0);
    this.value.textContent = text;
  }
}

const gauges = {
  rev: new Gauge('rev', 'rpm'), speed: new Gauge('speed', 'km/h'),
  turbo: new Gauge('turbo', '×1000 rpm'), boost: new Gauge('boost', 'bar'), power: new Gauge('power', 'kW'), torque: new Gauge('torque', 'Nm'),
};
const jetGauges = { thrust: new Gauge('thrust', 'kN'), burner: new Gauge('burner', '%'), fan: new Gauge('fan', 'rpm'), core: new Gauge('core', 'rpm') };
for (const [id, gauge] of Object.entries({ ...gauges, ...jetGauges })) gauge.name.textContent = id === 'burner' ? 'afterburner' : id;
jetGauges.burner.scale(0, 100);

// Sets the dials up for an engine. A jet stands still and has its own: for it, torque is the thrust and turbo the core shaft.
function setGauges({ redline, topSpeed, boost, turbo, torque, power, dry }) {
  const jet = !topSpeed;
  for (const id in gauges) $(id).hidden = jet;
  for (const id in jetGauges) $(id).hidden = !jet;
  $('force').hidden = jet;
  if (jet) {
    const thrust = round(torque * 1.05, 8), { fan, core, burner } = jetGauges;
    jetGauges.thrust.scale(0, thrust.high, { step: thrust.step, redFrom: dry ? dry * 1.02 : Infinity });
    fan.scale(0, redline * 1.1, { redFrom: redline * 1.02 });
    core.scale(0, turbo * 1.1, { redFrom: turbo * 1.02 });
    burner.show(0, 'off');
    $('burner').hidden = !dry;
    return;
  }
  const rev = round(redline * 1.08, 10), speed = round(topSpeed * 1.05, 8);
  gauges.rev.scale(0, rev.high, { step: rev.step, per: 1000, redFrom: redline * 0.97 });
  gauges.speed.scale(0, speed.high, { step: speed.step });
  gauges.turbo.scale(0, round(Math.max(turbo / 1000, 1), 10).high);
  gauges.boost.scale(-1.1, boost ? round(boost * 1.1, 4).high : 0);
  gauges.power.scale(0, round(power, 10).high);
  gauges.torque.scale(-0.3 * torque, round(torque * 1.1, 10).high);      // a few make a little more than rated
  gauges.boost.name.textContent = boost ? 'boost' : 'vacuum';
  $('turbo').hidden = !turbo;
}

const FULL_G = 1.6;
const fixed = (x, digits = 0) => (Math.round(x * 10 ** digits) / 10 ** digits + 0).toFixed(digits);      // never "-0"
const signed = (x, digits) => (Number(fixed(x, digits)) > 0 ? '+' : '') + fixed(x, digits);
const warnings = ['', 'wheelspin', 'wheels locking', 'traction control', 'rev limiter'];
let warned = 0;

function showState({ rpm, kmh, gear, running, gas, brake, g, gMost, gLeast, pressure, turbo, torque, power, warning, burner }) {
  gauges.rev.show(rpm, fixed(rpm));
  gauges.rev.name.textContent = `gear ${gear || 'N'}`;
  gauges.speed.show(kmh, fixed(kmh));
  gauges.turbo.show(turbo / 1000, fixed(turbo / 1000));
  gauges.boost.show(pressure, signed(pressure, 1));
  gauges.power.show(power, fixed(power));
  gauges.torque.show(torque, fixed(torque));
  jetGauges.thrust.show(torque, fixed(torque));
  jetGauges.burner.show(100 * burner, burner > 0 ? fixed(100 * burner) : 'off');
  jetGauges.fan.show(rpm, fixed(rpm));
  jetGauges.core.show(turbo, fixed(turbo));

  $('g').textContent = `${signed(g, 2)} g`;
  $('g-bar').style.transform = `scaleX(${within(g / FULL_G, -1, 1)})`;
  $('g-bar').classList.toggle('below', g < 0);
  for (const [id, peak] of [['g-most', gMost], ['g-least', gLeast]]) {
    const there = Math.abs(peak) >= 0.005;
    $(id).textContent = there ? signed(peak, 2) : '';
    $(`${id}-mark`).hidden = !there;
    $(`${id}-mark`).style.left = `${50 + 50 * within(peak / FULL_G, -1, 1)}%`;
  }
  $('gas').style.setProperty('--level', gas);
  $('brake').style.setProperty('--level', brake);

  if (warning) warned = performance.now();                   // the limiter cuts in bursts, so keep the word up for a moment
  if (warning || performance.now() - warned > 250) $('status').textContent = running ? warnings[warning] : 'The engine is off';
  $('status').classList.toggle('warning', running && $('status').textContent !== '');
}
