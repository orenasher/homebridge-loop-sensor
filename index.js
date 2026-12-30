'use strict';

const fs = require('fs');
const path = require('path');

const PLUGIN_NAME = 'homebridge-loop-sensor';
const PLATFORM_NAME = 'LoopSensor';

const UNIT_MS = { seconds: 1000, minutes: 60 * 1000, hours: 60 * 60 * 1000 };
const MIN_INTERVAL_MS = 10 * 1000; // never pulse more often than every 10 seconds

module.exports = (api) => {
  api.registerPlatform(PLUGIN_NAME, PLATFORM_NAME, LoopSensorPlatform);
};

class LoopSensorPlatform {
  constructor(log, config, api) {
    this.log = log;
    this.config = config || {};
    this.api = api;
    this.cached = new Map();
    this.loops = [];

    if (!api) return;
    api.on('didFinishLaunching', () => this.setup());
    api.on('shutdown', () => this.loops.forEach((l) => l.stop(false)));
  }

  configureAccessory(accessory) {
    this.cached.set(accessory.UUID, accessory);
  }

  setup() {
    const seen = new Set();
    const loops = Array.isArray(this.config.loops) ? this.config.loops : [];
    const guards = Array.isArray(this.config.guards) ? this.config.guards : [];
    const dummies = Array.isArray(this.config.dummies) ? this.config.dummies : [];

    loops.forEach((item, i) => {
      const accessory = this.prepare(item, `${item && (item.id || item.name)}`, 'Loop', i, seen);
      if (accessory) this.finish(accessory, new Loop(this, accessory, item));
    });
    guards.forEach((item, i) => {
      const accessory = this.prepare(item, `guard:${item && (item.id || item.name)}`, 'Guard', i, seen);
      if (accessory) this.finish(accessory, new Guard(this, accessory, item));
    });
    dummies.forEach((item, i) => {
      const accessory = this.prepare(item, `dummy:${item && (item.id || item.name)}`, 'Dummy', i, seen);
      if (accessory) this.finish(accessory, new Dummy(this, accessory, item));
    });

    const stale = [...this.cached.values()].filter((a) => !seen.has(a.UUID));
    if (stale.length) {
      this.api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, stale);
      this.log.info(`Removed ${stale.length} old accessory(ies)`);
    }
    this.listen();
  }

  // "Test" button in the settings screen: the settings server drops a small file in
  // <storage>/loop-sensor/, we answer next to it. No port, no polling.
  listen() {
    const storage = this.api.user && typeof this.api.user.storagePath === 'function' ? this.api.user.storagePath() : null;
    if (!storage) return;
    const dir = path.join(storage, 'loop-sensor');
    try {
      fs.mkdirSync(dir, { recursive: true });
      for (const f of fs.readdirSync(dir)) if (/\.(cmd|done)\.json$/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
      this.watcher = fs.watch(dir, (ev, f) => { if (f && f.endsWith('.cmd.json')) this.command(dir, f); });
      this.watcher.on('error', () => {});
      this.api.on('shutdown', () => this.watcher && this.watcher.close());
    } catch (e) {
      this.log.debug(`Test button not available: ${e.message}`);
    }
  }

  command(dir, file) {
    const full = path.join(dir, file);
    let cmd;
    try {
      cmd = JSON.parse(fs.readFileSync(full, 'utf8'));
      fs.rmSync(full, { force: true });
    } catch {
      return; // not there anymore, or still being written (the next event has it)
    }
    const kind = cmd && cmd.kind;
    const name = cmd && String(cmd.name || '').trim();
    const handler = this.loops.find((h) => h.kind === kind && h.name && h.name.trim() === name);
    const ok = !!(handler && typeof handler.test === 'function' && handler.test());
    if (ok) this.log.info(`${name}: test from the settings screen`);
    try {
      fs.writeFileSync(full.replace(/\.cmd\.json$/, '.done.json'), JSON.stringify({ ok, found: !!handler }));
    } catch {}
  }

  prepare(item, key, kind, i, seen) {
    if (!item || !item.name) {
      this.log.warn(`${kind} #${i + 1} has no name, skipping`);
      return null;
    }
    const uuid = this.api.hap.uuid.generate(`${PLUGIN_NAME}:${key}`);
    if (seen.has(uuid)) {
      this.log.warn(`Duplicate ${kind} name "${item.name}", skipping`);
      return null;
    }
    seen.add(uuid);
    const accessory = this.cached.get(uuid) || new this.api.platformAccessory(item.name, uuid);
    accessory._isNew = !this.cached.has(uuid);
    return accessory;
  }

  finish(accessory, handler) {
    this.loops.push(handler);
    if (accessory._isNew) this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, [accessory]);
    else this.api.updatePlatformAccessories([accessory]);
    delete accessory._isNew;
  }
}

