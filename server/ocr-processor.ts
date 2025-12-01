/**
 * OCR Processor - Extração de texto de imagens em PDFs
 * 
 * Este módulo usa pdf2pic para converter páginas PDF em imagens
 * e Tesseract.js para extrair texto das imagens (OCR)
 */

import { createWorker } from 'tesseract.js';
import { fromPath } from 'pdf2pic';
import { writeFileSync, unlinkSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

interface OCRResult {
  text: string;
  confidence: number;
  pageNumber: number;
}

/**
 * Extrai texto de uma imagem usando Tesseract OCR
 */
async function extractTextFromImage(imagePath: string): Promise<{ text: string; confidence: number }> {
  const worker = await createWorker('por'); // Português
  
  try {
    const { data } = await worker.recognize(imagePath);
    return {
      text: data.text,
      confidence: data.confidence,
    };
  } finally {
    await worker.terminate();
  }
}

/**
 * Converte uma página PDF em imagem e extrai texto via OCR
 */
export async function extractTextFromPdfPage(
  pdfBuffer: Buffer,
  pageNumber: number,
  fileName: string
): Promise<OCRResult> {
  const tempDir = join(tmpdir(), 'pdf-ocr');
  
  // Criar diretório temporário se não existir
  if (!existsSync(tempDir)) {
    mkdirSync(tempDir, { recursive: true });
  }
  
  // Salvar PDF temporariamente
  const tempPdfPath = join(tempDir, `${Date.now()}_${fileName}`);
  writeFileSync(tempPdfPath, pdfBuffer);
  
  try {
    // Converter página PDF para imagem
    const options = {
      density: 300,       // DPI alto para melhor qualidade OCR
      saveFilename: `page_${pageNumber}`,
      savePath: tempDir,
      format: 'png',
      width: 2000,
      height: 2000,
    };
    
    const convert = fromPath(tempPdfPath, options);
    const pageImage = await convert(pageNumber, { responseType: 'image' });
    
    if (!pageImage || !pageImage.path) {
      throw new Error(`Falha ao converter página ${pageNumber} em imagem`);
    }
    
    console.log(`[OCR] Processando página ${pageNumber} de "${fileName}"`);
    
    // Extrair texto da imagem usando OCR
    const { text, confidence } = await extractTextFromImage(pageImage.path);
    
    console.log(`[OCR] Extraído ${text.length} caracteres (confiança: ${confidence.toFixed(2)}%)`);
    
    // Limpar arquivo de imagem temporário
    if (existsSync(pageImage.path)) {
      unlinkSync(pageImage.path);
    }
    
    return {
      text,
      confidence,
      pageNumber,
    };
  } finally {
    // Limpar arquivo PDF temporário
    if (existsSync(tempPdfPath)) {
      unlinkSync(tempPdfPath);
    }
  }
}

/**
 * Extrai texto de todas as páginas de um PDF usando OCR
 * Útil para PDFs escaneados ou com imagens
 */
export async function extractTextFromPdfWithOCR(
  pdfBuffer: Buffer,
  fileName: string,
  numPages: number
): Promise<Map<number, string>> {
  console.log(`[OCR] Iniciando extração OCR de ${numPages} páginas de "${fileName}"`);
  
  const pageTexts = new Map<number, string>();
  
  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    try {
      const result = await extractTextFromPdfPage(pdfBuffer, pageNum, fileName);
      
      if (result.text.trim().length > 0) {
        pageTexts.set(pageNum, result.text);
      } else {
        console.log(`[OCR] Página ${pageNum} não contém texto detectável`);
        pageTexts.set(pageNum, '');
      }
    } catch (error) {
      console.error(`[OCR] Erro ao processar página ${pageNum}:`, error);
      pageTexts.set(pageNum, '');
    }
  }
  
  const totalChars = Array.from(pageTexts.values()).reduce((sum, text) => sum + text.length, 0);
  console.log(`[OCR] Extração concluída: ${totalChars} caracteres de ${numPages} páginas`);
  
  return pageTexts;
}

/**
 * Detecta se um PDF precisa de OCR
 * Retorna true se o PDF tem pouco texto extraível (provavelmente escaneado)
 */
export function needsOCR(extractedText: string, numPages: number): boolean {
  const avgCharsPerPage = extractedText.length / numPages;
  
  // Se tem menos de 100 caracteres por página em média, provavelmente precisa OCR
  const threshold = 100;
  
  if (avgCharsPerPage < threshold) {
    console.log(`[OCR] PDF parece ser escaneado (${avgCharsPerPage.toFixed(0)} chars/página). OCR necessário.`);
    return true;
  }
  
  console.log(`[OCR] PDF tem texto extraível (${avgCharsPerPage.toFixed(0)} chars/página). OCR não necessário.`);
  return false;
}

/**
 * Extrai texto de PDF combinando extração normal + OCR quando necessário
 */
export async function extractTextHybrid(
  pdfBuffer: Buffer,
  fileName: string,
  normalText: string,
  numPages: number
): Promise<{ text: string; pageTexts: Map<number, string>; usedOCR: boolean }> {
  // Verificar se precisa OCR
  if (!needsOCR(normalText, numPages)) {
    // Texto normal é suficiente, não precisa OCR
    return {
      text: normalText,
      pageTexts: new Map(), // Será preenchido pelo pdf-processor
      usedOCR: false,
    };
  }
  
  // PDF precisa de OCR
  console.log(`[OCR] Aplicando OCR em "${fileName}"`);
  
  const ocrPageTexts = await extractTextFromPdfWithOCR(pdfBuffer, fileName, numPages);
  const ocrText = Array.from(ocrPageTexts.values()).join('\n\n');
  
  return {
    text: ocrText,
    pageTexts: ocrPageTexts,
    usedOCR: true,
  };
}
