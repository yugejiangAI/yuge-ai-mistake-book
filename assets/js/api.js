// OpenAI 兼容模型客户端：密钥只从本地设置读取，绝不写入仓库或导出文件

export function normalizeBaseUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

export function hasApiConfig(settings, vision = false) {
  const api = settings?.api || {};
  if (!api.baseUrl || !api.key) return false;
  if (vision) return Boolean(api.visionModel || api.model);
  return Boolean(api.model);
}

export async function chatCompletion(settings, { messages, model, vision = false, temperature = 0.6, maxTokens = 1200 }) {
  const api = settings?.api || {};
  const baseUrl = normalizeBaseUrl(api.baseUrl);
  const chosenModel = model || (vision ? (api.visionModel || api.model) : api.model);
  if (!baseUrl || !api.key || !chosenModel) {
    throw new Error('尚未配置模型接口，请先在右上角「设置 · AI 老师」填写 Base URL、模型名与 API Key。');
  }
  const url = /\/chat\/completions$/.test(baseUrl) ? baseUrl : `${baseUrl}/chat/completions`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${api.key}`,
      },
      body: JSON.stringify({ model: chosenModel, messages, temperature, max_tokens: maxTokens }),
    });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      let detail = text.slice(0, 220);
      try { detail = JSON.parse(text)?.error?.message || detail; } catch { /* ignore */ }
      throw new Error(`模型请求失败（HTTP ${resp.status}）：${detail}`);
    }
    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('模型返回内容为空，请检查模型名称或稍后重试。');
    return content;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('模型响应超时（45 秒），请检查网络或改用更快的模型。');
    if (err instanceof TypeError) throw new Error('无法连接模型服务，请检查 Base URL、网络或该服务商的浏览器跨域（CORS）支持。');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** 从模型输出中稳健提取 JSON（兼容 ```json 包裹与前后说明文字） */
export function extractJson(text) {
  const cleaned = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try { return JSON.parse(cleaned); } catch { /* continue */ }
  const start = cleaned.search(/[\[{]/);
  if (start < 0) return null;
  const open = cleaned[start];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let inStr = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inStr) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) {
      try { return JSON.parse(cleaned.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}