const SENSORS = {
  contact: {
    service: 'ContactSensor',
    char: 'ContactSensorState',
    idle: (C) => C.ContactSensorState.CONTACT_DETECTED,
    active: (C) => C.ContactSensorState.CONTACT_NOT_DETECTED,
  },
  motion: { service: 'MotionSensor', char: 'MotionDetected', idle: () => false, active: () => true },
  occupancy: {
    service: 'OccupancySensor',
    char: 'OccupancyDetected',
    idle: (C) => C.OccupancyDetected.OCCUPANCY_NOT_DETECTED,
    active: (C) => C.OccupancyDetected.OCCUPANCY_DETECTED,
  },
  leak: {
    service: 'LeakSensor',
    char: 'LeakDetected',
    idle: (C) => C.LeakDetected.LEAK_NOT_DETECTED,
    active: (C) => C.LeakDetected.LEAK_DETECTED,
  },
};

const SWITCHES = { switch: 'Switch', outlet: 'Outlet', lightbulb: 'Lightbulb' };

class Loop {
  constructor(platform, accessory, cfg) {
    const { Service: S, Characteristic: C } = platform.api.hap;
    this.log = platform.log;
    this.C = C;
    this.accessory = accessory;
    this.name = cfg.name;
    this.kind = 'loop';
    this.debug = !!cfg.debug;
    // Turned off in the settings: the accessory stays in HomeKit (so automations are kept), but does nothing
    this.enabled = cfg.enabled !== false;

    const unit = UNIT_MS[cfg.intervalUnit] ? cfg.intervalUnit : 'minutes';
    const interval = Number(cfg.interval) > 0 ? Number(cfg.interval) : 2;
    this.intervalMs = Math.max(MIN_INTERVAL_MS, Math.round(interval * UNIT_MS[unit]));
    const pulseSec = Number(cfg.pulseSeconds) > 0 ? Number(cfg.pulseSeconds) : 2;
    this.pulseMs = Math.min(Math.round(pulseSec * 1000), this.intervalMs - 1000);
    this.once = cfg.mode === 'once';
    this.dummy = cfg.mode === 'switch'; // plain switch: no sensor, no timers
    this.pulseOnStart = cfg.startMode
      ? cfg.startMode !== 'afterInterval'
      : cfg.pulseOnStart !== false;
    this.remember = cfg.rememberState !== false;
    this.autoOffMs = Number(cfg.autoOffMinutes) > 0 ? Math.round(cfg.autoOffMinutes * 60000) : 0;

    this.sensorDef = SENSORS[cfg.sensorType] || SENSORS.contact;
    const switchService = S[SWITCHES[cfg.switchType] || 'Switch'];

    accessory.getService(S.AccessoryInformation)
      .setCharacteristic(C.Manufacturer, 'Oren Asher')
      .setCharacteristic(C.Model, 'Loop Sensor')
      .setCharacteristic(C.SerialNumber, accessory.UUID.slice(0, 12));

    // Drop services left over from a previous config (sensor/switch type changed)
    const keep = new Set([S.AccessoryInformation.UUID, switchService.UUID]);
    if (!this.dummy) keep.add(S[this.sensorDef.service].UUID);
    accessory.services.filter((s) => !keep.has(s.UUID)).forEach((s) => accessory.removeService(s));

    const switchName = cfg.switchName || cfg.name;
    const sensorName = cfg.sensorName || `${cfg.name} חיישן`;

    this.switch = accessory.getServiceById(switchService, 'switch')
      || accessory.addService(switchService, switchName, 'switch');
    this.setNames(this.switch, switchName);
    this.switch.setPrimaryService(true);

    this.sensorChar = null;
    if (!this.dummy) {
      this.sensor = accessory.getServiceById(S[this.sensorDef.service], 'sensor')
        || accessory.addService(S[this.sensorDef.service], sensorName, 'sensor');
      this.setNames(this.sensor, sensorName);
      this.sensorChar = this.sensor.getCharacteristic(C[this.sensorDef.char]);
      this.sensorChar.updateValue(this.sensorDef.idle(C));
    }

    this.onChar = this.switch.getCharacteristic(C.On);
    this.onChar
      .onGet(() => this.running)
      .onSet((value) => (value ? this.start() : this.stop()));

    this.running = false;
    this.cycleTimer = null;
    this.pulseTimer = null;
    this.autoOffTimer = null;

    if (!this.enabled) {
      accessory.context.on = false;
      delete accessory.context.endAt;
      this.log.info(`${this.name}: turned off in the settings (stays in HomeKit, does nothing)`);
    }
    const wasOn = this.remember && accessory.context.on === true;
    this.onChar.updateValue(false);
    if (wasOn) this.start(true);
    else delete accessory.context.endAt;
  }

