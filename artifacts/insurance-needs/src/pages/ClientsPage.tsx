import { useState } from "react";
import { useLocation } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListClients,
  useCreateClient,
  useDeleteClient,
  getListClientsQueryKey,
  type ClientSummary,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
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
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, FileText, Trash2, LogOut, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { defaultValues } from "@/lib/schema";
import logoUrl from "@assets/Big_logo_1779807447253.png";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatRelative(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const ms = Date.now() - date.getTime();
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const day = Math.round(h / 24);
  if (day < 7) return `${day}d ago`;
  return date.toLocaleDateString();
}

export function ClientsPage() {
  const [, setLocation] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useListClients();
  const invalidateList = () =>
    qc.invalidateQueries({ queryKey: getListClientsQueryKey() });
  const create = useCreateClient({
    mutation: {
      onSuccess: (created) => {
        invalidateList();
        setCreateOpen(false);
        setNewName("");
        setLocation(`/clients/${created.id}`);
      },
      onError: (e) =>
        toast({
          title: "Couldn't create client",
          description: e instanceof Error ? e.message : "Try again in a moment.",
          variant: "destructive",
        }),
    },
  });
  const del = useDeleteClient({
    mutation: {
      onSuccess: invalidateList,
      onError: (e) =>
        toast({
          title: "Couldn't delete",
          description: e instanceof Error ? e.message : "Try again in a moment.",
          variant: "destructive",
        }),
    },
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<ClientSummary | null>(null);

  const handleCreate = () => {
    if (create.isPending) return;
    const name = newName.trim() || "New client";
    // Seed the in-form `clientName` from the entered name so the dashboard,
    // report, and Client Profile section all reflect it immediately
    // (instead of the sample default "Alex").
    const seeded = { ...defaultValues, clientName: name };
    create.mutate({ data: { name, data: seeded as Record<string, unknown> } });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <header className="border-b border-border bg-background/85 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logoUrl} alt="Modern CENTS" className="w-10 h-10 rounded-lg object-cover shadow-sm" />
            <div>
              <p className="font-display font-semibold leading-tight">
                Modern <span className="text-primary">CENTS</span>
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-medium">
                Insurance needs analysis
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-sm text-muted-foreground">
              {user?.primaryEmailAddress?.emailAddress ?? user?.firstName ?? ""}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => signOut({ redirectUrl: basePath || "/" })}
              className="text-muted-foreground hover:text-destructive"
            >
              <LogOut className="w-4 h-4 mr-1.5" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-4xl font-semibold tracking-tight">Your clients</h1>
            <p className="text-muted-foreground mt-1">
              {data?.length
                ? `${data.length} ${data.length === 1 ? "analysis" : "analyses"} saved`
                : "Start a new client analysis"}
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)} size="lg">
            <Plus className="w-4 h-4 mr-1.5" /> New client
          </Button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-40 rounded-2xl border border-card-border bg-card animate-pulse" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <Card className="border-dashed border-2 bg-transparent">
            <CardContent className="py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold">No clients yet</h3>
              <p className="text-sm text-muted-foreground mt-1 mb-6 max-w-sm mx-auto">
                Create your first client analysis to begin tracking life, disability, and critical illness needs.
              </p>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4 mr-1.5" /> Create your first client
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.map((c) => (
              <Card
                key={c.id}
                className="border-card-border hover:border-primary/40 hover:shadow-md transition-all cursor-pointer group"
                onClick={() => setLocation(`/clients/${c.id}`)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="font-display text-lg truncate group-hover:text-primary transition-colors">
                        {c.name}
                      </CardTitle>
                      <CardDescription className="text-xs mt-1">
                        Updated {formatRelative(c.updatedAt)}
                      </CardDescription>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8 -mt-1 -mr-2 text-muted-foreground">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuItem
                          onClick={() => setConfirmDelete(c)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-xs text-muted-foreground font-mono">
                    Created {new Date(c.createdAt).toLocaleDateString()}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Dialog open={createOpen} onOpenChange={(open) => { if (!create.isPending) setCreateOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">New client analysis</DialogTitle>
            <DialogDescription>
              Give this analysis a name. You can change it anytime.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="new-client-name">Client name</Label>
            <Input
              id="new-client-name"
              value={newName}
              disabled={create.isPending}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Alex Morgan"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreate();
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" disabled={create.isPending} onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this client?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes <span className="font-medium">{confirmDelete?.name}</span> and its
              analysis. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmDelete) del.mutate({ id: confirmDelete.id });
                setConfirmDelete(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
