# 班级管理平台

面向班主任的离线课堂工具。点学生姓名加一分，按组独立计分，随机点名自动排除今日请假者。网页在本机运行，无需账号、服务器或网络。

**[下载离线演示版](https://github.com/MaYeeluon/Classroom-Management-Tool/raw/refs/heads/main/dist/index.html)** · [教师使用说明](docs/teacher-guide.md) · [版本记录](CHANGELOG.md) · [测试报告](docs/verification.md)

将文件保存到固定目录，用 Edge 或 Chrome 打开。演示版含 48 名虚构学生。点名一轮内不重复，个人与小组分数独立累计，支持撤销最近一笔计分。课表和作息只读。

![课堂界面，含八组学生和点名结果](docs/classroom.png)

## 数据与备份

积分保存在当前浏览器。更换设备、移动网页、清理浏览器数据或使用教室还原卡都可能导致记录不可见。每天课后使用「数据备份 → 导出备份」。更换版本前先导出，再在新版本里恢复并核对人数和积分。

**本仓库公开。请勿上传真实学生名单、含姓名的网页、备份或截图。** 本机生成的 HTML 已嵌入班级资料，只应交给有权限的老师。

## 生成本班专用版

安装 Node.js 24，下载仓库源码并解压，在根目录运行下列命令。首次使用才需要复制模板。

```powershell
New-Item -ItemType Directory -Force private
if (!(Test-Path private/class.json)) { Copy-Item data/class.json private/class.json }
```

编辑 private/class.json，换掉演示班编号 demo48、班名、学生、小组和课表。为每名学生设置稳定且唯一的编号，调组时只修改 groupId。换学期时更新 termId。运行 `npm run build:local`，将 private/index.html 复制到教室电脑。整个 private 目录由 Git 忽略。

## 开发与验证

```sh
npm ci
npm run build
npm test
npm run test:static
npm run test:e2e
npm run test:extra
```

构建只依赖 Node.js 内置模块。浏览器回归需要 Playwright 和本机 Edge。运行 test:e2e 前设置环境变量 BROWSER=chrome 可切换为 Chrome。test:extra 在 Edge 环境测试 60 人名单和模拟触控。截图输出到 screenshots/。

源码位于 src/，构建脚本在 scripts/，测试在 tests/。演示数据变更后须重建并提交 dist/index.html。请参阅[贡献说明](CONTRIBUTING.md)和[第三方声明](THIRD_PARTY_NOTICES.md)。

本项目采用 [MIT 许可证](LICENSE)。