  setNames(service, name) {
    service.setCharacteristic(this.C.Name, name);
    if (this.C.ConfiguredName && !service.testCharacteristic(this.C.ConfiguredName)) {
      service.addOptionalCharacteristic(this.C.ConfiguredName);
      service.setCharacteristic(this.C.ConfiguredName, name);
    }
  }

  start(restoring = false) {
    if (this.running) return;
    if (!this.enabled) {
      // HomeKit shows it on for a moment, then it goes back off
      setTimeout(() => this.onChar.updateValue(false), 300);
      if (this.debug) this.log.info(`${this.name}: ignored, turned off in the settings`);
      return;
    }
    this.running = true;
    this.accessory.context.on = true;
    this.onChar.updateValue(true);

    if (this.dummy) {
      if (this.debug) this.log.info(`${this.name}: on`);
      return;
    }

    if (this.once) {
      // Countdown: pulse the sensor once when time is up, then turn the switch off.
      const now = Date.now();
      const saved = Number(this.accessory.context.endAt);
      const endAt = restoring && saved ? saved : now + this.intervalMs;
      this.accessory.context.endAt = endAt;
      const remaining = Math.max(1000, endAt - now);
      this.log.info(`${this.name}: countdown started (${Math.round(remaining / 1000)}s)${restoring ? ' [restored]' : ''}`);
      this.cycleTimer = setTimeout(() => this.finishOnce(), remaining);
      return;
    }

    this.log.info(`${this.name}: loop started (every ${this.intervalMs / 1000}s)${restoring ? ' [restored]' : ''}`);

    if (this.pulseOnStart && !restoring) this.pulse();
    this.schedule();

    if (this.autoOffMs) {
      this.autoOffTimer = setTimeout(() => {
        this.log.info(`${this.name}: auto-off reached`);
        this.stop();
      }, this.autoOffMs);
    }
  }

  stop(persist = true) {
    clearTimeout(this.cycleTimer);
    clearTimeout(this.pulseTimer);
    clearTimeout(this.autoOffTimer);
    this.cycleTimer = this.pulseTimer = this.autoOffTimer = null;
    if (this.sensorChar) this.sensorChar.updateValue(this.sensorDef.idle(this.C));
    if (!this.running) return;
    this.running = false;
    if (persist) {
      this.accessory.context.on = false;
      delete this.accessory.context.endAt;
    }
    this.onChar.updateValue(false);
    if (!this.dummy) this.log.info(`${this.name}: loop stopped`);
    else if (this.debug) this.log.info(`${this.name}: off`);
  }

  // Single timer chain: only one pending timer per loop, and none while off.
  schedule() {
    this.cycleTimer = setTimeout(() => {
      if (!this.running) return;
      this.pulse();
      this.schedule();
    }, this.intervalMs);
  }

  finishOnce() {
    if (!this.running) return;
    this.cycleTimer = null;
    this.running = false;
    this.accessory.context.on = false;
    delete this.accessory.context.endAt;
    this.pulse();
    this.onChar.updateValue(false);
    this.log.info(`${this.name}: countdown finished`);
  }

  // Test button: one pulse now, the switch and the schedule stay as they are
  test() {
    if (this.dummy || !this.sensorChar) return false;
    this.pulse();
    return true;
  }

  pulse() {
    clearTimeout(this.pulseTimer);
    this.sensorChar.updateValue(this.sensorDef.active(this.C));
    if (this.debug) this.log.info(`${this.name}: pulse`);
    this.pulseTimer = setTimeout(() => {
      this.sensorChar.updateValue(this.sensorDef.idle(this.C));
    }, this.pulseMs);
  }
}

