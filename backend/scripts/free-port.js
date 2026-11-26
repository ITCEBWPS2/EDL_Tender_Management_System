const { execSync } = require('child_process');
const readline = require('readline');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../../.env') });

const port = process.env.PORT || 5010;

function findProcessesOnPort(p) {
  try {
    const isWin = process.platform === 'win32';
    if (isWin) {
      const output = execSync(`netstat -ano | findstr :${p}`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
      const lines = output.trim().split('\n');
      const pids = new Set();
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        // TCP 0.0.0.0:5010 0.0.0.0:0 LISTENING 12345
        if (parts.length >= 5 && parts[1].endsWith(`:${p}`)) {
          pids.add(parts[parts.length - 1]);
        }
      }
      return Array.from(pids).map(pid => {
        let name = 'unknown';
        try {
          const taskOut = execSync(`tasklist /FI "PID eq ${pid}" /FO CSV /NH`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
          const match = taskOut.trim().split(',')[0];
          if (match) name = match.replace(/"/g, '');
        } catch (_) {}
        return { pid, name };
      });
    } else {
      const output = execSync(`lsof -i :${p} -t`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
      const pids = output.trim().split('\n').filter(Boolean);
      return pids.map(pid => ({ pid, name: 'process' }));
    }
  } catch (err) {
    return [];
  }
}

const processes = findProcessesOnPort(port);

if (processes.length === 0) {
  console.log(`Port ${port} is currently free.`);
  process.exit(0);
}

console.log(`Found ${processes.length} process(es) listening on port ${port}:`);
processes.forEach(p => {
  console.log(`  - PID ${p.pid} (${p.name})`);
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question(`Do you want to terminate these process(es)? (y/N): `, (answer) => {
  rl.close();
  if (answer.trim().toLowerCase() === 'y' || answer.trim().toLowerCase() === 'yes') {
    processes.forEach(p => {
      try {
        if (process.platform === 'win32') {
          execSync(`taskkill /PID ${p.pid} /F`, { stdio: 'inherit' });
        } else {
          execSync(`kill -9 ${p.pid}`, { stdio: 'inherit' });
        }
        console.log(`Successfully killed PID ${p.pid}`);
      } catch (e) {
        console.error(`Failed to kill PID ${p.pid}:`, e.message);
      }
    });
  } else {
    console.log('Aborted. No processes were killed.');
  }
});
