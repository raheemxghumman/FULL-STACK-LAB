// npm run dev: runs the API (port 3000) and the Vite dev server (port 5173) together. Ctrl+C stops both.
const { spawn } = require('node:child_process');

const children = [
  ['backend', 'start:dev'],
  ['frontend', 'dev'],
].map(([dir, script]) => spawn(`npm run ${script} --prefix ${dir}`, { stdio: 'inherit', shell: true }));

for (const child of children) {
  child.on('exit', (code) => {
    children.forEach((c) => c.kill());
    process.exit(code ?? 0);
  });
}