// Guard: fires the output sensor once when the condition switch ("AC") is on
// AND at least one input ("window") switch is on, continuously for X time.
// Closing all inputs or turning the condition off cancels the countdown.
class Guard {
  constructor(platform, accessory, cfg) {
    const { Service: S, Characteristic: C } = platform.api.hap;
    this.log = platform.log;
    this.C = C;
    this.accessory = accessory;
    this.name = cfg.name;
    this.kind = 'guard';
    this.enabled = cfg.enabled !== false;
    if (!this.enabled) this.log.info(`${this.name}: turned off in the settings (stays in HomeKit, never fires)`);

    const unit = UNIT_MS[cfg.delayUnit] ? cfg.delayUnit : 'minutes';
    const delay = Number(cfg.delay) > 0 ? Number(cfg.delay) : 30;
    this.delayMs = Math.max(MIN_INTERVAL_MS, Math.round(delay * UNIT_MS[unit]));
    this.pulseMs = Math.round((Number(cfg.pulseSeconds) > 0 ? Number(cfg.pulseSeconds) : 2) * 1000);
    this.sensorDef = SENSORS[cfg.sensorType] || SENSORS.contact;
    const remember = cfg.rememberState !== false;

    accessory.getService(S.AccessoryInformation)
      .setCharacteristic(C.Manufacturer, 'Oren Asher')
      .setCharacteristic(C.Model, 'Loop Sensor Guard')
      .setCharacteristic(C.SerialNumber, accessory.UUID.slice(0, 12));

    const inputNames = [...new Set((Array.isArray(cfg.inputs) ? cfg.inputs : [])
      .map((x) => (typeof x === 'string' ? x : x && x.name) || '')
      .map((x) => x.trim())
      .filter(Boolean))];
    if (!inputNames.length) this.log.warn(`${this.name}: no windows/doors configured`);

    const ctx = accessory.context;
    ctx.states = remember && ctx.states ? ctx.states : {};

    const wanted = new Map();
    const condName = (cfg.conditionName || 'מזגן').trim();
    wanted.set('cond', { type: S.Switch, name: condName });
    inputNames.forEach((n) => wanted.set(`in:${n}`, { type: S.Switch, name: n }));
    const outName = cfg.sensorName || `${this.name}`;
    wanted.set('out', { type: S[this.sensorDef.service], name: outName });

    // remove services from old configs (renamed/removed windows, changed sensor type)
    accessory.services
      .filter((svc) => svc.UUID !== S.AccessoryInformation.UUID)
      .filter((svc) => {
        const w = wanted.get(svc.subtype);
        return !w || w.type.UUID !== svc.UUID;
      })
      .forEach((svc) => {
        delete ctx.states[svc.subtype];
        accessory.removeService(svc);
      });

    this.switches = {};
    for (const [sub, w] of wanted) {
      const svc = accessory.getServiceById(w.type, sub) || accessory.addService(w.type, w.name, sub);
      setNames(C, svc, w.name);
      if (sub === 'out') {
        this.sensorChar = svc.getCharacteristic(C[this.sensorDef.char]);
        this.sensorChar.updateValue(this.sensorDef.idle(C));
        continue;
      }
      const ch = svc.getCharacteristic(C.On);
      ch.onGet(() => !!ctx.states[sub]).onSet((v) => this.setInput(sub, !!v));
      ch.updateValue(!!ctx.states[sub]);
      this.switches[sub] = ch;
    }
    for (const k of Object.keys(ctx.states)) if (!wanted.has(k)) delete ctx.states[k];

    this.timer = null;
    this.pulseTimer = null;
    if (!remember) delete ctx.endAt;
    this.evaluate(true);
  }

  armed() {
    if (!this.enabled) return false;
    const st = this.accessory.context.states;
    return !!st.cond && Object.keys(st).some((k) => k.startsWith('in:') && st[k]);
  }

  setInput(sub, value) {
    const st = this.accessory.context.states;
    if (!!st[sub] === value) return;
    st[sub] = value;
    this.evaluate(false);
  }

  evaluate(restoring) {
    const ctx = this.accessory.context;
    if (!this.armed()) {
      if (this.timer || ctx.endAt) this.log.info(`${this.name}: countdown cancelled`);
      clearTimeout(this.timer);
      this.timer = null;
      delete ctx.endAt;
      ctx.fired = false;
      return;
    }
    if (this.timer || ctx.fired) return; // already counting, or already fired this cycle
    const now = Date.now();
    if (!(restoring && ctx.endAt)) ctx.endAt = now + this.delayMs;
    const remaining = Math.max(1000, ctx.endAt - now);
    this.log.info(`${this.name}: countdown started (${Math.round(remaining / 1000)}s)${restoring ? ' [restored]' : ''}`);
    this.timer = setTimeout(() => this.fire(), remaining);
  }

