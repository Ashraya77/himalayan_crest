import { toast } from "sonner";
import { failure, RequestError } from "./api";

export const dialogToaster = "workspace-dialog";

export function savedInDialog(message: string) {
  toast.success(message, { toasterId: dialogToaster });
}

export function failedInDialog(error: unknown) {
  if (error instanceof RequestError && [401, 403].includes(error.status))
    return;
  toast.error(failure(error), { toasterId: dialogToaster });
}
