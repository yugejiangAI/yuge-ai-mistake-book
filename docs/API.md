# AI 模型接入说明

工作台支持任意 **OpenAI Chat Completions 兼容接口**，在页面右上角「设置 · AI 老师」填写即可，无需改动代码。

## 配置项

| 项目 | 说明 | 示例 |
| --- | --- | --- |
| Base URL | 接口根地址，可带或不带 `/v1` | `https://api.deepseek.com/v1` |
| 对话模型名 | 用于 AI 一对一老师 | `deepseek-chat`、`gpt-4o-mini`、`qwen-plus` |
| 拍照识别模型名 | 需支持图像输入（视觉模型）；留空则回退到对话模型 | `qwen-vl-max`、`gpt-4o-mini` |
| API Key | 服务商密钥，仅存本机 localStorage | `sk-...` |

保存后点击「测试连接」验证是否真的可用；此时会向模型发送一句「只回复两个汉字：可用」。

## 安全与隐私

- 密钥**只保存在当前浏览器 localStorage**（键名 `yuge_ai_mistake_book_v1`），不写入仓库代码、不出现在网络请求以外的日志、不随「导出备份 JSON」导出（导出时自动置空）。
- 静态站点没有后端代理，浏览器会直连你填写的模型服务；因此不要在本机共用浏览器中保存高权限密钥，且需确认服务商允许浏览器跨域（CORS）。
- 如需面向多人正式提供服务，建议把模型调用迁到自有后端或 Serverless 代理，由服务端保管密钥，并加上用户鉴权与内容审核。
- 孩子的照片会发送到所配置的模型服务商，请避免在题目中出现姓名、学校、住址等个人信息。

## 调用约定

Teacher：`assets/js/ai-teacher.js` 中的 `TEACHER_SYSTEM` 规定「先问思路、不直接给答案、逐步提示、换直观方式、末尾用 `[[BOARD:pizza]]` 等标记触发黑板」，temperature 0.6，max_tokens 500。

OCR：`assets/js/ocr.js` 使用 vision 模型 + `image_url` 的 data URL，要求严格输出 JSON 数组，字段为 `question / studentAnswer / isCorrect / correctAnswer / solution / subject / grade / chapter / knowledgePoints`；识别结果一律先展示在核对面板，人工确认后才入库。

模型返回内容经 `extractJson()` 稳健解析（兼容 ```json 代码围栏与前后说明文字）。调用失败时：
- 老师降级为本地引导引擎，并在对话中明确提示原因；
- OCR 降级为手动核对表单，绝不伪造识别结果。