  fire() {
    this.timer = null;
    const ctx = this.accessory.context;
    delete ctx.endAt;
    if (!this.armed()) return;
    ctx.fired = true; // fire once per cycle; re-arms after cancel (AC off / all closed)
    this.log.info(`${this.name}: time is up -> sensor triggered`);
    clearTimeout(this.pulseTimer);
    this.sensorChar.updateValue(this.sensorDef.active(this.C));
    this.pulseTimer = setTimeout(() => this.sensorChar.updateValue(this.sensorDef.idle(this.C)), this.pulseMs);
  }

  // Test button: the output sensor once now, the countdown is not touched
  test() {
    clearTimeout(this.pulseTimer);
    this.sensorChar.updateValue(this.sensorDef.active(this.C));
    this.pulseTimer = setTimeout(() => this.sensorChar.updateValue(this.sensorDef.idle(this.C)), this.pulseMs);
    return true;
  }

  stop() {
    clearTimeout(this.timer);
    clearTimeout(this.pulseTimer);
    this.timer = this.pulseTimer = null;
  }
}

// Dummy accessories: every kind of Apple Home accessory, no real device behind it.
// Whatever you set in the Home app is shown back right away and remembered after a restart.
// Sensors get an optional switch that turns them on; number sensors show a fixed value.
const onOff = { switch: 1, outlet: 1, lightbulb: 1, fan: 1, valve: 1, purifier: 1, humidifier: 1, ac: 1 };
const DUMMIES = {
  switch: { svc: 'Switch', set: { On: false } },
  outlet: { svc: 'Outlet', set: { On: false }, derive: () => ({ OutletInUse: true }) },
  lightbulb: { svc: 'Lightbulb', set: { On: false, Brightness: 100 } },
  fan: { svc: 'Fanv2', set: { Active: 0, RotationSpeed: 100 } },
  lock: { svc: 'LockMechanism', set: { LockTargetState: 1 }, derive: (s) => ({ LockCurrentState: s.LockTargetState }) },
  garage: { svc: 'GarageDoorOpener', set: { TargetDoorState: 1 },
    derive: (s) => ({ CurrentDoorState: s.TargetDoorState, ObstructionDetected: false }) },
  blinds: { svc: 'WindowCovering', set: { TargetPosition: 0 }, derive: (s) => ({ CurrentPosition: s.TargetPosition, PositionState: 2 }) },
  door: { svc: 'Door', set: { TargetPosition: 0 }, derive: (s) => ({ CurrentPosition: s.TargetPosition, PositionState: 2 }) },
  window: { svc: 'Window', set: { TargetPosition: 0 }, derive: (s) => ({ CurrentPosition: s.TargetPosition, PositionState: 2 }) },
  thermostat: { svc: 'Thermostat', set: { TargetHeatingCoolingState: 0, TargetTemperature: 22, TemperatureDisplayUnits: 0 },
    derive: (s, v) => ({ CurrentHeatingCoolingState: s.TargetHeatingCoolingState === 3 ? 1 : s.TargetHeatingCoolingState, CurrentTemperature: v(22) }) },
  ac: { svc: 'HeaterCooler', set: { Active: 0, TargetHeaterCoolerState: 2, CoolingThresholdTemperature: 24, HeatingThresholdTemperature: 20 },
    derive: (s, v) => ({ CurrentHeaterCoolerState: !s.Active ? 0 : [1, 2, 3][s.TargetHeaterCoolerState] || 1, CurrentTemperature: v(24) }) },
  purifier: { svc: 'AirPurifier', set: { Active: 0, TargetAirPurifierState: 1 }, derive: (s) => ({ CurrentAirPurifierState: s.Active ? 2 : 0 }) },
  humidifier: { svc: 'HumidifierDehumidifier', set: { Active: 0, TargetHumidifierDehumidifierState: 0 },
    derive: (s, v) => ({ CurrentHumidifierDehumidifierState: !s.Active ? 0 : [1, 2, 3][s.TargetHumidifierDehumidifierState] || 1, CurrentRelativeHumidity: v(50) }) },
  valve: { svc: 'Valve', set: { Active: 0 },
    derive: (s, v, cfg) => ({ InUse: s.Active, ValveType: { generic: 0, irrigation: 1, shower: 2, faucet: 3 }[cfg.valveType] || 0 }) },
  security: { svc: 'SecuritySystem', set: { SecuritySystemTargetState: 3 }, derive: (s) => ({ SecuritySystemCurrentState: s.SecuritySystemTargetState }) },
  button: { svc: 'StatelessProgrammableSwitch', button: true },
  contact: { svc: 'ContactSensor', sensor: 'ContactSensorState' },
  motion: { svc: 'MotionSensor', sensor: 'MotionDetected', bool: true },
  occupancy: { svc: 'OccupancySensor', sensor: 'OccupancyDetected' },
  leak: { svc: 'LeakSensor', sensor: 'LeakDetected' },
  smoke: { svc: 'SmokeSensor', sensor: 'SmokeDetected' },
  co: { svc: 'CarbonMonoxideSensor', sensor: 'CarbonMonoxideDetected' },
  co2: { svc: 'CarbonDioxideSensor', sensor: 'CarbonDioxideDetected' },
  temperature: { svc: 'TemperatureSensor', value: 'CurrentTemperature', def: 22 },
  humidity: { svc: 'HumiditySensor', value: 'CurrentRelativeHumidity', def: 50 },
  light: { svc: 'LightSensor', value: 'CurrentAmbientLightLevel', def: 100 },
  airQuality: { svc: 'AirQualitySensor', value: 'AirQuality', def: 1 },
};

