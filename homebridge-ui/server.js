'use strict';
// Settings screen server: the settings page itself is in public/index.html
const fs = require('fs');
const path = require('path');
const { HomebridgePluginUiServer } = require('@homebridge/plugin-ui-utils');

class UiServer extends HomebridgePluginUiServer {
  constructor() {
    super();

    // "Test" button: leaves a small file for the running plugin and waits for its answer
    this.onRequest('/test', async (payload) => {
      const kind = ['loop', 'guard', 'dummy'].includes(payload && payload.kind) ? payload.kind : null;
      const name = String((payload && payload.name) || '').trim();
      if (!kind || !name) return { ok: false, reason: 'bad' };
      const dir = path.join(this.homebridgeStoragePath || process.env.UIX_STORAGE_PATH || '', 'loop-sensor');
      if (!fs.existsSync(dir)) return { ok: false, reason: 'not-running' };
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const tmp = path.join(dir, `${id}.tmp`);
      const cmd = path.join(dir, `${id}.cmd.json`);
      const done = path.join(dir, `${id}.done.json`);
      fs.writeFileSync(tmp, JSON.stringify({ kind, name }));
      fs.renameSync(tmp, cmd); // whole file at once, so the plugin never reads half of it
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 100));
        if (fs.existsSync(done)) {
          let answer = { ok: false };
          try { answer = JSON.parse(fs.readFileSync(done, 'utf8')); } catch {}
          fs.rmSync(done, { force: true });
          return { ok: !!answer.ok, reason: answer.ok ? null : answer.found ? 'nothing-to-test' : 'not-found' };
        }
      }
      fs.rmSync(cmd, { force: true });
      return { ok: false, reason: 'not-running' };
    });

    this.ready();
  }
}

(() => new UiServer())();
