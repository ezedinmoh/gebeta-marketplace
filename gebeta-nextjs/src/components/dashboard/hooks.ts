import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { execute } from "@/services/dashboard/actions";
export function useDashboardMutation(onSuccess?: () => void) {
  const q = useQueryClient();
  return useMutation({
    mutationFn: execute,
    onSuccess: async (result, variables) => {
      await q.invalidateQueries({ queryKey: ["private", "dashboard"] });
      await q.invalidateQueries({ queryKey: ["marketplace"] });
      await q.invalidateQueries({ queryKey: ["private", "orders"] });
      toast.success(result.message, variables.undo ? {
        action: {
          label: "Undo",
          onClick: () => {
            void execute(variables.undo!).then(async () => {
              await q.invalidateQueries({ queryKey: ["private", "dashboard"] });
              toast.success("Demo change undone");
            }).catch((error: Error) => toast.error(error.message));
          },
        },
      } : undefined);
      onSuccess?.();
    },
    onError: (e) => toast.error(e.message),
  });
}

export function useDashboardRefresh() {
  const query = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await Promise.all([
        query.invalidateQueries({ queryKey: ["private", "dashboard"] }),
        query.invalidateQueries({ queryKey: ["private", "orders"] }),
        query.invalidateQueries({ queryKey: ["marketplace"] }),
      ]);
    },
    onSuccess: () => toast.success("Workspace refreshed"),
    onError: () => toast.error("The workspace could not be refreshed. Try again."),
  });
}
