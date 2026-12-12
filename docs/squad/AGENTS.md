# Squad 专项约定

本仓库是基于上游 T3 Code 的独立 fork（应用名 **Squad**，Bundle ID `com.squad.desktop`，URL scheme `squad://`，默认数据目录 `~/.squad`，本地默认端口从 `43773` 起探测）。除遵守根目录 `AGENTS.md` 的上游工程规则外，涉及 Squad 专属改动必须遵守以下约定。

## 上游同步与低侵入原则

- 尽量把 Squad 新增逻辑放在独立目录（例如 `apps/web/src/desk/`、`assets/squad/`、`docs/squad/`），上游原有文件只保留极小挂载点，便于每个上游正式版快速合并。
- `upstream` 远端指向 `https://github.com/pingdotgg/t3code` 且已禁用推送，严禁向上游推送。
- 查找中文文案时，可只读参考 `~/Documents/项目/T3 Code 中文版/apps/web/src/i18n`，绝不能向该目录写入。

## 界面规范

改动 Squad 前端界面（尤其是 `apps/web/src/desk/` 及主题/自定义页面）前，先读 `docs/squad/frontend.md`。尺寸、颜色、字体优先对齐那里的设计语言。交付前逐条自查以下三条红线：

- **平铺**：信息直接展开给用户看，不收进折叠、展开或“更多”里，除非内容确实很长、而且用户明确说过要折叠。
- **正文字号**：说明、提示和注释都用正文字号写成完整的句子；12px 的 `caption` 只用于时间戳、快捷键提示这类元数据。
- **有意义的分隔**：只在两组确实不同的内容之间加分隔线或横杠；同一组内容靠留白区分。

## 与本机官方 T3 Code 的隔离约定

在用户明确确认“可以替换”之前，所有开发、构建、测试和验证必须与用户本机正在运行的 T3 Code（`/Applications/T3 Code (Beta).app`、`~/.t3`、端口 `3773`、`t3code://`）完全隔离：

- 严禁读写 `~/.t3` 及官方 T3 的 `Application Support` 目录；
- 严禁占用 `3773` 端口，严禁安装全局 `t3` CLI shim、注册 `t3code://`、改动登录项或 Tailscale 配置；
- 自动化验证或截图禁止使用 T3 自带的 `preview_*` / `html_render`（会写入 `~/.t3/userdata/browser-artifacts`），必须使用隔离的 Playwright 或 Electron 并输出到临时目录；
- 自动化拉起打包版 `Squad.app` 时，如使用临时 `HOME`，务必传 `--use-mock-keychain` 避免触发 macOS 钥匙串弹窗。

## 发布与清理约定

- 成功验证新版本后，清理本项目过期的发布安装包、旧应用备份及可再生成的测试中间产物，只保留最新稳定版本。
- 清理不得删除源码、未提交的设计工作、用户聊天记录、认证、用户配置及包含这些数据的备份。
- 更新本机 `/Applications/Squad.app` 需验证签名和版本，再正常启动供用户查看。
