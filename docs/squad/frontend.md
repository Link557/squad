# 前端设计规范

本文写给所有改动 `src/renderer` 的人和模型，包括 Opus 5.5、GPT、Gemini。目的只有一个：不要再一处一处地缝缝补补。动手之前先读完；需要新增尺寸、颜色或组件时，先改这份文档，再改代码。

## 1. 问题从哪里来

2026-11-25 统计了 `src/renderer` 下的所有 `.tsx`：

- **字号有 20 种**：9、10、10.5、11、11.5、12、12.5、13、13.5、14、14.5、15、20、24、25、26、38px，再加上 `text-xs`、`text-sm`、`text-lg`。其中 12px 出现 127 次，12.5px 51 次，11px 33 次，11.5px 23 次。
- **圆角有 9 种**：`rounded`、`-md`、`-lg`、`-xl`、`-2xl`、`-full`，还有 3px、14px、20px 三个手写值。
- 小字（9–11.5px）大多又用了 `fg2` 或 `fg3` 这样的浅灰色。两者叠加，在浅色主题下几乎看不清，这正是"小字"问题的根源。

这些都是同一个原因造成的：每次修一个局部问题，就在原地手写一个"看起来差不多"的数值。0.5px 的差别肉眼几乎分辨不出来，却让整个界面失去了统一的节奏。**以后不允许在组件里手写像素值**，所有尺寸都从下面的刻度里选。

## 2. 设计语言

整体风格**靠近 Notion**：安静的白底，**黑白作为界面主色**，标题用衬线体。浅色主题是白底、中性灰、黑色的主按钮和焦点框；深色主题参照 T3 Code 的纯黑底，界面元素用白色。颜色 token 定义在 `apps/web/src/desk/theme.css`，浅色和深色主题各有一套。（2026-11-27 起不再用 Anthropic 橙作强调色，因为 Squad 同时接入多个 Agent。）

- **视觉上的主角是内容**，也就是对话、代码和文件，界面本身尽量不引人注意：少用边框，靠层次（`bg`、`sidebar`、`card`）和留白来分区。
- **强调色只用在三个地方**：当前选中项的标识、主要操作按钮、需要用户处理的状态（比如等待审批）。不用来装饰。
- **螃蟹（吉祥物）** 是唯一的"可爱元素"，其他地方不要加装饰图形。在吉祥物重新设计之前，不要改动它。
- **平铺、正文字号、有意义的分隔**，这三条写在 `AGENTS.md` 里，是用户明确提出的要求。

### 字体优先级

所有字体栈都定义在 `theme.css` 的 `@theme` 里，组件只用 `font-sans`、`font-serif`、`font-reading`、`font-display`、`font-mono` 这几个类：

| 用途                       | 字体栈（按优先级）                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| 界面（`font-sans`）        | -apple-system → BlinkMacSystemFont → PingFang SC → Helvetica Neue → sans-serif                   |
| 标题（`font-serif`）       | ui-serif → New York → Georgia → Songti SC → serif                                                |
| 回复正文（`font-reading`） | ui-serif → New York → Georgia → PingFang SC → sans-serif（西文用衬线体，中文落到苹方）           |
| 点缀文字（`font-display`） | ui-serif → New York → Georgia → Kaiti SC → STKaiti → Songti SC → serif，只用于缓存倒计时、招呼语 |
| 代码（`font-mono`）        | SF Mono → Menlo → monospace                                                                      |

中文字体必须排在通用的 `serif` 或 `sans-serif` 之前，否则中文会落到系统默认字体上。要加新字体，先改这张表。

### 前端资产清单

前端的视觉资产都在本仓库里。做新界面之前先看这里有没有现成的，能复用的不要重做。

| 类别         | 位置                                                                                                                                      | 内容                                                                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 设计 token   | `src/renderer/styles/theme.css`                                                                                                           | 颜色（浅色和深色）、阴影、字体栈，以及聊天标题栏的毛玻璃等全局样式                                                                                  |
| 吉祥物       | `components/newSession/Crab.tsx`、`ComposerCrab.tsx`、`usage/QuotaCrab.tsx`、`summary/AgentCrab.tsx`                                      | 像素螃蟹（内联 SVG），以及它的状态、拖动和手势；`docs/design-artifacts/crab-gestures/` 里有 8 段手势动图（thinking、exploring、cooking 等）作为参照 |
| 动效         | `src/renderer/assets/spark/`（9 帧加 `reference.gif`）、`motion/splash.ts`、`motion/firstSend.ts`                                         | 启动动画、首次发送动画                                                                                                                              |
| 图标 SVG     | `src/renderer/assets/usage/`（input、output、total、cache-read、cache-write、cache-hit）、`assets/icons/summary-note.svg`                 | 用量统计图标、总结卡图标                                                                                                                            |
| 组件内的图标 | `components/ProviderIcon.tsx`、`skills/SkillsIcon.tsx`、`schedules/ScheduleIcon.tsx`、`ui/ActivityIndicator.tsx`、`chat/ContextMeter.tsx` | Provider 标志、功能图标、活动指示、上下文仪表                                                                                                       |
| 通用图标     | `lucide-react`（44 个文件在用）                                                                                                           | 其余所有界面图标                                                                                                                                    |
| 设计评审截图 | `design/restore-menu/`、`design/settings-review/`、`design/splash/preview.html`、`docs/images/`                                           | 以往方案对比和最终效果，可以作为风格参照                                                                                                            |

