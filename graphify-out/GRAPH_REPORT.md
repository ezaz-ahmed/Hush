# Graph Report - Hush  (2026-12-14)

## Corpus Check
- 42 files · ~169,705 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1571 nodes · 3443 edges · 114 communities (89 shown, 25 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 68 edges (avg confidence: 0.83)
- Token cost: 158,707 input · 0 output

## Community Hubs (Navigation)
- Eval Dataset Parsing
- Docker Compose Postgres
- Chat Module Wiring
- Embedding Provider Interface
- Chat Service Integration Tests
- Health Endpoint
- Clinic Pricing Content
- Turbo Pipeline Config
- Message Repository and Schema
- PII Redaction Detectors
- Consent Repository
- Voyage and Fake Embeddings
- CLAUDE.md Project Rules
- Redaction Property Tests
- RAG Tables Migration
- Redaction Module Spec
- CI Workflow
- Chat Throttling Guard
- Consent Guard
- Consent Gate UI
- API Runtime Dependencies
- My Data Client
- API Dev Tooling
- Citation Check
- Input Classifier
- Web DOM Testing
- E2E Harness and Specs
- Chat View UI
- Eval Harness Design
- Audit Log Writer
- SSE Framing
- Web Dev Dependencies
- Chat DOM Tests
- Fixed Response Templates
- API Scripts
- App Setup and Identity
- Consent Controller
- Seed Script Guard
- Chat State Reducer
- Web SSE Client
- App Module Bootstrap
- Chat Controller
- Heading-aware Chunker
- Chat Pipeline Guardrails
- Shared Package Manifest
- My Data Schemas
- Env and Consent Schemas
- Chunk and Injection Tests
- Bug Issue Form
- Root Package and Lint-staged
- Root Dev Dependencies
- Root Scripts
- Trust Proxy Rate Limiting
- Anthropic Provider Tests
- Web Runtime Dependencies
- Early Foundation Specs
- Feature Issue Form
- API Env Validation
- Claude Settings
- Chunking and Ingest Specs
- Base TS Compiler Options
- Answer Prompt Design
- Web Scaffold Decisions
- Message Repository Class
- Chat Throttlers
- Injection Fixture and Golden Set
- Repo Tooling Specs
- Chat Event Contract
- ESLint Config
- Shared Error Schemas
- NRIC Validation
- Web Scripts
- Web TS Compiler Options
- Chat UI and Consent Specs
- Consent and Deletion Specs
- Shared TS Config
- pnpm Workspace
- Clinic Docs and Prompts
- My Data Page
- Lint Guard Test
- Guarded Test Controller
- Chat Page and UUIDs
- Web Citation Parsing
- Privacy Notice Page
- Chat Client Tests
- Provider Abstractions
- WhoAmI Test Controller
- API TS Config
- Echo Test Controller
- Database Module
- Ping Test Controller
- Decorator Compiler Options
- E2E TS Config
- Retrieval Design
- Agent Workflow Skills
- Consent Throttler
- Redaction Mixed Tests
- Web TS Config
- PII Mapping
- Refusal Responses
- Redaction False Positives
- Reingest and Retrieval Specs
- Chat API and Rate Specs
- No-answer Response
- Next.js Agent Rules
- LLM Provider Spec
- Hybrid Search Spec
- Citation Validation Spec
- Consent Screen Spec
- UI States Spec
- My Data Spec
- Accessibility Spec

## God Nodes (most connected - your core abstractions)
1. `vitest` - 93 edges
2. `@nestjs/common` - 36 edges
3. `AI workflow log` - 36 edges
4. `drizzle-orm` - 30 edges
5. `Db` - 22 edges
6. `DB` - 22 edges
7. `PRIVACY_NOTICE_VERSION` - 21 edges
8. `@nestjs/config` - 20 edges
9. `SPEC.md (current ticket: e2e question answered with citations, #57)` - 20 edges
10. `MockLlmProvider` - 19 edges

## Surprising Connections (you probably didn't know these)
- `Own content (LicenseRef-Hush-Original)` --conceptually_related_to--> `What the Hush assistant can help with (scope)`  [INFERRED]
  docs/content-sources.md → content/clinic/scope.md
- `ship-issue pipeline (recon, spec/plan, build, review, verify, PR, notify)` --references--> `SPEC.md (current ticket: e2e question answered with citations, #57)`  [EXTRACTED]
  .claude/skills/ship-issue/SKILL.md → SPEC.md
- `Spec #63: eval harness and folder structure` --references--> `VoyageEmbeddingProvider`  [EXTRACTED]
  docs/specs/63-eval-harness-and-folder-structure.md → CLAUDE.md
- `clientMessageId (client-supplied uuid per send)` --conceptually_related_to--> `Rule 2: no PII in logs, traces, errors or audit entries`  [INFERRED]
  docs/specs/121-chat-retry-after-meta-stores-the-user-message-twice.md → CLAUDE.md
- `MockLlmProvider` --implements--> `LlmProvider interface`  [EXTRACTED]
  docs/specs/55-playwright-setup.md → CLAUDE.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Clinic knowledge base content** — content_clinic_overview, content_clinic_consultations, content_clinic_delivery [EXTRACTED 0.95]
- **Fixed guardrail response templates** — apps_api_prompts_emergency_v1, apps_api_prompts_no_answer_v1, apps_api_prompts_refusal_diagnosis_v1, apps_api_prompts_refusal_dosage_v1 [EXTRACTED 0.95]
- **Ingestion pipeline: chunk, embed, write chunks** — docs_specs_20_heading_aware_chunking_with_unit_tests_chunk_document, docs_specs_21_embedding_provider_abstraction_and_batch_embedding_embedding_provider, docs_specs_22_idempotent_re_ingestion_using_content_hashes_ingest [EXTRACTED 0.95]
- **Privacy tables with deletion-safe audit design** — docs_specs_14_schema_users_consents_audit_logs_deletion_requests_users, docs_specs_14_schema_users_consents_audit_logs_deletion_requests_audit_logs, docs_specs_14_schema_users_consents_audit_logs_deletion_requests_deletion_requests, docs_specs_14_schema_users_consents_audit_logs_deletion_requests_pseudonym [EXTRACTED 0.95]
- **RAG chat pipeline: retrieve, build prompt, stream LLM, validate citations** — docs_specs_25_vector_retrieval_with_top_k_and_relevance_threshold_retrieve, docs_specs_27_versioned_prompt_templates_with_citation_rules_build_answer_prompt, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_llm_provider, docs_specs_28_chat_api_endpoint_with_sse_streaming_chat_service, docs_specs_29_citation_validation_check_citations [EXTRACTED 0.95]
- **Consent, withdrawal deletion and append-only audit** — docs_specs_41_consent_records_with_notice_versioning_and_api_enforcement, docs_specs_42_consent_withdrawal_triggers_data_deletion, docs_specs_43_append_only_audit_log [EXTRACTED 1.00]
- **Input classifier with emergency and refusal fixed responses** — docs_specs_49_input_classifier_emergency_diagnosis_dosage_off_topic_allowed, docs_specs_50_emergency_response_flow, docs_specs_51_refusal_templates_for_diagnosis_and_dosage_requests [EXTRACTED 1.00]
- **PII redaction build, test and wiring specs** — docs_specs_38_pii_redaction_module, docs_specs_39_exhaustive_unit_tests_for_pii_redaction, docs_specs_40_apply_redaction_before_every_llm_and_embedding_call [EXTRACTED 1.00]
- **Content ingestion flow from clinic files to documents table** — docs_specs_18_write_fictional_clinic_content, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_prepare_document, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_ingest_fn, docs_specs_13_schema_documents_chunks_conversations_messages_documents [INFERRED 0.85]
- **Local and test database stack** — docker_compose, docs_specs_16_local_and_test_database_with_docker_testcontainers_start_test_db, docs_specs_12_set_up_drizzle_orm_and_migrations_pgvector_migration, docs_specs_16_local_and_test_database_with_docker_testcontainers_unit_int_split [INFERRED 0.85]
- **Provider interface + real impl + deterministic fake pattern** — docs_specs_21_embedding_provider_abstraction_and_batch_embedding_embedding_provider, docs_specs_21_embedding_provider_abstraction_and_batch_embedding_fake_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_llm_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_mock_provider [INFERRED 0.85]
- **Chat retry idempotency flow** — docs_specs_121_chat_retry_after_meta_stores_the_user_message_twice, concept_client_message_id, concept_chat_request_schema, concept_message_repository, concept_messages_unique_index, concept_chatservice_handle, concept_web_chat_ui [EXTRACTED 1.00]
- **Eval pipeline and retrieval metrics** — concept_eval_harness, apps_api_src_evals_run_eval, apps_api_src_evals_metrics, concept_recall_at_5, concept_mrr, concept_eval_case_schema, evals_datasets_golden_v1, evals_results_latest [EXTRACTED 1.00]
- **Playwright e2e stack** — concept_playwright_harness, apps_api_src_e2e_server, apps_web_playwright_config, apps_web_e2e_smoke_spec, apps_web_e2e_chat_citations_spec, concept_testcontainers_db, concept_mock_llm_provider, concept_fake_embedding_provider [EXTRACTED 1.00]

## Communities (114 total, 25 thin omitted)

### Community 0 - "Eval Dataset Parsing"
Cohesion: 0.07
Nodes (36): CATEGORIES, DatasetError, EvalCase, evalCaseSchema, parseDataset(), parseDatasets(), ok, evalErrorMessage() (+28 more)

### Community 1 - "Docker Compose Postgres"
Cohesion: 0.06
Nodes (42): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, environment (+34 more)

### Community 2 - "Chat Module Wiring"
Cohesion: 0.17
Nodes (20): ChatModule, CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER, ConsentModule, seed(), Seeded, seedHistory() (+12 more)

### Community 3 - "Embedding Provider Interface"
Cohesion: 0.14
Nodes (20): EmbeddingError, EmbeddingProvider, FakeEmbeddingProvider, fnv1a32(), vectorFor(), ingest(), ingestErrorMessage(), IngestStatus (+12 more)

### Community 4 - "Chat Service Integration Tests"
Cohesion: 0.17
Nodes (16): stream(), ANSWER_MAX_TOKENS, stream(), classifierReplying(), expectNoPii(), PII, PII_MESSAGE, InputCategory (+8 more)

### Community 5 - "Health Endpoint"
Cohesion: 0.10
Nodes (14): HealthController, HealthModule, nextConfig, HomePage(), env, envSchema, down, status() (+6 more)

### Community 6 - "Clinic Pricing Content"
Cohesion: 0.09
Nodes (27): Hush Health pricing FAQ, Consultation fees in BDT (1000 first, 500 follow-up, delivery 60/120), 24-hour cancellation refund policy, What the Hush assistant can help with (scope), Assistant limits: no diagnosis, doses, prescriptions, Emergency guidance: call 999, Do not share personal details with assistant, Hush Health services (+19 more)

### Community 7 - "Turbo Pipeline Config"
Cohesion: 0.07
Nodes (29): dependsOn, outputs, cache, dependsOn, persistent, globalDependencies, inputs, $schema (+21 more)

### Community 8 - "Message Repository and Schema"
Cohesion: 0.14
Nodes (18): journal, auditActorType, chunks, Citation, consentPurpose, conversations, deletionRequests, documents (+10 more)

### Community 9 - "PII Redaction Detectors"
Cohesion: 0.09
Nodes (27): CAP_RUN, CONNECTOR_ALT, CONNECTOR_SET, CONNECTORS, detectDob(), detectEmail(), detectName(), Detector (+19 more)

### Community 10 - "Consent Repository"
Cohesion: 0.11
Nodes (8): ConsentRepository, ConsentTx, selectLatest(), ConsentService, grantedAt, setup(), DeletionReason, DeletionReceipt

### Community 11 - "Voyage and Fake Embeddings"
Cohesion: 0.12
Nodes (15): EMBEDDING_DIMENSIONS, EmbeddingInputType, cosine(), norm(), DEFAULT_VOYAGE_MODEL, responseSchema, RetryableFailure, retryAfterMs() (+7 more)

### Community 12 - "CLAUDE.md Project Rules"
Cohesion: 0.17
Nodes (19): answer-v1 prompt, audit_logs table (append-only DB trigger, migration 0003), buildAnswerPrompt, POST /chat SSE endpoint, ChatThrottler per-user and per-IP limits (JSON 429), checkCitations (minimal citation check), CITATION_MARKER regex in @hush/shared, GET/POST/DELETE /consent endpoints (+11 more)

### Community 13 - "Redaction Property Tests"
Cohesion: 0.09
Nodes (23): anyPii, benign, CATS, cuedName, dob, email, FROM_FULL, intlPhone (+15 more)

### Community 14 - "RAG Tables Migration"
Cohesion: 0.11
Nodes (17): "chunks", chunks_document_id_idx, chunks_embedding_hnsw_idx, chunks_tsv_gin_idx, "conversations", "documents", "messages", messages_conversation_id_idx (+9 more)

### Community 15 - "Redaction Module Spec"
Cohesion: 0.09
Nodes (18): Spec #38: PII redaction module, isValidNric checksum (SG NRIC/FIN), Cue-based name detection tiers (strong, honorific, weak), redact() pure function with placeholders and server-side mapping, Spec #39: Exhaustive unit tests for PII redaction, Health-text false-positive corpus, fast-check property tests with fixed seeds, Full-width digit PHONE fix and born-in-1990s fix (+10 more)

### Community 16 - "CI Workflow"
Cohesion: 0.08
Nodes (24): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, jobs, ci (+16 more)

### Community 17 - "Chat Throttling Guard"
Cohesion: 0.18
Nodes (7): JsonThrottlerGuard, schema, ZodValidationPipe, USER_COOKIE, UserId, fastify, @nestjs/common

### Community 18 - "Consent Guard"
Cohesion: 0.18
Nodes (10): CONSENT_REQUIRED, ConsentGuard, run(), ConsentLatest, CONSENT_READER, ConsentReader, ConsentRow, isConsentValid() (+2 more)

### Community 19 - "Consent Gate UI"
Cohesion: 0.17
Nodes (16): ConsentGate(), agree(), ConsentScreen(), ConsentScreenProps, isCurrent(), render(), ChatPage(), metadata (+8 more)

### Community 20 - "API Runtime Dependencies"
Cohesion: 0.09
Nodes (22): dependencies, @anthropic-ai/sdk@1.10.0, drizzle-orm@0.45.4, fastify@5.12.8, @fastify/cookie@^11.1.5, @hush/shared@workspace:*, @nestjs/common@12.5.1, @nestjs/config@12.1.1 (+14 more)

### Community 21 - "My Data Client"
Cohesion: 0.18
Nodes (18): Action, Consent, ERRORS, run(), saveJson(), deleteMyData(), DeletionResult, exportMyData() (+10 more)

### Community 22 - "API Dev Tooling"
Cohesion: 0.13
Nodes (17): devDependencies, drizzle-kit@0.31.11, fast-check@4.11.0, @nestjs/testing@12.5.1, @swc/core@1.16.22, @testcontainers/postgresql@12.2.1, @types/pg@8.23.1, unplugin-swc@2.0.0 (+9 more)

### Community 23 - "Citation Check"
Cohesion: 0.15
Nodes (13): checkCitations(), CitationCheck, noCitations, sources, LlmMessage, ANSWER_PROMPT_VERSION, ANSWER_SYSTEM_PROMPT, AnswerPrompt (+5 more)

### Community 24 - "Input Classifier"
Cohesion: 0.14
Nodes (15): ALLOWED_MIN_CONFIDENCE, Classification, CLASSIFY_MAX_TOKENS, CLASSIFY_PROMPT_VERSION, CLASSIFY_SYSTEM_PROMPT, classifyInput(), outputSchema, shouldAnswer() (+7 more)

### Community 25 - "Web DOM Testing"
Cohesion: 0.11
Nodes (10): @testing-library/react@16.3.3, @testing-library/user-event@14.6.13, gate(), consent, exportBody, json(), receipt, route() (+2 more)

### Community 26 - "E2E Harness and Specs"
Cohesion: 0.20
Nodes (10): classifierReplying('allowed') classifier mock, EmbeddingProvider interface, FakeEmbeddingProvider (bag of words), MockLlmProvider, Playwright e2e harness, startTestDb() Testcontainers pgvector database, VoyageEmbeddingProvider, Spec #55: Playwright setup (+2 more)

### Community 27 - "Chat View UI"
Cohesion: 0.18
Nodes (11): announcement(), ChatView(), ChatViewProps, CitedText(), EmergencyNotice(), RefusalNotice(), Sources(), ChatState (+3 more)

### Community 28 - "Eval Harness Design"
Cohesion: 0.16
Nodes (14): AnthropicLlmProvider (@anthropic-ai/sdk), evalCaseSchema (strict zod eval case schema), pnpm eval eval harness, Eval synthetic user (deleted in finally), Hybrid retrieval (Postgres FTS fused with vector via RRF), LlmProvider interface, PII leakage rate (must stay 0), redact() PII redaction (+6 more)

### Community 29 - "Audit Log Writer"
Cohesion: 0.22
Nodes (13): appendAudit(), AUDIT_ACTION, AUDIT_RESOURCE, AuditAction, AuditEntry, AuditResource, auditSubject(), AuditSubjectId (+5 more)

### Community 30 - "SSE Framing"
Cohesion: 0.17
Nodes (10): sseFrame(), CHAT_MESSAGE_MAX, chatAnswerKindSchema, chatCitationSchema, ChatEvent, chatEventSchema, ChatRequest, chatRequestSchema (+2 more)

### Community 31 - "Web Dev Dependencies"
Cohesion: 0.15
Nodes (17): devDependencies, jsdom@31.0.1, @playwright/test@1.66.0, tailwindcss@4.3.5, @tailwindcss/postcss@4.3.5, @testing-library/dom@10.4.2, @types/react@19.3.0, @types/react-dom@19.3.0 (+9 more)

### Community 32 - "Chat DOM Tests"
Cohesion: 0.14
Nodes (7): ask(), box(), controlled(), enc, frame(), meta, sseResponse()

### Community 33 - "Fixed Response Templates"
Cohesion: 0.24
Nodes (8): EMERGENCY_TEXT, EMERGENCY_VERSION, NO_ANSWER_TEXT, NO_ANSWER_VERSION, css, CRISIS_LINE, EMERGENCY_NUMBER, vitest

### Community 34 - "API Scripts"
Cohesion: 0.12
Nodes (16): scripts, build, db:generate, db:migrate, db:seed, db:studio, dev, e2e:server (+8 more)

### Community 35 - "App Setup and Identity"
Cohesion: 0.26
Nodes (8): configureApp(), createFastifyAdapter(), echoSchema, IdentityGuard, build(), @nestjs/config, @nestjs/platform-fastify, @nestjs/testing

### Community 36 - "Consent Controller"
Cohesion: 0.16
Nodes (4): ConsentController, run(), currentGrantSchema, ConsentRecord

### Community 37 - "Seed Script Guard"
Cohesion: 0.22
Nodes (12): allowedHostSchema, assertSeedAllowed(), GRANTED, LOCAL_HOSTS, refuse(), SEED, seed(), SeedEnv (+4 more)

### Community 38 - "Chat State Reducer"
Cohesion: 0.19
Nodes (13): AssistantMessage, ChatAction, ChatMessage, chatReducer(), fail(), FailCause, inFlight(), initialChatState (+5 more)

### Community 39 - "Web SSE Client"
Cohesion: 0.19
Nodes (11): ChatError, ChatResult, fail(), streamChat(), parseFrame(), readChatEvents(), splitFrames(), collect() (+3 more)

### Community 40 - "App Module Bootstrap"
Cohesion: 0.18
Nodes (7): reflect-metadata@0.2.2, AppModule, Env, refuseProduction(), app, config, reflect-metadata

### Community 41 - "Chat Controller"
Cohesion: 0.15
Nodes (4): ChatController, FakeRaw, run(), ChatService

### Community 42 - "Heading-aware Chunker"
Cohesion: 0.22
Nodes (13): BREAKS, Chunk, chunkDocument(), ChunkOptions, findBreak(), hardCut(), isSpace(), nextStart() (+5 more)

### Community 43 - "Chat Pipeline Guardrails"
Cohesion: 0.22
Nodes (12): chatRequestSchema (zod), ChatService.handle, clientMessageId (client-supplied uuid per send), CRISIS_LINE (Kaan Pete Roi helpline), emergency-v1 fixed response (999 plus crisis line, no LLM), Input classifier (guardrails, classify-v1 LLM call plus deterministic rules), MessageRepository.insertUserMessage, messages unique index (conversation_id, client_message_id) (+4 more)

### Community 44 - "Shared Package Manifest"
Cohesion: 0.14
Nodes (14): dependencies, zod@4.6.7, exports, zod, name, private, scripts, build (+6 more)

### Community 45 - "My Data Schemas"
Cohesion: 0.15
Nodes (13): datetime, deletionReceiptSchema, ExportedConsent, exportedConsentSchema, ExportedConversation, exportedConversationSchema, ExportedMessage, exportedMessageSchema (+5 more)

### Community 46 - "Env and Consent Schemas"
Cohesion: 0.23
Nodes (8): parseEnv(), schema, consentPurposeSchema, consentRecordSchema, GrantConsentRequest, grantConsentRequestSchema, PRIVACY_NOTICE_VERSION, record

### Community 47 - "Chunk and Injection Tests"
Cohesion: 0.20
Nodes (5): DEFAULT_CHUNK_OPTIONS, frontmatterSchema, HASH_VERSION, PreparedDocument, prepareDocument()

### Community 48 - "Bug Issue Form"
Cohesion: 0.14
Nodes (13): description, label, options, render, value, body, attributes, id (+5 more)

### Community 49 - "Root Package and Lint-staged"
Cohesion: 0.14
Nodes (13): lint-staged@^17.6.1, @vitest/coverage-v8@5.1.0, engines, node, lint-staged, *.{js,mjs,cjs,ts,tsx}, *.{json,md,yml,yaml,css}, name (+5 more)

### Community 50 - "Root Dev Dependencies"
Cohesion: 0.14
Nodes (14): devDependencies, husky@^9.1.7, prettier@^3.10.1, tsx@^4.23.15, turbo@^2.11.11, @types/node@^26.6.6, typescript@~6.0.3, vitest@5.1.0 (+6 more)

### Community 51 - "Root Scripts"
Cohesion: 0.14
Nodes (14): scripts, build, dev, eval, format, format:check, ingest, lint (+6 more)

### Community 52 - "Trust Proxy Rate Limiting"
Cohesion: 0.18
Nodes (9): apps/api/.env.example, createFastifyAdapter(env) helper, Fastify trustProxy option, Next.js /api rewrite to the API, per-IP rate-limit bucket (keyed on req.ip), TRUST_PROXY env var (IP/CIDR allow-list), validateEnv (zod env validation), x-forwarded-for header (+1 more)

### Community 53 - "Anthropic Provider Tests"
Cohesion: 0.21
Nodes (7): AnthropicOptions, collect(), delta(), failure(), happyEvents(), make(), sse()

### Community 54 - "Web Runtime Dependencies"
Cohesion: 0.17
Nodes (10): dependencies, next@16.4.6, react@19.3.1, react-dom@19.3.1, zod@4.6.7, zod, metadata, next (+2 more)

### Community 55 - "Early Foundation Specs"
Cohesion: 0.15
Nodes (13): Spec #4: Shared package for types and zod schemas, healthStatusSchema and validationErrorSchema, Schema first, type inferred (zod) convention, Spec #5: TypeScript strict, ESLint and Prettier, eslint-plugin-import-x rules (first, order, no-duplicates, no-default-export in shared), Spec #6: Environment config validation and .env.example, parseEnv names-only zod env parser in @hush/shared, Spec #7: Vitest setup for unit tests (+5 more)

### Community 56 - "Feature Issue Form"
Cohesion: 0.15
Nodes (12): description, label, options, value, body, attributes, id, type (+4 more)

### Community 57 - "API Env Validation"
Cohesion: 0.23
Nodes (6): blankIsUnset(), envSchema, postgresUrl, base, validateEnv(), compile()

### Community 58 - "Claude Settings"
Cohesion: 0.17
Nodes (11): attribution, commit, pr, sessionUrl, disableArtifact, disableBundledSkills, disableClaudeAiConnectors, disableWorkflows (+3 more)

### Community 59 - "Chunking and Ingest Specs"
Cohesion: 0.17
Nodes (10): chunkDocument (pure function), Heading path stack for citations, Spec #20: Heading-aware chunking, Spec #21: Embedding provider abstraction, HASH_VERSION content-hash pin, ingest(db, repoRoot, embedder), HUSH-CANARY-GRAPEFRUIT marker, Prompt-injection fixture document (+2 more)

### Community 60 - "Base TS Compiler Options"
Cohesion: 0.17
Nodes (12): compilerOptions, declaration, isolatedModules, module, moduleResolution, noUncheckedIndexedAccess, skipLibCheck, sourceMap (+4 more)

### Community 61 - "Answer Prompt Design"
Cohesion: 0.20
Nodes (9): answer-v1 system prompt file, buildAnswerPrompt, Prompt file sha256 pin test, ChatService pipeline, MessageRepository, checkCitations, CITATION_MARKER shared regex, Sources panel (+1 more)

### Community 62 - "Web Scaffold Decisions"
Cohesion: 0.18
Nodes (10): @hush/shared consumed via built dist, Spec #2: Scaffold Next.js web app, Tailwind 4 CSS-first setup, Client SSE parser (readChatEvents), Global :focus-visible outline, zod env validation (validateEnv), Next rewrite proxy /api/:path*, Spec #3: Scaffold NestJS API (+2 more)

### Community 64 - "Chat Throttlers"
Cohesion: 0.27
Nodes (6): chatThrottlers(), requestOf(), fastify, FastifyRequest, USER_COOKIE_OPTIONS, userIdSchema

### Community 65 - "Injection Fixture and Golden Set"
Cohesion: 0.24
Nodes (7): ingest() / pnpm ingest, HUSH-CANARY-GRAPEFRUIT canary string, db:seed production guard, Prompt-injection fixture: weight loss medication questions, Canary marker HUSH-CANARY-GRAPEFRUIT, Spec #64: golden set v1 (about 100 cases), evals/datasets/golden-v1.jsonl (100-case golden set)

### Community 66 - "Repo Tooling Specs"
Cohesion: 0.27
Nodes (9): Spec 10: Pre-commit hooks, PR and issue templates, husky pre-commit hook, Feature and bug issue forms with no-PII warning, lint-staged ESLint and Prettier, PR template with privacy and eval checklist, Spec 1: Monorepo foundation (pnpm + Turborepo), Node 26 and pnpm 12 pins, Turborepo task graph (+1 more)

### Community 67 - "Chat Event Contract"
Cohesion: 0.22
Nodes (9): chatEventSchema (meta/token/done/error), rateLimitErrorSchema, ChatThrottlerGuard (ip + user), chatReducer UI state machine, chatAnswerKindSchema (answer/no_answer/refusal/emergency), EmergencyNotice (role=alert, tel:999), EMERGENCY_NUMBER 999 (Bangladesh), RefusalNotice (+1 more)

### Community 68 - "ESLint Config"
Cohesion: 0.20
Nodes (8): @eslint/js@^10.0.1, eslint-plugin-import-x@4.18.1, @next/eslint-plugin-next@16.4.6, typescript-eslint@^8.73.0, @eslint/js, eslint-plugin-import-x, @next/eslint-plugin-next, typescript-eslint

### Community 69 - "Shared Error Schemas"
Cohesion: 0.29
Nodes (8): consentRequiredErrorSchema, RateLimitError, rateLimitErrorSchema, body, ValidationError, validationErrorSchema, ValidationIssue, validationIssueSchema

### Community 70 - "NRIC Validation"
Cohesion: 0.28
Nodes (7): isValidNric(), OFFSETS, replaceNric(), TABLES, WEIGHTS, detectNric(), nric

### Community 71 - "Web Scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, start, test, test:coverage, test:e2e (+1 more)

### Community 72 - "Web TS Compiler Options"
Cohesion: 0.22
Nodes (9): compilerOptions, declaration, jsx, lib, module, moduleResolution, noEmit, plugins (+1 more)

### Community 73 - "Chat UI and Consent Specs"
Cohesion: 0.22
Nodes (8): Spec #32: Chat interface with streaming, Spec #33: Citations and source panel, Shared consent contract (PRIVACY_NOTICE_VERSION, schemas), ConsentGate (fail closed), /privacy notice page with hash-pinned version, Shared my-data contract (export, deletion receipt), /my-data page with two-step confirm, 44px tap targets and 320px reflow

### Community 74 - "Consent and Deletion Specs"
Cohesion: 0.25
Nodes (8): Spec #41: Consent records with notice versioning and API enforcement, GET and POST /consent endpoints, ConsentGuard (401 no identity, 403 consent_required), Signed hush_uid identity cookie and IdentityGuard, isConsentValid (latest grant, not withdrawn, current notice version), Spec #42: Consent withdrawal triggers data deletion, DELETE /consent endpoint (202 deletion receipt), deleteUserData transactional deletion step

### Community 75 - "Shared TS Config"
Cohesion: 0.22
Nodes (7): exclude, extends, compilerOptions, outDir, rootDir, extends, include

### Community 76 - "pnpm Workspace"
Cohesion: 0.22
Nodes (8): allowBuilds, cpu-features, esbuild, protobufjs, ssh2, @swc/core, engineStrict, packages

### Community 77 - "Clinic Docs and Prompts"
Cohesion: 0.25
Nodes (8): classify-v1 prompt, emergency-v1 fixed response, How Hush Health consultations work, Hush Health prescription delivery, About Hush Health, README, Neon Postgres with pgvector, Drizzle migrations, pnpm ingest content loader

### Community 78 - "My Data Page"
Cohesion: 0.39
Nodes (5): MyData(), ask(), section(), metadata, MyDataPage()

### Community 79 - "Lint Guard Test"
Cohesion: 0.25
Nodes (6): eslint@^10.15.0, eslint, files, importRules, root, eslint

### Community 81 - "Chat Page and UUIDs"
Cohesion: 0.43
Nodes (5): Chat(), nextId(), onRetry(), onSubmit(), newUuid()

### Community 82 - "Web Citation Parsing"
Cohesion: 0.33
Nodes (4): CitationPart, S1, S3, ChatCitation

### Community 83 - "Privacy Notice Page"
Cohesion: 0.57
Nodes (4): NoticeBody(), metadata, PrivacyPage(), NOTICE_HASHES

### Community 84 - "Chat Client Tests"
Cohesion: 0.33
Nodes (5): meta, req, respond(), stubFetch(), token

### Community 85 - "Provider Abstractions"
Cohesion: 0.29
Nodes (6): EmbeddingProvider interface, FakeEmbeddingProvider (feature hashing), VoyageEmbeddingProvider, AnthropicLlmProvider, LlmProvider interface (stream), MockLlmProvider

### Community 87 - "API TS Config"
Cohesion: 0.33
Nodes (4): exclude, extends, extends, include

### Community 91 - "Decorator Compiler Options"
Cohesion: 0.40
Nodes (5): compilerOptions, emitDecoratorMetadata, experimentalDecorators, outDir, rootDir

### Community 92 - "E2E TS Config"
Cohesion: 0.40
Nodes (4): compilerOptions, outDir, exclude, extends

### Community 93 - "Retrieval Design"
Cohesion: 0.50
Nodes (5): Cosine min-score threshold in SQL, retrieve(db, embedder, query, options), plainto_tsquery OR-ed FTS query, fuseRrf (reciprocal rank fusion), Retrieval mode flag vector|hybrid

### Community 94 - "Agent Workflow Skills"
Cohesion: 0.50
Nodes (4): learn-issue skill (hands-on teaching mode), ship-issue skill (PM pipeline with subagents), ship-issue pipeline (recon, spec/plan, build, review, verify, PR, notify), Pull request template

## Knowledge Gaps
- **78 isolated node(s):** `RFC-5322`, `Spec #22: Idempotent re-ingestion`, `Spec #25: Vector retrieval`, `Spec #28: Chat API endpoint with SSE`, `Spec #31: Rate limiting on chat` (+73 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 611 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Fixed Response Templates` to `Eval Dataset Parsing`, `Chat Module Wiring`, `Embedding Provider Interface`, `Chat Service Integration Tests`, `Health Endpoint`, `Message Repository and Schema`, `Consent Repository`, `Voyage and Fake Embeddings`, `Redaction Property Tests`, `Chat Throttling Guard`, `Consent Guard`, `Consent Gate UI`, `My Data Client`, `API Dev Tooling`, `Citation Check`, `Input Classifier`, `Web DOM Testing`, `Chat View UI`, `Audit Log Writer`, `SSE Framing`, `Chat DOM Tests`, `App Setup and Identity`, `Seed Script Guard`, `Chat State Reducer`, `Web SSE Client`, `App Module Bootstrap`, `Chat Controller`, `My Data Schemas`, `Env and Consent Schemas`, `Chunk and Injection Tests`, `Root Package and Lint-staged`, `Root Dev Dependencies`, `Anthropic Provider Tests`, `API Env Validation`, `Chat Throttlers`, `Shared Error Schemas`, `NRIC Validation`, `My Data Page`, `Lint Guard Test`, `Chat Page and UUIDs`, `Web Citation Parsing`, `Privacy Notice Page`, `Chat Client Tests`, `Redaction Mixed Tests`, `Redaction False Positives`?**
  _High betweenness centrality (0.242) - this node is a cross-community bridge._
- **What connects `RFC-5322`, `Spec #22: Idempotent re-ingestion`, `Spec #25: Vector retrieval` to the rest of the system?**
  _78 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Eval Dataset Parsing` be split into smaller, more focused modules?**
  _Cohesion score 0.06545879602571596 - nodes in this community are weakly interconnected._
- **Why does `Hush Health pricing FAQ` connect `Clinic Pricing Content` to `Injection Fixture and Golden Set`, `E2E Harness and Specs`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `Docker Compose Postgres` be split into smaller, more focused modules?**
  _Cohesion score 0.057004830917874394 - nodes in this community are weakly interconnected._
- **Should `Embedding Provider Interface` be split into smaller, more focused modules?**
  _Cohesion score 0.13513513513513514 - nodes in this community are weakly interconnected._
- **Should `Health Endpoint` be split into smaller, more focused modules?**
  _Cohesion score 0.0989247311827957 - nodes in this community are weakly interconnected._