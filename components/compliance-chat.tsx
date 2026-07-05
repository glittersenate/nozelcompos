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
  Loader2,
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
  CopilotMessageTrace,
  labelFor,
} from "@/components/copilot-message-trace";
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
  steps?: string[];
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

// Generic fallback examples used only for autocomplete tab-completion hints
const COPILOT_EXAMPLES = [
  "Fix overtime violations",
  "Show minimum wage violations",
  "Fix meal break violations",
];

function buildStateExamples(state: string | null): string[] {
  const s = state ?? "your state";
  return [
    `Fix ${s} overtime violations`,
    `Show ${s} minimum wage violations`,
    `Fix ${s} meal break violations`,
  ];
}

function ChainOfThought() {
  const [activeStep, setActiveStep] = useState(0);
  const steps = [
    "Understanding your request...",
    "Working through the check data...",
    "Composing your answer...",
  ];

  useEffect(() => {
    const intervals = [1200, 1800, 2400];
    let currentStep = 0;
    
    const runStep = () => {
      if (currentStep < steps.length - 1) {
        const delay = intervals[currentStep] || 2000;
        const timer = setTimeout(() => {
          currentStep++;
          setActiveStep(currentStep);
          runStep();
        }, delay);
        return timer;
      }
    };
    
    const timer = runStep();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-[85%] rounded-md bg-card border border-border px-5 py-4 space-y-3.5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          <span className="text-xs font-medium tracking-tight text-foreground/80">Olga is thinking...</span>
        </div>
        
        <div className="border-l border-border pl-3 ml-1.5 space-y-2.5">
          {steps.map((step, idx) => {
            const isCompleted = idx < activeStep;
            const isActive = idx === activeStep;
            return (
              <div 
                key={idx} 
                className={cn(
                  "flex items-center gap-2 text-xs transition-opacity duration-300",
                  isCompleted ? "text-muted-foreground/75" : isActive ? "text-foreground font-medium" : "text-muted-foreground/30"
                )}
              >
                {isCompleted ? (
                  <span className="text-muted-foreground/60 font-semibold shrink-0">✓</span>
                ) : isActive ? (
                  <Loader2 className="h-3 w-3 animate-spin text-foreground shrink-0" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-border shrink-0 ml-0.5" />
                )}
                <span>{step}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function LiveThinking({ steps }: { steps: string[] }) {
  return (
    <div className="flex justify-start">
      <div className="w-full max-w-[85%] rounded-md bg-card border border-border px-5 py-4 space-y-3.5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          <span className="text-xs font-medium tracking-tight text-foreground/80">
            Olga is working...
          </span>
        </div>

        <div className="border-l border-border pl-3 ml-1.5 space-y-2.5">
          {steps.map((step, idx) => {
            const isActive = idx === steps.length - 1;
            const { label } = labelFor(step);
            return (
              <div
                key={`${step}-${idx}`}
                className={cn(
                  "flex items-center gap-2 text-xs transition-opacity duration-300",
                  isActive
                    ? "text-foreground font-medium"
                    : "text-muted-foreground/75",
                )}
              >
                {isActive ? (
                  <Loader2 className="h-3 w-3 animate-spin text-foreground shrink-0" />
                ) : (
                  <span className="text-muted-foreground/60 font-semibold shrink-0">
                    ✓
                  </span>
                )}
                <span>{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ComplianceChat({ analysisId, onClose }: ComplianceChatProps) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [streamingSteps, setStreamingSteps] = useState<string[]>([]);
  const [streamingText, setStreamingText] = useState("");
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const [lastMessageId, setLastMessageId] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [chatHistory, setChatHistory] = useState<HistorySession[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [stateScopedExamples, setStateScopedExamples] = useState<string[]>(
    buildStateExamples(null)
  );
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
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadChatSession = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/chat/${sessionId}`);
      const data = await response.json();

      if (data.session && data.messages) {
        setChatSessionId(sessionId);
        const enrichedMessages = data.messages.map((message: any) => {
          const metadata = message.metadata || {};
          const copilotData = metadata.copilot && metadata.preview
            ? {
                type: "preview" as const,
                preview: metadata.preview,
                actionId: metadata.actionId,
                intent: metadata.intent,
              }
            : undefined;

          // A persisted export download looks like `metadata.download: true`
          // with `metadata.downloads: { csv: {...} }`. Anything else falls
          // through to the legacy download shape.
          const downloads = metadata.downloads || undefined;

          return {
            ...message,
            copilotData,
            downloads,
            steps: metadata.steps,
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
    // Direct scrollTop write on the chat's own messages container —
    // NOT `scrollIntoView`, which walks up to every scrollable ancestor
    // and scrolls ALL of them, including <body>. With the chat pane now
    // a fixed-height overflow-y-auto container, scrolling the body
    // would drag the left violations pane along with it. Setting
    // scrollTop directly targets one element only.
    const el = messagesContainerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (streamingText) scrollToBottom();
  }, [streamingText]);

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
    setStreamingSteps([]);
    setStreamingText("");

    // Turns a success payload (from a JSON response OR a stream `done` event)
    // into the rendered assistant message. Shared so both transports behave
    // identically.
    const applyAssistantData = (data: any) => {
      if (!chatSessionId && data.chatSessionId) {
        setChatSessionId(data.chatSessionId);
      }

      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.response,
        citations: data.citations || [],
        file_urls: null,
        created_at: new Date().toISOString(),
        steps: data.steps,
        copilotData:
          data.copilotResponse?.type === "preview"
            ? {
                type: "preview",
                preview: data.copilotResponse.preview,
                actionId: data.copilotResponse.actionId,
                intent: data.copilotResponse.intent,
              }
            : undefined,
        downloads:
          data.copilotResponse?.type === "download"
            ? { csv: data.copilotResponse.csv }
            : undefined,
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setLastMessageId(assistantMessage.id);
      if (data.copilotResponse?.type === "preview" && data.copilotResponse.actionId) {
        setCurrentActionId(data.copilotResponse.actionId);
      }
      setShowSuggestions(false);
      if (showHistory) {
        fetchChatHistory();
      }
    };

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          chatSessionId,
          analysisId,
          metadata,
          stream: true,
        }),
      });

      const contentType = response.headers.get("content-type") || "";

      if (contentType.includes("text/event-stream") && response.body) {
        // ── Live streaming path: light up each real tool as it fires ──────
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalData: any = null;
        let streamError: string | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";
          for (const part of parts) {
            const line = part.replace(/^data:\s*/, "").trim();
            if (!line) continue;
            let evt: any;
            try {
              evt = JSON.parse(line);
            } catch {
              continue;
            }
            if (evt.type === "step") {
              setStreamingSteps((prev) => [...prev, evt.tool]);
            } else if (evt.type === "token") {
              setStreamingText((prev) => prev + evt.text);
            } else if (evt.type === "done") {
              finalData = evt;
            } else if (evt.type === "error") {
              streamError = evt.error || "Failed to send message";
            }
          }
        }

        if (finalData) {
          applyAssistantData(finalData);
        } else {
          throw new Error(streamError || "Failed to send message");
        }
      } else {
        // ── Non-streaming path: fast-path command, fallback user, file save ──
        const data = await response.json();
        if (data.success) {
          applyAssistantData(data);
        } else {
          throw new Error(data.error || "Failed to send message");
        }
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
      setStreamingSteps([]);
      setStreamingText("");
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
          // Derive state from violations for the TRY examples
          const firstCitation = data.violations.find(
            (v: any) => v.law_citation
          )?.law_citation ?? null;
          const detectedState = firstCitation
            ? (firstCitation.toLowerCase().startsWith("ca ") ||
               firstCitation.toLowerCase().includes("ca labor") ||
               firstCitation.toLowerCase().includes("iwc")
                ? "CA"
                : firstCitation.toLowerCase().startsWith("ny ") ||
                  firstCitation.toLowerCase().includes("ny labor")
                ? "NY"
                : firstCitation.toLowerCase().startsWith("oh ") ||
                  firstCitation.toLowerCase().includes("ohio rev") ||
                  firstCitation.toLowerCase().includes("orc")
                ? "OH"
                : firstCitation.toLowerCase().startsWith("pa ") ||
                  firstCitation.toLowerCase().includes("pennsylvania")
                ? "PA"
                : null)
            : null;
          setStateScopedExamples(buildStateExamples(detectedState));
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
    <div className="flex h-full flex-col bg-background">
      {/* Header — clean horizontal strip. Logo glyph + title on the left,
          destructive actions (delete, close) grouped at the right. The
          help / history / new-chat affordances move into the empty-state
          area below so the bar itself stays tight. */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-background px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card">
            <MessageSquare className="h-3.5 w-3.5 text-foreground" />
          </div>
          <div className="leading-tight">
            <h3 className="text-sm font-medium text-foreground">
              Olga
            </h3>
            <p className="text-[10px] font-normal uppercase tracking-[0.18em] text-muted-foreground">
              Compliance Agent · U.S. Payroll
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleShowHistory}
                  title="Chat history"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                >
                  <Clock className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Chat history</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowHelp(true)}
                  title="Copilot help"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                >
                  <HelpCircle className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copilot command help</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleNewChat}
                  title="New chat"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>New chat</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleDeleteChat}
                  title="Clear chat"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Clear chat</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {onClose && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    title="Close"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Close</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto scrollbar-hide">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col px-5 pt-10 pb-6">
            {/* Title block — sits naturally at the top, no centering hack.
                Two lines: a quiet uppercase eyebrow and a real h1 that
                describes what the assistant does. */}
            <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
              Olga · Compliance Agent
            </p>
            <h2 className="mt-3 text-balance text-xl font-medium tracking-tight text-foreground">
              Ask about payroll compliance
              <br />
              and labor law across all covered states.
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Reference a specific violation, generate a corrections file,
              or look up a citation.
            </p>

            {/* Suggested prompts — flat list, no card chrome. Each one is
                a single-line clickable row that fills the input on click. */}
            <div className="mt-8 space-y-1">
              <p className="mb-3 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Try
              </p>
              {stateScopedExamples.map((example) => (
                <button
                  key={example}
                  onClick={() => handleSuggestionClick(example)}
                  className="group flex w-full items-center justify-between rounded-md border border-border bg-card px-3.5 py-2.5 text-left text-sm text-foreground transition-colors hover:border-foreground/40 hover:bg-accent"
                >
                  <span>{example}</span>
                  <span className="text-muted-foreground transition-colors group-hover:text-foreground">↵</span>
                </button>
              ))}
            </div>

            {/* Auto-suggested questions from the violation analysis */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="mt-8 space-y-1">
                <p className="mb-3 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  From this check
                </p>
                {loadingSuggestions ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-10 animate-pulse rounded-md border border-border bg-card"
                      />
                    ))}
                  </div>
                ) : (
                  suggestions.map((s, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSuggestionClick(s)}
                      className="group flex w-full items-center justify-between rounded-md border border-border bg-background px-3.5 py-2.5 text-left text-sm text-foreground transition-colors hover:border-foreground/40 hover:bg-accent"
                    >
                      <span>{s}</span>
                      <span className="text-muted-foreground transition-colors group-hover:text-foreground">↵</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 px-5 py-6">
          {messages.map((message, idx) => {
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
                    "max-w-[85%] rounded-md px-4 py-3 text-sm",
                    message.role === "user"
                      ? "bg-accent text-foreground border border-border"
                      : "bg-card text-foreground border border-border",
                  )}
                >
                  <div className={cn("break-words text-sm", message.role === "user" && "whitespace-pre-wrap")}>
                    <ReactMarkdown
                      components={{
                        h1: ({ node, ...props }) => (
                          <h1
                            className="text-lg font-semibold tracking-tight text-foreground mt-4 mb-2 first:mt-0"
                            {...props}
                          />
                        ),
                        h2: ({ node, ...props }) => (
                          <h2
                            className="text-base font-semibold tracking-tight text-foreground mt-3 mb-1.5 first:mt-0"
                            {...props}
                          />
                        ),
                        h3: ({ node, ...props }) => (
                          <h3
                            className="text-sm font-semibold tracking-tight text-foreground mt-2.5 mb-1 first:mt-0"
                            {...props}
                          />
                        ),
                        strong: ({ node, ...props }) => (
                          <strong className="font-semibold text-foreground" {...props} />
                        ),
                        em: ({ node, ...props }) => (
                          <em className="italic text-foreground/90" {...props} />
                        ),
                        p: ({ node, ...props }) => (
                          <p className="text-sm text-foreground/95 leading-relaxed mb-3 last:mb-0 mt-0" {...props} />
                        ),
                        ul: ({ node, ...props }) => (
                          <ul
                            className="list-disc list-outside pl-5 mb-3 space-y-1 text-sm text-foreground/90"
                            {...props}
                          />
                        ),
                        ol: ({ node, ...props }) => (
                          <ol
                            className="list-decimal list-outside pl-5 mb-3 space-y-1 text-sm text-foreground/90"
                            {...props}
                          />
                        ),
                        li: ({ node, ...props }) => (
                          <li className="mb-1.5 leading-relaxed text-sm text-foreground/95 [&>p]:inline" {...props} />
                        ),
                        a: ({ node, children, href, ...props }) => {
                          const isInlineCitation = typeof children === "string" && /^\[\d+\]$/.test(children);
                          if (isInlineCitation) {
                            return (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center font-mono text-[9px] bg-muted hover:bg-accent border border-border/80 rounded px-1.5 py-0.5 mx-0.5 align-middle font-bold text-foreground/90 hover:text-foreground no-underline transition-colors shadow-sm"
                                {...props}
                              >
                                {children.replace(/[\[\]]/g, '')}
                              </a>
                            );
                          }
                          return (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-foreground hover:text-foreground/80 underline font-medium"
                              {...props}
                            >
                              {children}
                            </a>
                          );
                        },
                        code: ({ inline, children, ...props }: any) =>
                          inline ? (
                            <code
                              className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono font-semibold"
                              {...props}
                            >
                              {children}
                            </code>
                          ) : (
                            <code
                              className="block bg-muted p-3 rounded text-xs font-mono overflow-x-auto my-3 border border-border/40"
                              {...props}
                            >
                              {children}
                            </code>
                          ),
                        blockquote: ({ node, ...props }) => (
                          <blockquote
                            className="border-l-2 border-border pl-3 my-3 italic text-muted-foreground"
                            {...props}
                          />
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                  <CopilotMessageTrace
                    steps={message.steps}
                    citations={message.citations}
                  />
                </div>
              </div>
            );
          })}
          </div>
        )}
        <div className="space-y-3 px-5 pb-3 pt-0">
          {generatingCopilot && (
            <div className="flex justify-start">
              <div className="max-w-[85%]">
                <CopilotLoadingState step={copilotStep} />
              </div>
            </div>
          )}
          {isLoading && streamingText.length > 0 ? (
            <div className="flex justify-start">
              <div className="w-full max-w-[85%] rounded-md bg-card border border-border px-4 py-3 text-sm text-foreground">
                <ReactMarkdown
                  components={{
                    p: ({ node, ...props }) => (
                      <p className="text-sm text-foreground/95 leading-relaxed mb-3 last:mb-0 mt-0" {...props} />
                    ),
                    strong: ({ node, ...props }) => (
                      <strong className="font-semibold text-foreground" {...props} />
                    ),
                    ul: ({ node, ...props }) => (
                      <ul className="list-disc list-outside pl-5 mb-3 space-y-1 text-sm text-foreground/90" {...props} />
                    ),
                    ol: ({ node, ...props }) => (
                      <ol className="list-decimal list-outside pl-5 mb-3 space-y-1 text-sm text-foreground/90" {...props} />
                    ),
                    li: ({ node, ...props }) => (
                      <li className="mb-1.5 leading-relaxed text-sm text-foreground/95" {...props} />
                    ),
                  }}
                >
                  {streamingText}
                </ReactMarkdown>
                <span className="inline-block w-[3px] h-[14px] bg-foreground/50 animate-pulse ml-0.5 align-middle rounded-sm" />
              </div>
            </div>
          ) : isLoading && streamingSteps.length > 0 ? (
            <LiveThinking steps={streamingSteps} />
          ) : isLoading ? (
            <ChainOfThought />
          ) : null}
          <div />
        </div>
      </div>

      {/* Input — Harvey-style composer. Attach and Send sit inside the
          text field (left and right corners respectively); a slim
          auto-grow textarea fills the middle. The shell border rounds
          as one element so it reads as a single input surface. */}
      <div className="shrink-0 border-t border-border bg-background px-3 py-3">
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="relative rounded-lg border border-border bg-background focus-within:border-foreground/40 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept="image/*,.pdf,.doc,.docx"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={handleFileUpload}
              disabled={uploadingFile}
              title="Attach file"
              aria-label="Attach file"
              className="absolute bottom-2.5 left-2 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
            >
              {uploadingFile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Paperclip className="h-4 w-4" />
              )}
            </button>
            <Textarea
              value={inputValue}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setInputValue(e.target.value)
              }
              placeholder="Ask about payroll compliance, violations, or applicable labor law…"
              className="min-h-[44px] max-h-32 resize-none border-0 bg-transparent py-3 pl-11 pr-12 text-sm focus-visible:ring-0 focus-visible:ring-offset-0"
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
            <button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              title="Send message"
              aria-label="Send message"
              className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
          {copilotHints.length > 0 && (
            <div className="rounded-md border border-border bg-card p-2 text-xs">
              <p className="mb-2 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Suggestions (Tab to accept)
              </p>
              <div className="flex flex-wrap gap-2">
                {copilotHints.map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => setInputValue(hint)}
                    className="rounded-full border border-border px-3 py-1 text-foreground hover:bg-accent"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.length > 0 && (
            <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
              <span>
                Enter to send · Shift + Enter for new line
              </span>
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={isLoading}
                className="inline-flex items-center gap-1 transition-colors hover:text-foreground disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" />
                Regenerate
              </button>
            </div>
          )}
        </form>
      </div>

      <Dialog open={showHelp} onOpenChange={setShowHelp}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Olga — Command Help</DialogTitle>
            <DialogDescription>
              Ask in plain English, or use these commands to generate correction
              previews and downloads.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Fix commands
              </p>
              <ul className="list-disc pl-5 text-foreground">
                <li>Fix CA overtime violations</li>
                <li>Fix CA minimum wage violations</li>
                <li>Fix CA meal break violations</li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Query commands
              </p>
              <ul className="list-disc pl-5 text-foreground">
                <li>Show CA overtime violations</li>
                <li>Show CA minimum wage violations</li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Export commands
              </p>
              <ul className="list-disc pl-5 text-foreground">
                <li>Export overtime corrections as ADP</li>
                <li>Export meal break corrections as Gusto</li>
                <li>Download John Smith&apos;s corrections as QuickBooks</li>
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {showOnboarding && !copilotOnboarded && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="max-w-md rounded-md border border-border bg-card p-6">
            <h4 className="text-base font-medium text-foreground">
              Meet Olga, your compliance agent
            </h4>
            <p className="mt-2 text-sm text-muted-foreground">
              Olga can scan violations, look up the Labor Code, estimate PAGA
              exposure, and prepare correction files. Ask in plain English, or
              use a command like "Fix CA overtime violations" to get a preview
              card with next steps.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>· Review the preview summary and breakdown.</li>
              <li>· Select a payroll system before generating files.</li>
              <li>· Download CSV and email templates in one click.</li>
            </ul>
            <div className="mt-6 flex justify-end">
              <Button
                type="button"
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
          <div className="flex items-center justify-between border-b border-border p-4 bg-card">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <h3 className="text-sm font-medium text-foreground">Chat history</h3>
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
                Loading…
              </div>
            ) : chatHistory.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">
                <MessageSquare className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p>No chat history yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {chatHistory.map((session) => (
                  <Card
                    key={session.id}
                    onClick={() => loadChatSession(session.id)}
                    className={cn(
                      "p-4 cursor-pointer hover:bg-accent",
                      chatSessionId === session.id && "bg-accent",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate mb-1 text-foreground">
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
                        className="h-6 w-6 flex-shrink-0 text-muted-foreground hover:text-foreground"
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
