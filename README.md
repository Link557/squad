<p align="center">
  <img src="./assets/squad/logo.svg" width="112" alt="SQUAD 拼图标志" />
</p>

<h1 align="center">SQUAD</h1>

<p align="center">把 Claude Code、Codex、Antigravity 和 DeepSeek 带到同一个 Mac 桌面工作区。</p>

<p align="center">
  <a href="https://github.com/Link557/squad/releases/latest"><strong>下载 SQUAD</strong></a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="./scripts/squad-takeover/README.md">迁移旧数据</a> ·
  <a href="https://github.com/Link557/squad/issues">反馈问题</a>
</p>

## 在一个项目里分工

打开一个代码仓库，让 Claude Code 梳理调用链，用 Codex 实现改动，再开一个 DeepSeek 对话检查边界条件。每项任务都有独立的对话记录，你可以随时回到项目里查看进度和 Git 差异。

- **并行改代码**　为需要同时修改文件的任务创建独立的 Git 工作树（worktree），分别审查和提交改动。
- **查看用量**　在侧边栏看各助手的可用额度和 DeepSeek 余额。切换到其他应用时，也能从 macOS 菜单栏查看支持的账号额度。
- **复用技能**　按助手浏览已安装的技能，查看用法，在对话里调用，或为自己的工作流程创建新技能。
- **辨认当前助手**　螃蟹代表 Claude Code，云朵代表 Codex，星星代表 Antigravity，鲸鱼代表 DeepSeek。切换助手时，输入框旁的伙伴也会跟着换。

## 快速开始

当前安装包适用于 **Apple 芯片（arm64）的 Mac，macOS 13 或更高版本**。请使用自己的助手账号、订阅或 API Key，模型费用由相应服务商收取。

1. 从 [GitHub Releases](https://github.com/Link557/squad/releases/latest) 下载以 `mac-arm64.dmg` 结尾的安装包和 `SHA256SUMS.txt`。将两个文件放在「下载」目录，打开终端核对校验值。

   ```sh
   cd ~/Downloads
   shasum -a 256 -c SHA256SUMS.txt
   ```

2. 确认结果为 `OK` 后，打开 DMG，将 **Squad** 拖到「应用程序」，再从那里启动。
3. 在欢迎页选择一个助手，按提示完成安装和登录。使用 DeepSeek 时，安装 DeepSeek Harness 后可选择账号登录或填写 API Key。使用内置模型时，发送第一条消息前就能选择推理强度。
4. 添加项目文件夹，新建对话并选择助手。第一次可以先试试「找出这个项目的启动入口，列出运行测试的命令，先不要修改文件」。

> 当前版本使用本地临时签名（ad hoc），未经 Apple 公证。若 macOS 阻止打开，请先确认文件来源和校验结果。若「系统设置 → 隐私与安全性」中出现「仍要打开」，可为 Squad 单独确认。

## 更新与数据

SQUAD 默认将项目记录、对话和设置保存在 `~/.squad`，可与 T3 Code 并存。需要带入已有记录时，请先阅读[迁移和备份说明](./scripts/squad-takeover/README.md)。

桌面版采用手动更新。退出 Squad，下载并校验新版本，再替换「应用程序」中的旧版即可。保留 `~/.squad` 目录。

## 项目来源

SQUAD 是基于 [T3 Code](https://github.com/pingdotgg/t3code) 独立开发和发布的分支。感谢上游团队与贡献者。源码采用 [MIT 许可证](./LICENSE)。
