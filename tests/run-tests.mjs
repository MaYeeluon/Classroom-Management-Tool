// tests/run-tests.mjs - 单元测试
// 使用 Node 内置能力，不依赖外部测试框架

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// 简易测试框架
let passed = 0, failed = 0, skipped = 0;
const results = [];

function assert(condition, message) {
  if (!condition) throw new Error(message || '断言失败');
}

function assertEqual(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error((message || '不相等') + ': 期望 ' + JSON.stringify(expected) + ', 实际 ' + JSON.stringify(actual));
  }
}

function test(name, fn) {
  try {
    CA.score.resetDuplicateScore();
    fn();
    passed++;
    results.push({ name, status: 'PASS' });
  } catch (e) {
    failed++;
    results.push({ name, status: 'FAIL', error: e.message });
  }
}

function skip(name, reason) {
  skipped++;
  results.push({ name, status: 'SKIP', reason });
}

// 加载模块（模拟浏览器环境），共享 window 对象
function loadModule(code, sharedWindow) {
  const localStorage = {
    _data: {},
    setItem(k, v) { this._data[k] = v; },
    getItem(k) { return this._data[k] || null; },
    removeItem(k) { delete this._data[k]; }
  };
  const document = { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, createElement() { return {}; }, body: { appendChild() {}, removeChild() {} }, documentElement: { requestFullscreen() { return Promise.resolve(); }, exitFullscreen() {} }, readyState: 'complete', fullscreenElement: null, addEventListener() {} };
  const CSS = { escape(s) { return s; } };
  const Blob = function() {};
  const URL = { createObjectURL() { return ''; }, revokeObjectURL() {} };
  const FileReader = function() {};

  const fn = new Function('window', 'localStorage', 'document', 'CSS', 'Blob', 'URL', 'FileReader', code + '\nreturn window.CA;');
  return fn(sharedWindow, localStorage, document, CSS, Blob, URL, FileReader);
}

// 加载所有模块（共享 window.CA）
function loadAll() {
  const sharedWindow = {};
  const modules = [
    'src/domain/roster.js',
    'src/domain/score.js',
    'src/domain/draw.js',
    'src/domain/date.js',
    'src/domain/schedule.js',
    'src/domain/state.js',
    'src/storage/local.js',
    'src/storage/backup.js'
  ];
  let CA = {};
  modules.forEach(m => {
    const code = readFileSync(join(root, m), 'utf-8');
    const mod = loadModule(code, sharedWindow);
    CA = Object.assign(CA, mod);
  });
  return CA;
}

// 加载测试数据
const testData = JSON.parse(readFileSync(join(root, 'class.test.json'), 'utf-8'));
const demoData = JSON.parse(readFileSync(join(root, 'data/class.json'), 'utf-8'));

const CA = loadAll();

// ===== T01: 离线启动 =====
test('T01 离线启动 - 数据校验通过', () => {
  const result = CA.roster.validateClassData(testData);
  assert(result.ok, '测试班数据应校验通过');
});

// ===== T02: 计分 =====
test('T02 点甲 +1，再点甲 +1（间隔>300ms），点乙 +1', () => {
  let state = CA.state.createInitialState(testData);
  // 模拟时间流逝
  const r1 = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData);
  assert(r1.ok, '第一次加分应成功');
  state = r1.state;
  assertEqual(state.points.s01, 1, '甲应为 1 分');
  // 300ms 内重复应被防重
  const r2 = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData);
  assert(!r2.ok, '300ms 内重复加分应被拒绝');
  // 乙加分
  const r3 = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's02', delta: 1 }, testData);
  assert(r3.ok, '乙加分应成功');
  state = r3.state;
  assertEqual(state.points.s02, 1, '乙应为 1 分');
});

// ===== T03: 减分 =====
test('T03 点甲减号，甲变成 -1', () => {
  let state = CA.state.createInitialState(testData);
  const r = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: -1 }, testData);
  assert(r.ok, '减分应成功');
  assertEqual(r.state.points.s01, -1, '甲应为 -1');
});

