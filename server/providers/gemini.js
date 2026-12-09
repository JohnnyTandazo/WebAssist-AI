'use strict';
const { providerError, safeFetch } = require('./common');

async function chat({ config, apiKey, model, system, messages, image, maxTokens, signal }) {
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));
  if (image) contents[contents.length - 1].parts.push({ inlineData: { mimeType: image.mime, data: image.base64 } });
  const url = `${config.geminiBaseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await safeFetch('gemini', url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.3 }
    }),
    signal
  });
  if (!res.ok) throw await providerError('Gemini', res);
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  return {
    text,
    usage: { input: data.usageMetadata?.promptTokenCount, output: data.usageMetadata?.candidatesTokenCount }
  };
}

async function listModels({ config, apiKey, signal }) {
  const res = await safeFetch('gemini', `${config.geminiBaseUrl}/v1beta/models?pageSize=100`, {
    headers: { 'x-goog-api-key': apiKey },
    signal
  });
  if (!res.ok) throw await providerError('Gemini', res);
  const data = await res.json();
  return (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => String(m.name).replace(/^models\//, ''))
    .filter((n) => n.startsWith('gemini'));
}

module.exports = { chat, listModels };
