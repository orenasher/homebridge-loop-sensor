'use strict';
// Standalone test with a minimal fake Homebridge/HAP (no dependencies).
// Run: node test.js
const { test, mock } = require('node:test');
const assert = require('node:assert');
const plugin = require('./index.js');

function fakeApi() {
  class Characteristic {
    constructor(name) { this.name = name; this.value = null; this.getter = null; this.setter = null; }
    onGet(fn) { this.getter = fn; return this; }
    onSet(fn) { this.setter = fn; return this; }
    updateValue(v) { this.value = v; this.history.push(v); return this; }
    setProps(p) { this.props = p; return this; }
  }
  const C = {
    Manufacturer: 'Manufacturer', Model: 'Model', SerialNumber: 'SerialNumber', Name: 'Name',
    ConfiguredName: 'ConfiguredName', On: 'On',
    ContactSensorState: Object.assign('ContactSensorState', {}),
    MotionDetected: 'MotionDetected',
    OccupancyDetected: 'OccupancyDetected', LeakDetected: 'LeakDetected',
  };
  // enum values
  C.ContactSensorState = new String('ContactSensorState');
  C.ContactSensorState.CONTACT_DETECTED = 0; C.ContactSensorState.CONTACT_NOT_DETECTED = 1;
  C.OccupancyDetected = new String('OccupancyDetected');
  C.OccupancyDetected.OCCUPANCY_NOT_DETECTED = 0; C.OccupancyDetected.OCCUPANCY_DETECTED = 1;
  C.LeakDetected = new String('LeakDetected');
  C.LeakDetected.LEAK_NOT_DETECTED = 0; C.LeakDetected.LEAK_DETECTED = 1;

  // every other characteristic is just its own name
  const C2 = new Proxy(C, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' ? k : undefined) });

  class Service {
    constructor(type, name, subtype) { this.UUID = type.UUID; this.type = type; this.subtype = subtype; this.chars = {}; }
    getCharacteristic(c) {
      const k = String(c);
      if (!this.chars[k]) { this.chars[k] = new Characteristic(k); this.chars[k].history = []; }
      return this.chars[k];
    }
    setCharacteristic(c, v) { this.getCharacteristic(c).updateValue(v); return this; }
    testCharacteristic(c) { return !!this.chars[String(c)]; }
    addOptionalCharacteristic() {}
    setPrimaryService() {}
  }
  const S = {};
  for (const n of ['AccessoryInformation', 'Switch', 'Outlet', 'Lightbulb', 'ContactSensor', 'MotionSensor', 'OccupancySensor', 'LeakSensor',
    'Fanv2', 'LockMechanism', 'GarageDoorOpener', 'WindowCovering', 'Door', 'Window', 'Thermostat', 'HeaterCooler', 'AirPurifier',
    'HumidifierDehumidifier', 'Valve', 'SecuritySystem', 'StatelessProgrammableSwitch', 'SmokeSensor', 'CarbonMonoxideSensor',
    'CarbonDioxideSensor', 'TemperatureSensor', 'HumiditySensor', 'LightSensor', 'AirQualitySensor']) {
    S[n] = { UUID: n };
  }
  class PlatformAccessory {
    constructor(name, uuid) {
      this.displayName = name; this.UUID = uuid; this.context = {};
      this.services = [new Service(S.AccessoryInformation)];
    }
    getService(t) { return this.services.find((s) => s.UUID === t.UUID); }
    getServiceById(t, sub) { return this.services.find((s) => s.UUID === t.UUID && s.subtype === sub); }
    addService(t, name, sub) { const s = new Service(t, name, sub); this.services.push(s); return s; }
    removeService(s) { this.services = this.services.filter((x) => x !== s); }
  }
  const handlers = {};
  const api = {
    hap: { Service: S, Characteristic: C2, uuid: { generate: (s) => 'uuid-' + s } },
    platformAccessory: PlatformAccessory,
    registered: [], unregistered: [],
    registerPlatform(p, n, cls) { this.cls = cls; },
    registerPlatformAccessories(p, n, a) { this.registered.push(...a); },
    updatePlatformAccessories() {},
    unregisterPlatformAccessories(p, n, a) { this.unregistered.push(...a); },
    on(ev, fn) { handlers[ev] = fn; },
    emit(ev) { handlers[ev](); },
  };
  return api;
}

const log = Object.assign(() => {}, { info() {}, warn() {}, error() {}, debug() {} });

function boot(config, cached = []) {
  const api = fakeApi();
  plugin(api);
  const platform = new api.cls(log, config, api);
  cached.forEach((a) => platform.configureAccessory(a));
  api.emit('didFinishLaunching');
  return { api, platform };
}

test('loop pulses only while switch is on', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { platform } = boot({ loops: [{ name: 'AC', interval: 2, intervalUnit: 'minutes', pulseSeconds: 2 }] });
  const loop = platform.loops[0];
  const sensor = loop.sensorChar;
  const on = loop.onChar;

  assert.strictEqual(sensor.value, 0, 'sensor idle at boot');
  assert.strictEqual(on.getter(), false);

  on.setter(true);
  assert.strictEqual(sensor.value, 1, 'pulse on start');
  mock.timers.tick(2000);
  assert.strictEqual(sensor.value, 0, 'back to idle after 2s');

  mock.timers.tick(118000);
  assert.strictEqual(sensor.value, 1, 'pulse at 2 minutes');
  mock.timers.tick(2000);
  assert.strictEqual(sensor.value, 0);

  const before = sensor.history.length;
  on.setter(false);
  for (let i = 0; i < 600; i++) mock.timers.tick(1000);
  assert.strictEqual(sensor.value, 0, 'idle while off');
  assert.ok(sensor.history.length - before <= 1, 'no pulses while off');
  assert.strictEqual(loop.cycleTimer, null);
  mock.timers.reset();
});

