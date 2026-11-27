// Manages one isolated lab instance per learner with Docker Compose.
//
//   npm run instance -- start [port]   start a new instance (own network, own key)
//   npm run instance -- list           list running instances
//   npm run instance -- stop <name>    stop and delete one instance
//   npm run instance -- reap           delete instances whose containers stopped
//                                      (the engine stops after 30 idle minutes)
//
// Run `reap` from cron / Task Scheduler every few minutes so idle instances are
// removed as well as stopped (spec 5: automatic session termination).
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PREFIX = 'novashop-';

const docker = (args, extraEnv = {}) =>
  execFileSync('docker', args, {cwd: root, encoding: 'utf8', env: {...process.env, ...extraEnv}, stdio: ['ignore', 'pipe', 'inherit']});

function projects() {
  const out = docker(['ps', '-a', '--filter', `label=com.docker.compose.project`, '--format', '{{.Label "com.docker.compose.project"}}\t{{.State}}']);
  const byProject = new Map();
  out.split('\n').filter(Boolean).forEach(line => {
    const [name, state] = line.split('\t');
    if (!name.startsWith(PREFIX)) return;
    byProject.set(name, [...(byProject.get(name) || []), state]);
  });
  return byProject;
}

function start(port = '4100') {
  if (!/^\d{2,5}$/.test(port)) throw new Error('Port must be a number');
  const name = PREFIX + randomBytes(4).toString('hex');
  docker(['compose', '-p', name, 'up', '-d', '--build'], {LAB_PORT: port, INTERNAL_KEY: randomBytes(24).toString('hex')});
  console.log(`Started ${name}: http://localhost:${port}`);
}

function stop(name) {
  if (!name?.startsWith(PREFIX)) throw new Error(`Instance names start with ${PREFIX}`);
  docker(['compose', '-p', name, 'down', '--volumes', '--remove-orphans']);
  console.log(`Removed ${name}`);
}

function reap() {
  const stale = [...projects()].filter(([, states]) => states.every(state => state !== 'running'));
  stale.forEach(([name]) => stop(name));
  console.log(stale.length ? `Reaped ${stale.length} idle instance(s)` : 'No idle instances');
}

function list() {
  const all = projects();
  if (!all.size) return console.log('No lab instances');
  all.forEach((states, name) => console.log(`${name}\t${states.filter(s => s === 'running').length}/${states.length} running`));
}

const [command, arg] = process.argv.slice(2);
const commands = {start: () => start(arg), stop: () => stop(arg), reap, list};
try {
  (commands[command] || (() => console.log('Usage: npm run instance -- start [port] | list | stop <name> | reap')))();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