新做的资产放进上表中对应的目录。

### 新界面的分工

1. **设计稿由 Opus 5.5 出，而且要写到可以直接照做的程度。** Codex 执行能力强，但自主判断少，设计稿里不能留"看着办"的地方。每份设计稿都要写明：
   - 布局结构和尺寸，全部用本文的 token；
   - 每个状态的样子：默认、悬停、选中、禁用、加载、空状态、出错；
   - 完整的中文文案；
   - 要复用的组件和资产；
   - 交互和键盘行为；
   - 浅色和深色主题下各自的差异。

   需要的话附上线框图，或者用 HTML 做一个原型。设计稿放在 `docs/design/` 下，一个界面一份。

2. **Codex 照设计稿实现**，同时负责点击测试和代码审查。
3. **Opus 5.5 看截图做视觉验收**，对照设计稿逐项检查，也检查本文第 9 节的自查清单。
4. 1:1 复刻 T3 的界面（用量页、右侧栏）不另出设计稿，设计稿里只写明对照的上游文件，以及换用的 token。

### 模型选项

Fast、Ultracode、Codex 的 serviceTier 这类开关，随厂家和模型而不同。外壳**不写死任何一个开关**：模型选择器按内核提供的选项描述通用地渲染（布尔值渲染成开关，枚举渲染成分段选择）；所选模型没有提供某个选项时，这个选项就不显示。

## 3. 字号刻度（必须遵守）

通用字号一共 6 级，招呼语另有专用字号。每一级都定义成 `theme.css` 里的 CSS 变量，并映射成 Tailwind 类，下次改动时补上：

| token          | 大小 / 行高 | 用途                                                           |
| -------------- | ----------- | -------------------------------------------------------------- |
| `text-caption` | 12px / 16px | 辅助说明、时间戳、快捷键提示。**这是所有可读文字的最小字号。** |
| `text-ui`      | 13px / 18px | 按钮、列表行、菜单项、输入框、标签页：界面控件的默认字号       |
| `text-body`    | 14px / 22px | 对话正文、设置项说明等需要连续阅读的文字                       |
| `text-title`   | 16px / 22px | 卡片标题、弹窗标题、页面里的小节标题                           |
| `text-heading` | 20px / 28px | 页面标题（设置、用量、技能）                                   |
| `text-display` | 26px / 32px | 少数大标题                                                     |
| `text-hero`    | 38px        | 新建页的招呼语                                                 |

规则：

- **不允许小于 12px**。唯一的例外是计数角标里的纯数字（例如未读数），可以用 11px 粗体，并且必须放在有底色的徽标里。
- **不允许出现半像素**（12.5、13.5、14.5 这类）。
- 迁移时这样映射：9–11.5px → `caption`；12.5–13px → `ui`；13.5–14.5px → `body`；15px → `title`；24–26px → `display`。38px 的招呼语使用 `text-hero`。
- 字重只用 400、500、600 三种。层级先靠字号和颜色来拉开，不要靠加粗。

## 4. 颜色与对比

- 文字颜色只有三种：`fg` 是正文；`fg2` 是次要信息；`fg3` 只用于占位符、禁用状态，以及 13px 以上的说明文字。
- **12px 的 `caption` 不能用 `fg3`**，最浅只能用 `fg2`。这一条直接针对"小字看不清"。
- 所有颜色都必须来自 token，不允许在组件里写 `#xxxxxx`，也不允许写 Tailwind 的调色板颜色（例如 `gray-500`）。如果需要新的语义颜色（比如成功、警告），先在 `theme.css` 里给浅色和深色各定义一份，再到本文登记。
- **Agent 身份色**（2026-11-27 新增）：`--desk-claude-accent`（Claude 橙 `#d97757`）和 `--desk-codex-accent`（Codex 黑，深色主题下为白）、`--desk-antigravity-accent`（Antigravity 紫）和 `--desk-deepseek-accent`（DeepSeek 品牌靛蓝 `#4d6bfe`）只用来标明“这是哪个 Agent”，比如吉祥物、额度图标、吉祥物说的话。按钮、选中态、焦点框、链接一律用主色 `--desk-accent`（浅色近黑、深色近白），不要用 Agent 色。
- 每次界面改动都要在**浅色和深色两种主题下**各截一张图检查。
- **差异颜色**（2026-11-25 新增）：`--added` 在浅色主题下是 `#2f7d4f`，深色主题下是 `#6cc28b`；删除用现有的 `--danger`。差异行的底色由这两个颜色加透明度得到，统一写成 `color-mix(in srgb, var(--added) 10%, transparent)` 这种形式，不要另外手写颜色。行数统计里的 `+N` 用 `--added`，`-N` 用 `--danger`。数值为 0 时一律用 `fg2`，不要染色。

