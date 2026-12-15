// build.mjs - 将源码内联为单文件 dist/index.html
// 使用 Node 内置能力，不依赖外部包

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// 读取文件辅助
function read(rel) {
  return readFileSync(join(root, rel), 'utf-8');
}

// 转义 JSON 中的 < 为 Unicode 转义
function escapeJsonForHtml(jsonStr) {
  return jsonStr.replace(/</g, '\\u003c');
}

// 读取 class.json
const local = process.argv.includes('--local');
const classData = JSON.parse(read(local ? 'private/class.json' : 'data/class.json'));

// 读取并内联 CSS（按顺序）
const cssFiles = [
  'src/styles/base.css',
  'src/styles/layout.css',
  'src/styles/motion.css',
  'src/styles/responsive.css'
];
const cssContents = cssFiles.map(f => read(f)).join('\n');

// 读取并内联 JS（按依赖顺序）
const jsFiles = [
  'src/domain/roster.js',
  'src/domain/score.js',
  'src/domain/draw.js',
  'src/domain/date.js',
  'src/domain/schedule.js',
  'src/domain/state.js',
  'src/storage/local.js',
  'src/storage/backup.js',
  'src/ui/home.js',
  'src/ui/leave.js',
  'src/ui/draw.js',
  'src/ui/schedule.js',
  'src/ui/backup.js',
  'src/main.js'
];
const jsContents = jsFiles.map(f => read(f)).join('\n;\n');

// 读取 HTML 模板
const htmlTemplate = read('src/index.html');

// 生成最终 HTML
const builtHtml = htmlTemplate
  .replace('/*__CSS__*/', ()=>cssContents)
  .replace('/*__CLASS_DATA__*/', ()=>escapeJsonForHtml(JSON.stringify(classData)))
  .replace('/*__JS__*/', ()=>jsContents);

// 确保 dist 目录存在
const distDir = join(root, local ? 'private' : 'dist');
if (!existsSync(distDir)) {
  mkdirSync(distDir, { recursive: true });
}

// 写入
writeFileSync(join(distDir, 'index.html'), builtHtml, 'utf-8');
console.log('构建完成', join(distDir, 'index.html'));
console.log('班级: ' + classData.className + ' (' + classData.students.length + '人, ' + classData.groups.length + '组)');
