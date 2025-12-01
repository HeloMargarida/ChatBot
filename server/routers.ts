import { COOKIE_NAME } from "../shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { storagePut } from "./storage";
import { extractTextFromPdf } from "./pdf-processor";
import { extractTextFromPdf as extractTextEnhanced, processQuestionWithPdfContext, processQuestionWithMultiplePdfs, PDFContent } from "./pdf-processor-enhanced";
import { createPdf, getPdfsByUserId, getPdfById, deletePdf, createConversation, getConversationsByUserId, getConversationById, addMessage, getMessagesByConversationId } from "./db";
import { nanoid } from "nanoid";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  pdf: router({
    upload: protectedProcedure
      .input(z.object({
        fileName: z.string(),
        fileData: z.union([z.instanceof(Buffer), z.array(z.number())]),
      }))
      .mutation(async ({ ctx, input }) => {
        // Converter array para Buffer se necessário
        const fileBuffer = Array.isArray(input.fileData) 
          ? Buffer.from(input.fileData) 
          : input.fileData;
        try {
          // Extract text from PDF with OCR support
          const pdfContent = await extractTextEnhanced(fileBuffer, input.fileName);
          const textContent = pdfContent.text;
          
          // Upload to S3
          const fileKey = `pdfs/${ctx.user.id}/${nanoid()}-${input.fileName}`;
          const { url } = await storagePut(fileKey, fileBuffer, "application/pdf");
          
          // Save to database
          const result = await createPdf(
            ctx.user.id,
            input.fileName,
            fileKey,
            url,
            fileBuffer.length,
            textContent
          );
          
          return {
            success: true,
            pdfId: (result as any).insertId,
            fileName: input.fileName,
            url,
          };
        } catch (error) {
          console.error("Error uploading PDF:", error);
          throw new Error("Failed to upload PDF");
        }
      }),
    
    list: protectedProcedure.query(async ({ ctx }) => {
      return getPdfsByUserId(ctx.user.id);
    }),
    
    get: protectedProcedure
      .input(z.object({ pdfId: z.number() }))
      .query(async ({ ctx, input }) => {
        const pdf = await getPdfById(input.pdfId);
        if (!pdf || pdf.userId !== ctx.user.id) {
          throw new Error("PDF not found");
        }
        return pdf;
      }),
    
    delete: protectedProcedure
      .input(z.object({ pdfId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        try {
          await deletePdf(input.pdfId, ctx.user.id);
          return { success: true };
        } catch (error) {
          console.error("Error deleting PDF:", error);
          throw new Error("Failed to delete PDF");
        }
      }),
  }),
  
  conversation: router({
    create: protectedProcedure
      .input(z.object({ title: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        try {
          const result = await createConversation(ctx.user.id, input.title);
          console.log("[Conversation] Created with result:", result);
          return { conversationId: result.insertId };
        } catch (error) {
          console.error("[Conversation] Error creating:", error);
          throw error;
        }
      }),
    
    list: protectedProcedure.query(async ({ ctx }) => {
      return getConversationsByUserId(ctx.user.id);
    }),
    
    get: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const conversation = await getConversationById(input.conversationId);
        if (!conversation || conversation.userId !== ctx.user.id) {
          throw new Error("Conversation not found");
        }
        return conversation;
      }),
  }),
  
  message: router({
    ask: protectedProcedure
      .input(z.object({
        conversationId: z.number(),
        question: z.string(),
        pdfIds: z.array(z.number()).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // Verify conversation ownership (skip for temporary IDs > 1000000000000)
          const isTemporaryId = input.conversationId > 1000000000000;
          
          if (!isTemporaryId) {
            const conversation = await getConversationById(input.conversationId);
            if (!conversation || conversation.userId !== ctx.user.id) {
              console.error("[Message] Conversation not found:", input.conversationId);
              throw new Error("Conversation not found");
            }
          } else {
            console.log("[Message] Using temporary conversation ID:", input.conversationId);
          }
          
          // Save user message (skip for temporary conversations)
          if (!isTemporaryId) {
            try {
              await addMessage(input.conversationId, "user", input.question);
            } catch (error) {
              console.warn("[Message] Failed to save user message:", error);
            }
          }
          
          // Get PDFs for context
          let pdfs: PDFContent[] = [];
          
          if (input.pdfIds && input.pdfIds.length > 0) {
            // Use specific PDFs
            for (const pdfId of input.pdfIds) {
              const pdf = await getPdfById(pdfId);
              if (pdf && pdf.userId === ctx.user.id) {
                // Reconstruir PDFContent a partir do banco
                const pageTexts = new Map<number, string>();
                // Dividir texto em páginas (estimativa)
                const lines = pdf.textContent.split('\n');
                const linesPerPage = Math.ceil(lines.length / 10); // Assumir ~10 páginas
                for (let i = 0; i < 10; i++) {
                  const start = i * linesPerPage;
                  const end = Math.min((i + 1) * linesPerPage, lines.length);
                  pageTexts.set(i + 1, lines.slice(start, end).join('\n'));
                }
                
                pdfs.push({
                  text: pdf.textContent,
                  fileName: pdf.fileName,
                  numPages: 10, // Estimativa
                  pageTexts,
                  usedOCR: false,
                });
              }
            }
          } else {
            // Use all user's PDFs
            const userPdfs = await getPdfsByUserId(ctx.user.id);
            pdfs = userPdfs.map(pdf => {
              const pageTexts = new Map<number, string>();
              const lines = pdf.textContent.split('\n');
              const linesPerPage = Math.ceil(lines.length / 10);
              for (let i = 0; i < 10; i++) {
                const start = i * linesPerPage;
                const end = Math.min((i + 1) * linesPerPage, lines.length);
                pageTexts.set(i + 1, lines.slice(start, end).join('\n'));
              }
              return {
                text: pdf.textContent,
                fileName: pdf.fileName,
                numPages: 10,
                pageTexts,
                usedOCR: false,
              };
            });
          }
          
          // Process question
          let response;
          if (pdfs.length === 0) {
            response = {
              resposta: "Nenhum PDF foi enviado. Por favor, envie um PDF para fazer perguntas.",
              arquivo: "N/A",
              paginas: [],
              encontrado: false,
            };
          } else if (pdfs.length === 1) {
            response = await processQuestionWithPdfContext(
              input.question,
              pdfs[0]
            );
          } else {
            response = await processQuestionWithMultiplePdfs(input.question, pdfs);
          }
          
          // Save assistant message (skip for temporary conversations)
          if (!isTemporaryId) {
            let assistantMessage = response.resposta;
            if (response.encontrado && response.paginas.length > 0) {
              assistantMessage += `\n\n📄 **Fonte:** ${response.arquivo}\n📖 **Página(s):** ${response.paginas.join(', ')}`;
            } else if (response.encontrado) {
              assistantMessage += `\n\n📄 **Fonte:** ${response.arquivo}`;
            }
            
            try {
              await addMessage(input.conversationId, "assistant", assistantMessage);
            } catch (error) {
              console.warn("[Message] Failed to save assistant message:", error);
            }
          }
          
          return response;
        } catch (error) {
          console.error("Error processing question:", error);
          throw new Error("Failed to process question");
        }
      }),
    
    list: protectedProcedure
      .input(z.object({ conversationId: z.number() }))
      .query(async ({ ctx, input }) => {
        const conversation = await getConversationById(input.conversationId);
        if (!conversation || conversation.userId !== ctx.user.id) {
          throw new Error("Conversation not found");
        }
        return getMessagesByConversationId(input.conversationId);
      }),
  }),
});

export type AppRouter = typeof appRouter;