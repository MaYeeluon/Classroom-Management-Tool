// tests/run-e2e.mjs - 端到端测试
// 验证构建产物 dist/index.html 的基本可用性

import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

let passed = 0, failed = 0;
const results = [];

function assert(condition, message) {
  if (!condition) throw new Error(message || '断言失败');
}

function test(name, fn) {
  try {
    fn();
    passed++;
    results.push({ name, status: 'PASS' });
  } catch (e) {
    failed++;
    results.push({ name, status: 'FAIL', error: e.message });
  }
}

// 检查 dist/index.html 存在
const distPath = join(root, 'dist/index.html');
assert(existsSync(distPath), 'dist/index.html 不存在，请先运行 npm run build');

const html = readFileSync(distPath, 'utf-8');

// E2E 测试
test('E01 dist/index.html 存在且非空', () => {
  assert(html.length > 1000, 'HTML 文件应足够大');
});

test('E02 无外部资源引用', () => {
  // 不应有 src= 或 href= 指向外部资源
  const externalRefs = html.match(/(?:src|href)\s*=\s*["']https?:\/\//g);
  assert(!externalRefs, '不应有外部资源引用: ' + JSON.stringify(externalRefs));
});

test('E03 无 CDN 引用', () => {
  assert(!html.includes('cdn.'), '不应有 CDN 引用');
  assert(!html.includes('unpkg.com'), '不应有 unpkg 引用');
  assert(!html.includes('jsdelivr'), '不应有 jsdelivr 引用');
});

test('E04 CSS 已内联', () => {
  assert(html.includes('--page-bg'), 'CSS 变量应已内联');
  assert(html.includes('.topbar'), '布局 CSS 应已内联');
});

test('E05 JS 已内联', () => {
  assert(html.includes('CA.state'), '状态管理代码应已内联');
  assert(html.includes('CA.roster'), '名单模块应已内联');
  assert(html.includes('CA.score'), '计分模块应已内联');
  assert(html.includes('CA.draw'), '点名模块应已内联');
});

test('E06 班级数据已内联', () => {
  assert(html.includes('__CLASS_DATA__'), '班级数据应已内联');
  assert(html.includes(JSON.stringify(JSON.parse(readFileSync(join(root,'data/class.json'),'utf8')).className).replace(/</g,'\\u003c')), '班名应已内联');
});

test('E07 无外部 fetch/import', () => {
  assert(!html.includes('fetch('), '不应有 fetch 调用');
  assert(!html.includes('import '), '不应有 ES import');
});

test('E08 小于号已转义', () => {
  // JSON 中的 < 应已转义为 \u003c
  const classDataMatch = html.match(/window\.__CLASS_DATA__\s*=\s*(\{.*?\});/s);
  assert(classDataMatch, '应能找到内联数据');
  assert(!classDataMatch[1].includes('<'),'内联数据未转义');
  // 检查没有未转义的 < 在 JSON 中
  // 实际上 JSON.stringify 不会产生 <，但我们的转义会处理
});

test('E09 关键 UI 元素存在', () => {
  assert(html.includes('id="app"'), '应有 app 容器');
  assert(html.includes('data-action'), '应有数据动作绑定');
});

test('E10 响应式 CSS 存在', () => {
  assert(html.includes('@media'), '应有响应式媒体查询');
});

// 输出
console.log('\n===== E2E 测试结果 =====');
results.forEach(r => {
  const status = r.status === 'PASS' ? '✓' : '✗';
  console.log(status + ' ' + r.name + (r.error ? ' - ' + r.error : ''));
});
console.log('\n通过: ' + passed + ', 失败: ' + failed);

if (failed > 0) process.exit(1);