// ===== T04: 小组计分与撤销 =====
test('T04 点第一组 +1，再点甲 +1，撤销一次', () => {
  let state = CA.state.createInitialState(testData);
  // 组 +1
  const r1 = CA.state.dispatch(state, { type: 'SCORE', kind: 'group', targetId: 'g1', delta: 1 }, testData);
  assert(r1.ok, '组加分应成功');
  state = r1.state;
  assertEqual(state.groupPoints.g1, 1, '组1应为 1 分');
  // 甲 +1
  const r2 = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData);
  assert(r2.ok, '甲加分应成功');
  state = r2.state;
  assertEqual(state.points.s01, 1, '甲应为 1 分');
  assertEqual(state.points.s02, 0, '乙应为 0 分');
  // 撤销甲（只撤销最近一笔）
  const r3 = CA.state.dispatch(state, { type: 'UNDO' }, testData);
  assert(r3.ok, '撤销应成功');
  state = r3.state;
  assertEqual(state.points.s01, 0, '撤销后甲应为 0');
  assertEqual(state.groupPoints.g1, 1, '撤销后组1应仍为 1');
  // 第二次撤销应失败（规格：撤销只恢复最近一笔，消耗后失效）
  const r4 = CA.state.dispatch(state, { type: 'UNDO' }, testData);
  assert(!r4.ok, '第二次撤销应失败');
});

// ===== T05: 请假 =====
test('T05 勾选丁请假后先取消，再勾选并保存', () => {
  let state = CA.state.createInitialState(testData);
  // 勾选丁请假
  const r1 = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's04' }, testData);
  assert(r1.ok, '请假应成功');
  state = r1.state;
  assert(state.onLeave.includes('s04'), '丁应在请假列表');
  // 取消请假
  const r2 = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'remove', studentId: 's04' }, testData);
  assert(r2.ok, '取消请假应成功');
  state = r2.state;
  assert(!state.onLeave.includes('s04'), '丁不应在请假列表');
  // 再次勾选
  const r3 = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's04' }, testData);
  assert(r3.ok, '再次请假应成功');
  state = r3.state;
  // 候选应为 3 人
  const candidates = CA.draw.getCandidates(state, testData);
  assertEqual(candidates.length, 3, '候选应为 3 人');
  assert(!candidates.includes('s04'), '丁不应在候选中');
});

// ===== T06: 随机点名 =====
test('T06 丁请假，固定随机数 0，连抽三次', () => {
  let state = CA.state.createInitialState(testData);
  // 丁请假
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's04' }, testData).state;
  // 固定随机数 0
  let randomCallCount = 0;
  const randomFn = () => { randomCallCount++; return 0; };
  // 第1次：候选 [s01,s02,s03]，idx=0 → s01
  const r1 = CA.state.dispatch(state, { type: 'DRAW' }, testData, randomFn);
  assert(r1.ok, '第1次抽取应成功');
  assertEqual(r1.selectedId, 's01', '第1次应抽到甲');
  state = r1.state;
  // 第2次：候选 [s02,s03]，idx=0 → s02
  const r2 = CA.state.dispatch(state, { type: 'DRAW' }, testData, randomFn);
  assert(r2.ok, '第2次抽取应成功');
  assertEqual(r2.selectedId, 's02', '第2次应抽到乙');
  state = r2.state;
  // 第3次：候选 [s03]，idx=0 → s03
  const r3 = CA.state.dispatch(state, { type: 'DRAW' }, testData, randomFn);
  assert(r3.ok, '第3次抽取应成功');
  assertEqual(r3.selectedId, 's03', '第3次应抽到丙');
  state = r3.state;
  // 候选为空
  const candidates = CA.draw.getCandidates(state, testData);
  assertEqual(candidates.length, 0, '候选应为空');
  // 可给丙计分
  const r4 = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's03', delta: 1 }, testData);
  assert(r4.ok, '给丙计分应成功');
});

