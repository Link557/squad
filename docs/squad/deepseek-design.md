# DeepSeek 前端设计

2026-11-27 定稿，由 Opus 5.5 设计、用户确认。实现 DeepSeek 前端（欢迎页、小鲸娘、执行语、余额显示）时以本文为准，有冲突先改本文再改代码。通用规范仍以 [frontend.md](frontend.md) 为准。

## 1. 性格

DeepSeek 的特点是深度思考，并且会自我检查（推理中途会停下来说“等等，再验证一下”）；形象是鲸鱼；按余额计费。小鲸娘因此是：

> 一个好奇、安静、边想边说的深海探险家。爱刨根问底，常回头检查自己的推理；说话用深海、洋流、声呐打比方；对余额很节省。

和另外三位要分得开：螃蟹俏皮（做饭、手工比喻），云朵冷静（终端工程师），星星漂浮失重。

## 2. 颜色

- 身份色 `--desk-deepseek-accent`：浅色主题 `rgb(77 107 254)`（品牌靛蓝 `#4d6bfe`），深色主题 `rgb(124 146 255)`。已在 `apps/web/src/desk/theme.css` 定义。
- 只用于：小鲸娘说的话、余额图标的圆环、欢迎页 DeepSeek 行的强调。按钮、焦点框、选中态一律用主色 `--desk-accent`，不用身份色。
- 小鲸娘像素画本身的配色以定稿稿件为准（见第 4 节）。

## 3. 执行语

接入方式和其他三位相同：新建 `apps/web/src/desk/deepseekVoice.ts`，导出 `DEEPSEEK_VOICE`（英文为键、中文为值），在 `mascotVoice.ts` 的 `WORDS` 和 `mascotWordText` 里接上 `deepseek`。运行中每 8 秒随机换一句，不重复上一句。

`mascotVoice.test.ts` 已有的两条规则同样适用：和其他三套词表不能有相同的键；任何一句都不能出现品牌名（测试里的正则要加上 `deepseek`）。

### 深度思考、自我检查

| English                 | 中文               |
| ----------------------- | ------------------ |
| Thinking it through     | 让我从头想一遍     |
| Wait, let me recheck    | 等等，再核对一下   |
| Checking my reasoning   | 检查一下推理       |
| Reconsidering           | 换个角度再想想     |
| Pausing to reflect      | 停一下，回头看看   |
| Hmm, interesting        | 嗯，有意思         |
| Musing out loud         | 边想边说出来       |
| Weighing both sides     | 两边都掂量一下     |
| Breaking it into steps  | 拆成一步一步来     |
| Aha, there it is        | 啊，找到了         |
| Letting the idea settle | 让想法沉淀一下     |
| Laying my thoughts open | 把思路都摊开给你看 |

### 深海探索

| English                  | 中文             |
| ------------------------ | ---------------- |
| Diving deeper            | 再往深处潜一点   |
| Sounding the depths      | 测一测水有多深   |
| Following the current    | 顺着洋流往下找   |
| Mapping the seabed       | 把海底地形画出来 |
| Exploring the trench     | 去海沟里探一探   |
| Reading the sonar        | 看一下声呐读数   |
| Echolocating the bug     | 用回声定位找 bug |
| Following the bubbles    | 跟着气泡找线索   |
| Combing through the kelp | 在海藻里仔细翻找 |
| Lighting a lantern       | 点一盏深海小灯   |
| Listening to the deep    | 听听深海的回声   |
| Holding my breath        | 屏住呼吸专心看   |
| Charting a course        | 先把航线标出来   |
| Riding the tide          | 趁着潮水推进     |
| Swimming upstream        | 逆着流也要游过去 |
| Steady as the deep       | 像深海一样沉住气 |

### 推理和数学

