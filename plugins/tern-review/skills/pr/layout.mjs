// node layout.mjs restore CLAUDE
// place: gives Claude a tab of its own when it shares one, so the PR gets the
// full height and the other panes are left alone. size: narrows Claude to a
// third. restore: puts Claude back where it was. No pane is ever closed.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load, remove, save } from './state.mjs';
import { ctl, sleep, tabOf, tabs, tern } from './tern.mjs';

// Trees are either a block ID or { axis, ratio, a, b }; `a` is left or above.
const strip = n => n.Split ? { axis: n.Split.axis, ratio: n.Split.ratio, a: strip(n.Split.a), b: strip(n.Split.b) } : n.Leaf;
const leaves = t => typeof t === 'object' ? [...leaves(t.a), ...leaves(t.b)] : [t];
const first = t => leaves(t)[0];
function prune(t, keep) {
  if (typeof t !== 'object') return keep.has(t) ? t : null;
  const a = prune(t.a, keep), b = prune(t.b, keep);
  return a !== null && b !== null ? { ...t, a, b } : a ?? b;
}
// The split that holds `block` directly.
const parent = (t, block) => typeof t !== 'object' ? null : t.a === block || t.b === block ? t : parent(t.a, block) ?? parent(t.b, block);

// Rebuilds subtree `t` around its first pane, wherever that pane is now.
function grow(t) {
  if (typeof t !== 'object') return;
  tern('move', first(t.b), t.axis === 'Row' ? 'right-of' : 'below', first(t.a));
  grow(t.a); grow(t.b);
}

// Tern's command line has no way to set a split's size, so drag its divider.
// Only while `block`'s tab is on screen, and only if a divider is really there.
async function settle(block, want) {
  tern('focus', block);
  await sleep(400); // panes glide to their places
  const shape = t => typeof t === 'object' ? `${t.axis}(${shape(t.a)},${shape(t.b)})` : String(t);
  const rects = ctl('tree', '.tn-pane').nodes.map(n => n.rect);
  const x = Math.min(...rects.map(r => r[0])), y = Math.min(...rects.map(r => r[1]));
  const area = [x, y, Math.max(...rects.map(r => r[0] + r[2])) - x, Math.max(...rects.map(r => r[1] + r[3])) - y];
  const drag = async (have, want, [x, y, w, h]) => {
    if (typeof want !== 'object') return;
    const row = want.axis === 'Row';
    const at = ratio => row ? [x + w * ratio, y + h / 2] : [x + w / 2, y + h * ratio];
    if (Math.abs(have.ratio - want.ratio) > 0.01) {
      // Off the middle, where a crossing divider could be.
      const nudge = ([px, py]) => row ? [px, py + h / 7] : [px + w / 7, py];
      const from = nudge(at(have.ratio)).map(Math.round), to = nudge(at(want.ratio)).map(Math.round);
      if (!tabOf(block)?.shown || !ctl('pick', ...from).path?.includes('.tn-div')) throw new Error('could not reach a divider to size the panes');
      ctl('down', ...from);
      try { ctl('move', ...to); } finally { ctl('up', ...to); }
      await sleep(150);
    }
    const r = want.ratio;
    await drag(have.a, want.a, row ? [x, y, w * r, h] : [x, y, w, h * r]);
    await drag(have.b, want.b, row ? [x + w * r, y, w * (1 - r), h] : [x, y + h * r, w, h * (1 - r)]);
  };
  const have = strip(tabOf(block).splits);
  if (shape(have) !== shape(want)) throw new Error('the panes changed, so their sizes were left alone');
  await drag(have, want, area);
}

export function place(claude) {
  const tab = tabOf(claude);
  if (!tab) throw new Error('Claude is not in a tab');
  if (tab.blocks.length < 2) return;
  if (tab.zoomed) throw new Error('the tab is zoomed; unzoom it to have the panes arranged');
  const tree = strip(tab.splits);
  if (!leaves(tree).includes(claude)) throw new Error('Claude floats over another pane');
  save(claude, 'layout', { tab: tab.id, tree });
  tern('move', claude, 'new-tab');
}

export async function size(claude, pr) {
  const tree = strip(tabOf(claude).splits), split = parent(tree, claude);
  if (split?.a !== claude || split.b !== pr) return;
  split.ratio = 1 / 3;
  await settle(claude, tree);
}

export async function restore(claude) {
  const saved = load(claude, 'layout');
  if (!saved) return 'nothing to restore';
  const tab = tabs().find(t => t.id === saved.tab);
  if (!tab || tab.blocks.some(b => b.id === claude)) { remove(claude, 'layout'); return 'left alone: the old tab is gone, or Claude is already back in it'; }
  // Panes may have closed or opened since.
  const here = new Set(leaves(strip(tab.splits)));
  const tree = prune(saved.tree, new Set([...here, claude])), split = parent(tree, claude);
  if (!split) { remove(claude, 'layout'); return 'left alone: the panes Claude sat beside are gone'; }
  const before = split.a === claude, sibling = before ? split.b : split.a;
  tern('move', claude, split.axis === 'Row' ? (before ? 'left-of' : 'right-of') : before ? 'above' : 'below', first(sibling));
  grow(sibling); // Claude now sits by one pane of its sibling; gather the rest there
  remove(claude, 'layout');
  let note = 'layout restored';
  try { await settle(claude, tree); } catch (e) { note += `, except sizes: ${e.message}`; }
  tern('focus', claude);
  return note;
}

if (realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, claude] = process.argv.slice(2);
  if (cmd !== 'restore' || !Number(claude)) { console.error('usage: layout.mjs restore CLAUDE'); process.exit(2); }
  console.log(await restore(Number(claude)));
}
