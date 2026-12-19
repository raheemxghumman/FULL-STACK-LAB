// npm run dev, without Docker: runs the NestJS API (port 3000) and the frontend (port 5173) together. Ctrl+C stops both.
const { spawn } = require('node:child_process');

const children = ['backend', 'frontend'].map((dir) =>
  spawn(`npm start --prefix ${dir}`, { stdio: 'inherit', shell: true }));

for (const child of children) {
  child.on('exit', (code) => {
    children.forEach((c) => c.kill());
    process.exit(code ?? 0);
  });
}
console.log('\nStore: http://localhost:5173   (wait until the backend says it is running)\n');
