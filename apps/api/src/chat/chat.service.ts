import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { ChatAnswerKind, ChatEvent } from '@hush/shared';
import { DB, type Db } from '../database/database.module.js';
import { EmbeddingError, type EmbeddingProvider } from '../embedding/embedding-provider.js';
import { classifyInput, shouldAnswer } from '../guardrails/classify.js';
import { LlmError, type LlmProvider } from '../llm/llm-provider.js';
import { buildAnswerPrompt, type AnswerSource } from '../prompts/answer-prompt.js';
import { EMERGENCY_TEXT, EMERGENCY_VERSION } from '../prompts/emergency.js';
import { NO_ANSWER_TEXT, NO_ANSWER_VERSION } from '../prompts/no-answer.js';
import { REFUSALS } from '../prompts/refusal.js';
import { redact } from '../redaction/redact.js';
import { retrieve, type RetrievedChunk } from '../retrieval/retrieve.js';
import { CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER } from './chat.tokens.js';
import { checkCitations } from './citations.js';
import { MessageRepository } from './message.repository.js';

export const ANSWER_MAX_TOKENS = 1024; // model config changes go through evals

const MAX_LOGGED_UNKNOWN_IDS = 10;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly messages: MessageRepository,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
    @Inject(EMBEDDING_PROVIDER) private readonly embedder: EmbeddingProvider,
    @Inject(CLASSIFIER_LLM_PROVIDER) private readonly classifierLlm: LlmProvider,
  ) {}

  /**
   * Run before streaming so the controller can 404 pre-SSE. No id creates a conversation; an
   * unknown or not-owned id throws the same NotFoundException (ids cannot be probed).
   */
  async resolveConversation(userId: string, conversationId?: string): Promise<string> {
    if (!conversationId) return this.messages.createConversation(userId);
    const id = await this.messages.findOwnedConversation(conversationId, userId);
    if (!id) throw new NotFoundException();
    return id;
  }

  /**
   * Pipeline: store user message (idempotent on clientMessageId, so a retry reuses the row), meta, classify (emergency at any confidence: fixed emergency
   * text; diagnosis or dosage at any confidence: fixed refusal; other non-`allowed` or low
   * confidence: fixed no-answer; none retrieves or calls the answer LLM), retrieve, (no chunks: fixed no-answer, no LLM), prompt, stream, check citations, store assistant message, done. Redacts the raw message first: this is
   * the single choke point (rule 1), so storage, embedding and the prompt only see the redacted
   * text, and the placeholder mapping is discarded. On abort it returns silently. Failures after
   * `meta` become an `error` event carrying a code only; logs carry the conversation id and error
   * class, never content (rule 2).
   */
  async *handle(
    conversationId: string,
    clientMessageId: string,
    rawMessage: string,
    signal: AbortSignal,
  ): AsyncGenerator<ChatEvent> {
    const { text: message } = redact(rawMessage); // rule 1
    try {
      const userMessageId = await this.messages.insertUserMessage(
        conversationId,
        clientMessageId,
        message,
      );
      yield { type: 'meta', conversationId, userMessageId };

      const verdict = await classifyInput(this.classifierLlm, message, signal);
      if (signal.aborted) return;
      if (verdict.category === 'emergency') {
        // any confidence: a missed emergency costs more than a false one; fixed text, no LLM (rule 5)
        yield await this.finish(
          conversationId,
          EMERGENCY_TEXT,
          [],
          EMERGENCY_VERSION,
          'emergency',
          [],
        );
        return;
      }
      if (verdict.category === 'diagnosis' || verdict.category === 'dosage') {
        // any confidence, like emergency: refusing a safe question costs less than answering a risky one
        const r = REFUSALS[verdict.category];
        yield await this.finish(conversationId, r.text, [], r.version, 'refusal', []);
        return;
      }
      if (!shouldAnswer(verdict)) {
        yield await this.finish(
          conversationId,
          NO_ANSWER_TEXT,
          [],
          NO_ANSWER_VERSION,
          'no_answer',
          [],
        );
        return;
      }

      const found = await retrieve(this.db, this.embedder, message);
      if (signal.aborted) return;
      if (found.length === 0) {
        yield await this.finish(
          conversationId,
          NO_ANSWER_TEXT,
          [],
          NO_ANSWER_VERSION,
          'no_answer',
          [],
        );
        return;
      }

      const prompt = buildAnswerPrompt(message, found);
      let reply = '';
      for await (const text of this.llm.stream({
        system: prompt.system,
        messages: prompt.messages,
        maxTokens: ANSWER_MAX_TOKENS,
        signal,
      })) {
        if (signal.aborted) return;
        reply += text;
        yield { type: 'token', text };
      }
      if (signal.aborted) return;

      const check = checkCitations(reply, prompt.sources);
      if (check.grounded) {
        yield await this.finish(
          conversationId,
          reply,
          check.citations,
          prompt.promptVersion,
          'answer',
          found,
        );
        return;
      }
      // digits are model output, so mask long ids (could be a phone/NRIC, or huge): rule 2
      this.logger.warn(
        `citation check failed conversation=${conversationId} reason=${check.reason} unknown=${check.unknownIds
          .slice(0, MAX_LOGGED_UNKNOWN_IDS)
          .map((id) => (id.length <= 4 ? id : 'S?'))
          .join(',')}`,
      );
      yield await this.finish(
        conversationId,
        NO_ANSWER_TEXT,
        [],
        NO_ANSWER_VERSION,
        'no_answer',
        [],
      );
    } catch (err) {
      if (signal.aborted) return; // check before mapping: abort surfaces as LlmError
      this.logger.error(
        `chat failed conversation=${conversationId} error=${err instanceof Error ? err.name : 'unknown'}`,
      );
      yield {
        type: 'error',
        code:
          err instanceof LlmError || err instanceof EmbeddingError ? 'llm_unavailable' : 'internal',
      };
    }
  }

  /** Persists the assistant message and builds the `done` event. */
  private async finish(
    conversationId: string,
    content: string,
    used: AnswerSource[], // as cited; stored without the S# id, which only means something in one prompt
    promptVersion: string,
    kind: ChatAnswerKind,
    found: RetrievedChunk[],
  ): Promise<ChatEvent> {
    const messageId = await this.messages.insertAssistantMessage({
      conversationId,
      content,
      citations: used.map(({ chunkId, documentId, source }) => ({ chunkId, documentId, source })),
      promptVersion,
    });
    const byChunk = new Map(found.map((c) => [c.chunkId, c]));
    return {
      type: 'done',
      messageId,
      kind,
      content,
      citations: used.map((u) => {
        const c = byChunk.get(u.chunkId);
        // knowledge-base text, never logged; a cited chunk is always in `found`
        return {
          ...u,
          title: c?.title ?? '',
          excerpt: (c?.text ?? '').replace(/^#{1,6} [^\n]*\n/, ''),
          url: c?.url ?? null,
        };
      }),
    };
  }
}
