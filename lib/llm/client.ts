

export const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

interface GroqChatParams {
  messages: { role: string; content: string }[];
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
}

export async function groqChat({ messages, json, maxTokens, temperature }: GroqChatParams): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return null;
  }
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: temperature ?? 0.3,
        max_tokens: maxTokens ?? 1024,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!response.ok) {
      console.error('Groq API error:', response.status, await response.text());
      return null;
    }
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' ? content : null;
  } catch (err) {
    console.error('Groq request failed:', err);
    return null;
  }
}
