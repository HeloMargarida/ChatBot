import { invokeLLM } from "./_core/llm";

/**
 * Estrutura de dados para armazenar conteúdo do PDF com metadados
 */
export interface PDFContent {
  text: string;
  numPages: number;
  fileName: string;
  pageTexts: Map<number, string>; // Texto por página
}

/**
 * Extract text content from a PDF buffer with page-by-page tracking
 * Compatível com Windows - usa apenas Node.js puro
 */
export async function extractTextFromPdfEnhanced(
  pdfBuffer: Buffer,
  fileName: string
): Promise<PDFContent> {
  try {
    // Usar import dinâmico e acessar PDFParse class
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: pdfBuffer });
    const result = await parser.getText();
    
    const fullText = result.text;
    const numPages = (result as any).numpages || 1;
    
    console.log(`[PDF] Extraído ${fullText.length} caracteres de ${numPages} páginas de "${fileName}"`);
    
    // Criar mapa de textos por página (aproximado)
    const pageTexts = new Map<number, string>();
    const textLength = fullText.length;
    const chunkSize = Math.ceil(textLength / numPages);
    
    for (let i = 0; i < numPages; i++) {
      const start = i * chunkSize;
      const end = Math.min((i + 1) * chunkSize, textLength);
      const pageText = fullText.substring(start, end);
      pageTexts.set(i + 1, pageText); // Páginas começam em 1
    }
    
    return {
      text: fullText,
      numPages,
      fileName,
      pageTexts,
    };
  } catch (error) {
    console.error("Error extracting text from PDF:", error);
    throw new Error(
      `Failed to extract text from PDF: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }
}

/**
 * Encontrar em qual página está um trecho de texto
 */
function findPageForText(content: PDFContent, searchText: string): number[] {
  const pages: number[] = [];
  
  // Pegar primeiras palavras significativas da resposta
  const words = searchText.split(/\s+/).filter(w => w.length > 3).slice(0, 10);
  
  if (words.length === 0) return [1];
  
  for (const entry of Array.from(content.pageTexts.entries())) {
    const [pageNum, pageText] = entry;
    const pageTextLower = pageText.toLowerCase();
    // Se encontrar pelo menos 3 palavras da resposta na página
    const matches = words.filter(word => pageTextLower.includes(word.toLowerCase()));
    
    if (matches.length >= Math.min(3, words.length)) {
      pages.push(pageNum);
    }
  }
  
  return pages.length > 0 ? pages : [1]; // Se não encontrar, retorna página 1
}

/**
 * Process a user question with context from PDF content
 * Returns both the answer and the source PDF information with page numbers
 */
export async function processQuestionWithPdfContextEnhanced(
  question: string,
  pdfContent: PDFContent
): Promise<{ resposta: string; arquivo: string; paginas: number[] }> {
  try {
    const systemPrompt = `Você é um assistente útil que responde perguntas baseado no conteúdo do PDF fornecido. 

INSTRUÇÕES IMPORTANTES:
1. Sempre forneça respostas concisas e precisas baseadas APENAS no documento
2. Se a resposta não for encontrada no documento, diga: "A informação solicitada não foi encontrada no documento."
3. Ao responder, cite trechos específicos do documento quando relevante
4. Mantenha as respostas breves e focadas (máximo 3-4 parágrafos)
5. Responda sempre em português brasileiro
6. Use linguagem clara e objetiva

Documento: ${pdfContent.fileName}
Total de páginas: ${pdfContent.numPages}`;

    const userMessage = `Baseado no seguinte conteúdo do PDF, por favor responda esta pergunta: "${question}"

Conteúdo do PDF:
${pdfContent.text.substring(0, 15000)}`; // Aumentado para 15000 caracteres

    // Usar Manus API se configurada, senão usar OpenAI
    const { invokeManus, isManusConfigured } = await import("./manus-api");
    const { invokeLLM } = await import("./llm");
    
    let content: string;
    
    if (isManusConfigured()) {
      console.log("[PDF] Usando Manus API");
      content = await invokeManus([
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ]);
    } else {
      console.log("[PDF] Usando OpenAI (Manus não configurada)");
      const response = await invokeLLM({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
      });
      content = response.choices[0]?.message.content || "";
    }

    const resposta = typeof content === "string" ? content : "Não foi possível gerar uma resposta";

    // Tentar identificar páginas relevantes baseado na resposta
    const paginas = findPageForText(pdfContent, resposta);

    console.log(`[PDF] Resposta gerada de "${pdfContent.fileName}", páginas: ${paginas.join(', ')}`);

    return {
      resposta,
      arquivo: pdfContent.fileName,
      paginas,
    };
  } catch (error) {
    console.error("Error processing question with PDF context:", error);
    throw new Error("Failed to process question");
  }
}

/**
 * Process a question with multiple PDFs
 * Returns the best answer from the most relevant PDF with page numbers
 */
export async function processQuestionWithMultiplePdfsEnhanced(
  question: string,
  pdfs: PDFContent[]
): Promise<{ resposta: string; arquivo: string; paginas: number[] }> {
  if (pdfs.length === 0) {
    throw new Error("No PDFs provided");
  }

  console.log(`[PDF] Processando pergunta em ${pdfs.length} PDF(s)`);

  // Estratégia: buscar em todos os PDFs e escolher a melhor resposta
  const results = await Promise.all(
    pdfs.map(async (pdf) => {
      try {
        return await processQuestionWithPdfContextEnhanced(question, pdf);
      } catch (error) {
        console.error(`Error processing PDF ${pdf.fileName}:`, error);
        return null;
      }
    })
  );

  // Filtrar resultados válidos
  const validResults = results.filter((r) => r !== null);

  if (validResults.length === 0) {
    throw new Error("No valid responses from PDFs");
  }

  // Por enquanto, retornar o primeiro resultado válido
  // Em produção, você poderia implementar scoring para escolher a melhor resposta
  return validResults[0]!;
}

/**
 * Backward compatibility: função antiga que usa a nova implementação
 */
export async function extractTextFromPdf(pdfBuffer: Buffer): Promise<string> {
  const content = await extractTextFromPdfEnhanced(pdfBuffer, "document.pdf");
  return content.text;
}

/**
 * Backward compatibility: função antiga que usa a nova implementação
 */
export async function processQuestionWithPdfContext(
  question: string,
  pdfContent: string,
  fileName: string
): Promise<{ resposta: string; arquivo: string }> {
  // Criar PDFContent a partir do texto simples
  const enhanced: PDFContent = {
    text: pdfContent,
    numPages: 1,
    fileName,
    pageTexts: new Map([[1, pdfContent]]),
  };

  const result = await processQuestionWithPdfContextEnhanced(question, enhanced);
  
  // Formatar resposta com fonte
  const fonteInfo = result.paginas.length > 1 
    ? `Páginas: ${result.paginas.join(', ')}` 
    : `Página: ${result.paginas[0]}`;
  
  return {
    resposta: `${result.resposta}\n\n📄 **Fonte:** ${result.arquivo} (${fonteInfo})`,
    arquivo: result.arquivo,
  };
}

/**
 * Backward compatibility: função antiga que usa a nova implementação
 */
export async function processQuestionWithMultiplePdfs(
  question: string,
  pdfs: Array<{ content: string; fileName: string }>
): Promise<{ resposta: string; arquivo: string }> {
  // Converter para PDFContent
  const enhancedPdfs: PDFContent[] = pdfs.map((pdf) => ({
    text: pdf.content,
    numPages: 1,
    fileName: pdf.fileName,
    pageTexts: new Map([[1, pdf.content]]),
  }));

  const result = await processQuestionWithMultiplePdfsEnhanced(question, enhancedPdfs);

  // Formatar resposta com fonte
  const fonteInfo = result.paginas.length > 1 
    ? `Páginas: ${result.paginas.join(', ')}` 
    : `Página: ${result.paginas[0]}`;

  return {
    resposta: `${result.resposta}\n\n📄 **Fonte:** ${result.arquivo} (${fonteInfo})`,
    arquivo: result.arquivo,
  };
}