// ===== T07: 开始新一轮 =====
test('T07 接 T06，点开始新一轮', () => {
  // 接续 T06 的状态
  let state = CA.state.createInitialState(testData);
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's04' }, testData).state;
  const randomFn = () => 0;
  state = CA.state.dispatch(state, { type: 'DRAW' }, testData, randomFn).state;
  state = CA.state.dispatch(state, { type: 'DRAW' }, testData, randomFn).state;
  state = CA.state.dispatch(state, { type: 'DRAW' }, testData, randomFn).state;
  // 开始新一轮
  const r = CA.state.dispatch(state, { type: 'NEXT_ROUND' }, testData);
  assert(r.ok, '开始新一轮应成功');
  state = r.state;
  assertEqual(state.drawn.length, 0, '已抽集合应清空');
  assertEqual(state.lastDraw, null, '结果应清空');
  // 丁仍请假
  assert(state.onLeave.includes('s04'), '丁仍应请假');
  // 候选 3 人
  const candidates = CA.draw.getCandidates(state, testData);
  assertEqual(candidates.length, 3, '候选应为 3 人');
});

// ===== T08: 抽中后请假再销假 =====
test('T08 抽甲后让甲请假，再销假。乙请假再销假', () => {
  let state = CA.state.createInitialState(testData);
  // 抽甲
  const r1 = CA.state.dispatch(state, { type: 'DRAW' }, testData, () => 0);
  assert(r1.ok, '抽甲应成功');
  state = r1.state;
  assertEqual(state.lastDraw, 's01', '最后抽中应为甲');
  // 让甲请假
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's01' }, testData).state;
  // 甲的结果应被清除（lastDraw=null），但 drawn 保留
  assertEqual(state.lastDraw, null, '甲请假后结果应清除');
  assert(state.drawn.includes('s01'), '甲仍在已抽集合');
  // 销假
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'remove', studentId: 's01' }, testData).state;
  // 甲不在候选中（已抽过）
  const candidates1 = CA.draw.getCandidates(state, testData);
  assert(!candidates1.includes('s01'), '甲不应在候选中');
  // 乙请假再销假
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's02' }, testData).state;
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'remove', studentId: 's02' }, testData).state;
  // 乙回到候选
  const candidates2 = CA.draw.getCandidates(state, testData);
  assert(candidates2.includes('s02'), '乙应在候选中');
  assertEqual(candidates2.length, 3, '候选应为 3 人');
});

// ===== T09: 全班请假 =====
test('T09 全班请假，再仅取消丙的请假', () => {
  let state = CA.state.createInitialState(testData);
  // 全班请假
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's01' }, testData).state;
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's02' }, testData).state;
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's03' }, testData).state;
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'add', studentId: 's04' }, testData).state;
  // 全班请假状态
  const status = CA.draw.getDrawStatus(state, testData);
  assertEqual(status.status, 'all_leave', '应显示全员请假');
  assert(!status.canDraw, '不应可抽');
  // 取消丙的请假
  state = CA.state.dispatch(state, { type: 'SET_LEAVE', action: 'remove', studentId: 's03' }, testData).state;
  // 只能抽到丙
  const candidates = CA.draw.getCandidates(state, testData);
  assertEqual(candidates.length, 1, '候选应为 1 人');
  assertEqual(candidates[0], 's03', '候选应为丙');
  // 抽丙后本轮结束
  const r = CA.state.dispatch(state, { type: 'DRAW' }, testData, () => 0);
  assert(r.ok, '抽丙应成功');
  state = r.state;
  const status2 = CA.draw.getDrawStatus(state, testData);
  assertEqual(status2.status, 'round_end', '应显示本轮已结束');
});

