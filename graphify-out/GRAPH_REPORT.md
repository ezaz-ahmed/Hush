# Graph Report - Hush  (2026-12-12)

## Corpus Check
- 269 files · ~158,918 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 6, .example 2)

## Summary
- 1475 nodes · 3044 edges · 117 communities (88 shown, 29 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 77 edges (avg confidence: 0.83)
- Token cost: 47,470 input · 0 output

## Community Hubs (Navigation)
- Chat Controller (Fastify)
- Anthropic LLM Streaming
- Consent Guard
- Message Repository & Schema
- Consent Controller & Identity
- App Setup & Env
- Consent Controller
- User Data Deletion
- SSE Framing & Throttler Guard
- Audit Log
- Redaction Property Tests
- Input Classifier
- PII Redaction Rules
- Retrieval
- Web Chat UI
- Consent Gate UI
- Chat Integration Tests
- ChatService & Citations
- Shared Consent & My Data Schemas
- My Data Client
- Seed & DB Tests
- Chunker Internals
- Anthropic Provider Tests
- User ID Decorator
- Web Chat Client
- Health Check & Home Page
- Shared Error Schemas
- Chat Request Flow
- Redaction Unit Tests
- Embedding Providers
- Ingestion Runner
- Identity Guard Tests
- Echo Test Controller
- Fake Raw Reply
- Fixed Responses
- Chunker & Ingest Tests
- Web Dependencies
- Web SSE Parser
- NRIC Validation
- My Data DOM Tests
- Zod Pipe & Env Parsing
- My Data Page
- Lint Guard Test
- Privacy Notice Page
- Chat Page
- Chat Throttlers
- Consent Client
- Consent Throttler
- Root Turbo Config
- SQL Schema Migrations
- CI Workflow
- Web Dev Dependencies
- TS Configs
- API Dev Dependencies
- API Dependencies
- Shared Package Manifest
- API Scripts
- Bug Issue Form
- Root Package & Engines
- Root Dev Dependencies
- Docker Postgres Env
- Feature Issue Form
- Claude Settings
- Root Scripts
- ESLint Config
- Local & Test DB Stack
- Shared Chat Schemas
- Workspace Build Policy
- Web Scripts
- Drizzle Kit Config
- Anthropic SDK
- Nest Core
- Evals Rules
- Testing Rules
- Ingest & Retrieval Spec Links
- Chat & Rate Limit Spec Links
- Retry Dedupe Spec
- Answer Prompt v1
- No-Answer Prompt
- Next.js Agent Rules
- LLM Provider Spec
- Hybrid Search Spec
- Citation Validation Spec
- Consent Screen Spec
- Refusal UI Spec
- My Data Spec
- Accessibility Spec
- Redaction Specs
- Clinic FAQ Content
- Schema Design Specs
- Shared Package & Tooling Specs
- Content Sourcing & Licences
- Chunking & Ingest Specs
- Prompt & Chat Pipeline Specs
- Consent & Deletion Specs
- Built Modules (CLAUDE.md)
- Scaffold & Web UX Specs
- Monorepo & Hooks Specs
- Chat Events & Rate Limit Specs
- Stack & Product (CLAUDE.md)
- Neon & Drizzle Specs
- Web Consent & Data Specs
- Clinic Content & Prompts
- Retry Dedupe & Agent Skills
- Agent Workflow & Knowledge Graph
- Chat, Identity & Data Layer (CLAUDE.md)
- Providers & Conventions (CLAUDE.md)
- Provider Abstraction Specs
- Guardrails & Grounding Rules
- Seed & Test DB Specs
- Ingestion Spec
- AI Workflow Log Decisions
- Assistant Scope & Injection Fixture
- Retrieval Specs
- Refusal Prompts

## God Nodes (most connected - your core abstractions)
1. `vitest` - 85 edges
2. `AI workflow log` - 36 edges
3. `@nestjs/common` - 35 edges
4. `drizzle-orm` - 28 edges
5. `Db` - 24 edges
6. `DB` - 21 edges
7. `PRIVACY_NOTICE_VERSION` - 21 edges
8. `@nestjs/config` - 19 edges
9. `MockLlmProvider` - 17 edges
10. `TestDb` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Own content (LicenseRef-Hush-Original)` --conceptually_related_to--> `What the Hush assistant can help with (scope)`  [INFERRED]
  docs/content-sources.md → content/clinic/scope.md
- `Content sources` --references--> `Hush Health services`  [INFERRED]
  docs/content-sources.md → content/clinic/services.md
- `validateEnv()` --calls--> `parseEnv()`  [EXTRACTED]
  apps/api/src/config/env.ts → packages/shared/src/env.ts
- `Prompt-injection fixture: weight loss medication questions` --conceptually_related_to--> `Assistant limits: no diagnosis, doses, prescriptions`  [INFERRED]
  content/fixtures/prompt-injection-weight-medication.md → content/clinic/scope.md
- `Accessibility checklist (#37)` --conceptually_related_to--> `Emergency guidance: call 999`  [INFERRED]
  docs/a11y-checklist.md → content/clinic/scope.md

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
- **Non-negotiable safety and privacy rules** — claude_rule_redact, claude_rule_no_pii_logs, claude_rule_consent, claude_rule_audit, claude_rule_guardrails, claude_rule_grounded, claude_rule_retrieved_data, claude_rule_no_secrets [EXTRACTED 1.00]
- **PII redaction build, test and wiring specs** — docs_specs_38_pii_redaction_module, docs_specs_39_exhaustive_unit_tests_for_pii_redaction, docs_specs_40_apply_redaction_before_every_llm_and_embedding_call [EXTRACTED 1.00]
- **Chat request pipeline** — claude_identity, claude_throttler, claude_consent_module, claude_chat_module, claude_redaction, claude_classifier, claude_retrieve, claude_answer_prompt [INFERRED 0.85]
- **Fixed non-LLM responses** — claude_emergency_response, claude_refusals, claude_no_answer [INFERRED 0.85]
- **Content ingestion flow from clinic files to documents table** — docs_specs_18_write_fictional_clinic_content, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_prepare_document, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_ingest_fn, docs_specs_13_schema_documents_chunks_conversations_messages_documents [INFERRED 0.85]
- **Local and test database stack** — docker_compose, docs_specs_16_local_and_test_database_with_docker_testcontainers_start_test_db, docs_specs_12_set_up_drizzle_orm_and_migrations_pgvector_migration, docs_specs_16_local_and_test_database_with_docker_testcontainers_unit_int_split [INFERRED 0.85]
- **Provider interface + real impl + deterministic fake pattern** — docs_specs_21_embedding_provider_abstraction_and_batch_embedding_embedding_provider, docs_specs_21_embedding_provider_abstraction_and_batch_embedding_fake_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_llm_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_mock_provider [INFERRED 0.85]

## Communities (117 total, 29 thin omitted)

### Community 36 - "Chat Controller (Fastify)"
Cohesion: 0.20
Nodes (6): ChatController, ChatService, ChatAnswerKind, ChatEvent, run(), shouldAnswer()

### Community 4 - "Anthropic LLM Streaming"
Cohesion: 0.18
Nodes (14): AnthropicLlmProvider, MockLlmProvider, LlmProvider, LlmError, LlmRequest, Responder, PiiCategory, stream() (+6 more)

### Community 16 - "Consent Guard"
Cohesion: 0.19
Nodes (9): ConsentGuard, ConsentLatest, ConsentReader, ConsentRow, ConsentPurpose, run(), isConsentValid(), CONSENT_REQUIRED (+1 more)

### Community 1 - "Message Repository & Schema"
Cohesion: 0.10
Nodes (27): MessageRepository, TestDb, Db, Citation, AnyTable, Selected, Seeded, col() (+19 more)

### Community 14 - "Consent Controller & Identity"
Cohesion: 0.16
Nodes (11): ConsentRepository, FastifyRequest, IdentityGuard, ConsentRecord, DeletionReceipt, currentGrantSchema, fastify, USER_COOKIE (+3 more)

### Community 3 - "App Setup & Env"
Cohesion: 0.15
Nodes (21): DatabaseModule, AppModule, Env, ConsentModule, configureApp(), blankIsUnset(), validateEnv(), compile() (+13 more)

### Community 28 - "User Data Deletion"
Cohesion: 0.14
Nodes (5): ConsentService, ConsentTx, DeletionReason, setup(), grantedAt

### Community 26 - "SSE Framing & Throttler Guard"
Cohesion: 0.19
Nodes (3): ZodValidationPipe, JsonThrottlerGuard, sseFrame()

### Community 31 - "Audit Log"
Cohesion: 0.22
Nodes (12): AuditEntry, AuditAction, AuditResource, AuditSubjectId, AuditTx, DeletionTx, appendAudit(), auditSubject() (+4 more)

### Community 8 - "Redaction Property Tests"
Cohesion: 0.09
Nodes (23): Pii, nameOf(), toFullWidth(), anyPii, benign, CATS, cuedName, dob (+15 more)

### Community 32 - "Input Classifier"
Cohesion: 0.15
Nodes (12): Classification, InputCategory, RuleCategory, classifyInput(), matchRules(), ALLOWED_MIN_CONFIDENCE, CLASSIFY_MAX_TOKENS, CLASSIFY_PROMPT_VERSION (+4 more)

### Community 6 - "PII Redaction Rules"
Cohesion: 0.09
Nodes (27): State, Detector, Redaction, detectDob(), detectEmail(), detectName(), detectPhone(), foldWidth() (+19 more)

### Community 22 - "Retrieval"
Cohesion: 0.20
Nodes (12): RetrieveOptions, EmbeddingProvider, RetrievalMode, retrieve(), fuseRrf(), DEFAULT_MIN_SCORE, DEFAULT_MODE, DEFAULT_TOP_K (+4 more)

### Community 0 - "Web Chat UI"
Cohesion: 0.05
Nodes (40): ChatViewProps, AssistantMessage, ChatAction, ChatMessage, ChatState, FailCause, CitationPart, ChatCitation (+32 more)

### Community 20 - "Consent Gate UI"
Cohesion: 0.16
Nodes (11): ConsentScreenProps, ConsentResult, ConsentGate(), agree(), ConsentScreen(), gate(), isCurrent(), render() (+3 more)

### Community 13 - "Chat Integration Tests"
Cohesion: 0.22
Nodes (12): ChatModule, Seeded, FakeEmbeddingProvider, seed(), seedHistory(), fnv1a32(), vectorFor(), CLASSIFIER_LLM_PROVIDER (+4 more)

### Community 15 - "ChatService & Citations"
Cohesion: 0.16
Nodes (15): CitationCheck, LlmMessage, AnswerPrompt, AnswerSource, RetrievedChunk, checkCitations(), buildAnswerPrompt(), escapeText() (+7 more)

### Community 18 - "Shared Consent & My Data Schemas"
Cohesion: 0.12
Nodes (18): GrantConsentRequest, ExportedConsent, ExportedConversation, ExportedMessage, consentPurposeSchema, consentRecordSchema, grantConsentRequestSchema, record (+10 more)

### Community 21 - "My Data Client"
Cohesion: 0.18
Nodes (18): Action, Consent, DeletionResult, ExportResult, MyDataExport, run(), saveJson(), deleteMyData() (+10 more)

### Community 29 - "Seed & DB Tests"
Cohesion: 0.21
Nodes (13): SeedEnv, assertSeedAllowed(), refuse(), seed(), seedErrorMessage(), seedQueries(), allowedHostSchema, GRANTED (+5 more)

### Community 33 - "Chunker Internals"
Cohesion: 0.22
Nodes (13): Chunk, ChunkOptions, Section, chunkDocument(), findBreak(), hardCut(), isSpace(), nextStart() (+5 more)

### Community 42 - "Anthropic Provider Tests"
Cohesion: 0.21
Nodes (7): AnthropicOptions, collect(), delta(), failure(), happyEvents(), make(), sse()

### Community 47 - "User ID Decorator"
Cohesion: 0.20
Nodes (4): GuardedController, WhoAmIController, selectLatest(), UserId

### Community 48 - "Web Chat Client"
Cohesion: 0.21
Nodes (9): ChatError, ChatResult, fail(), streamChat(), respond(), stubFetch(), meta, req (+1 more)

### Community 5 - "Health Check & Home Page"
Cohesion: 0.10
Nodes (14): HealthController, HealthModule, HealthStatus, HomePage(), status(), loadStatus(), rewrites(), health() (+6 more)

### Community 58 - "Shared Error Schemas"
Cohesion: 0.25
Nodes (9): ConsentRequiredError, RateLimitError, ValidationError, ValidationIssue, consentRequiredErrorSchema, rateLimitErrorSchema, body, validationErrorSchema (+1 more)

### Community 60 - "Redaction Unit Tests"
Cohesion: 0.20
Nodes (5): PiiMapping, MixedCase, redact(), LEFT_INTACT, MIXED

### Community 7 - "Embedding Providers"
Cohesion: 0.13
Nodes (16): EmbeddingError, EmbeddingInputType, RetryableFailure, FetchFn, VoyageEmbeddingProvider, VoyageOptions, cosine(), norm() (+8 more)

### Community 74 - "Ingestion Runner"
Cohesion: 0.39
Nodes (4): IngestStatus, PreparedDocument, ingest(), ingestErrorMessage()

### Community 23 - "Fixed Responses"
Cohesion: 0.19
Nodes (8): EMERGENCY_TEXT, EMERGENCY_VERSION, NO_ANSWER_TEXT, NO_ANSWER_VERSION, REFUSALS, css, CRISIS_LINE, EMERGENCY_NUMBER

### Community 27 - "Chunker & Ingest Tests"
Cohesion: 0.19
Nodes (6): prepareDocument(), base, DEFAULT_CHUNK_OPTIONS, frontmatterSchema, HASH_VERSION, vitest

### Community 43 - "Web Dependencies"
Cohesion: 0.17
Nodes (10): dependencies, @hush/shared@workspace:*, next@16.4.6, react@19.3.1, zod@4.6.7, metadata, @hush/shared, zod (+2 more)

### Community 55 - "Web SSE Parser"
Cohesion: 0.27
Nodes (7): parseFrame(), readChatEvents(), splitFrames(), collect(), enc, meta, token

### Community 64 - "NRIC Validation"
Cohesion: 0.28
Nodes (7): isValidNric(), replaceNric(), detectNric(), OFFSETS, TABLES, WEIGHTS, nric

### Community 65 - "My Data DOM Tests"
Cohesion: 0.25
Nodes (5): json(), route(), consent, exportBody, receipt

### Community 73 - "Zod Pipe & Env Parsing"
Cohesion: 0.32
Nodes (3): parseEnv(), schema, schema

### Community 76 - "My Data Page"
Cohesion: 0.39
Nodes (5): MyData(), ask(), section(), MyDataPage(), metadata

### Community 77 - "Lint Guard Test"
Cohesion: 0.25
Nodes (6): eslint@^10.15.0, eslint, files, importRules, root, eslint

### Community 79 - "Privacy Notice Page"
Cohesion: 0.57
Nodes (4): NoticeBody(), PrivacyPage(), metadata, NOTICE_HASHES

### Community 85 - "Chat Page"
Cohesion: 0.40
Nodes (4): ChatPage(), react-dom@19.3.1, metadata, react-dom

### Community 91 - "Consent Client"
Cohesion: 0.70
Nodes (4): failures(), respond(), stubFetch(), record

### Community 94 - "Consent Throttler"
Cohesion: 0.50
Nodes (3): consentThrottlers(), @nestjs/throttler@6.8.0, @nestjs/throttler

### Community 10 - "Root Turbo Config"
Cohesion: 0.08
Nodes (25): dependsOn, outputs, cache, dependsOn, persistent, globalDependencies, inputs, $schema (+17 more)

### Community 11 - "SQL Schema Migrations"
Cohesion: 0.11
Nodes (17): "chunks", chunks_document_id_idx, chunks_embedding_hnsw_idx, chunks_tsv_gin_idx, "conversations", "documents", "messages", messages_conversation_id_idx (+9 more)

### Community 17 - "CI Workflow"
Cohesion: 0.09
Nodes (21): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, jobs, ci (+13 more)

### Community 19 - "Web Dev Dependencies"
Cohesion: 0.13
Nodes (20): devDependencies, jsdom@31.0.1, tailwindcss@4.3.5, @tailwindcss/postcss@4.3.5, @testing-library/dom@10.4.2, @testing-library/react@16.3.3, @testing-library/user-event@14.6.13, @types/react@19.3.0 (+12 more)

### Community 2 - "TS Configs"
Cohesion: 0.04
Nodes (39): exclude, extends, compilerOptions, emitDecoratorMetadata, experimentalDecorators, outDir, rootDir, extends (+31 more)

### Community 24 - "API Dev Dependencies"
Cohesion: 0.15
Nodes (15): devDependencies, fast-check@4.11.0, @nestjs/testing@12.5.1, @swc/core@1.16.22, @testcontainers/postgresql@12.2.1, @types/pg@8.23.1, unplugin-swc@2.0.0, name (+7 more)

### Community 25 - "API Dependencies"
Cohesion: 0.12
Nodes (17): dependencies, drizzle-orm@0.45.4, fastify@5.12.8, @fastify/cookie@^11.1.5, @hush/shared@workspace:*, @nestjs/common@12.5.1, @nestjs/config@12.1.1, @nestjs/platform-fastify@12.5.1 (+9 more)

### Community 34 - "Shared Package Manifest"
Cohesion: 0.14
Nodes (14): dependencies, zod@4.6.7, exports, name, private, scripts, build, dev (+6 more)

### Community 35 - "API Scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:generate, db:migrate, db:seed, db:studio, dev, ingest (+6 more)

### Community 38 - "Bug Issue Form"
Cohesion: 0.14
Nodes (13): description, label, options, render, value, body, attributes, id (+5 more)

### Community 39 - "Root Package & Engines"
Cohesion: 0.14
Nodes (13): prettier@^3.10.1, @vitest/coverage-v8@5.1.0, engines, node, lint-staged, *.{js,mjs,cjs,ts,tsx}, *.{json,md,yml,yaml,css}, name (+5 more)

### Community 40 - "Root Dev Dependencies"
Cohesion: 0.14
Nodes (14): devDependencies, husky@^9.1.7, lint-staged@^17.6.1, tsx@^4.23.15, turbo@^2.11.11, @types/node@^26.6.6, typescript@~6.0.3, vitest@5.1.0 (+6 more)

### Community 44 - "Docker Postgres Env"
Cohesion: 0.15
Nodes (13): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, environment (+5 more)

### Community 46 - "Feature Issue Form"
Cohesion: 0.15
Nodes (12): description, label, options, value, body, attributes, id, type (+4 more)

### Community 49 - "Claude Settings"
Cohesion: 0.17
Nodes (11): attribution, commit, pr, sessionUrl, disableArtifact, disableBundledSkills, disableClaudeAiConnectors, disableWorkflows (+3 more)

### Community 54 - "Root Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, format, format:check, ingest, lint, prepare (+4 more)

### Community 63 - "ESLint Config"
Cohesion: 0.20
Nodes (8): @eslint/js@^10.0.1, eslint-plugin-import-x@4.18.1, @next/eslint-plugin-next@16.4.6, typescript-eslint@^8.73.0, @eslint/js, eslint-plugin-import-x, @next/eslint-plugin-next, typescript-eslint

### Community 67 - "Local & Test DB Stack"
Cohesion: 0.25
Nodes (7): services, volumes, pgdata, CI test:int step, docker-compose local Postgres, Vitest unit and int projects, test:int, Spec 16: Local and test database (Docker + Testcontainers)

### Community 70 - "Shared Chat Schemas"
Cohesion: 0.36
Nodes (7): CHAT_MESSAGE_MAX, chatAnswerKindSchema, chatCitationSchema, chatEventSchema, chatRequestSchema, CITATION_MARKER, citation

### Community 71 - "Workspace Build Policy"
Cohesion: 0.22
Nodes (8): allowBuilds, cpu-features, esbuild, protobufjs, ssh2, @swc/core, engineStrict, packages

### Community 75 - "Web Scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, lint, start, test, test:coverage, typecheck

### Community 12 - "Redaction Specs"
Cohesion: 0.09
Nodes (18): isValidNric checksum (SG NRIC/FIN), Cue-based name detection tiers (strong, honorific, weak), redact() pure function with placeholders and server-side mapping, Health-text false-positive corpus, fast-check property tests with fixed seeds, Full-width digit PHONE fix and born-in-1990s fix, Provider-mock integration tests proving no raw PII leaves, classifyInput (rules first, then one LLM call, classify-v1 prompt) (+10 more)

### Community 30 - "Clinic FAQ Content"
Cohesion: 0.13
Nodes (15): Consultation fees in BDT (1000 first, 500 follow-up, delivery 60/120), 24-hour cancellation refund policy, Assistant limits: no diagnosis, doses, prescriptions, Emergency guidance: call 999, Do not share personal details with assistant, Referral to local doctor when care cannot be online, Three services: hair loss, weight management, sexual health, Screen reader live region checks (+7 more)

### Community 37 - "Schema Design Specs"
Cohesion: 0.23
Nodes (10): chunks table with HNSW and GIN indexes, conversations table, documents table, messages table with prompt_version check, audit_logs table without FKs or free-form column, consents table, deletion_requests table (user_id SET NULL), users table with audit_subject_id (+2 more)

### Community 45 - "Shared Package & Tooling Specs"
Cohesion: 0.15
Nodes (13): healthStatusSchema and validationErrorSchema, Schema first, type inferred (zod) convention, eslint-plugin-import-x rules (first, order, no-duplicates, no-default-export in shared), parseEnv names-only zod env parser in @hush/shared, v8 coverage via @vitest/coverage-v8 and test:coverage turbo task, docs/ai-workflow-log.md decision log, ci workflow job (format, lint, typecheck, test, build) and required check, Spec #4: Shared package for types and zod schemas (+5 more)

### Community 50 - "Content Sourcing & Licences"
Cohesion: 0.21
Nodes (7): MedlinePlus (public domain NLM source), Hostile test fixture policy (skipped in production), Licence ids LicenseRef-PublicDomain-USGov / Hush-Original, Frontmatter title and license contract, Content sources, Spec 17: Content sources and licences, Spec 18: Fictional clinic content

### Community 51 - "Chunking & Ingest Specs"
Cohesion: 0.17
Nodes (10): chunkDocument (pure function), ingest(db, repoRoot, embedder), Heading path stack for citations, HASH_VERSION content-hash pin, HUSH-CANARY-GRAPEFRUIT marker, Prompt-injection fixture document, Spec #20: Heading-aware chunking, Spec #21: Embedding provider abstraction (+2 more)

### Community 52 - "Prompt & Chat Pipeline Specs"
Cohesion: 0.18
Nodes (10): buildAnswerPrompt, ChatService pipeline, MessageRepository, checkCitations, CITATION_MARKER shared regex, splitCitations (web), answer-v1 system prompt file, Prompt file sha256 pin test (+2 more)

### Community 53 - "Consent & Deletion Specs"
Cohesion: 0.18
Nodes (11): GET and POST /consent endpoints, ConsentGuard (401 no identity, 403 consent_required), Signed hush_uid identity cookie and IdentityGuard, isConsentValid (latest grant, not withdrawn, current notice version), appendAudit insert-only audit writer, DELETE /consent endpoint (202 deletion receipt), deleteUserData transactional deletion step, Statement-level DB trigger blocking UPDATE, DELETE, TRUNCATE on audit_logs (+3 more)

### Community 56 - "Built Modules (CLAUDE.md)"
Cohesion: 0.20
Nodes (5): answer-v1 prompt and buildAnswerPrompt, appendAudit append-only audit log, Consent module and ConsentGuard, deleteUserData (synchronous deletion), PII redaction module redact()

### Community 57 - "Scaffold & Web UX Specs"
Cohesion: 0.18
Nodes (10): Client SSE parser (readChatEvents), zod env validation (validateEnv), ZodValidationPipe (per-route), @hush/shared consumed via built dist, Tailwind 4 CSS-first setup, Global :focus-visible outline, Next rewrite proxy /api/:path*, Vitest with SWC for decorator metadata (+2 more)

### Community 61 - "Monorepo & Hooks Specs"
Cohesion: 0.27
Nodes (9): husky pre-commit hook, Feature and bug issue forms with no-PII warning, lint-staged ESLint and Prettier, PR template with privacy and eval checklist, Node 26 and pnpm 12 pins, Turborepo task graph, pnpm workspaces: web, api, shared, Spec 10: Pre-commit hooks, PR and issue templates (+1 more)

### Community 62 - "Chat Events & Rate Limit Specs"
Cohesion: 0.22
Nodes (9): chatEventSchema (meta/token/done/error), rateLimitErrorSchema, ChatThrottlerGuard (ip + user), chatReducer UI state machine, chatAnswerKindSchema (answer/no_answer/refusal/emergency), EmergencyNotice (role=alert, tel:999), RefusalNotice, EMERGENCY_NUMBER 999 (Bangladesh) (+1 more)

### Community 66 - "Stack & Product (CLAUDE.md)"
Cohesion: 0.28
Nodes (6): apps/api (@hush/api, NestJS Fastify), apps/web (@hush/web, Next.js), packages/shared (@hush/shared), Hush (privacy-first RAG patient FAQ assistant), pnpm + Turborepo monorepo, Next 16 docs requirement (apps/web/AGENTS.md)

### Community 68 - "Neon & Drizzle Specs"
Cohesion: 0.28
Nodes (7): DATABASE_URL pooled and unpooled env vars, Neon main and dev branches, DatabaseModule with DB token, Drizzle ORM with pg driver, drizzle.config.ts using unpooled URL, Spec 11: Neon project and pgvector, Spec 12: Drizzle ORM and migrations

### Community 69 - "Web Consent & Data Specs"
Cohesion: 0.22
Nodes (8): Shared consent contract (PRIVACY_NOTICE_VERSION, schemas), ConsentGate (fail closed), Shared my-data contract (export, deletion receipt), /privacy notice page with hash-pinned version, /my-data page with two-step confirm, 44px tap targets and 320px reflow, Spec #32: Chat interface with streaming, Spec #33: Citations and source panel

### Community 72 - "Clinic Content & Prompts"
Cohesion: 0.25
Nodes (8): Neon Postgres with pgvector, Drizzle migrations, pnpm ingest content loader, classify-v1 prompt, emergency-v1 fixed response, How Hush Health consultations work, Hush Health prescription delivery, About Hush Health, README

### Community 78 - "Retry Dedupe & Agent Skills"
Cohesion: 0.29
Nodes (7): newUuid() web helper, ship-issue pipeline (recon, spec/plan, build, review, verify, PR, notify), clientMessageId idempotency (unique index, ON CONFLICT upsert), learn-issue skill (hands-on teaching mode), ship-issue skill (PM pipeline with subagents), Pull request template, SPEC: chat retry stores user message twice (#121)

### Community 80 - "Agent Workflow & Knowledge Graph"
Cohesion: 0.33
Nodes (6): Knowledge graph (graphify-out), /learn-issue skill, /ship-issue skill, Workflow (ticket flow), docs/ai-workflow-log.md, SPEC.md (current ticket spec)

### Community 81 - "Chat, Identity & Data Layer (CLAUDE.md)"
Cohesion: 0.33
Nodes (7): Chat module (POST /chat SSE, ChatService), Identity cookie hush_uid and IdentityGuard, MessageRepository (idempotent clientMessageId), retrieve() vector and hybrid RRF, Throttler rate limits (per-user, per-IP), Postgres Neon pgvector Drizzle, Database rules

### Community 82 - "Providers & Conventions (CLAUDE.md)"
Cohesion: 0.33
Nodes (7): EmbeddingProvider (Voyage and Fake), pnpm ingest, LlmProvider interface, Code conventions, Root pnpm commands, Pre-commit check sequence and no attribution, content/ knowledge base

### Community 83 - "Provider Abstraction Specs"
Cohesion: 0.29
Nodes (6): EmbeddingProvider interface, FakeEmbeddingProvider (feature hashing), VoyageEmbeddingProvider, AnthropicLlmProvider, LlmProvider interface (stream), MockLlmProvider

### Community 86 - "Guardrails & Grounding Rules"
Cohesion: 0.40
Nodes (4): Input classifier (guardrails, classify-v1), Fixed emergency-v1 response, Fixed no-answer-v1 response, Refusal templates (diagnosis, dosage)

### Community 87 - "Seed & Test DB Specs"
Cohesion: 0.40
Nodes (5): 0000 enable_pgvector migration, Idempotent seed with fixed 5eed uuids, assertSeedAllowed production guard, startTestDb Testcontainers helper, Spec 15: Seed script

### Community 88 - "Ingestion Spec"
Cohesion: 0.53
Nodes (5): content_hash sha256 over metadata and body, ingest(db, repoRoot) upsert in transaction, Whitespace normalisation rules, prepareDocument pure function, Spec 19: Ingestion pipeline

### Community 93 - "Retrieval Specs"
Cohesion: 0.50
Nodes (5): retrieve(db, embedder, query, options), fuseRrf (reciprocal rank fusion), Cosine min-score threshold in SQL, plainto_tsquery OR-ed FTS query, Retrieval mode flag vector|hybrid

## Knowledge Gaps
- **95 isolated node(s):** `RFC-5322`, `Evals (planned, pnpm eval)`, `Evals rules (PII leakage 0)`, `Testing rules`, `Vitest and Testcontainers tests` (+90 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 597 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **29 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Chunker & Ingest Tests` to `Web Chat UI`, `Message Repository & Schema`, `App Setup & Env`, `Anthropic LLM Streaming`, `Health Check & Home Page`, `Embedding Providers`, `Redaction Property Tests`, `Chat Integration Tests`, `Consent Controller & Identity`, `ChatService & Citations`, `Consent Guard`, `Shared Consent & My Data Schemas`, `Consent Gate UI`, `My Data Client`, `Retrieval`, `Fixed Responses`, `API Dev Dependencies`, `SSE Framing & Throttler Guard`, `User Data Deletion`, `Seed & DB Tests`, `Audit Log`, `Input Classifier`, `Chat Controller (Fastify)`, `Root Package & Engines`, `Root Dev Dependencies`, `Anthropic Provider Tests`, `Web Chat Client`, `Web SSE Parser`, `Shared Error Schemas`, `Redaction Unit Tests`, `NRIC Validation`, `My Data DOM Tests`, `Shared Chat Schemas`, `Zod Pipe & Env Parsing`, `Ingestion Runner`, `My Data Page`, `Lint Guard Test`, `Privacy Notice Page`, `Chat Page`, `Chat Throttlers`, `Consent Client`?**
  _High betweenness centrality (0.174) - this node is a cross-community bridge._
- **What connects `RFC-5322`, `Evals (planned, pnpm eval)`, `Evals rules (PII leakage 0)` to the rest of the system?**
  _95 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Message Repository & Schema` be split into smaller, more focused modules?**
  _Cohesion score 0.09803921568627451 - nodes in this community are weakly interconnected._
- **Why does `@nestjs/common` connect `App Setup & Env` to `Message Repository & Schema`, `Chat Controller (Fastify)`, `Anthropic LLM Streaming`, `Chat Throttlers`, `Health Check & Home Page`, `Zod Pipe & Env Parsing`, `Chat Integration Tests`, `Consent Controller & Identity`, `ChatService & Citations`, `Consent Guard`, `API Dev Dependencies`, `API Dependencies`, `SSE Framing & Throttler Guard`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Should `App Setup & Env` be split into smaller, more focused modules?**
  _Cohesion score 0.14743589743589744 - nodes in this community are weakly interconnected._
- **Why does `ConsentGuard` connect `Consent Guard` to `SSE Framing & Throttler Guard`, `App Setup & Env`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Should `User Data Deletion` be split into smaller, more focused modules?**
  _Cohesion score 0.13970588235294118 - nodes in this community are weakly interconnected._