// node open.mjs PR [--profile NAME|shared]
// PR: a number, a URL, or a branch: anything `gh pr view` takes. Opens its diff
// in a browser block beside this pane and prints what watch.mjs needs.
// --profile picks the browser block's website data: a Tern profile's name, or
// `shared` for the store ordinary browser blocks use. --check only checks
// requirements.
import { execFileSync } from 'node:child_process';
import { place, size } from './layout.mjs';
import { load, save } from './state.mjs';
import { browser, tabOf, tern } from './tern.mjs';
const args = process.argv.slice(2), claude = Number(process.env.TERN_PANE);
const at = args.indexOf('--profile'), profile = at < 0 ? undefined : args.splice(at, 2)[1];
const arg = args[0];
const fail = message => { console.error(message); process.exit(1); };
const works = (cmd, ...args) => { try { execFileSync(cmd, args, { stdio: 'ignore' }); return true; } catch { return false; } };

// Report everything that's missing at once.
const missing = [];
if (+process.versions.node.split('.')[0] < 22) missing.push(`Node 22 or newer (this is ${process.version})`);
if (!works('tern', '--version')) missing.push('the Tern command line tool, `tern`');
else if (!claude) missing.push('a Tern pane: Claude Code has to be running inside Tern');
else if (!works('tern', 'browser', '{"op":"blocks"}')) missing.push('a Tern window on this machine showing this pane');
if (!works('gh', '--version')) missing.push('the GitHub CLI, `gh`');
else if (!works('gh', 'auth', 'status', '--active', '--hostname', 'github.com')) missing.push('a GitHub login: run `gh auth login`');
if (missing.length) fail('tern-review needs:\n' + missing.map(m => `- ${m}`).join('\n'));
if (arg === '--check') { console.log('ready'); process.exit(0); }
if (at >= 0 && !profile) fail('--profile needs a name, or `shared`');

let view;
try { view = JSON.parse(execFileSync('gh', ['pr', 'view', ...(arg ? [arg] : []), '--json', 'url,number,title,headRefOid,baseRefName'], { encoding: 'utf8' })); }
catch { fail('gh could not open that PR (its message is above)'); }
const repo = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull/.exec(view.url)?.[1], url = view.url + '/files';
if (!repo) fail(`only github.com PRs work, not ${view.url}`);

let block = load(claude, 'browser')?.block, layout = 'arranged';
if (block && tabOf(block)?.id === tabOf(claude)?.id) await browser({ op: 'goto', block, url }); // still open from the last review
else {
  try { place(claude); } catch (e) { layout = `left alone: ${e.message}`; }
  ({ block } = await browser({ op: 'open', owner: claude, url, how: 'beside', ...(profile && { profile: profile === 'shared' ? null : profile }) }));
  save(claude, 'browser', { block });
  try { await size(claude, block); } catch (e) { layout = `not sized: ${e.message}`; }
  tern('focus', claude);
}
console.log(JSON.stringify({ repo, pr: view.number, title: view.title, base: view.baseRefName, head: view.headRefOid, claude, browser: block, layout }, null, 1));