class Dummy {
  constructor(platform, accessory, cfg) {
    const { Service: S, Characteristic: C } = platform.api.hap;
    this.log = platform.log;
    this.C = C;
    this.accessory = accessory;
    this.name = cfg.name;
    this.kind = 'dummy';
    this.type = DUMMIES[cfg.type] ? cfg.type : 'switch';
    this.def = DUMMIES[this.type];
    this.cfg = cfg;
    this.enabled = cfg.enabled !== false;
    this.remember = cfg.rememberState !== false;
    this.autoOffMs = Number(cfg.autoOffSeconds) > 0 ? Math.round(cfg.autoOffSeconds * 1000) : 0;
    this.pulseMs = Math.round((Number(cfg.pulseSeconds) > 0 ? Number(cfg.pulseSeconds) : 2) * 1000);
    this.timer = null;

    accessory.getService(S.AccessoryInformation)
      .setCharacteristic(C.Manufacturer, 'Oren Asher')
      .setCharacteristic(C.Model, 'Loop Sensor Dummy')
      .setCharacteristic(C.SerialNumber, accessory.UUID.slice(0, 12));

    const wantSwitch = !!this.def.sensor && cfg.controlSwitch !== false;
    const type = S[this.def.svc];
    const keep = new Set([S.AccessoryInformation.UUID + ':', type.UUID + ':main']);
    if (wantSwitch) keep.add(S.Switch.UUID + ':control');
    accessory.services.filter((x) => !keep.has(x.UUID + ':' + (x.subtype || ''))).forEach((x) => accessory.removeService(x));

    const ctx = accessory.context;
    if (ctx.dummyType !== this.type || !this.remember) ctx.state = {};
    ctx.dummyType = this.type;
    ctx.state = ctx.state || {};

    this.service = accessory.getServiceById(type, 'main') || accessory.addService(type, cfg.name, 'main');
    setNames(C, this.service, cfg.name);
    this.service.setPrimaryService && this.service.setPrimaryService(true);

    if (this.def.set) this.setupState();
    if (this.def.sensor) this.setupSensor(wantSwitch, S);
    if (this.def.value) {
      let v = cfg.value !== '' && cfg.value != null && Number.isFinite(Number(cfg.value)) ? Number(cfg.value) : this.def.def;
      if (this.type === 'light') v = Math.max(0.0001, v);
      if (this.type === 'airQuality') v = Math.min(5, Math.max(0, Math.round(v)));
      if (this.type === 'humidity') v = Math.min(100, Math.max(0, v));
      this.service.getCharacteristic(C[this.def.value]).updateValue(v);
    }
    if (this.def.button) {
      this.service.getCharacteristic(C.ProgrammableSwitchEvent).setProps({ validValues: [0] });
    }
    if (!this.enabled) this.log.info(`${this.name}: turned off in the settings (stays in HomeKit, does nothing)`);
  }

