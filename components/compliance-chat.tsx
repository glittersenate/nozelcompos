"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  MessageSquare,
  Send,
  X,
  RefreshCw,
  Paperclip,
  Trash2,
  Plus,
  Clock,
  HelpCircle,
} from "lucide-react";
import { generateSuggestions } from "@/lib/chat-suggestions";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import {
  CopilotPreviewCard,
  type PayrollSystem,
} from "@/components/copilot-preview-card";
import { CopilotDownloadCard } from "@/components/copilot-download-card";
import { CopilotLoadingState } from "@/components/copilot-loading-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CorrectionPreview } from "@/lib/copilot/correction-workflow";
import type { ParsedIntent } from "@/lib/copilot/intent-parser";

interface ComplianceChatProps {
  analysisId: string;
  onClose?: () => void;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Array<{ title: string; url: string; snippet: string }>;
  file_urls: string[] | null;
  created_at: string;
  copilotData?: {
    type: "preview";
    preview: CorrectionPreview;
    actionId: string;
    intent: ParsedIntent;
  };
  downloads?: {
    csv?: { content: string; filename: string; mimeType: string };
    emails?: { content: string; filename: string; mimeType: string };
  };
}

interface HistorySession {
  id: string;
  title: string;
  updated_at: string;
  messageCount: number;
}

const COPILOT_EXAMPLES = [
  "Fix CA overtime violations",
  "Show NY minimum wage violations",
  "Fix TX meal break violations",
];

