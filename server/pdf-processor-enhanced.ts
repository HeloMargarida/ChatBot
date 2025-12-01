/**
 * PDF Processor Enhanced - Versão completa com OCR e detecção de assunto
 */

import { extractTextHybrid } from './ocr-processor';

export interface PDFContent {
  text: string;
  numPages: number;
  fileName: string;
  pageTexts: Map<number, string>;
  usedOCR: boolean; // Indica se OCR foi usado
}

/**
 * Extrai texto de PDF com suporte a OCR automático
 */
export async function extractTextFromPdf(
  pdfBuffer: Buffer,
  fileName: string
): Promise<PDFContent> {
  try {
    // Primeiro, tentar extração normal
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: pdfBuffer });
    const result = await parser.getText();
    
    const normalText = result.text;
    const numPages = (result as any).numpages || 1;
    
    console.log(`[PDF] Extração normal: ${normalText.length} caracteres de ${numPages} páginas`);
    
    // Tentar OCR se necessário
    const { text, pageTexts, usedOCR } = await extractTextHybrid(
      pdfBuffer,
      fileName,
      normalText,
      numPages
    );
    
    // Se não usou OCR, criar mapa de páginas manualmente
    let finalPageTexts = pageTexts;
    if (!usedOCR && pageTexts.size === 0) {
      finalPageTexts = new Map<number, string>();
      const textLength = text.length;
      const chunkSize = Math.ceil(textLength / numPages);
      
      for (let i = 0; i < numPages; i++) {
        const start = i * chunkSize;
        const end = Math.min((i + 1) * chunkSize, textLength);
        const pageText = text.substring(start, end);
        finalPageTexts.set(i + 1, pageText);
      }
    }
    
    console.log(`[PDF] Processamento concluído: ${text.length} caracteres, OCR: ${usedOCR ? 'SIM' : 'NÃO'}`);
    
    return {
      text,
      numPages,
      fileName,
      pageTexts: finalPageTexts,
      usedOCR,
    };
  } catch (error) {
    console.error("[PDF] Erro ao processar PDF:", error);
    throw new Error("Falha ao processar PDF");
  }
}

/**
 * Identifica páginas relevantes baseado no conteúdo da resposta
 */
function findPageForText(content: PDFContent, searchText: string): number[] {
  const pages: number[] = [];
  
  // Pegar palavras significativas da resposta
  const words = searchText.split(/\s+/).filter(w => w.length > 3).slice(0, 10);
  
  if (words.length === 0) return [1];
  
  for (const [pageNum, pageText] of Array.from(content.pageTexts.entries())) {
    const pageTextLower = pageText.toLowerCase();
    const matches = words.filter(word => pageTextLower.includes(word.toLowerCase()));
    
    if (matches.length >= Math.min(3, words.length)) {
      pages.push(pageNum);
    }
  }
  
  return pages.length > 0 ? pages : [1];
}

/**
 * Verifica se o assunto está presente no PDF
 */
function isTopicInPdf(question: string, pdfContent: string): boolean {
  const questionWords = question
    .toLowerCase()
    .split(/\s+/)
    .filter(w => w.length > 3);
  
  const pdfLower = pdfContent.toLowerCase();
  
  // Se não há palavras significativas, considerar como encontrado
  if (questionWords.length === 0) return true;
  
  // Pelo menos 10% das palavras da pergunta devem estar no PDF (mais permissivo)
  const matchCount = questionWords.filter(word => pdfLower.includes(word)).length;
  const matchRatio = matchCount / questionWords.length;
  
  console.log(`[PDF] Detecção de assunto: ${matchCount}/${questionWords.length} palavras encontradas (${(matchRatio * 100).toFixed(1)}%)`);
  console.log(`[PDF] Palavras da pergunta:`, questionWords);
  console.log(`[PDF] Palavras encontradas:`, questionWords.filter(word => pdfLower.includes(word)));
  
  return matchRatio >= 0.1 || matchCount >= 2; // 10% OU pelo menos 2 palavras
}

/**
 * Processa pergunta com contexto do PDF e detecção de assunto não encontrado
 */
export async function processQuestionWithPdfContext(
  question: string,
  pdfContent: PDFContent
): Promise<{ resposta: string; arquivo: string; paginas: number[]; encontrado: boolean }> {
  try {
    // Detecção de assunto desativada - sempre processa a pergunta
    console.log(`[PDF] Processando pergunta: "${question}"`);
    
    // Preparar prompt para a IA
    const systemPrompt = `Você é um assistente especializado em responder perguntas sobre documentos PDF.

INSTRUÇÕES IMPORTANTES:
1. Responda APENAS com base no conteúdo fornecido
2. Seja preciso, objetivo e detalhado
3. Se a informação específica não estiver no documento, diga claramente
4. Use linguagem clara em português brasileiro
5. Cite trechos relevantes quando apropriado
6. Mantenha respostas entre 2-4 parágrafos

Documento: ${pdfContent.fileName}
Total de páginas: ${pdfContent.numPages}
${pdfContent.usedOCR ? '(Texto extraído via OCR)' : ''}`;

    const userMessage = `Baseado no seguinte conteúdo do PDF, responda esta pergunta: "${question}"

Conteúdo do PDF:
${pdfContent.text.substring(0, 15000)}`;

    // Chamar IA
    const { invokeLLM } = await import("./llm");
    const response = await invokeLLM({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    });

    const content = response.choices[0]?.message.content;
    const resposta = typeof content === "string" ? content : "Não foi possível gerar uma resposta";

    // Identificar páginas relevantes
    const paginas = findPageForText(pdfContent, resposta);

    console.log(`[PDF] Resposta gerada de "${pdfContent.fileName}", páginas: ${paginas.join(', ')}`);

    return {
      resposta,
      arquivo: pdfContent.fileName,
      paginas,
      encontrado: true,
    };
  } catch (error) {
    console.error("[PDF] Erro ao processar pergunta:", error);
    throw new Error("Falha ao processar pergunta");
  }
}

/**
 * Processa pergunta com múltiplos PDFs
 */
export async function processQuestionWithMultiplePdfs(
  question: string,
  pdfs: PDFContent[]
): Promise<{ resposta: string; arquivo: string; paginas: number[]; encontrado: boolean }> {
  if (pdfs.length === 0) {
    throw new Error("Nenhum PDF fornecido");
  }

  console.log(`[PDF] Processando pergunta em ${pdfs.length} PDF(s)`);

  // Processar no primeiro PDF (detecção de assunto desativada)
  return await processQuestionWithPdfContext(question, pdfs[0]);
}