# Squad 已知问题与优化记录

记录日常使用中发现的体验问题、根因核实结论及 Squad 侧的优化方案（不修改上游官方 T3 Code，仅在 Squad 侧修复并保持低冲突差异）。

## 1. 聊天时间线出现大块「图片不可用 · xxx.svg」占位框

- **发现时间**：2026-11-25
- **现象**：Agent 在同一轮内先用 `read_file` 读取了 `.svg`（或其它图片）文件，紧接着把该文件移动、重命名或删除后，聊天回复上方会出现一个高约 160px 的 16:9 深色报错占位框：`图片不可用 · summary-note.svg`。
- **核实根因**：
  1. `packages/client-runtime/src/work-log/presentation.ts` 的 `workEntryViewedImagePath` 会把所有针对图片扩展名（包含 `.svg`）的 `read` 工具调用自动提取为时间线行 `kind: "viewed-images"`（`ViewedImagesTimelineRow`）。
  2. `ViewedImagesTimelineRow` 按历史读取路径实时向后端 `AssetAccess` 请求文件；一旦该文件在重构中被移动、重命名或临时截图被清理，后端返回文件不存在（`AssetWorkspaceAssetNotFoundError`）。
  3. `apps/web/src/components/chat/ChatMarkdownMedia.tsx` 中的 `ChatMarkdownImage` 在 `standalone` 失败态下固定渲染 `aspect-video w-full` 的 16:9 大框，导致这种自动推测的预览失败后在对话流里占掉一大块空白区域。
- **Squad 优化方案**：
  1. `ChatMarkdownAssetImage` / `ChatMarkdownImage` 新增可选 `hideWhenUnavailable` 属性，并在 `ViewedImagesTimelineRow`（工具读取自动预览条）中启用：已移动或删除的图片自动静默隐藏，且画廊容器使用 `empty:hidden`，全部不可用时不留任何空白和报错框；加载中也不先画 16:9 灰框避免闪跳。
  2. 对于显式嵌入的独立图片（如 Markdown 中的 `![alt](path)` 或用户手动展开的单条工具详情），加载失败时不再渲染 16:9 大黑框，改为单行紧凑提示条（正文字号 `text-sm`），同时保留右键操作与提示信息。