test('stopping mid-pulse resets sensor and restarting works', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { platform } = boot({ loops: [{ name: 'AC', interval: 30, intervalUnit: 'seconds' }] });
  const loop = platform.loops[0];
  loop.onChar.setter(true);
  assert.strictEqual(loop.sensorChar.value, 1);
  loop.onChar.setter(false);
  assert.strictEqual(loop.sensorChar.value, 0);
  loop.onChar.setter(true);
  loop.onChar.setter(true); // double-on should not create a second timer chain
  let pulses = 0;
  const orig = loop.pulse.bind(loop);
  loop.pulse = () => { pulses++; orig(); };
  for (let i = 0; i < 90; i++) mock.timers.tick(1000);
  assert.strictEqual(pulses, 3, 'exactly 3 pulses in 90s at 30s interval');
  mock.timers.reset();
});

test('min interval clamp, other sensor types, auto-off, remember state', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { platform, api } = boot({ loops: [
    { name: 'Fast', interval: 1, intervalUnit: 'seconds', sensorType: 'motion', switchType: 'outlet' },
    { name: 'Auto', interval: 1, intervalUnit: 'minutes', sensorType: 'leak', autoOffMinutes: 5 },
  ] });
  const [fast, auto] = platform.loops;
  assert.strictEqual(fast.intervalMs, 10000, 'clamped to 10s');
  assert.ok(fast.accessory.getServiceById({ UUID: 'Outlet' }, 'switch'));
  fast.onChar.setter(true);
  assert.strictEqual(fast.sensorChar.value, true);

  auto.onChar.setter(true);
  for (let i = 0; i <= 300; i++) mock.timers.tick(1000);
  assert.strictEqual(auto.running, false, 'auto-off stopped loop');
  assert.strictEqual(auto.onChar.value, false);

  // simulate Homebridge restart: fast was on and should be restored
  platform.loops.forEach((l) => l.stop(false)); // shutdown
  const cached = api.registered;
  const again = boot({ loops: [
    { name: 'Fast', interval: 1, intervalUnit: 'seconds', sensorType: 'contact', switchType: 'outlet' },
  ] }, cached);
  const restored = again.platform.loops[0];
  assert.strictEqual(restored.running, true, 'restored after restart');
  assert.ok(!restored.accessory.services.some((s) => s.UUID === 'MotionSensor'), 'old sensor service removed');
  assert.strictEqual(again.api.unregistered.length, 1, 'removed loop "Auto" unregistered');
  restored.stop();
  mock.timers.reset();
});

