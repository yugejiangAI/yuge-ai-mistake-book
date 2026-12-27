# 部署上线指南

本项目是**零构建的纯静态站点**，无需 npm install、无需服务器，推送到 GitHub 即可通过 GitHub Pages 上线。

## 快速上线（推荐 GitHub Actions）

```bash
cd yuge-ai-mistake-book
git init -b main
git add .
git commit -m "feat: 裕哥AI错题本 AI 错题学习工作台"
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

随后在 GitHub 网页进入仓库 **Settings → Pages → Build and deployment**：
- **Source** 选择 `GitHub Actions`

仓库自带 `.github/workflows/deploy.yml`，每次推送到 `main` 会自动：
1. 运行 `node tests/run.mjs` 单元测试（测试不过则阻止发布）
2. 上传项目根目录为 Pages 构件
3. 部署到 `https://<用户名>.github.io/<仓库名>/`

也可以到 **Actions → Deploy 裕哥AI错题本 to GitHub Pages → Run workflow** 手动触发。

## 不使用 Actions 的部署方式

Settings → Pages → Source 选 `Deploy from a branch`，Branch 选 `main`、目录选 `/ (root)`，保存即可。缺点是没有自动测试门禁。

## 本地预览

```bash
node scripts/serve.mjs 4173
# 浏览器打开 http://127.0.0.1:4173/
```

或直接用任意静态服务器（如 `python -m http.server`）。**不要直接双击 `index.html` 用 `file://` 打开**，因为 ES Modules 在 `file://` 下会被浏览器 CORS 策略拦截。

## 绑定自定义域名

1. 在仓库根目录新建 `CNAME` 文件，内容为你的域名（如 `study.example.com`）。
2. 在域名 DNS 添加 CNAME 记录指向 `<用户名>.github.io`。
3. 在 GitHub Settings → Pages → Custom domain 填入域名并勾选 Enforce HTTPS。
4. 若使用子路径部署（`<用户名>.github.io/<仓库名>/`），所有资源路径均为相对路径，无需额外配置 `base`。

## 上线前检查清单

- [ ] `node tests/run.mjs` 全部通过
- [ ] 仓库内无 `.env`、`config.local.js` 或真实 API Key
- [ ] 未写入孩子的真实姓名、学校、照片等个人信息
- [ ] 页面右上角设置中填写模型后，点击「测试连接」确认可用
- [ ] 用手机浏览器访问一次，确认三栏布局在窄屏下正常堆叠

## 常见问题

**页面空白 / 控制台报 CORS 或 module 加载失败**：多半是通过 `file://` 打开或 Pages Source 配置错误；请用本地静态服务器或 GitHub Pages 域名访问。

**AI 老师提示「模型请求失败」**：检查 Base URL 是否包含 `/v1`、模型名与 Key 是否正确、服务商是否允许浏览器跨域调用；未配置时会自动使用本地引导老师，不影响其他功能。

**拍照识别不可用**：自动识别需要配置支持图像输入的视觉模型（如 `qwen-vl-max`、`gpt-4o-mini`），并填写「拍照识别模型名」；未配置时可用手动核对表单或「载入示例试卷」体验流程。

**刷新后数据不见了**：数据保存在当前浏览器的 localStorage，换浏览器/设备不会同步。请用设置里的「导出备份 JSON」迁移，或自行部署后端。
