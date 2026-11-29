const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const target = path.join(root, 'dist/Squoosh-Batch-Chrome');
const archive = path.join(root, 'dist/Squoosh-Batch-Chrome.zip');
if (!fs.existsSync(path.join(root, 'build/index.html'))) throw Error('Run npm run build first');
fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
fs.cpSync(path.join(root, 'build'), path.join(target, 'site'), { recursive: true });
for (const file of ['serve.cjs', 'launch.command', '使用说明.txt']) fs.copyFileSync(path.join(__dirname, file), path.join(target, file));
fs.chmodSync(path.join(target, 'launch.command'), 0o755);
fs.rmSync(archive, { force: true });
execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', target, archive]);
console.log(target);
console.log(archive);
