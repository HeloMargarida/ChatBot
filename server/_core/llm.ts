/**
 * LLM Module - Interface para OpenAI API REAL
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
 * Invoca o modelo LLM via OpenAI API
 */
export async function invokeLLM(request: LLMRequest): Promise<LLMResponse> {
  const apiKey = process.env.OPENAI_API_KEY;
  
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY não configurada');
  }

  // OpenAI API endpoint oficial
  const apiUrl = 'https://api.openai.com/v1/chat/completions';

  console.log(`[LLM] Chamando OpenAI API com ${request.messages.length} mensagens`);

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini', // Modelo mais barato e rápido
      messages: request.messages,
      temperature: request.temperature ?? 0.7,
      max_tokens: request.maxTokens ?? 1000,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('[LLM] Erro na API:', error);
    throw new Error(`Falha ao chamar OpenAI API: ${response.status}`);
  }

  const result = await response.json();
  console.log(`[LLM] Resposta recebida com sucesso`);
  
  return result;
}