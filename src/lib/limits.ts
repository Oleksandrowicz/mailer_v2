/** Hard limits shared by the server validation and the client counters. */
export const LIMITS = {
  subject: 200,
  body: 5000,
  /** Upper bound for the raw recipients text before splitting. */
  recipientsText: 4000,
} as const;