| English                   | 中文                 |
| ------------------------- | -------------------- |
| Proving it step by step   | 一步步证明给你看     |
| Drafting a proof          | 先打个证明草稿       |
| Solving for x             | 把未知数解出来       |
| Double-checking the math  | 把算式再验一遍       |
| Spotting the pattern      | 好像发现规律了       |
| Chasing a hunch           | 追一个小直觉         |
| Digging to the root       | 追到问题的根上       |
| Taking the long way round | 绕远一点更稳妥       |
| Writing it down neatly    | 工工整整写下来       |
| Sorting the catch         | 把捞上来的东西分分类 |

### 省钱、分工和小日常

| English                     | 中文                |
| --------------------------- | ------------------- |
| Counting every token        | 每个 token 都省着用 |
| Spending wisely             | 余额要花在刀刃上    |
| Calling in the experts      | 叫几位专家来帮忙    |
| Routing to the right expert | 交给最合适的专家    |
| Gathering pearls            | 把珍珠一颗颗捡起来  |
| Weaving a fine net          | 织一张细细的网      |
| Humming a whale song        | 哼一段鲸歌          |
| Blowing bubbles             | 吐个小泡泡          |
| Surfacing for air           | 先浮上来换口气      |
| Almost at the surface       | 快要浮出水面了      |

## 4. 小鲸娘

### 稿件

定稿是正面精简版，14 种姿态，源文件在 [assets/squad/deepseek-whale/](../../assets/squad/deepseek-whale/)：

- `build_compact_whale_girl.mjs`：生成脚本，像素网格、调色板、14 种姿态和左右两版尾巴都在里面。在该目录里运行 `node build_compact_whale_girl.mjs` 会重新生成 `compact_variants.json` 和 `compact_sheet_v2.svg/png`。
- `compact_variants.json`：14 种姿态的像素数据，组件可以从这里取。
- `compact_sheet_v2.png`：总览图；`compact_preview_check.png`：输入框实景对照。
- `reference.jpg`：用户给的形象参考图。

组件新建为 `apps/web/src/desk/DeepSeekWhale.tsx`，和 `Crab.tsx`、`CodexCloud.tsx`、`GeminiStar.tsx` 一样放在 78×51 的框里、同一条基线上，本体高度约 36px。像素用 `shapeRendering="crispEdges"` 的 SVG 画，不要用位图。

### 姿态对应

| 会话状态（`CrabPose` / 场景）             | 姿态                       |
| ----------------------------------------- | -------------------------- |
| `idle`                                    | 待机，偶尔眨眼             |
| `look`（输入框里有草稿）                  | 盯着输入框                 |
| 鼠标悬停                                  | 挥手 `^ω^`                 |
| `thinking`                                | 托腮                       |
| `writing`                                 | 星星眼写代码 `✦_✦`         |
| 读取、搜索（`look` 姿态下的工具调用）     | 拿着放大镜                 |
| 交给子 Agent                              | 翻书                       |
| 一轮刚结束                                | 双手欢呼，1.5 秒后回到待机 |
| `waiting`                                 | 头顶 `?`                   |
| `sleep`（闲置 30 秒）                     | 打盹 `Zzz`                 |
| 被拎起（`face` 为 squint / wide / dizzy） | 对应 `>_<` / `O_O` / `x_x` |
| `error`                                   | 头顶 `!`                   |

- 尾巴不做自动摆动（用户明确关掉）。尾巴朝向“不说话的那一侧”：`useCrabDrag` 返回的 `labelSide` 是 `right` 时尾巴朝左，是 `left` 时朝右。
- 呼吸起伏、眨眼可以有；`prefers-reduced-motion` 和 `data-reduce-motion` 下全部静止。
- 接入点：`mascotSelection.ts`（`deepseek` 驱动对应 `deepseek` 吉祥物）、`ComposerCrab.tsx`、`SubagentMascot.tsx`。

## 5. 余额

### 数据

`packages/contracts/src/providerUsageLimits.ts` 的 `ServerProviderUsageLimits.balance`（`ServerProviderBalance`）：

- `currency`：币种，如 `CNY`。
- `total`：总余额；`granted`：其中的赠送部分；`toppedUp`：其中的充值部分。
- `available`：账户能否调用。

