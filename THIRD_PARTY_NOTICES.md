# 第三方代码声明（THIRD_PARTY_NOTICES）

## 结论

本项目（班级管理平台 V1.0）的**课堂业务代码采用独立实现**，未复制任何第三方仓库的代码、图形或界面资源。

## 候选来源评估记录

按规格第 08 节要求，对两个候选仓库进行了评估：

### R1 班级积分管理系统（github.com/rinttt233/class-points-system）

- **评估结论：未采用。**
- 原因：该系统默认把小组分叠加进个人分数，与本项目规格「小组与个人互不传递」的核心规则冲突；隔离改造其算法的成本高于按业务规则独立实现。本项目的计分、撤销逻辑在 `src/domain/score.js` 中独立实现。

### R2 智能课堂点名器（github.com/helloaider/smart-roll-call）

- **评估结论：未采用。**
- 原因：其点名交互与本规格的「今日请假 + 本轮已抽集合」模型不匹配，需要大幅重写验证逻辑；抽取算法本身简单（候选数组均匀随机取样），按规格第 06 节独立实现在 `src/domain/draw.js` 中。

### MDN / W3C 参考文档

以下公开技术文档仅作为 API 语义与对比度标准的行为参考，未复制任何代码：
- MDN Web Docs — Window.localStorage（https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage）
- W3C WCAG 2.2 — 理解对比度最低要求（https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html）

## 内置数据说明

- `data/class.json`（48 人演示名单）与 `class.test.json`（4 人验收班）均为项目资料包随附的虚构数据，非真实学生信息。
- 页面无任何外部字体、图标库、框架或运行时依赖；全部样式、脚本、数据构建时内联进单个 HTML 文件。
1.0.1 增加开发测试依赖 Playwright（Apache-2.0），仅供开发测试，不内联至离线文件。