test('startMode afterInterval waits a full interval before first pulse', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { platform } = boot({ loops: [
    { name: 'Late', interval: 2, intervalUnit: 'minutes', startMode: 'afterInterval' },
    { name: 'Now', interval: 2, intervalUnit: 'minutes', startMode: 'immediate' },
  ] });
  const [late, now] = platform.loops;
  late.onChar.setter(true);
  now.onChar.setter(true);
  assert.strictEqual(late.sensorChar.value, 0, 'afterInterval: sensor stays off at start');
  assert.strictEqual(now.sensorChar.value, 1, 'immediate: sensor pulses at start');
  for (let i = 0; i < 119; i++) mock.timers.tick(1000);
  assert.strictEqual(late.sensorChar.value, 0, 'still off at 1:59');
  mock.timers.tick(1000);
  assert.strictEqual(late.sensorChar.value, 1, 'first pulse at 2:00');
  late.stop(); now.stop();
  mock.timers.reset();
});

test('once mode: countdown, single pulse, switch turns off, survives restart', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const cfg = { loops: [{ name: 'Timer', mode: 'once', interval: 30, intervalUnit: 'minutes' }] };
  const { platform, api } = boot(cfg);
  const t = platform.loops[0];
  t.onChar.setter(true);
  assert.strictEqual(t.sensorChar.value, 0, 'no pulse at start');
  assert.strictEqual(t.onChar.value, true);
  for (let i = 0; i < 29 * 60; i++) mock.timers.tick(1000);
  assert.strictEqual(t.sensorChar.value, 0, 'still waiting at 29 min');

  // restart Homebridge at minute 29 -> countdown resumes with ~1 min left
  platform.loops.forEach((l) => l.stop(false));
  const again = boot(cfg, api.registered);
  const r = again.platform.loops[0];
  assert.strictEqual(r.running, true, 'countdown restored');
  for (let i = 0; i < 59; i++) mock.timers.tick(1000);
  assert.strictEqual(r.sensorChar.value, 0);
  mock.timers.tick(1000);
  assert.strictEqual(r.sensorChar.value, 1, 'single pulse at 30 min');
  assert.strictEqual(r.onChar.value, false, 'switch turned off');
  assert.strictEqual(r.running, false);
  mock.timers.tick(2000);
  assert.strictEqual(r.sensorChar.value, 0, 'sensor back to idle');
  const n = r.sensorChar.history.length;
  for (let i = 0; i < 3600; i++) mock.timers.tick(1000);
  assert.strictEqual(r.sensorChar.history.length, n, 'nothing more happens');

  // cancel: turning off before time is up -> no pulse
  r.onChar.setter(true);
  for (let i = 0; i < 60; i++) mock.timers.tick(1000);
  r.onChar.setter(false);
  for (let i = 0; i < 3600; i++) mock.timers.tick(1000);
  assert.ok(!r.sensorChar.history.slice(n).includes(1), 'cancelled countdown never pulses');
  mock.timers.reset();
});

test('guard: AC on + any window open for delay -> fires once; all closed cancels', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const cfg = { guards: [{ name: 'Guard', delay: 30, delayUnit: 'minutes', inputs: ['W1', 'W2', 'W3'] }] };
  const { platform, api } = boot(cfg);
  const g = platform.loops[0];
  const sw = g.switches;
  const tick = (sec) => { for (let i = 0; i < sec; i++) mock.timers.tick(1000); };

  sw['in:W1'].setter(true);          // window open, AC off
  tick(3600);
  assert.strictEqual(g.sensorChar.value, 0, 'no fire without AC');

  sw.cond.setter(true);              // AC on -> start
  tick(10 * 60);
  sw['in:W2'].setter(true);          // second window: keep counting
  sw['in:W1'].setter(false);         // one closes, W2 still open: keep counting
  tick(19 * 60 + 59);
  assert.strictEqual(g.sensorChar.value, 0);
  tick(1);
  assert.strictEqual(g.sensorChar.value, 1, 'fires at 30 min');
  tick(2);
  assert.strictEqual(g.sensorChar.value, 0);
  const n = g.sensorChar.history.length;
  tick(3 * 3600);
  assert.strictEqual(g.sensorChar.history.length, n, 'fires only once per cycle');

  // AC off/on -> new cycle; closing all windows cancels
  sw.cond.setter(false);
  sw.cond.setter(true);
  tick(20 * 60);
  sw['in:W2'].setter(false);         // all closed -> cancel
  tick(3600);
  assert.strictEqual(g.sensorChar.history.length, n, 'cancelled');
  sw['in:W3'].setter(true);          // reopen -> restarts from zero
  tick(29 * 60);
  assert.strictEqual(g.sensorChar.history.length, n, 'restarted from zero');

  // restart Homebridge at 29 min -> resumes, fires 1 min later
  platform.loops.forEach((l) => l.stop(false));
  const again = boot(cfg, api.registered);
  const r = again.platform.loops[0];
  assert.strictEqual(r.switches['in:W3'].getter(), true, 'input state restored');
  tick(60);
  assert.strictEqual(r.sensorChar.value, 1, 'fires after restart on time');

  // removing a window from config removes its switch
  r.stop();
  const third = boot({ guards: [{ name: 'Guard', inputs: ['W1', 'W3'] }] }, again.api.registered);
  const svcSubs = third.platform.loops[0].accessory.services.map((s) => s.subtype);
  assert.ok(!svcSubs.includes('in:W2'), 'W2 removed');
  third.platform.loops[0].stop();
  mock.timers.reset();
});