## 5. 圆角、间距、尺寸

- **圆角只有 4 级**：
  - `rounded-md`（6px）：按钮、输入框、徽标、列表行；
  - `rounded-lg`（8px）：卡片、行内面板；
  - `rounded-xl`（12px）：弹出层、对话框、右侧面板里的卡片；
  - `rounded-full`：头像、圆点、药丸形开关。

  组件只用上表的圆角类。

- **间距按 4px 网格取值**：`1`、`1.5`、`2`、`3`、`4`、`6`、`8`（Tailwind 单位）。同一个组件里，内边距和间隔只用相邻的两档。
- **控件高度**：紧凑行 28px（`h-7`），标准控件 32px（`h-8`），主要按钮或输入框 36px（`h-9`）。同一行里的控件高度必须一致。
- **图标**：统一使用 `lucide-react`，界面控件里用 16px，行内说明里用 14px，线宽保持默认。Provider 图标统一通过 `ProviderIcon` 组件使用。

模型选择器沿用现有布局尺寸，统一登记为容器 token。宽选择器为 `picker-wide`（504px × 340px），紧凑选择器为 `picker-compact`（344px × 320px），嵌入式内容的宽度上限为 `picker-embedded`（400px）。思考档位独立弹层为 `picker-effort`（220px），宽选择器的右栏为 `picker-options`（156px），触发按钮的宽度上限为 `picker-trigger`（260px）。弹层随可用空间缩小。新建技能的项目选择器使用 `skill-project-picker` 宽度（180px），可随对话框缩小。右栏标签的添加菜单和右键菜单使用同一宽度 `TAB_MENU_WIDTH`（200px）。

## 6. 组件：先复用，再新建

基础组件放在 `components/ui/`。现有的有 `Dialog`、`Menu`、`ResizeHandle`、`UsageBar`、`ActivityIndicator`。需要补齐的有 `Button`、`IconButton`、`Tabs`、`Badge`、`Banner`、`Toggle`、`Row`、`Section`、`EmptyState`，在下一次触及相关界面时补上。

- 页面级组件**只组合**基础组件，不自己写按钮或弹层的样式。
- 同一种交互只能有一个实现。例如所有弹出选择器都基于 `Menu` 或同一套 Popover，所有"状态提示"都使用 `Banner`。
- **隐藏还是置灰**：用户这次不能用、但以后能用的（比如未登录的 Provider），**置灰**并写明原因、给出操作入口（"登录"）；当前产品里根本不存在的功能，**直接不渲染**，也不留空位。

## 7. 布局与 T3 对齐

整体是三栏结构：左侧栏、中间对话区、右侧面板。

- **左侧栏**：项目和线程。阶段二起按**环境**分组（本机一组，配对的电脑各一组）。左下角是螃蟹和用量入口。
- **右侧面板**：标签页的种类、顺序和行为**对齐 T3**，参照上游 `apps/web/src/components/RightPanelTabs.tsx` 和 `RightPanelSheet.tsx`；视觉上用本文的刻度和 token 重新实现，不照搬 T3 的样式。暂时**不加入"设备"标签**。动手之前，先列出 T3 右侧面板的标签清单和本应用现有标签之间的对照表，附在 PR 说明里。
- **用量**：点击螃蟹打开用量页。在用量页里增加一个子页"全部 Provider"，**1:1 复刻 T3 的用量页**，参照上游 `apps/web/src/components/usage/` 下的 `UsagePage`、`UsageLimits`、`UsageLimitsPooled`、`UsageProviderChart`、`UsageModelDialog`、`UsagePriceOverrides`。状态条、图表、子栏的结构、内容和对齐方式都和 T3 一致，配色和字号用本文的 token。原有的 Claude 用量视图保留为另一个子页。T3 的代码是 MIT 许可，复刻时要保留许可声明。
- **远程环境（阶段二 2c）**：
  - 配对 Windows 电脑：设置里的"环境"页，可以添加环境（输入配对链接或配对码），列出已连接的环境，查看状态，断开连接。
  - 让手机连进来：同一页里加一个"允许其他设备配对"开关，默认关闭；打开后显示二维码和配对码，走 Tailscale。
  - 界面和接口都要做完整，但实际的双机连接测试以后再做。

## 8. 文案

- 全部用简体中文；术语以 `GLOSSARY.md` 为准，例如用"环境""Provider 实例""驱动"，不用"主机""账号"。
- 按钮文字用动词开头，例如"登录""重启内核"，不用"确定"。
- 出错时写清楚发生了什么、接下来该怎么做，不要把英文原始报错直接给用户看。

## 9. 交付前自查

1. 新改动的代码里没有手写字号、手写圆角、十六进制颜色或调色板颜色。用 `rg` 检查，修改到的文件一律清零。
2. 浅色、深色两种主题各截一张图，并放大到 200% 检查对齐。
3. 没有出现小于 12px 的文字，`caption` 没有用 `fg3`。
4. 新增的视觉元素能在本文里找到依据。如果找不到，先更新本文。