export function ComplianceChat({ analysisId, onClose }: ComplianceChatProps) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [lastMessageId, setLastMessageId] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [chatHistory, setChatHistory] = useState<HistorySession[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [copilotOnboarded, setCopilotOnboarded] = useState(false);
  const [generatingCopilot, setGeneratingCopilot] = useState(false);
  const [copilotStep, setCopilotStep] = useState("Generating files...");
  const [currentActionId, setCurrentActionId] = useState<string | null>(null);
  const [copilotDownloads, setCopilotDownloads] = useState<{
    csv?: { content: string; filename: string; mimeType: string };
    emails?: { content: string; filename: string; mimeType: string };
  } | null>(null);
  const [selectedPayrollSystem, setSelectedPayrollSystem] =
    useState<PayrollSystem>("gusto");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadChatSession = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/chat/${sessionId}`);
      const data = await response.json();

      if (data.session && data.messages) {
        setChatSessionId(sessionId);
        const enrichedMessages = data.messages.map((message: any) => {
          const metadata = message.metadata || {};
          const copilotData = metadata.copilot
            ? {
                type: "preview" as const,
                preview: metadata.preview,
                actionId: metadata.actionId,
                intent: metadata.intent,
              }
            : undefined;

          const downloads = metadata.downloads || undefined;

          return {
            ...message,
            copilotData,
            downloads,
          };
        });

        setMessages(enrichedMessages);
        setShowHistory(false);
      }
    } catch (error) {
      console.error("Error loading chat session:", error);
    }
  };

  const fetchChatHistory = async () => {
    setLoadingHistory(true);
    try {
      const response = await fetch(
        `/api/chat/history?analysisId=${analysisId}`,
      );
      const data = await response.json();
      if (data.success) {
        setChatHistory(data.sessions);
      }
    } catch (error) {
      console.error("Error fetching chat history:", error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleShowHistory = () => {
    setShowHistory(true);
    fetchChatHistory();
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  // Expose loadChatSession to parent
  useEffect(() => {
    (window as any).loadChatSession = loadChatSession;
    return () => {
      delete (window as any).loadChatSession;
    };
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onboarded =
      window.localStorage.getItem("copilot_onboarded") === "true";
    setCopilotOnboarded(onboarded);
  }, []);

  useEffect(() => {
    if (copilotOnboarded) return;
    const hasCopilotMessage = messages.some((message) => message.copilotData);
    if (hasCopilotMessage) {
      setShowOnboarding(true);
    }
  }, [messages, copilotOnboarded]);

  useEffect(() => {
    if (copilotDownloads) {
      setCopilotStep("Files ready for download...");
    }
  }, [copilotDownloads]);

  const sendMessage = async (
    message: string,
    metadata?: Record<string, any>,
  ) => {
    if (!message.trim() || isLoading) return;

    const userMessage: Message = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: message,
      citations: [],
      file_urls: null,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          chatSessionId,
          analysisId,
          usePerplexity:
            message.toLowerCase().includes("law") ||
            message.toLowerCase().includes("regulation") ||
            message.toLowerCase().includes("compliance"),
          metadata,
        }),
      });

      const data = await response.json();

      if (data.success) {
        if (!chatSessionId) {
          setChatSessionId(data.chatSessionId);
        }

        const assistantMessage: Message = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: data.response,
          citations: data.citations || [],
          file_urls: null,
          created_at: new Date().toISOString(),
          copilotData: data.copilotResponse
            ? {
                type: data.copilotResponse.type,
                preview: data.copilotResponse.preview,
                actionId: data.copilotResponse.actionId,
                intent: data.copilotResponse.intent,
              }
            : undefined,
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setLastMessageId(assistantMessage.id);
        if (data.copilotResponse?.actionId) {
          setCurrentActionId(data.copilotResponse.actionId);
        }

        // Hide suggestions after first message
        setShowSuggestions(false);

        // Refresh history after successful message
        if (showHistory) {
          fetchChatHistory();
        }
      } else {
        throw new Error(data.error || "Failed to send message");
      }
    } catch (error) {
      console.error("Error sending message:", error);
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: "assistant",
        content: "Sorry, I couldn't process your message. Please try again.",
        citations: [],
        file_urls: null,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const fetchViolationsAndGenerateSuggestions = async () => {
      if (!analysisId || messages.length > 0) return;
      setLoadingSuggestions(true);
      try {
        const resp = await fetch(`/api/violations/${analysisId}`);
        const data = await resp.json();
        if (
          data.success &&
          Array.isArray(data.violations) &&
          data.violations.length > 0
        ) {
          const generated = generateSuggestions(data.violations);
          setSuggestions(generated);
        }
      } catch (err) {
        console.error("Error fetching violations:", err);
      } finally {
        setLoadingSuggestions(false);
      }
    };
    fetchViolationsAndGenerateSuggestions();
  }, [analysisId, messages.length]);

  const handleSuggestionClick = async (suggestion: string) => {
    setShowSuggestions(false);
    setInputValue(suggestion);
    await sendMessage(suggestion, {
      source: "suggestion",
      suggestion_text: suggestion,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  const handleRegenerate = () => {
    if (messages.length < 2) return;
    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === "user");
    if (lastUserMessage) {
      setMessages((prev) => prev.slice(0, -1)); // Remove last assistant message
      sendMessage(lastUserMessage.content);
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setChatSessionId(null);
    setInputValue("");
    setLastMessageId(null);
    setShowSuggestions(true);
    setCurrentActionId(null);
    setCopilotDownloads(null);
  };

  const handleDeleteChat = async () => {
    if (!chatSessionId) {
      handleNewChat();
      return;
    }

    try {
      const response = await fetch(`/api/chat/${chatSessionId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        handleNewChat();
      }
    } catch (error) {
      console.error("Error deleting chat:", error);
    }
  };

  const handleCloseOnboarding = () => {
    setShowOnboarding(false);
    setCopilotOnboarded(true);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("copilot_onboarded", "true");
    }
  };

  const handleFileUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!chatSessionId) {
      alert("Please send a message first to create a chat session");
      return;
    }

    setUploadingFile(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("chatSessionId", chatSessionId);

      const response = await fetch("/api/upload-chat-file", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        // Add file message to chat
        const fileMessage: Message = {
          id: `file-${Date.now()}`,
          role: "user",
          content: `📎 Uploaded file: ${data.fileName}`,
          citations: [],
          file_urls: [data.fileUrl],
          created_at: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, fileMessage]);

        // Save file message to database
        await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `📎 Uploaded file: ${data.fileName}`,
            chatSessionId,
            analysisId,
            fileUrl: data.fileUrl,
          }),
        });
      } else {
        alert(data.error || "Failed to upload file");
      }
    } catch (error) {
      console.error("Error uploading file:", error);
      alert("Failed to upload file");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const trimmedInput = inputValue.trim();
  const copilotHints = trimmedInput
    ? COPILOT_EXAMPLES.filter((example) =>
        example.toLowerCase().startsWith(trimmedInput.toLowerCase()),
      ).slice(0, 3)
    : [];

  const handleCopilotGenerate = async (
    outputType: "csv_only" | "both",
    actionId: string,
  ) => {
    if (generatingCopilot) return;

    setGeneratingCopilot(true);
    setCopilotStep("Generating files...");
    setCurrentActionId(actionId);

    try {
      const response = await fetch("/api/copilot/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionId,
          outputType,
          payrollSystem: selectedPayrollSystem,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Failed to generate corrections");
      }

      const data = await response.json();
      const downloads = data.downloads;
      setCopilotDownloads(downloads);

      const downloadMessage: Message = {
        id: `download-${Date.now()}`,
        role: "assistant",
        content: "Files ready for download.",
        citations: [],
        file_urls: null,
        created_at: new Date().toISOString(),
        downloads,
      };

      setMessages((prev) => [...prev, downloadMessage]);
    } catch (error: any) {
      console.error("Copilot generate error:", error);
      toast({
        title: "Error",
        description: "Failed to generate corrections. Please try again.",
        variant: "destructive",
      });
    } finally {
      setGeneratingCopilot(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-background border-l border-purple-500/20">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-purple-500/20 p-4 bg-card">
        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-purple-500/20 bg-purple-500/10 p-2">
            <MessageSquare className="h-4 w-4 text-purple-400" />
          </div>
          <h3 className="font-semibold">Compliance Assistant</h3>
        </div>
        <div className="flex items-center gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowHelp(true)}
                  title="Copilot Help"
                  className="h-8 w-8"
                >
                  <HelpCircle className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copilot command help</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleNewChat}
            title="New Chat"
            className="h-8 w-8"
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleShowHistory}
            title="Chat History"
            className="h-8 w-8"
          >
            <Clock className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDeleteChat}
            title="Delete Chat"
            className="h-8 w-8 text-red-500 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-hide">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-4">
            <MessageSquare className="mb-4 h-12 w-12 text-purple-400/50" />
            <p className="text-sm mb-6 text-muted-foreground">
              Ask me anything about compliance, labor laws, or payroll
              regulations.
            </p>
            <div className="mb-6 w-full max-w-md rounded-lg border border-purple-500/20 bg-purple-500/5 p-4 text-left">
              <p className="text-xs font-semibold text-purple-400 uppercase tracking-wide">
                Try these commands
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {COPILOT_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    onClick={() => handleSuggestionClick(example)}
                    className="rounded-lg border border-purple-500/20 bg-purple-500/10 px-3 py-2 text-left text-sm text-foreground hover:border-purple-500/40"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
            {showSuggestions && suggestions.length > 0 && (
              <div className="w-full max-w-md space-y-3">
                <p className="text-xs font-semibold text-purple-400 uppercase tracking-wide">
                  Suggested Questions
                </p>
                {loadingSuggestions ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-12 bg-muted/50 rounded-lg animate-pulse"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {suggestions.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSuggestionClick(s)}
                        className="w-full text-left p-3 rounded-lg border border-purple-500/20 bg-purple-500/5 hover:bg-purple-500/10 hover:border-purple-500/40 transition-all text-sm group"
                      >
                        <span className="text-foreground group-hover:text-purple-400 transition-colors">
                          {s}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          messages.map((message, idx) => {
            if (message.copilotData) {
              const isGeneratingForAction =
                generatingCopilot &&
                currentActionId === message.copilotData.actionId;

              return (
                <div key={message.id || idx} className="flex justify-start">
                  <div className="max-w-[85%]">
                    <CopilotPreviewCard
                      preview={message.copilotData.preview}
                      actionId={message.copilotData.actionId}
                      loading={isGeneratingForAction}
                      payrollSystem={selectedPayrollSystem}
                      onPayrollSystemChange={setSelectedPayrollSystem}
                      onGenerateCSV={(id) =>
                        handleCopilotGenerate("csv_only", id)
                      }
                      onGenerateBoth={(id) => handleCopilotGenerate("both", id)}
                    />
                  </div>
                </div>
              );
            }

            if (message.downloads) {
              return (
                <div key={message.id || idx} className="flex justify-start">
                  <div className="max-w-[85%]">
                    <CopilotDownloadCard downloads={message.downloads} />
                  </div>
                </div>
              );
            }

            return (
              <div
                key={message.id || idx}
                className={cn(
                  "flex",
                  message.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-4 py-3 text-sm",
                    message.role === "user"
                      ? "bg-purple-500/20 text-foreground border border-purple-500/30"
                      : "bg-slate-800/50 dark:bg-slate-900/70 text-foreground",
                  )}
                >
                  <div className="whitespace-pre-wrap break-words text-sm">
                    <ReactMarkdown
                      components={{
                        h1: ({ node, ...props }) => (
                          <h1
                            className="text-lg font-bold mb-0 mt-0"
                            {...props}
                          />
                        ),
                        h2: ({ node, ...props }) => (
                          <h2
                            className="text-base font-bold mb-0 mt-0"
                            {...props}
                          />
                        ),
                        h3: ({ node, ...props }) => (
                          <h3
                            className="text-sm font-bold mb-0 mt-0"
                            {...props}
                          />
                        ),
                        strong: ({ node, ...props }) => (
                          <strong className="font-bold" {...props} />
                        ),
                        em: ({ node, ...props }) => (
                          <em className="italic" {...props} />
                        ),
                        p: ({ node, ...props }) => (
                          <p className="mb-0 mt-0 leading-tight" {...props} />
                        ),
                        ul: ({ node, ...props }) => (
                          <ul
                            className="list-disc list-inside mb-0 mt-0 space-y-0 ml-2"
                            {...props}
                          />
                        ),
                        ol: ({ node, ...props }) => (
                          <ol
                            className="list-decimal list-inside mb-0 mt-0 space-y-0 ml-2"
                            {...props}
                          />
                        ),
                        li: ({ node, ...props }) => (
                          <li className="mb-0 mt-0 leading-tight" {...props} />
                        ),
                        code: ({ inline, children, ...props }: any) =>
                          inline ? (
                            <code
                              className="bg-slate-700/50 px-1 py-0 rounded text-xs font-mono"
                              {...props}
                            >
                              {children}
                            </code>
                          ) : (
                            <code
                              className="block bg-slate-700/50 p-1 rounded text-xs font-mono overflow-x-auto mb-0 mt-0"
                              {...props}
                            >
                              {children}
                            </code>
                          ),
                        blockquote: ({ node, ...props }) => (
                          <blockquote
                            className="border-l-4 border-purple-500/50 pl-2 mb-0 mt-0 italic text-slate-300"
                            {...props}
                          />
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                  {message.citations && message.citations.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-border/50 pt-2">
                      <p className="text-xs font-semibold text-purple-400">
                        Sources:
                      </p>
                      {message.citations.map((citation, citIdx) => (
                        <a
                          key={citIdx}
                          href={citation.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-xs text-purple-400 hover:underline"
                        >
                          [{citIdx + 1}] {citation.title}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        {generatingCopilot && (
          <div className="flex justify-start">
            <div className="max-w-[85%]">
              <CopilotLoadingState step={copilotStep} />
            </div>
          </div>
        )}
        {isLoading && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-lg bg-slate-800/50 dark:bg-slate-900/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 animate-bounce rounded-full bg-purple-400 [animation-delay:-0.3s]" />
                <div className="h-2 w-2 animate-bounce rounded-full bg-purple-400 [animation-delay:-0.15s]" />
                <div className="h-2 w-2 animate-bounce rounded-full bg-purple-400" />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-purple-500/20 p-4">
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex gap-2">
            <Textarea
              value={inputValue}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setInputValue(e.target.value)
              }
              placeholder="Ask about violations, regulations, or compliance..."
              className="min-h-[80px] resize-none border-purple-500/20 focus-visible:ring-purple-500/50"
              onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
                if (e.key === "Tab" && copilotHints.length > 0) {
                  e.preventDefault();
                  setInputValue(copilotHints[0]);
                  return;
                }
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e as any);
                }
              }}
            />
          </div>
          {copilotHints.length > 0 && (
            <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-2 text-xs">
              <p className="text-purple-400 font-semibold mb-2">
                Copilot suggestions (Tab to accept)
              </p>
              <div className="flex flex-wrap gap-2">
                {copilotHints.map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => setInputValue(hint)}
                    className="rounded-full border border-purple-500/30 px-3 py-1 text-purple-200 hover:bg-purple-500/10"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/*,.pdf,.doc,.docx"
                onChange={handleFileChange}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleFileUpload}
                title="Upload file"
                className="h-9 w-9"
              >
                <Paperclip className="h-4 w-4" />
              </Button>
              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleRegenerate}
                  disabled={isLoading}
                  title="Regenerate response"
                  className="h-9 w-9"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              )}
            </div>
            <Button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className="bg-purple-500 hover:bg-purple-600 text-white shadow-lg shadow-purple-500/20"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </div>

      <Dialog open={showHelp} onOpenChange={setShowHelp}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Copilot Command Help</DialogTitle>
            <DialogDescription>
              Use these commands to generate correction previews and downloads.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <p className="font-semibold">Fix commands</p>
              <ul className="list-disc pl-5 text-muted-foreground">
                <li>Fix CA overtime violations</li>
                <li>Fix NY minimum wage violations</li>
                <li>Fix TX meal break violations</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold">Query commands</p>
              <ul className="list-disc pl-5 text-muted-foreground">
                <li>Show CA overtime violations</li>
                <li>Show NY minimum wage violations</li>
              </ul>
            </div>
            <a href="/docs/copilot" className="text-purple-400 hover:underline">
              View full Copilot guide
            </a>
          </div>
        </DialogContent>
      </Dialog>

      {showOnboarding && !copilotOnboarded && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="max-w-md rounded-lg border border-purple-500/30 bg-card p-6 shadow-xl">
            <h4 className="text-lg font-semibold">
              Welcome to Compliance Copilot
            </h4>
            <p className="mt-2 text-sm text-muted-foreground">
              Copilot helps you generate correction previews and downloadable
              files. Use commands like "Fix CA overtime violations" to get a
              preview card with next steps.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>• Review the preview summary and breakdown.</li>
              <li>• Select a payroll system before generating files.</li>
              <li>• Download CSV and email templates in one click.</li>
            </ul>
            <div className="mt-6 flex justify-end">
              <Button
                type="button"
                className="bg-purple-500 text-white hover:bg-purple-600"
                onClick={handleCloseOnboarding}
              >
                Got it
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* History Overlay */}
      {showHistory && (
        <div className="absolute inset-0 z-50 bg-background flex flex-col">
          {/* History Header */}
          <div className="flex items-center justify-between border-b border-purple-500/20 p-4 bg-card">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-purple-400" />
              <h3 className="font-semibold">Chat History</h3>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowHistory(false)}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* History List */}
          <div className="flex-1 overflow-y-auto p-4 scrollbar-hide">
            {loadingHistory ? (
              <div className="text-center text-muted-foreground text-sm py-8">
                Loading...
              </div>
            ) : chatHistory.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">
                <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No chat history yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {chatHistory.map((session) => (
                  <Card
                    key={session.id}
                    onClick={() => loadChatSession(session.id)}
                    className={cn(
                      "p-4 cursor-pointer transition-all hover:border-purple-500/30 hover:bg-purple-500/5",
                      chatSessionId === session.id &&
                        "border-purple-500/50 bg-purple-500/10",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate mb-1">
                          {session.title}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{formatTime(session.updated_at)}</span>
                          <span>·</span>
                          <span>{session.messageCount} msgs</span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (confirm("Delete this chat?")) {
                            try {
                              await fetch(`/api/chat/${session.id}`, {
                                method: "DELETE",
                              });
                              fetchChatHistory();
                              if (chatSessionId === session.id) {
                                handleNewChat();
                              }
                            } catch (error) {
                              console.error("Error deleting chat:", error);
                            }
                          }
                        }}
                        className="h-6 w-6 flex-shrink-0 text-red-500 hover:text-red-600 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