test('switch mode: plain dummy switch, no sensor, no timers, remembers state', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const cfg = { loops: [{ name: 'Dummy', mode: 'switch' }] };
  const { platform, api } = boot(cfg);
  const d = platform.loops[0];
  assert.ok(!d.accessory.services.some((s) => s.subtype === 'sensor'), 'no sensor service');
  d.onChar.setter(true);
  assert.strictEqual(d.onChar.getter(), true);
  for (let i = 0; i < 3600; i++) mock.timers.tick(1000);
  assert.strictEqual(d.onChar.getter(), true, 'stays on, nothing scheduled');
  assert.strictEqual(d.cycleTimer, null);
  platform.loops.forEach((l) => l.stop(false));
  const again = boot(cfg, api.registered);
  assert.strictEqual(again.platform.loops[0].onChar.getter(), true, 'state restored');
  again.platform.loops[0].onChar.setter(false);
  assert.strictEqual(again.platform.loops[0].onChar.getter(), false);
  mock.timers.reset();
});

test('enabled: false keeps the accessory but does nothing; missing enabled works as before', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const cfg = {
    loops: [
      { name: 'Off', interval: 1, intervalUnit: 'minutes', enabled: false },
      { name: 'On', interval: 1, intervalUnit: 'minutes' },
    ],
    guards: [{ name: 'G', delay: 1, delayUnit: 'minutes', inputs: ['W'], enabled: false }],
  };
  const { platform, api } = boot(cfg);
  assert.strictEqual(api.registered.length, 3, 'all accessories stay in HomeKit');
  const [off, on, g] = platform.loops;
  off.onChar.setter(true);
  mock.timers.tick(300);
  assert.strictEqual(off.onChar.value, false, 'disabled switch goes back off');
  assert.strictEqual(off.running, false);
  for (let i = 0; i < 180; i++) mock.timers.tick(1000);
  assert.strictEqual(off.sensorChar.history.filter((v) => v === 1).length, 0, 'disabled loop never pulses');
  on.onChar.setter(true);
  assert.strictEqual(on.running, true, 'regular loop still works');
  g.switches.cond.setter(true);
  g.switches['in:W'].setter(true);
  for (let i = 0; i < 120; i++) mock.timers.tick(1000);
  assert.strictEqual(g.sensorChar.history.filter((v) => v === 1).length, 0, 'disabled guard never fires');
  platform.loops.forEach((l) => l.stop(false));
  mock.timers.reset();
});

