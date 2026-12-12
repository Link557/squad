# 从 T3 Code 迁移到 Squad

此命令适用于 macOS。请在已安装仓库依赖的 Squad 根目录运行，使用仓库指定版本的 Node.js。它需要系统提供的 `sqlite3`、`sandbox-exec` 和 `lsof`。源目录必须包含 `userdata/statev2.sqlite`，目标的父目录必须存在，目标路径必须空出。

```sh
node scripts/squad-takeover/migrate-from-t3.ts \
  --source "$HOME/.t3" --target "$HOME/squad-migration" --dry-run

node scripts/squad-takeover/migrate-from-t3.ts \
  --source "$HOME/.squad" --target "$HOME/squad-db-snapshot" --snapshot-only
```

- `--dry-run` 输出迁移清单。字节数来自清点时的源文件，SQLite 实际产物的大小可能不同。跳过的目录按目录列出原因，清单中的文件数和字节数为 `null`。
- `--snapshot-only` 只生成一致的 `statev2.sqlite`。默认用只读连接执行 SQLite `.backup`，并限制 SQLite 只能写入迁移临时目录。运行中的 WAL 数据库需要可读的共享内存文件。如果 SQLite 无法安全读取源数据库，命令会报错。
- `--offline-source` 适用于已退出的源应用及其 provider。命令检查数据库是否仍被打开，并在临时目录复制数据库和现有 WAL 或回滚日志。随后从复制件执行 `.backup`，让 SQLite 自行恢复。
- `--offline-antigravity` 适用于 Antigravity 已停止、T3 本身仍在运行的演练。它仅对 Antigravity 实例数据库启用离线备份。应用主数据库仍通过只读连接备份。即使没有活动 WAL，Antigravity 的一些已关闭的数据库也保留 WAL 模式，需要在副本上重建共享内存。

完整迁移包括应用数据库、服务器和两份客户端设置、快捷键及其迁移标记、附件、主题目录和允许迁移的 Antigravity 实例配置及历史。Antigravity 实例的哈希目录保持原样。登录文件、MCP 连接配置、缓存和运行组件（包括 `agentapi`）由新实例在需要时建立。应用的凭证目录、连接目录和日志不在清单内。SQLite 快照包含原始应用数据，请存放在只有当前用户可读的位置。

每份 SQLite 产物会执行完整性检查。全部成功后，命令把临时目录内的完整结果移动到目标并输出 JSON 清单。应用运行中采集时，各数据库分别一致，附件和设置以各自的复制时间为准。正式迁移应停止源和目标应用后执行。

正式迁移时，先备份现有 Squad 数据，再把其原目录移动到同盘备用路径。退出 T3 及其 provider 后运行：

```sh
node scripts/squad-takeover/migrate-from-t3.ts \
  --source "$HOME/.t3" --target "$HOME/.squad" --offline-source
```

脚本生成待启动的数据目录，应用数据库升级由 Squad 完成。首次启动前确认队列、排程、工作区路径和需要重新登录的服务。要回退，先停止新 Squad，把新生成的目录移到旁边，再把原 Squad 目录移回。