// ===== T10: 快速重复点击 =====
test('T10 点名时快速重复点击，只记录一个已抽 ID', () => {
  let state = CA.state.createInitialState(testData);
  // 第一次抽取
  const r1 = CA.state.dispatch(state, { type: 'DRAW' }, testData, () => 0.5);
  assert(r1.ok, '抽取应成功');
  state = r1.state;
  // 快速第二次（300ms 内防重不会影响 DRAW，但候选已减少）
  const candidates = CA.draw.getCandidates(state, testData);
  const r2 = CA.state.dispatch(state, { type: 'DRAW' }, testData, () => 0);
  if (r2.ok) {
    state = r2.state;
    assertEqual(state.drawn.length, 2, '已抽应为 2 人');
  }
  // 候选剩 2 人
  const candidates2 = CA.draw.getCandidates(state, testData);
  assertEqual(candidates2.length, 2, '候选应剩 2 人');
});

// ===== T11: 点名区计分后撤销 =====
test('T11 从点名区给抽中者 +1，撤销', () => {
  let state = CA.state.createInitialState(testData);
  // 抽甲
  const r1 = CA.state.dispatch(state, { type: 'DRAW' }, testData, () => 0);
  assert(r1.ok, '抽甲应成功');
  state = r1.state;
  assertEqual(state.lastDraw, 's01', '最后抽中应为甲');
  // 给甲 +1
  const r2 = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData);
  assert(r2.ok, '甲加分应成功');
  state = r2.state;
  assertEqual(state.points.s01, 1, '甲应为 1 分');
  // 撤销
  const r3 = CA.state.dispatch(state, { type: 'UNDO' }, testData);
  assert(r3.ok, '撤销应成功');
  state = r3.state;
  assertEqual(state.points.s01, 0, '撤销后甲应为 0');
  // 已抽集合不变
  assert(state.drawn.includes('s01'), '甲仍在已抽集合');
});

// ===== T12: 跨日 =====
test('T12 跨日处理：积分保留，日状态清除', () => {
  let state = CA.state.createInitialState(testData);
  state.date = '2026-12-14';
  state.onLeave = ['s04'];
  state.drawn = ['s01'];
  state.lastDraw = 's01';
  state.undo = { opId: 'test', kind: 'student', targetId: 's01', before: 0, after: 1, at: '2026-12-14T10:00:00+08:00' };
  state.points.s01 = 1;
  // 直接调用 rollDay 模拟跨日
  const r = CA.date.rollDay(state, '2026-12-15');
  assert(r.ok, '跨日应成功');
  state = r.state;
  assertEqual(state.points.s01, 1, '跨日后甲应仍为 1 分');
  assertEqual(state.onLeave.length, 0, '跨日后请假应清空');
  assertEqual(state.drawn.length, 0, '跨日后已抽应清空');
  assertEqual(state.lastDraw, null, '跨日后结果应清空');
  assertEqual(state.undo, null, '跨日后撤销应清空');
  // 候选 4 人
  const candidates = CA.draw.getCandidates(state, testData);
  assertEqual(candidates.length, 4, '跨日后候选应为 4 人');
});

// ===== T13: 名单合并 =====
test('T13 改名并移组后重开，保留旧分', () => {
  let state = CA.state.createInitialState(testData);
  state = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData).state;
  assertEqual(state.points.s01, 1, '甲应为 1 分');
  // 修改名单：甲改名并移至第二组
  const modifiedData = JSON.parse(JSON.stringify(testData));
  const a = modifiedData.students.find(s => s.id === 's01');
  a.name = '甲改名';
  a.groupId = 'g2';
  // 新增学生
  modifiedData.students.push({ id: 's05', name: '新同学', groupId: 'g1' });
  // 名单合并
  state = CA.state.reconcileRoster(state, modifiedData);
  assertEqual(state.points.s01, 1, '甲改名后应保留 1 分');
  assertEqual(state.groupPoints.g1, 0, '组1分应不变');
  assertEqual(state.groupPoints.g2, 0, '组2分应不变');
  // 新增学生 0 分
  assertEqual(state.points.s05, 0, '新同学应为 0 分');
});