  setupState() {
    const { C } = this;
    const st = this.accessory.context.state;
    for (const [key, def] of Object.entries(this.def.set)) {
      if (!(key in st)) st[key] = def;
      if (!this.enabled && onOff[this.type] && (key === 'On' || key === 'Active')) st[key] = def;
      const ch = this.service.getCharacteristic(C[key]);
      ch.onGet(() => st[key]).onSet((value) => this.setValue(key, value));
      ch.updateValue(st[key]);
    }
    this.applyDerived();
  }

  setValue(key, value) {
    const st = this.accessory.context.state;
    const isPower = key === 'On' || key === 'Active';
    if (!this.enabled && isPower && value) {
      setTimeout(() => this.service.getCharacteristic(this.C[key]).updateValue(this.def.set[key]), 300);
      return;
    }
    st[key] = value;
    this.applyDerived();
    if (isPower && this.autoOffMs) {
      clearTimeout(this.timer);
      if (value) {
        this.timer = setTimeout(() => {
          st[key] = this.def.set[key];
          this.service.getCharacteristic(this.C[key]).updateValue(st[key]);
          this.applyDerived();
        }, this.autoOffMs);
      }
    }
  }

  applyDerived() {
    if (!this.def.derive) return;
    const fixed = Number(this.cfg.value);
    const v = (d) => (Number.isFinite(fixed) && this.cfg.value !== '' && this.cfg.value != null ? fixed : d);
    const out = this.def.derive(this.accessory.context.state, v, this.cfg);
    for (const [key, val] of Object.entries(out)) this.service.getCharacteristic(this.C[key]).updateValue(val);
  }

  sensorValue(on) {
    return this.def.bool ? !!on : on ? 1 : 0;
  }

  setupSensor(wantSwitch, S) {
    const { C } = this;
    const st = this.accessory.context.state;
    this.sensorChar = this.service.getCharacteristic(C[this.def.sensor]);
    if (!this.enabled) st.on = false;
    this.sensorChar.updateValue(this.sensorValue(st.on));
    if (!wantSwitch) return;
    const swName = this.cfg.switchName || `${this.name} מתג`;
    this.control = this.accessory.getServiceById(S.Switch, 'control') || this.accessory.addService(S.Switch, swName, 'control');
    setNames(C, this.control, swName);
    const ch = this.control.getCharacteristic(C.On);
    ch.onGet(() => !!st.on).onSet((v) => this.setSensor(!!v));
    ch.updateValue(!!st.on);
  }

  setSensor(on) {
    const st = this.accessory.context.state;
    if (!this.enabled && on) {
      setTimeout(() => this.control.getCharacteristic(this.C.On).updateValue(false), 300);
      return;
    }
    st.on = on;
    this.sensorChar.updateValue(this.sensorValue(on));
    clearTimeout(this.timer);
    if (on && this.autoOffMs) {
      this.timer = setTimeout(() => {
        st.on = false;
        this.sensorChar.updateValue(this.sensorValue(false));
        if (this.control) this.control.getCharacteristic(this.C.On).updateValue(false);
      }, this.autoOffMs);
    }
  }

  // Test button: a sensor turns on for a moment, a button is pressed once
  test() {
    if (this.def.button) {
      this.service.getCharacteristic(this.C.ProgrammableSwitchEvent).updateValue(0);
      return true;
    }
    if (!this.def.sensor) return false;
    clearTimeout(this.testTimer);
    this.sensorChar.updateValue(this.sensorValue(true));
    this.testTimer = setTimeout(() => this.sensorChar.updateValue(this.sensorValue(this.accessory.context.state.on)), this.pulseMs);
    return true;
  }

  stop() {
    clearTimeout(this.timer);
    clearTimeout(this.testTimer);
  }
}

function setNames(C, service, name) {
  service.setCharacteristic(C.Name, name);
  if (C.ConfiguredName && !service.testCharacteristic(C.ConfiguredName)) {
    service.addOptionalCharacteristic(C.ConfiguredName);
    service.setCharacteristic(C.ConfiguredName, name);
  }
}

module.exports.Loop = Loop;
module.exports.Guard = Guard;
module.exports.Dummy = Dummy;
module.exports.DUMMY_TYPES = Object.keys(DUMMIES);
module.exports.LoopSensorPlatform = LoopSensorPlatform;
