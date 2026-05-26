import { useLocation, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetClient,
  useUpdateClient,
  getListClientsQueryKey,
  getGetClientQueryKey,
} from "@workspace/api-client-react";
import { MainLayout } from "@/components/MainLayout";
import { coerceCalculatorData, type CalculatorData } from "@/lib/schema";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export function ClientEditorPage() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const id = params.id;

  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: client, isLoading, error } = useGetClient(id);
  const update = useUpdateClient({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetClientQueryKey(id) });
        qc.invalidateQueries({ queryKey: getListClientsQueryKey() });
      },
      onError: (e) => {
        toast({
          title: "Couldn't save",
          description: e instanceof Error ? e.message : "Try again in a moment.",
          variant: "destructive",
        });
      },
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground text-sm">Loading client…</div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-3 max-w-md px-6">
          <h2 className="font-display text-2xl font-semibold">Client not found</h2>
          <p className="text-sm text-muted-foreground">
            This analysis may have been removed or doesn't belong to your account.
          </p>
          <Button onClick={() => setLocation("/clients")}>Back to clients</Button>
        </div>
      </div>
    );
  }

  // Use the tolerant coercer (not strict safeParse) so legacy rows with a
  // single bad field don't fall back to sample defaults and overwrite the
  // user's real data on the next save.
  const initialData: CalculatorData = coerceCalculatorData(client.data);

  return (
    <MainLayout
      clientId={client.id}
      key={client.id}
      initialName={client.name}
      initialData={initialData}
      onBack={() => setLocation("/clients")}
      onSave={async (name, data) => {
        try {
          await update.mutateAsync({
            id: client.id,
            data: { name, data: data as Record<string, unknown> },
          });
        } catch {
          // surfaced via toast in onError
        }
      }}
      isSaving={update.isPending}
    />
  );
}
