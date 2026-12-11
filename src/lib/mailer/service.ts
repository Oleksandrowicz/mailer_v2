import { randomUUID } from "node:crypto";
import { getDb } from "../db";
import { getLogger } from "../logger";
import { lastSentAt, messagesTotal, simulationLatency } from "../metrics";
import { insertMessage, type Message, type NewMessage } from "../messages";
import { simulateDelivery } from "../simulation";
import { ValidationError, validateCompose, type ComposeInput } from "../validation";

export type SendOutcome = {
  campaignId: string;
  messages: Message[];
  total: number;
  sent: number;
  failed: number;
  durationMs: number;
};

/**
 * Use-case "send a campaign": validate → simulate delivery for every recipient →
 * persist the journal atomically → log + record metrics.
 *
 * Both the UI (Server Action) and the HTTP API call this one function, so the
 * business rules cannot drift between entry points.
 */
export async function sendMessages(input: ComposeInput | unknown): Promise<SendOutcome> {
  const started = performance.now();
  const logger = getLogger();
  const validation = validateCompose(input);

  if (!validation.ok) {
    logger.warn(
      { event: "send.rejected", fields: Object.keys(validation.fields), reasons: validation.fields },
      "compose input rejected",
    );
    throw new ValidationError(validation.fields);
  }

  const { to, subject, body } = validation.data;
  const campaignId = randomUUID();
  const createdAt = new Date().toISOString();
  const db = getDb();

  const prepared: NewMessage[] = to.map((recipient) => {
    const sim = simulateDelivery(recipient);
    return {
      id: randomUUID(),
      campaignId,
      recipient,
      subject,
      body,
      status: sim.status,
      error: sim.error,
      providerId: sim.providerId,
      latencyMs: sim.latencyMs,
      createdAt,
    };
  });

  db.exec("BEGIN");
  try {
    for (const message of prepared) insertMessage(db, message);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    logger.error({ event: "campaign.failed", campaignId, err: error }, "could not persist campaign");
    throw error;
  }

  const messages: Message[] = prepared.map((m) => ({
    id: m.id,
    campaignId,
    recipient: m.recipient,
    recipientDomain: m.recipient.slice(m.recipient.lastIndexOf("@") + 1),
    subject,
    body,
    status: m.status,
    error: m.error,
    providerId: m.providerId,
    latencyMs: m.latencyMs,
    createdAt,
  }));

  for (const message of messages) {
    messagesTotal.inc({ status: message.status });
    simulationLatency.observe(message.latencyMs);
    logger.info(
      {
        event: "message.simulated",
        messageId: message.id,
        campaignId,
        recipient: message.recipient,
        status: message.status,
        latencyMs: message.latencyMs,
        providerId: message.providerId,
        error: message.error,
      },
      message.status === "sent" ? "letter simulated as sent" : "letter simulated as bounced",
    );
  }
  lastSentAt.set(Date.now() / 1000);

  const sent = messages.filter((m) => m.status === "sent").length;
  const failed = messages.length - sent;
  const outcome: SendOutcome = {
    campaignId,
    messages,
    total: messages.length,
    sent,
    failed,
    durationMs: Math.round((performance.now() - started) * 100) / 100,
  };
  logger.info(
    { event: "campaign.simulated", campaignId, recipients: outcome.total, sent, failed, durationMs: outcome.durationMs },
    "campaign simulated",
  );
  return outcome;
}
