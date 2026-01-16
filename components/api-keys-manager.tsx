"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Key, Copy, Trash2, Plus, AlertCircle } from "lucide-react";

interface ApiKey {
  id: string;
  name: string;
  key: string;
  rate_limit_tier: string;
  api_calls_count: number;
  last_used_at: string | null;
  created_at: string;
  webhook_url?: string | null;
}

interface ApiKeysManagerProps {
  initialKeys: ApiKey[];
  isProUser: boolean;
}

export function ApiKeysManager({
  initialKeys,
  isProUser,
}: ApiKeysManagerProps) {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>(initialKeys);
  const [newKeyName, setNewKeyName] = useState("");
  const [newWebhookUrl, setNewWebhookUrl] = useState("");
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [keyToDelete, setKeyToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const handleCreateKey = () => {
    if (!newKeyName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a name for your API key",
        variant: "destructive",
      });
      return;
    }

    startTransition(async () => {
      try {
        const response = await fetch("/api/v1/keys", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newKeyName.trim(),
            webhook_url: newWebhookUrl.trim() || null,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to create API key");
        }

        const maskedNewKey = {
          ...data.apiKey,
          key: `api_nozel_...${data.apiKey.key.slice(-8)}`,
        };
        setApiKeys([maskedNewKey, ...apiKeys]);
        setNewlyCreatedKey(data.apiKey.key);
        setNewKeyName("");

        toast({
          title: "API Key Created",
          description:
            "Your new API key has been generated. Copy it now - you won't see it again!",
        });
      } catch (error) {
        toast({
          title: "Error",
          description:
            error instanceof Error ? error.message : "Failed to create API key",
          variant: "destructive",
        });
      }
    });
  };

  const handleRevokeKey = (keyId: string, keyName: string) => {
    setKeyToDelete({ id: keyId, name: keyName });
    setDeleteConfirmOpen(true);
  };

  const confirmDeleteKey = () => {
    if (!keyToDelete) return;

    startTransition(async () => {
      try {
        const response = await fetch("/api/v1/keys", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ keyId: keyToDelete.id }),
        });

        if (!response.ok) {
          throw new Error("Failed to revoke API key");
        }

        setApiKeys(apiKeys.filter((key) => key.id !== keyToDelete.id));
        setDeleteConfirmOpen(false);
        setKeyToDelete(null);

        toast({
          title: "API Key Revoked",
          description: `"${keyToDelete.name}" has been revoked successfully`,
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to revoke API key",
          variant: "destructive",
        });
      }
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "API key copied to clipboard",
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  if (!isProUser) {
    return (
      <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-amber-400">
            API Access Requires Pro Plan
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Upgrade to Pro to generate API keys and integrate Nozel into your
            applications.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            {apiKeys.length}/5 API keys created
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button disabled={apiKeys.length >= 5 || isPending}>
              <Plus className="h-4 w-4 mr-2" />
              Create API Key
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New API Key</DialogTitle>
              <DialogDescription>
                Give your API key a descriptive name to help you identify it
                later.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="key-name">API Key Name</Label>
                <Input
                  id="key-name"
                  placeholder="e.g., Production Server, Development"
                  value={newKeyName}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setNewKeyName(e.target.value)
                  }
                  disabled={isPending}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="webhook-url">Webhook URL (optional)</Label>
                <Input
                  id="webhook-url"
                  placeholder="https://example.com/webhooks/nozel"
                  value={newWebhookUrl}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setNewWebhookUrl(e.target.value)
                  }
                  disabled={isPending}
                />
                <p className="text-xs text-muted-foreground">
                  Receive POST notifications when batch jobs complete.
                </p>
              </div>
              {newlyCreatedKey && (
                <div className="space-y-2">
                  <Label>Your API Key (copy now!)</Label>
                  <div className="flex gap-2">
                    <Input
                      value={newlyCreatedKey}
                      readOnly
                      className="font-mono text-xs"
                    />
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => copyToClipboard(newlyCreatedKey)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-amber-400">
                    ⚠️ Save this key securely - you won't be able to see it
                    again!
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              {newlyCreatedKey ? (
                <Button
                  onClick={() => {
                    setNewlyCreatedKey(null);
                    setIsCreateDialogOpen(false);
                  }}
                >
                  Done
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setIsCreateDialogOpen(false)}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                  <Button onClick={handleCreateKey} disabled={isPending}>
                    {isPending ? "Creating..." : "Create Key"}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {apiKeys.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Key className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-sm text-muted-foreground text-center">
              No API keys yet. Create one to start using the Nozel API.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {apiKeys.map((key) => (
            <Card key={key.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium">{key.name}</p>
                    <Badge variant="outline" className="text-xs">
                      {key.rate_limit_tier}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono">
                    {key.key}
                  </p>
                  <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                    <span>Created: {formatDate(key.created_at)}</span>
                    <span>Calls: {key.api_calls_count}</span>
                    {key.last_used_at && (
                      <span>Last used: {formatDate(key.last_used_at)}</span>
                    )}
                    {key.webhook_url && (
                      <span>
                        Webhook:{" "}
                        {(() => {
                          try {
                            const u = new URL(key.webhook_url!);
                            return `${u.origin}/***`;
                          } catch {
                            return "configured";
                          }
                        })()}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleRevokeKey(key.id, key.name)}
                  disabled={isPending}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="ml-2"
                  onClick={async () => {
                    try {
                      const res = await fetch("/api/v1/keys", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          keyId: key.id,
                          test_webhook: true,
                        }),
                      });
                      const data = await res.json();
                      toast({
                        title: res.ok
                          ? "Webhook Test Sent"
                          : "Webhook Test Failed",
                        description: res.ok
                          ? "A test request has been initiated."
                          : data.error || "Failed",
                        variant: res.ok ? undefined : "destructive",
                      });
                    } catch (e) {
                      toast({
                        title: "Error",
                        description: "Failed to test webhook",
                        variant: "destructive",
                      });
                    }
                  }}
                >
                  Test Webhook
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke API Key?</DialogTitle>
            <DialogDescription>
              Are you sure you want to revoke{" "}
              <span className="font-semibold text-foreground">
                "{keyToDelete?.name}"
              </span>
              ? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteConfirmOpen(false);
                setKeyToDelete(null);
              }}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteKey}
              disabled={isPending}
            >
              {isPending ? "Revoking..." : "Revoke Key"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
