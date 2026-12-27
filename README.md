# 裕哥AI错题本 · AI 错题学习工作台

**「裕哥AI错题本」是一套零构建、可直接推送 GitHub 并开启 GitHub Pages 上线的完整前端项目**，面向孩子的错题整理、引导式辅导与互动练习。

从一道错题出发，串起 **错题整理 → 错因分析 → AI 一对一引导 → 互动黑板 → 举一反三 → 间隔复习** 的完整闭环，并把整套制作流程封装为可复用的 [`skill/SKILL.md`](skill/SKILL.md)。

> 📋 **构建 GitHub 项目的全部提示词**（00 仓库骨架 → 01–06 功能迭代 → 07 Skill 封装 → 08 上线自检）见 [`docs/GITHUB_PROMPTS.md`](docs/GITHUB_PROMPTS.md)，可直接逐条复制使用。

---

## 功能一览

| 模块 | 能力定位 | 实现内容 |
| --- | --- | --- |
| 01 智能错题本 | 拍照录题 | 上传错题照片/试卷截图，图片压缩留存；支持视觉模型自动识别题目、原答案、判对错、正确答案、解题过程与分类，并可逐项核对修改后入库；支持按学科/年级/章节/知识点搜索筛选与编辑 |
| 02 知识点归类与错因分析 | 找出反复错误 | 按学科、章节、知识点聚合，统计反复出错次数；为每道错题给出候选错因与判断依据，通过提问让学生确认，不确定标记「待确认」；详情页联动展示历史同类错题 |
| 03 AI 一对一老师 | 不直接给答案 | 辅导前读取错题、历史记录与已确认错因；先问解题思路，再逐步提示，必要时换更直观的方式讲解；支持接入 OpenAI 兼容模型，未配置密钥时内置本地引导引擎，仍可完整体验 |
| 04 互动黑板 | 左对话右黑板 | 三个核心可操作组件：**分数披萨**（切分与通分）、**行程实验**（调速看相遇）、**立体几何**（旋转/展开/折叠立方体）；另有**杠杆原理**、**英语单词卡**两个扩展组件，供跨学科复刻 |
| 05 举一反三 | 换道题验证 | 讲完自动出三道梯度题（基础计算 → 变换分母 → 生活应用），先不给提示与披萨；精确分数判分，答错回流错题库 |
| 06 复习与 Skill 封装 | 换年级学科 | 艾宾浩斯间隔复习（1/2/4/7/15/30 天）；`skill/` 目录封装完整制作流程、设计规范、教学逻辑与提示词，不含个人信息与密钥 |

---

## 3 步上线到 GitHub Pages

```bash
# 1. 进入项目目录
cd yuge-ai-mistake-book

# 2. 初始化并推送（把 <your-name>/<repo> 换成你的仓库）
git init -b main
git add .
git commit -m "feat: 裕哥AI错题本"
git remote add origin https://github.com/<your-name>/<repo>.git
git push -u origin main
```

3. 在 GitHub 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。推送后 `.github/workflows/deploy.yml` 会自动跑单元测试并发布站点，几分钟后即可通过 `https://<your-name>.github.io/<repo>/` 访问。

本地预览（零依赖，不需要 npm install）：

```bash
node scripts/serve.mjs 4173
# 打开 http://127.0.0.1:4173/
```

详细部署、自定义域名与 AI 模型配置见 [`docs/DEPLOY.md`](docs/DEPLOY.md)、[`docs/API.md`](docs/API.md)；全套构建提示词见 [`docs/GITHUB_PROMPTS.md`](docs/GITHUB_PROMPTS.md)。

---

## AI 能力配置（可选，推荐）

工作台**不配置任何密钥也能完整运行**：内置本地引导式老师、示例错题库、三个互动黑板、举一反三与复习计划。

想要真正的 AI 老师与拍照自动识别，在页面右上角 **「设置 · AI 老师」** 填写任意 OpenAI 兼容服务：

- 接口地址（Base URL），例如 `https://api.openai.com/v1`、`https://api.deepseek.com/v1`、`https://dashscope.aliyuncs.com/compatible-mode/v1`
- 模型名，例如 `gpt-4o-mini`、`qwen-vl-max`（拍照识别需选支持图像输入的视觉模型）
- API Key

密钥**只保存在当前浏览器的 localStorage**，不会写进仓库代码、不随数据备份导出；浏览器直连模型服务，请注意所选服务商的 CORS 支持与额度。详细见 [`docs/API.md`](docs/API.md)。

> 隐私提醒：孩子的错题照片会发送到你配置的模型服务商。请勿将真实姓名、学校、家庭住址等信息写入题目；未配置模型时所有数据只留在本地浏览器。

---

## 目录结构

```
yuge-ai-mistake-book/
├── .github/workflows/deploy.yml   # GitHub Pages 自动部署 + 测试门禁
├── index.html                     # 单页入口
├── manifest.webmanifest / 404.html / assets/icon.svg
├── assets/
│   ├── css/style.css              # 界面设计规范
│   └── js/
│       ├── app.js                 # 主入口、页面路由、事件编排
│       ├── store.js               # 数据层：localStorage、导入导出、复习排期
│       ├── seed.js                # 示例错题与知识点数据
│       ├── ocr.js                 # 拍照识别（视觉模型 / 手动核对）
│       ├── analysis.js            # 知识点归类、错因分析、历史关联
│       ├── ai-teacher.js          # AI 老师（API + 本地引导引擎）
│       ├── practice.js            # 举一反三出题与精确判分
│       ├── review.js             # 间隔复习
│       └── boards/                # 互动黑板组件
│           ├── index.js  pizza.js  motion.js  cube.js  leverage.js  words.js
├── skill/                         # 「裕哥AI错题本」可复用 Skill 封装
├── docs/                          # GITHUB_PROMPTS.md 全套提示词、部署与 API 文档
├── data/sample-mistakes.json      # 可直接导入的示例错题库
├── tests/                         # 零依赖核心逻辑单元测试
└── scripts/serve.mjs              # 本地静态预览服务器
```

## 运行测试

```bash
node tests/run.mjs
```

测试覆盖分数通分与约分、行程相遇、杠杆平衡、复习间隔、错因聚合、分数解析等核心数学与业务逻辑，CI 部署前会自动执行。

## 许可

MIT · 见 [LICENSE](LICENSE)
