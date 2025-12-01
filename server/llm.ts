/**
 * LLM Module - Interface para OpenAI API
 */

interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface LLMRequest {
  messages: Message[];
  temperature?: number;
  maxTokens?: number;
}

interface LLMResponse {
  choices: Array<{
    message: {
      content: string | null;
    };
  }>;
}

/**
 * Invoca o modelo LLM (OpenAI)
 */
export async function invokeLLM(request: LLMRequest): Promise<LLMResponse> {
  const apiKey = process.env.OPENAI_API_KEY;
  
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY não configurada');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4.1-mini',
      messages: request.messages,
      temperature: request.temperature ?? 0.7,
      max_tokens: request.maxTokens ?? 1000,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('[LLM] Erro na API:', error);
    throw new Error(`Falha ao chamar API: ${response.status}`);
  }

  return response.json();
}