test('dummies: every type builds, mirrors the Home app, remembers, and turns off', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { DUMMY_TYPES } = require('./index.js');
  const cfg = { dummies: DUMMY_TYPES.map((type) => ({ name: 'D ' + type, type })) };
  const { platform, api } = boot(cfg);
  const d = Object.fromEntries(platform.loops.map((h) => [h.type, h]));
  assert.strictEqual(platform.loops.length, DUMMY_TYPES.length, 'one accessory per type');
  const ch = (x, c) => x.service.getCharacteristic(c);
  // lock: target -> current
  ch(d.lock, 'LockTargetState').setter(0);
  assert.strictEqual(ch(d.lock, 'LockCurrentState').value, 0);
  // AC: cooling when on + cool
  ch(d.ac, 'Active').setter(1);
  assert.strictEqual(ch(d.ac, 'CurrentHeaterCoolerState').value, 3);
  // blinds: position follows
  ch(d.blinds, 'TargetPosition').setter(70);
  assert.strictEqual(ch(d.blinds, 'CurrentPosition').value, 70);
  // contact sensor: its switch opens it
  d.contact.control.getCharacteristic('On').setter(true);
  assert.strictEqual(d.contact.sensorChar.value, 1);
  assert.strictEqual(d.motion.sensorChar.value, false, 'motion is a boolean');
  // test button: button pressed, sensor pulses then goes back
  assert.strictEqual(d.button.test(), true);
  assert.strictEqual(ch(d.button, 'ProgrammableSwitchEvent').value, 0);
  assert.strictEqual(d.smoke.test(), true);
  assert.strictEqual(d.smoke.sensorChar.value, 1);
  mock.timers.tick(2000);
  assert.strictEqual(d.smoke.sensorChar.value, 0);
  assert.strictEqual(d.switch.test(), false, 'nothing to test on a switch');
  assert.strictEqual(ch(d.temperature, 'CurrentTemperature').value, 22);
  // restart: state is back
  platform.loops.forEach((l) => l.stop(false));
  const again = boot(cfg, api.registered);
  const d2 = Object.fromEntries(again.platform.loops.map((h) => [h.type, h]));
  assert.strictEqual(d2.lock.service.getCharacteristic('LockCurrentState').value, 0, 'lock remembered');
  assert.strictEqual(d2.blinds.service.getCharacteristic('CurrentPosition').value, 70, 'blinds remembered');
  assert.strictEqual(d2.contact.sensorChar.value, 1, 'sensor remembered');
  again.platform.loops.forEach((l) => l.stop(false));
  // turned off: power goes back off, sensor switch goes back off
  const off = boot({ dummies: [{ name: 'S', type: 'switch', enabled: false }, { name: 'C', type: 'contact', enabled: false, autoOffSeconds: 5 }] });
  const [sw, c] = off.platform.loops;
  sw.service.getCharacteristic('On').setter(true);
  mock.timers.tick(300);
  assert.strictEqual(sw.service.getCharacteristic('On').value, false);
  c.control.getCharacteristic('On').setter(true);
  mock.timers.tick(300);
  assert.strictEqual(c.sensorChar.value, 0);
  mock.timers.reset();
});

test('dummies: auto-off, fixed values, changing the type keeps one accessory', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const { platform, api } = boot({ dummies: [
    { name: 'Bell', type: 'switch', autoOffSeconds: 3 },
    { name: 'Lux', type: 'light', value: 0 },
    { name: 'Hidden', type: 'leak', controlSwitch: false },
  ] });
  const [bell, lux, hidden] = platform.loops;
  bell.service.getCharacteristic('On').setter(true);
  mock.timers.tick(3000);
  assert.strictEqual(bell.service.getCharacteristic('On').value, false, 'auto-off');
  assert.strictEqual(lux.service.getCharacteristic('CurrentAmbientLightLevel').value, 0.0001, 'light level clamped');
  assert.strictEqual(hidden.control, undefined, 'no switch when turned off in the settings');
  platform.loops.forEach((l) => l.stop(false));
  const again = boot({ dummies: [{ name: 'Bell', type: 'lock' }] }, api.registered);
  const acc = again.platform.loops[0].accessory;
  assert.deepStrictEqual(acc.services.map((x) => x.UUID).sort(), ['AccessoryInformation', 'LockMechanism']);
  mock.timers.reset();
});

test('test button: a file in <storage>/loop-sensor/ pulses the sensor and is answered', async () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-'));
  const api = fakeApi();
  api.user = { storagePath: () => dir };
  plugin(api);
  const platform = new api.cls(log, { loops: [{ name: 'L', interval: 1 }] }, api);
  api.emit('didFinishLaunching');
  const cmd = path.join(dir, 'loop-sensor', 't1.cmd.json');
  fs.writeFileSync(cmd, JSON.stringify({ kind: 'loop', name: 'L' }));
  const done = cmd.replace('.cmd.json', '.done.json');
  for (let i = 0; i < 50 && !fs.existsSync(done); i++) await new Promise((r) => setTimeout(r, 20));
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(done, 'utf8')), { ok: true, found: true });
  assert.strictEqual(platform.loops[0].sensorChar.value, 1, 'pulsed');
  platform.loops.forEach((l) => l.stop(false));
  platform.watcher.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
