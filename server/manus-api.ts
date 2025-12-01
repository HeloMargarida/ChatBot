/**
 * Integração com Manus API
 * 
 * Este módulo fornece funções para interagir com a API da Manus
 * para processamento de linguagem natural e geração de respostas.
 */

interface ManusAPIConfig {
  apiKey: string;
  apiUrl: string;
}

interface ManusMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface ManusResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Invoca a API da Manus para gerar uma resposta
 */
export async function invokeManus(
  messages: ManusMessage[],
  config?: Partial<ManusAPIConfig>
): Promise<string> {
  const apiKey = config?.apiKey || process.env.MANUS_API_KEY;
  const apiUrl = config?.apiUrl || process.env.MANUS_API_URL || "https://api.manus.im";

  if (!apiKey || apiKey === "SUA_CHAVE_MANUS_AQUI") {
    throw new Error(
      "MANUS_API_KEY não configurada! " +
      "Por favor, adicione sua chave no arquivo .env"
    );
  }

  try {
    console.log("[Manus API] Enviando requisição...");
    console.log(`[Manus API] Mensagens: ${messages.length}`);

    // Fazer requisição para a API da Manus
    const response = await fetch(`${apiUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini", // Modelo padrão da Manus
        messages: messages,
        temperature: 0.7,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Manus API] Erro na resposta:", response.status, errorText);
      throw new Error(`Erro da API Manus: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      console.error("[Manus API] Resposta inválida:", data);
      throw new Error("Resposta inválida da API Manus");
    }

    const content = data.choices[0].message.content;
    
    console.log("[Manus API] Resposta recebida com sucesso");
    if (data.usage) {
      console.log(`[Manus API] Tokens usados: ${data.usage.total_tokens}`);
    }

    return content;
  } catch (error) {
    console.error("[Manus API] Erro:", error);
    throw error;
  }
}

/**
 * Processa uma pergunta sobre um PDF usando a API da Manus
 */
export async function askQuestion(
  question: string,
  pdfContent: string,
  pdfFileName: string,
  config?: Partial<ManusAPIConfig>
): Promise<{ answer: string; sourcePage?: number }> {
  // Limitar o conteúdo do PDF para não exceder o limite de tokens
  const maxContentLength = 15000;
  const truncatedContent = pdfContent.length > maxContentLength
    ? pdfContent.substring(0, maxContentLength) + "..."
    : pdfContent;

  const messages: ManusMessage[] = [
    {
      role: "system",
      content: `Você é um assistente especializado em responder perguntas sobre documentos PDF.
      
Instruções:
1. Responda APENAS com base no conteúdo fornecido
2. Seja preciso e objetivo
3. Se a informação não estiver no documento, diga claramente
4. Use linguagem clara em português brasileiro
5. Se possível, indique a página de onde veio a informação

Documento: ${pdfFileName}`,
    },
    {
      role: "user",
      content: `Conteúdo do PDF:

${truncatedContent}

---

Pergunta: ${question}

Por favor, responda com base no conteúdo acima.`,
    },
  ];

  try {
    const answer = await invokeManus(messages, config);
    
    // Tentar extrair número de página da resposta (se a IA mencionou)
    const pageMatch = answer.match(/p[aá]gina\s+(\d+)/i);
    const sourcePage = pageMatch ? parseInt(pageMatch[1]) : undefined;

    return {
      answer,
      sourcePage,
    };
  } catch (error) {
    console.error("[Manus API] Erro ao processar pergunta:", error);
    throw error;
  }
}

/**
 * Verifica se a API da Manus está configurada corretamente
 */
export function isManusConfigured(): boolean {
  const apiKey = process.env.MANUS_API_KEY;
  return !!(apiKey && apiKey !== "SUA_CHAVE_MANUS_AQUI");
}

/**
 * Obtém informações sobre a configuração da API
 */
export function getManusConfig(): { configured: boolean; apiUrl: string } {
  return {
    configured: isManusConfigured(),
    apiUrl: process.env.MANUS_API_URL || "https://api.manus.im",
  };
}