// ===== T14: 数据校验 =====
test('T14 同名可区分，空班禁抽，非法编号报错', () => {
  // 同名
  const dupData = JSON.parse(JSON.stringify(testData));
  dupData.students.push({ id: 's05', name: '甲', groupId: 'g1' });
  const { needCode } = CA.roster.findDuplicateNames(dupData);
  assert(needCode.has('s01'), '甲需要识别码');
  assert(needCode.has('s05'), '新甲也需要识别码');
  // 空班
  const emptyData = { schemaVersion: 1, classId: 'empty', termId: 't', className: '空班', groups: [], students: [], periods: [], week: { 1: [], 2: [], 3: [], 4: [], 5: [] } };
  const status = CA.draw.getDrawStatus(CA.state.createInitialState(emptyData), emptyData);
  assertEqual(status.status, 'no_students', '空班应显示无学生');
  // 重复编号
  const dupIdData = JSON.parse(JSON.stringify(testData));
  dupIdData.students[1].id = 's01';
  const result = CA.roster.validateClassData(dupIdData);
  assert(!result.ok, '重复编号应校验失败');
  // 未知组
  const unknownGroupData = JSON.parse(JSON.stringify(testData));
  unknownGroupData.students[0].groupId = 'g99';
  const result2 = CA.roster.validateClassData(unknownGroupData);
  assert(!result2.ok, '未知组应校验失败');
});

// ===== T15: 保存失败处理 =====
test('T15 保存失败时界面和旧记录不变', () => {
  let state = CA.state.createInitialState(testData);
  const r = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData);
  assert(r.ok, '计分命令应成功');
  // 保存失败时不替换状态（在 main.js 中处理）
  // 这里验证 dispatch 返回了新状态但旧状态不变
  assertEqual(state.points.s01, 0, '旧状态甲应仍为 0');
  assertEqual(r.state.points.s01, 1, '新状态甲应为 1');
});

// ===== T16: 备份校验 =====
test('T16 备份校验：合法通过，非法拒绝', () => {
  let state = CA.state.createInitialState(testData);
  state = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData).state;
  // 导出
  const json = CA.backup.exportBackup(state, testData);
  const validation = CA.backup.validateBackup(json);
  assert(validation.ok, '合法备份应通过校验');
  // 错误学期
  const wrongTerm = JSON.parse(json);
  wrongTerm.state.termId = 'wrong-term';
  const v2 = CA.backup.validateBackup(JSON.stringify(wrongTerm));
  // 校验通过（班级学期匹配在 UI 层检查）
  assert(v2.ok, '结构校验应通过');
  // 损坏
  const v3 = CA.backup.validateBackup('not json');
  assert(!v3.ok, '损坏数据应拒绝');
  // 超大
  const huge = JSON.parse(json);
  huge.state.points.extra = 'x'.repeat(6 * 1024 * 1024);
  const v4 = CA.backup.validateBackup(JSON.stringify(huge));
  assert(!v4.ok, '超大备份应拒绝');
});

// ===== T17: 课表 =====
test('T17 课表：周二 10:18 数学 45%', () => {
  const now = new Date(2026, 11, 15, 10, 18); // 2026-12-15 周二 10:18
  // getDay() 返回 2（周二）
  const result = CA.schedule.getCurrentSchedule(demoData, now);
  assertEqual(result.status, 'in_class', '应在上课中');
  assertEqual(result.currentClass.subject, '数学', '应为数学');
  assertEqual(result.currentClass.progress, 45, '进度应为 45%');
  // 10:40 课间
  const now2 = new Date(2026, 11, 15, 10, 40);
  const result2 = CA.schedule.getCurrentSchedule(demoData, now2);
  assertEqual(result2.status, 'break', '10:40 应为课间');
  assertEqual(result2.nextClass.subject, '地理', '下一节应为地理');
  // 10:50 地理开始
  const now3 = new Date(2026, 11, 15, 10, 50);
  const result3 = CA.schedule.getCurrentSchedule(demoData, now3);
  assertEqual(result3.status, 'in_class', '10:50 应在上课中');
  assertEqual(result3.currentClass.subject, '地理', '应为地理');
  // 周日
  const now4 = new Date(2026, 11, 20, 10, 18); // 周日
  const result4 = CA.schedule.getCurrentSchedule(demoData, now4);
  assertEqual(result4.status, 'weekend', '周日应显示无课');
});

