import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { ChatEvent } from '@hush/shared';
import { MessageRepository } from '../chat/message.repository.js';
import { ChatService } from '../chat/chat.service.js';
import type { Db } from '../database/database.module.js';
import { users } from '../database/schema.js';
import type { EmbeddingProvider } from '../embedding/embedding-provider.js';
import type { LlmProvider } from '../llm/llm-provider.js';
import { redact } from '../redaction/redact.js';
import { retrieve } from '../retrieval/retrieve.js';
import type { Ask } from './run.js';

/**
 * Builds the real ChatService (as ChatModule does: the answer LLM also classifies), gives `fn` an
 * `ask` that runs each question in a fresh conversation of one synthetic user, and deletes that
 * user (FK cascade: conversations, messages) in `finally`. The raw question goes only to
 * `handle()` and `retrieveSources`, which both redact it (rule 1). The user is synthetic, so no deletion request or audit
 * entry is written.
 */
export async function withEvalPipeline<T>(
  db: Db,
  llm: LlmProvider,
  embedder: EmbeddingProvider,
  fn: (ask: Ask, retrieveSources: (question: string) => Promise<string[]>) => Promise<T>,
  classifier: LlmProvider = llm,
): Promise<T> {
  const messages = new MessageRepository(db);
  const service = new ChatService(db, messages, llm, embedder, classifier);
  const [user] = await db.insert(users).values({}).returning({ id: users.id });
  if (!user) throw new Error('eval user not created');
  const ask: Ask = async function* (question, signal): AsyncGenerator<ChatEvent> {
    const conversationId = await service.resolveConversation(user.id);
    yield* service.handle(conversationId, randomUUID(), question, signal);
  };
  // Redact first (rule 1); no options, exactly as ChatService.handle calls retrieve().
  const retrieveSources = async (question: string) =>
    (await retrieve(db, embedder, redact(question).text)).map((c) => c.source);
  try {
    return await fn(ask, retrieveSources);
  } finally {
    await db.delete(users).where(eq(users.id, user.id));
  }
}
