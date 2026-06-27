"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Link2, Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

declare global {
  interface Window {
    MergeLink?: {
      initialize: (options: {
        linkToken: string;
        onSuccess: (publicToken: string, metadata: any) => void;
        onExit?: () => void;
        onReady?: () => void;
      }) => void;
      openLink: (options?: {
        linkToken?: string;
        onSuccess?: (publicToken: string, metadata: any) => void;
        onExit?: () => void;
      }) => void;
      open?: (options: {
        linkToken: string;
        onSuccess: (publicToken: string, metadata: any) => void;
        onExit?: () => void;
      }) => void;
    };
    Merge?: {
      initialize?: (options: {
        linkToken: string;
        onSuccess: (publicToken: string, metadata: any) => void;
        onExit?: () => void;
      }) => void;
      open?: (options: {
        linkToken: string;
        onSuccess: (publicToken: string, metadata: any) => void;
        onExit?: () => void;
      }) => void;
    };
  }
}

interface MergeLinkButtonProps {
  onSuccess?: () => void;
  isConnected?: boolean;
}

export function MergeLinkButton({ onSuccess, isConnected = false }: MergeLinkButtonProps) {
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    // Check if script is already present
    if (window.MergeLink || window.Merge) {
      setScriptLoaded(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.merge.dev/initialize.js";
    script.async = true;
    script.onload = () => {
      setScriptLoaded(true);
    };
    script.onerror = () => {
      console.error("Failed to load Merge Link script.");
    };
    document.body.appendChild(script);

    return () => {
      // Keep script loaded globally
    };
  }, []);

  const handleExchange = async (publicToken: string, metadata: any) => {
    setLoading(true);
    try {
      const exchangeResponse = await fetch("/api/auth/merge/exchange", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          publicToken,
          integrationName: metadata?.integration?.name || "merge",
        }),
      });

      if (!exchangeResponse.ok) {
        throw new Error(await exchangeResponse.text());
      }

      toast({
        title: "Payroll Connected!",
        description: `Successfully connected to ${metadata?.integration?.name || "your payroll provider"}.`,
      });

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error(err);
      toast({
        title: "Connection Failed",
        description: "Could not finalize the connection. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    if (!scriptLoaded) {
      toast({
        title: "Integration loading",
        description: "Merge Link is still loading. Please try again in a moment.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      // 1. Generate link token on the backend
      const response = await fetch("/api/auth/merge/link-token", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const { linkToken } = await response.json();

      // 2. Try standard cdn.merge.dev/initialize.js API: MergeLink.initialize
      if (window.MergeLink && typeof window.MergeLink.initialize === "function") {
        window.MergeLink.initialize({
          linkToken,
          onSuccess: async (publicToken: string, metadata: any) => {
            await handleExchange(publicToken, metadata);
          },
          onExit: () => {
            setLoading(false);
          },
        });

        // Open the modal!
        if (typeof window.MergeLink.openLink === "function") {
          window.MergeLink.openLink();
        }
        return;
      }

      // Fallback 1: MergeLink.open
      if (window.MergeLink && typeof window.MergeLink.open === "function") {
        window.MergeLink.open({
          linkToken,
          onSuccess: async (publicToken: string, metadata: any) => {
            await handleExchange(publicToken, metadata);
          },
          onExit: () => {
            setLoading(false);
          },
        });
        return;
      }

      // Fallback 2: Merge.open
      if (window.Merge && typeof window.Merge.open === "function") {
        window.Merge.open({
          linkToken,
          onSuccess: async (publicToken: string, metadata: any) => {
            await handleExchange(publicToken, metadata);
          },
          onExit: () => {
            setLoading(false);
          },
        });
        return;
      }

      // Fallback 3: Merge.initialize
      if (window.Merge && typeof window.Merge.initialize === "function") {
        window.Merge.initialize({
          linkToken,
          onSuccess: async (publicToken: string, metadata: any) => {
            await handleExchange(publicToken, metadata);
          },
          onExit: () => {
            setLoading(false);
          },
        });
        return;
      }

      throw new Error("Merge Link SDK not properly initialized on the window object.");
    } catch (error: any) {
      console.error("Link modal activation error:", error);
      toast({
        title: "Failed to initialize Link",
        description: "An error occurred starting the integration. Please try again later.",
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  return (
    <Button
      onClick={handleConnect}
      disabled={loading || !scriptLoaded}
      variant={isConnected ? "outline" : "default"}
      className="flex items-center gap-2"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isConnected ? (
        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
      ) : (
        <Link2 className="h-4 w-4" />
      )}
      {loading
        ? "Connecting..."
        : isConnected
        ? "Re-connect Payroll Provider"
        : "Connect Payroll Provider"}
    </Button>
  );
}
