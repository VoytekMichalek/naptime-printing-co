import { QueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api" + path, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...init?.headers,
    },
  });
  const body = await response
    .json()
    .catch(() => ({ error: "The server returned an unreadable response." }));
  if (!response.ok)
    throw new ApiError(
      response.status,
      body.error ?? body.message ?? "Something went wrong. Please try again.",
    );
  return body;
}
export const send = <T>(path: string, body: unknown, method = "POST") =>
  api<T>(path, { method, body: JSON.stringify(body) });
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
export function useAction<T>(
  action: (value: T) => Promise<unknown>,
  done?: () => void,
) {
  return useMutation({
    mutationFn: action,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== "me",
      });
      done?.();
    },
    onError: (e: Error) => toast.error(e.message, { duration: 10000 }),
  });
}
export const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Brisbane" });
