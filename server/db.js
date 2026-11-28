// Tiny JSON-file database for accounts, saves, coins and orders.
// Every mutation is written synchronously (temp file + rename), so a crash
// never leaves a half-written file. Fine for one server process; swap for a
// real database before running more than one instance.
import fs from 'node:fs';
import path from 'node:path';

const EMPTY = () => ({ users: {}, emails: {}, sessions: {}, resets: {}, orders: {}, events: {}, ledger: [], outbox: [] });

export class Db {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try { this.data = { ...EMPTY(), ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { this.data = EMPTY(); }
  }
  save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
  // run a mutation and persist it atomically; throws leave the data unchanged
  tx(fn) {
    const snapshot = JSON.stringify(this.data);
    try { const out = fn(this.data); this.save(); return out; }
    catch (e) { this.data = JSON.parse(snapshot); throw e; }
  }
}