服务端（DeepSeek 驱动）负责填它，查询 `GET https://api.deepseek.com/user/balance`，有多个币种时优先 `CNY`。DeepSeek 没有 5 小时、周窗口，`windows` 为空。

### 侧栏图标 `QuotaDeepSeek.tsx`

- 40×40 viewBox、`size-6`，和 `QuotaCrab` 同一套尺寸；中间是一条像素小鲸鱼（参照 DeepSeek 品牌鲸鱼：蜷起的身体、白色肚皮弧、上翘的尾巴），不用人形小鲸娘。
- 余额是金额，不是比例（2026-11-27 用户更正）：圆环始终是完整的一圈，只用颜色表示余额多少，不记录历史最高余额。
- 按金额分档（按账户币种的数值）：高于 10 用身份色；3 到 10（含两端）用 `--warning`；低于 3、余额为 0 或 `available` 为 false 用 `--error`。还没读到余额时是灰色底环。

### 侧栏文字

沿用 `usageDensityFor` 的四档：

| 这一行的块数 | 显示                   |
| ------------ | ---------------------- |
| 1            | 状态词 + `余额 ¥48.20` |
| 2            | `¥48.20`               |
| 3            | `¥48`                  |
| 4            | 只有图标               |

金额按币种格式化：`CNY` 用 `¥`，`USD` 用 `$`，其他直接写币种代码。

状态词：

| 状态                             | 状态词      |
| -------------------------------- | ----------- |
| 高于 10                          | 海水充盈    |
| 3 到 10                          | 潮水渐退    |
| 低于 3                           | 快要搁浅    |
| 余额为 0 或 `available` 为 false | 已经搁浅    |
| 正在读取                         | 声呐探测中… |
| 读取失败                         | 声呐失联    |

悬停提示写完整信息：总余额、赠送、充值、更新时间。

### 其他位置

- 设置 → 侧边栏 → 侧栏额度：DeepSeek 出现在勾选列表里（`UsageVisibilitySettings.tsx` 的 `USAGE_AGENTS` 加一项），默认勾选。
- 菜单栏用量弹窗 `MenuBarUsagePopover.tsx`：显示同样的余额文字。
- 点 DeepSeek 的额度块，用量页只显示 DeepSeek（`/usage?provider=deepseek`）。`UsageProviderKind` 需要加 `deepseek`。

## 6. 欢迎页

- 标题“欢迎使用 Squad”左边加 Squad 拼图 logo（`apps/web/public/squad-logo.svg`，高 28px）。
- 清理残留的 T3 文案。例如 “T3 Code app for iPhone and Android” 改成不带品牌名的“手机 App”。
- DeepSeek 作为普通 Agent 行出现在 Agents 一节（由驱动注册后自动出现），按 `dsh` 的状态显示操作：

| 状态                 | 显示                                                                                          |
| -------------------- | --------------------------------------------------------------------------------------------- |
| 没装 `dsh`           | 「安装」，在内置终端执行安装命令                                                              |
| `dsh` 版本不支持 ACP | 「升级」                                                                                      |
| 已安装、没登录       | 「用账号登录」（终端里跑 `dsh login`）和「填写 API Key」（行内输入框，存进 Squad 的密钥存储） |
| 已就绪               | 名字下面一行显示 `余额 ¥48.20`                                                                |

- 说明文字用正文字号写成完整句子，不要 12px 小字（见 frontend.md 的三条红线）。

## 7. 验收

- 亮色、暗色各截图：欢迎页 DeepSeek 行的四种状态、输入框上方小鲸娘的主要姿态、侧栏四档余额显示、设置勾选列表、菜单栏弹窗。
- 单测：执行语不重复、不带品牌名；余额按金额分档的颜色和状态词（含 3、10 两个边界）；金额格式化。
- 浏览器测试：点 DeepSeek 额度块进入只显示 DeepSeek 的用量页。
