import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileText, MessageSquare, Zap } from "lucide-react";
import { useLocation } from "wouter";

export default function Home() {
  const [, setLocation] = useLocation();

  // Modo local: ir direto para o chat sem autenticação
  const handleStart = () => {
    setLocation("/chat");
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary">
      {/* Header */}
      <header className="border-b border-border">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <FileText className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-bold">PDF Chatbot</h1>
          </div>
          <Button variant="outline" onClick={handleStart}>
            Começar
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="container mx-auto px-4 py-20">
        <div className="max-w-3xl mx-auto text-center mb-16">
          <h2 className="text-4xl font-bold mb-6">
            Converse com seus PDFs
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            Envie um PDF e faça perguntas sobre o conteúdo. Nossa IA vai analisar o documento e responder com base no que está escrito.
          </p>
          <Button 
            size="lg" 
            onClick={handleStart}
            className="text-lg px-8 py-6"
          >
            Começar Agora
          </Button>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-8 mt-20">
          <Card className="p-6">
            <FileText className="w-12 h-12 text-primary mb-4" />
            <h3 className="text-lg font-semibold mb-2">Upload Simples</h3>
            <p className="text-muted-foreground">
              Envie seus PDFs facilmente. Suportamos documentos de qualquer tamanho.
            </p>
          </Card>

          <Card className="p-6">
            <MessageSquare className="w-12 h-12 text-primary mb-4" />
            <h3 className="text-lg font-semibold mb-2">Perguntas Inteligentes</h3>
            <p className="text-muted-foreground">
              Faça perguntas naturais e obtenha respostas precisas baseadas no conteúdo.
            </p>
          </Card>

          <Card className="p-6">
            <Zap className="w-12 h-12 text-primary mb-4" />
            <h3 className="text-lg font-semibold mb-2">Respostas Rápidas</h3>
            <p className="text-muted-foreground">
              Obtenha respostas instantâneas com identificação do arquivo de origem.
            </p>
          </Card>
        </div>

        {/* How it works */}
        <div className="mt-20 max-w-2xl mx-auto">
          <h3 className="text-2xl font-bold text-center mb-8">Como Funciona</h3>
          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">
                1
              </div>
              <div>
                <h4 className="font-semibold">Clique em Começar</h4>
                <p className="text-muted-foreground">Acesse a interface do chatbot</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">
                2
              </div>
              <div>
                <h4 className="font-semibold">Envie um PDF</h4>
                <p className="text-muted-foreground">Clique em "Enviar PDF" e selecione seu arquivo</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="flex-shrink-0 w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">
                3
              </div>
              <div>
                <h4 className="font-semibold">Faça Perguntas</h4>
                <p className="text-muted-foreground">Digite sua pergunta e receba respostas instantâneas</p>
              </div>
            </div>
          </div>
        </div>

        {/* Local Mode Notice */}
        <div className="mt-20 max-w-2xl mx-auto">
          <Card className="p-6 bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
            <h3 className="text-lg font-semibold mb-2 text-blue-900 dark:text-blue-100">
              ℹ️ Modo Local
            </h3>
            <p className="text-blue-800 dark:text-blue-200">
              Esta versão funciona localmente sem necessidade de autenticação. 
              Perfeito para testar e usar em seu computador!
            </p>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-20 py-8">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>PDF Chatbot © 2025 - Powered by OpenAI</p>
        </div>
      </footer>
    </div>
  );
}
