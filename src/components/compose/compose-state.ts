import type { FieldErrors } from "@/lib/validation";

/** Client-visible result of the compose Server Action (kept out of the "use server" file). */
export type RecipientResult = {
  recipient: string;
  status: "sent" | "failed";
  error: string | null;
  latencyMs: number;
};

export type ComposeState = {
  status: "idle" | "success" | "error";
  fields?: FieldErrors;
  message?: string;
  outcome?: {
    campaignId: string;
    total: number;
    sent: number;
    failed: number;
    results: RecipientResult[];
  };
};

export const initialComposeState: ComposeState = { status: "idle" };