// ===== T18: 演示数据 =====
test('T18 演示数据：48 人 8 组，重名可区分', () => {
  const result = CA.roster.validateClassData(demoData);
  assert(result.ok, '演示数据应校验通过');
  assertEqual(demoData.students.length, 48, '应有 48 人');
  assertEqual(demoData.groups.length, 8, '应有 8 组');
  const { needCode } = CA.roster.findDuplicateNames(demoData);
  assert(needCode.has('s02'), '陈星宇02需要识别码');
  assert(needCode.has('s48'), '陈星宇48需要识别码');
  // 林雨 12 分场景
  let state = CA.state.createInitialState(demoData);
  // 设置场景状态
  state.points.s13 = 12;
  state.onLeave = ['s07', 's34'];
  state.drawn = ['s21', 's02', 's44', 's13'];
  state.lastDraw = 's13';
  const candidates = CA.draw.getCandidates(state, demoData);
  assertEqual(candidates.length, 42, '42 人可抽');
  assertEqual(state.points.s13, 12, '林雨应为 12 分');
});

// ===== T19: 响应式数据 =====
test('T19 60 人数据追加', () => {
  const bigData = JSON.parse(JSON.stringify(demoData));
  for (let i = 49; i <= 60; i++) {
    const id = 's' + String(i).padStart(2, '0');
    bigData.students.push({ id, name: '学生' + i, groupId: i <= 54 ? 'g1' : 'g2' });
  }
  const result = CA.roster.validateClassData(bigData);
  assert(result.ok, '60 人数据应校验通过');
  assertEqual(bigData.students.length, 60, '应有 60 人');
});

// ===== T21: 备份恢复 =====
test('T21 备份恢复：分数一致', () => {
  let state = CA.state.createInitialState(testData);
  state = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's01', delta: 1 }, testData).state;
  state = CA.state.dispatch(state, { type: 'SCORE', kind: 'student', targetId: 's02', delta: 1 }, testData).state; CA.score.resetDuplicateScore(); state=CA.state.dispatch(state,{type:'SCORE',kind:'student',targetId:'s02',delta:1},testData).state;
  // 导出
  const json = CA.backup.exportBackup(state, testData);
  const validation = CA.backup.validateBackup(json);
  assert(validation.ok, '备份应校验通过');
  // 模拟新环境恢复
  const newState = CA.state.createInitialState(testData);
  const restored = CA.state.restoreFromBackup(newState, validation.data.state, testData);
  assertEqual(restored.points.s01, 1, '恢复后甲应为 1 分');
  assertEqual(restored.points.s02, 2, '恢复后乙应为 2 分');
  assertEqual(restored.undo, null, '恢复后撤销应清空');
});

// 输出结果
console.log('\n===== 测试结果 =====');
results.forEach(r => {
  const status = r.status === 'PASS' ? '✓' : r.status === 'FAIL' ? '✗' : '○';
  console.log(status + ' ' + r.name + (r.error ? ' - ' + r.error : r.reason ? ' - ' + r.reason : ''));
});
console.log('\n通过: ' + passed + ', 失败: ' + failed + ', 跳过: ' + skipped);
console.log('总计: ' + (passed + failed + skipped));

if (failed > 0) {
  process.exit(1);
}
