// The parts of the `tern` command line this plugin uses.
import { execFile, execFileSync } from 'node:child_process';
const opts = { encoding: 'utf8', maxBuffer: 1 << 27, timeout: 30000 };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const tern = (...args) => execFileSync('tern', args.map(String), { ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
export const ternAsync = (...args) => new Promise((ok, no) =>
  execFile('tern', args.map(String), opts, (e, out, err) => e ? no(Object.assign(new Error(err.trim() || e.message), { out })) : ok(out)));

// One `tern browser` op. Failures carry Tern's error kind: not_found when the
// block is gone, js when the page threw or navigated away.
export async function browser(op) {
  let out;
  try { out = await ternAsync('browser', JSON.stringify(op), '--timeout', 25); } catch (e) { out = e.out || JSON.stringify({ error: { kind: 'failed', message: e.message } }); }
  const { ok, error } = JSON.parse(out);
  if (error) throw Object.assign(new Error(error.message), { kind: error.kind });
  return ok;
}
// Our script lives in the isolated world, where the page's own code can't reach it.
export const evaluate = async (block, fn, ...args) => (await browser({ op: 'eval', block, world: 'isolated', function: String(fn), args })).value;

export const tabs = () => JSON.parse(tern('inspect', '--json')).sessions.flatMap(s => s.tabs);
export const tabOf = block => tabs().find(t => t.blocks.some(b => b.id === block));
export function ctl(...args) {
  const r = JSON.parse(tern('ctl', ...args));
  if (!r.ok) throw new Error(r.error);
  return r;
}
