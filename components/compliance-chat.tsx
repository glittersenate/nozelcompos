"use client";

import { useState, useRef, useEffect } from "react";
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
} from "lucide-react";
import { ChatMessage, ChatSession } from "@/types/database";
import { generateSuggestions } from "@/lib/chat-suggestions";
import { cn } from "@/lib/utils";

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
}

interface HistorySession {
  id: string;
  title: string;
  updated_at: string;
  messageCount: number;
}

export function ComplianceChat({ analysisId, onClose }: ComplianceChatProps) {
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
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadChatSession = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/chat/${sessionId}`);
      const data = await response.json();

      if (data.session && data.messages) {
        setChatSessionId(sessionId);
        setMessages(data.messages);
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
        `/api/chat/history?analysisId=${analysisId}`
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

  const sendMessage = async (
    message: string,
    metadata?: Record<string, any>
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
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setLastMessageId(assistantMessage.id);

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
          messages.map((message, idx) => (
            <div
              key={message.id || idx}
              className={cn(
                "flex",
                message.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-lg px-4 py-3 text-sm",
                  message.role === "user"
                    ? "bg-purple-500/20 text-foreground border border-purple-500/30"
                    : "bg-slate-800/50 dark:bg-slate-900/70 text-foreground"
                )}
              >
                <div className="whitespace-pre-wrap break-words">
                  {message.content}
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
          ))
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
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e as any);
                }
              }}
            />
          </div>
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
                        "border-purple-500/50 bg-purple-500/10"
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
