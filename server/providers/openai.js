'use strict';
const { providerError, safeFetch } = require('./common');

async function chat({ config, apiKey, model, system, messages, image, maxTokens, signal }) {
  const msgs = [{ role: 'system', content: system }, ...messages.map((m) => ({ ...m }))];
  if (image) {
    const last = msgs[msgs.length - 1];
    last.content = [
      { type: 'text', text: last.content },
      { type: 'image_url', image_url: { url: `data:${image.mime};base64,${image.base64}` } }
    ];
  }
  const res = await safeFetch('openai', `${config.openaiBaseUrl}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages: msgs, max_completion_tokens: maxTokens }),
    signal
  });
  if (!res.ok) throw await providerError('OpenAI', res);
  const data = await res.json();
  return {
    text: data.choices?.[0]?.message?.content ?? '',
    usage: { input: data.usage?.prompt_tokens, output: data.usage?.completion_tokens }
  };
}

async function listModels({ config, apiKey, signal }) {
  const res = await safeFetch('openai', `${config.openaiBaseUrl}/v1/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal
  });
  if (!res.ok) throw await providerError('OpenAI', res);
  const data = await res.json();
  return (data.data || [])
    .map((m) => m.id)
    .filter((id) => /^(gpt-|o\d)/.test(id) && !/(audio|realtime|transcribe|tts|image|embedding|moderation)/.test(id))
    .sort();
}

module.exports = { chat, listModels };
