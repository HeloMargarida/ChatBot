import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Send, Upload, Plus, Home as HomeIcon, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Streamdown } from "streamdown";
import { useLocation } from "wouter";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Pdf {
  id: number;
  fileName: string;
}

export default function ChatPage() {
  const [, setLocation] = useLocation();
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [pdfs, setPdfs] = useState<Pdf[]>([]);
  const [selectedPdfIds, setSelectedPdfIds] = useState<number[]>([]);
  const [isCreatingConversation, setIsCreatingConversation] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // tRPC queries and mutations
  const createConversationMutation = trpc.conversation.create.useMutation();
  const listPdfQuery = trpc.pdf.list.useQuery(undefined, { 
    retry: false,
    refetchOnWindowFocus: false 
  });
  const uploadPdfMutation = trpc.pdf.upload.useMutation();
  const deletePdfMutation = trpc.pdf.delete.useMutation();
  const askQuestionMutation = trpc.message.ask.useMutation();
  const listMessagesQuery = trpc.message.list.useQuery(
    { conversationId: conversationId || 0 },
    { enabled: !!conversationId, retry: false }
  );

  // Initialize conversation on mount
  useEffect(() => {
    if (!conversationId && !isCreatingConversation) {
      setIsCreatingConversation(true);
      console.log("[DEBUG] Criando nova conversa...");
      
      createConversationMutation.mutate(
        { title: "Chat Local" },
        {
          onSuccess: (data) => {
            console.log("[DEBUG] Resposta completa:", data);
            const convId = data?.conversationId;
            console.log("[DEBUG] Conversa criada com ID:", convId);
            
            if (convId && typeof convId === 'number') {
              setConversationId(convId);
            } else {
              console.error("[DEBUG] ID inválido, usando timestamp");
              setConversationId(Date.now());
            }
            setIsCreatingConversation(false);
          },
          onError: (error) => {
            console.error("[DEBUG] Erro ao criar conversa:", error);
            const tempId = Date.now();
            console.log("[DEBUG] Usando ID temporário:", tempId);
            setConversationId(tempId);
            setIsCreatingConversation(false);
          }
        }
      );
    }
  }, []);

  // Load PDFs
  useEffect(() => {
    if (listPdfQuery.data) {
      setPdfs(
        listPdfQuery.data.map((pdf) => ({
          id: pdf.id,
          fileName: pdf.fileName,
        }))
      );
      
      // Auto-selecionar o primeiro PDF se houver
      if (listPdfQuery.data.length > 0 && selectedPdfIds.length === 0) {
        setSelectedPdfIds([listPdfQuery.data[0].id]);
      }
    }
  }, [listPdfQuery.data]);

  // Load messages
  useEffect(() => {
    if (listMessagesQuery.data) {
      setMessages(
        listMessagesQuery.data.map((msg) => ({
          role: msg.role,
          content: msg.content,
        }))
      );
    }
  }, [listMessagesQuery.data]);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[DEBUG] handleAskQuestion chamado");
    console.log("[DEBUG] question:", question);
    console.log("[DEBUG] conversationId:", conversationId);
    console.log("[DEBUG] selectedPdfIds:", selectedPdfIds);
    
    if (!question.trim()) {
      console.log("[DEBUG] Pergunta vazia, abortando");
      return;
    }
    
    // Se não tem conversationId, criar agora e aguardar
    if (!conversationId) {
      console.log("[DEBUG] conversationId não existe, criando agora...");
      setIsCreatingConversation(true);
      
      try {
        const result = await createConversationMutation.mutateAsync({ title: "Chat Local" });
        console.log("[DEBUG] Resultado da criação:", result);
        
        const convId = result?.conversationId;
        console.log("[DEBUG] Conversa criada com ID:", convId);
        
        if (convId && typeof convId === 'number') {
          setConversationId(convId);
          setIsCreatingConversation(false);
          await processQuestion(convId, question);
        } else {
          throw new Error("ID de conversa inválido");
        }
      } catch (error) {
        console.error("[DEBUG] Erro ao criar conversa:", error);
        const tempId = Date.now();
        console.log("[DEBUG] Usando ID temporário:", tempId);
        setConversationId(tempId);
        setIsCreatingConversation(false);
        await processQuestion(tempId, question);
      }
      
      return;
    }

    await processQuestion(conversationId, question);
  };

  const processQuestion = async (convId: number, userQuestion: string) => {
    console.log("[DEBUG] processQuestion chamado com convId:", convId);
    
    if (!convId || typeof convId !== 'number') {
      console.error("[DEBUG] convId inválido:", convId);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "❌ Erro: ID de conversa inválido. Tente clicar em 'Nova Conversa'.",
        },
      ]);
      return;
    }
    
    setIsLoading(true);
    setQuestion("");

    setMessages((prev) => [
      ...prev,
      { role: "user", content: userQuestion },
    ]);

    try {
      console.log("[DEBUG] Enviando pergunta para API...");
      
      const response = await askQuestionMutation.mutateAsync({
        conversationId: convId,
        question: userQuestion,
        pdfIds: selectedPdfIds.length > 0 ? selectedPdfIds : undefined,
      });

      console.log("[DEBUG] Resposta recebida:", response);

      const assistantMessage = `${response.resposta}\n\n**Arquivo:** ${response.arquivo}`;
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: assistantMessage },
      ]);

      listMessagesQuery.refetch();
    } catch (error) {
      console.error("[DEBUG] Erro ao processar pergunta:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "❌ Erro ao processar a pergunta. Verifique se:\n\n1. O MySQL está rodando\n2. O banco de dados foi criado\n3. Você executou `pnpm db:push`\n4. A chave OPENAI_API_KEY está configurada\n\n**Erro:** " + (error as Error).message,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "❌ Por favor, envie apenas arquivos PDF.",
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: `⏳ Processando "${file.name}"... Isso pode levar alguns segundos.`,
      },
    ]);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const buffer = event.target?.result as ArrayBuffer;
        const uint8Array = new Uint8Array(buffer);
        const array = Array.from(uint8Array);

        await uploadPdfMutation.mutateAsync({
          fileName: file.name,
          fileData: array as any,
        });

        await listPdfQuery.refetch();
        
        setMessages((prev) => [
          ...prev.slice(0, -1),
          {
            role: "assistant",
            content: `✅ PDF "${file.name}" enviado com sucesso! Agora você pode fazer perguntas sobre ele.`,
          },
        ]);
      } catch (error) {
        console.error("Erro ao enviar PDF:", error);
        setMessages((prev) => [
          ...prev.slice(0, -1),
          {
            role: "assistant",
            content: "❌ Erro ao enviar PDF. Verifique se o arquivo é válido e tente novamente.\n\n**Erro:** " + (error as Error).message,
          },
        ]);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDeletePdf = async (pdfId: number, fileName: string) => {
    if (!confirm(`Tem certeza que deseja deletar "${fileName}"?`)) {
      return;
    }

    try {
      await deletePdfMutation.mutateAsync({ pdfId });
      
      // Remover da seleção se estava selecionado
      setSelectedPdfIds((prev) => prev.filter((id) => id !== pdfId));
      
      // Refetch PDFs
      await listPdfQuery.refetch();
      
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `🗑️ PDF "${fileName}" deletado com sucesso.`,
        },
      ]);
    } catch (error) {
      console.error("Erro ao deletar PDF:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `❌ Erro ao deletar "${fileName}". Tente novamente.`,
        },
      ]);
    }
  };

  const togglePdfSelection = (pdfId: number) => {
    setSelectedPdfIds((prev) =>
      prev.includes(pdfId)
        ? prev.filter((id) => id !== pdfId)
        : [...prev, pdfId]
    );
  };

  const handleNewConversation = async () => {
    console.log("[DEBUG] Criando nova conversa...");
    setMessages([]);
    setSelectedPdfIds([]);
    setConversationId(null);
    setIsCreatingConversation(true);
    
    try {
      const result = await createConversationMutation.mutateAsync({ title: "Chat Local" });
      console.log("[DEBUG] Resultado da nova conversa:", result);
      
      const convId = result?.conversationId;
      console.log("[DEBUG] Nova conversa criada com ID:", convId);
      
      if (convId && typeof convId === 'number') {
        setConversationId(convId);
      } else {
        throw new Error("ID inválido");
      }
    } catch (error) {
      console.error("[DEBUG] Erro ao criar nova conversa:", error);
      const tempId = Date.now();
      console.log("[DEBUG] Usando ID temporário:", tempId);
      setConversationId(tempId);
    } finally {
      setIsCreatingConversation(false);
    }
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <div className="w-64 border-r border-border bg-card p-4 flex flex-col">
        <div className="space-y-2 mb-4">
          <Button 
            className="w-full" 
            variant="default"
            onClick={handleNewConversation}
            disabled={isCreatingConversation}
          >
            <Plus className="w-4 h-4 mr-2" />
            Nova Conversa
          </Button>
          
          <Button 
            className="w-full" 
            variant="outline"
            onClick={() => setLocation("/")}
          >
            <HomeIcon className="w-4 h-4 mr-2" />
            Voltar ao Início
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-foreground mb-3">
              Meus PDFs ({pdfs.length})
            </h3>
            <div className="space-y-2">
              {pdfs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nenhum PDF enviado ainda
                </p>
              ) : (
                pdfs.map((pdf) => (
                  <div
                    key={pdf.id}
                    className="flex items-center gap-2 p-2 rounded hover:bg-background group"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPdfIds.includes(pdf.id)}
                      onChange={() => togglePdfSelection(pdf.id)}
                      className="w-4 h-4 flex-shrink-0"
                    />
                    <span 
                      className="text-sm text-foreground truncate flex-1 cursor-pointer" 
                      title={pdf.fileName}
                      onClick={() => togglePdfSelection(pdf.id)}
                    >
                      {pdf.fileName}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleDeletePdf(pdf.id, pdf.fileName)}
                      title="Deletar PDF"
                    >
                      <Trash2 className="h-3 w-3 text-red-500" />
                    </Button>
                  </div>
                ))
              )}
            </div>
            {selectedPdfIds.length > 0 && (
              <p className="text-xs text-primary mt-2">
                ✅ {selectedPdfIds.length} PDF(s) selecionado(s)
              </p>
            )}
          </div>

          <div className="border-t border-border pt-4">
            <label className="flex items-center justify-center gap-2 p-3 rounded border-2 border-dashed border-border hover:border-primary cursor-pointer transition">
              <Upload className="w-4 h-4" />
              <span className="text-sm">Enviar PDF</span>
              <input
                type="file"
                accept=".pdf"
                onChange={handlePdfUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>


      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b border-border p-4 bg-card">
          <h1 className="text-xl font-bold">PDF Chatbot</h1>
          <p className="text-sm text-muted-foreground">
            {pdfs.length === 0 
              ? "Envie um PDF para começar" 
              : `${pdfs.length} PDF(s) disponível(is) • ${selectedPdfIds.length} selecionado(s)`}
          </p>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center max-w-md">
                <h2 className="text-2xl font-bold mb-4">Bem-vindo ao PDF Chatbot!</h2>
                <div className="space-y-2 text-left bg-card p-6 rounded-lg border border-border">
                  <p className="text-sm text-muted-foreground">
                    <strong>✨ Funcionalidades:</strong>
                  </p>
                  <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                    <li>📄 Upload de PDFs (texto e imagens)</li>
                    <li>🖼️ OCR automático para PDFs escaneados</li>
                    <li>💬 Perguntas em linguagem natural</li>
                    <li>📖 Citação de fonte e páginas</li>
                    <li>🗑️ Deletar PDFs da lista</li>
                  </ul>
                  <p className="text-sm text-muted-foreground mt-4">
                    <strong>Como usar:</strong>
                  </p>
                  <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                    <li>Clique em "Enviar PDF" na barra lateral</li>
                    <li>Aguarde o processamento (OCR se necessário)</li>
                    <li>Faça perguntas sobre o conteúdo</li>
                    <li>Receba respostas com fonte e página</li>
                    <li>Passe o mouse sobre um PDF para deletá-lo</li>
                  </ol>
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-2xl px-4 py-3 rounded-lg ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border text-foreground"
                  }`}
                >
                  <Streamdown>{msg.content}</Streamdown>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="border-t border-border p-4 bg-card">
          <form onSubmit={handleAskQuestion} className="flex gap-2">
            <Input
              type="text"
              placeholder={pdfs.length === 0 ? "Envie um PDF primeiro..." : "Faça uma pergunta sobre o PDF..."}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={isLoading || pdfs.length === 0 || isCreatingConversation}
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={isLoading || !question.trim() || pdfs.length === 0 || isCreatingConversation}
              size="icon"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </form>
          {pdfs.length === 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              📤 Envie um PDF usando o botão na barra lateral para começar
            </p>
          )}
          {isCreatingConversation && (
            <p className="text-xs text-yellow-600 mt-2">
              ⏳ Iniciando conversa...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}