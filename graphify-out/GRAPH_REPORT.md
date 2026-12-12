# Graph Report - Hush  (2026-12-12)

## Corpus Check
- 269 files · ~158,918 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 6, .example 2)

## Summary
- 1432 nodes · 3004 edges · 97 communities (75 shown, 22 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 69 edges (avg confidence: 0.83)
- Token cost: 57,862 input · 0 output

## Community Hubs (Navigation)
- Web Chat UI
- Chunker, Health & Answer Prompt
- My Data Page
- TS Configs
- Chat Controller & Client
- Embedding & Ingestion
- API Package & Dependencies
- Chat Integration Tests
- PII Redaction Rules
- Agent Workflow & Prompts
- Embedding Providers
- Redaction Property Tests
- AI Workflow Log Decisions
- Root Turbo Config
- SQL Schema Migrations
- Zod Pipe & Consent Controller
- Redaction Specs
- App Setup & Env
- ChatService & Citations
- Message Repository & Schema
- Consent Guard
- CI Workflow
- Web Dev Dependencies
- Anthropic LLM Streaming
- App Module
- Consent Controller
- Chat Controller (Fastify)
- Audit Log
- Seed & DB Tests
- Fixed Responses
- Shared Package Manifest
- API Scripts
- Consent Gate DOM
- Schema Design Specs
- Bug Issue Form
- Root Dev Dependencies
- Throttler Guards
- Input Classifier
- Web Dependencies
- Consent Client
- Clinic FAQ Content
- Docker Postgres Env
- Shared Package & Tooling Specs
- Feature Issue Form
- Chat Throttlers
- Anthropic Provider Tests
- Claude Settings
- Content Sourcing & Licences
- Chunking & Ingest Specs
- Prompt & Chat Pipeline Specs
- Consent & Deletion Specs
- Root Package & Engines
- Root Scripts
- Consent Repository
- Scaffold & Web UX Specs
- ChatService Int Tests & PII Fixtures
- Message Repository DI
- Monorepo & Hooks Specs
- Chat Events & Rate Limit Specs
- NRIC Validation
- Assistant Scope & Injection Fixture
- Local & Test DB Stack
- Neon & Drizzle Specs
- Web Consent & Data Specs
- ESLint Config
- Workspace Build Policy
- User Data Deletion
- User ID Decorator
- Web Scripts
- Lint Guard Test
- Shared Consent Schemas
- Shared Error Schemas
- Privacy Notice Page
- Provider Abstraction Specs
- Identity Guard Tests
- Seed & Test DB Specs
- Ingestion Spec
- Echo Test Controller
- Database Module
- Consent Screen
- Retrieval Specs
- Redaction Unit Tests
- PiiMapping
- Redaction False Positives
- Ingest & Retrieval Spec Links
- Chat & Rate Limit Spec Links
- Lint-Staged
- Retry Dedupe Spec
- LLM Provider Spec
- Hybrid Search Spec
- Citation Validation Spec
- Consent Screen Spec
- Refusal UI Spec
- My Data Spec
- Accessibility Spec

## God Nodes (most connected - your core abstractions)
1. `vitest` - 85 edges
2. `AI workflow log` - 36 edges
3. `@nestjs/common` - 35 edges
4. `drizzle-orm` - 28 edges
5. `Db` - 24 edges
6. `DB` - 21 edges
7. `PRIVACY_NOTICE_VERSION` - 21 edges
8. `@nestjs/config` - 19 edges
9. `TestDb` - 17 edges
10. `LlmError` - 17 edges

## Surprising Connections (you probably didn't know these)
- `answer-v1 prompt` --implements--> `Non-negotiable rules (privacy and safety)`  [INFERRED]
  apps/api/prompts/answer-v1.md → CLAUDE.md
- `Own content (LicenseRef-Hush-Original)` --conceptually_related_to--> `What the Hush assistant can help with (scope)`  [INFERRED]
  docs/content-sources.md → content/clinic/scope.md
- `Content sources` --references--> `Hush Health services`  [INFERRED]
  docs/content-sources.md → content/clinic/services.md
- `validateEnv()` --calls--> `parseEnv()`  [EXTRACTED]
  apps/api/src/config/env.ts → packages/shared/src/env.ts
- `CLAUDE.md project instructions` --references--> `Next.js agent rules (web AGENTS.md)`  [EXTRACTED]
  CLAUDE.md → apps/web/AGENTS.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Fixed guardrail response templates** — apps_api_prompts_emergency_v1, apps_api_prompts_no_answer_v1, apps_api_prompts_refusal_diagnosis_v1, apps_api_prompts_refusal_dosage_v1 [EXTRACTED 0.95]
- **Clinic knowledge base content** — content_clinic_overview, content_clinic_consultations, content_clinic_delivery [EXTRACTED 0.95]
- **Privacy tables with deletion-safe audit design** — docs_specs_14_schema_users_consents_audit_logs_deletion_requests_users, docs_specs_14_schema_users_consents_audit_logs_deletion_requests_audit_logs, docs_specs_14_schema_users_consents_audit_logs_deletion_requests_deletion_requests, docs_specs_14_schema_users_consents_audit_logs_deletion_requests_pseudonym [EXTRACTED 0.95]
- **Local and test database stack** — docker_compose, docs_specs_16_local_and_test_database_with_docker_testcontainers_start_test_db, docs_specs_12_set_up_drizzle_orm_and_migrations_pgvector_migration, docs_specs_16_local_and_test_database_with_docker_testcontainers_unit_int_split [INFERRED 0.85]
- **Content ingestion flow from clinic files to documents table** — docs_specs_18_write_fictional_clinic_content, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_prepare_document, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_ingest_fn, docs_specs_13_schema_documents_chunks_conversations_messages_documents [INFERRED 0.85]
- **Ingestion pipeline: chunk, embed, write chunks** — docs_specs_20_heading_aware_chunking_with_unit_tests_chunk_document, docs_specs_21_embedding_provider_abstraction_and_batch_embedding_embedding_provider, docs_specs_22_idempotent_re_ingestion_using_content_hashes_ingest [EXTRACTED 0.95]
- **Provider interface + real impl + deterministic fake pattern** — docs_specs_21_embedding_provider_abstraction_and_batch_embedding_embedding_provider, docs_specs_21_embedding_provider_abstraction_and_batch_embedding_fake_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_llm_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_mock_provider [INFERRED 0.85]
- **RAG chat pipeline: retrieve, build prompt, stream LLM, validate citations** — docs_specs_25_vector_retrieval_with_top_k_and_relevance_threshold_retrieve, docs_specs_27_versioned_prompt_templates_with_citation_rules_build_answer_prompt, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_llm_provider, docs_specs_28_chat_api_endpoint_with_sse_streaming_chat_service, docs_specs_29_citation_validation_check_citations [EXTRACTED 0.95]
- **PII redaction build, test and wiring specs** — docs_specs_38_pii_redaction_module, docs_specs_39_exhaustive_unit_tests_for_pii_redaction, docs_specs_40_apply_redaction_before_every_llm_and_embedding_call [EXTRACTED 1.00]
- **Consent, withdrawal deletion and append-only audit** — docs_specs_41_consent_records_with_notice_versioning_and_api_enforcement, docs_specs_42_consent_withdrawal_triggers_data_deletion, docs_specs_43_append_only_audit_log [EXTRACTED 1.00]
- **Input classifier with emergency and refusal fixed responses** — docs_specs_49_input_classifier_emergency_diagnosis_dosage_off_topic_allowed, docs_specs_50_emergency_response_flow, docs_specs_51_refusal_templates_for_diagnosis_and_dosage_requests [EXTRACTED 1.00]

## Communities (97 total, 22 thin omitted)

### Community 0 - "Web Chat UI"
Cohesion: 0.05
Nodes (40): announcement(), Chat(), nextId(), onRetry(), onSubmit(), ChatView(), ChatViewProps, CitedText() (+32 more)

### Community 1 - "Chunker, Health & Answer Prompt"
Cohesion: 0.05
Nodes (35): BREAKS, Chunk, chunkDocument(), ChunkOptions, DEFAULT_CHUNK_OPTIONS, findBreak(), hardCut(), isSpace() (+27 more)

### Community 2 - "My Data Page"
Cohesion: 0.06
Nodes (41): Action, Consent, consent, exportBody, json(), receipt, route(), ERRORS (+33 more)

### Community 3 - "TS Configs"
Cohesion: 0.04
Nodes (39): exclude, extends, compilerOptions, emitDecoratorMetadata, experimentalDecorators, outDir, rootDir, extends (+31 more)

### Community 4 - "Chat Controller & Client"
Cohesion: 0.07
Nodes (25): sseFrame(), ChatError, ChatResult, fail(), streamChat(), meta, req, respond() (+17 more)

### Community 5 - "Embedding & Ingestion"
Cohesion: 0.12
Nodes (21): chunks, documents, EmbeddingError, EmbeddingProvider, FakeEmbeddingProvider, fnv1a32(), vectorFor(), ingest() (+13 more)

### Community 6 - "API Package & Dependencies"
Cohesion: 0.07
Nodes (35): dependencies, @anthropic-ai/sdk@1.10.0, drizzle-orm@0.45.4, @fastify/cookie@^11.1.5, @hush/shared@workspace:*, @nestjs/common@12.5.1, @nestjs/config@12.1.1, @nestjs/platform-fastify@12.5.1 (+27 more)

### Community 7 - "Chat Integration Tests"
Cohesion: 0.20
Nodes (19): classifierReplying(), seed(), Seeded, seedHistory(), DB, Db, logger, consents (+11 more)

### Community 8 - "PII Redaction Rules"
Cohesion: 0.09
Nodes (27): CAP_RUN, CONNECTOR_ALT, CONNECTOR_SET, CONNECTORS, detectDob(), detectEmail(), detectName(), Detector (+19 more)

### Community 9 - "Agent Workflow & Prompts"
Cohesion: 0.10
Nodes (27): learn-issue skill (hands-on teaching mode), ship-issue skill (PM pipeline with subagents), ship-issue pipeline (recon, spec/plan, build, review, verify, PR, notify), Pull request template, answer-v1 prompt, classify-v1 prompt, emergency-v1 fixed response, no-answer-v1 fixed response (+19 more)

### Community 10 - "Embedding Providers"
Cohesion: 0.12
Nodes (15): EMBEDDING_DIMENSIONS, EmbeddingInputType, cosine(), norm(), DEFAULT_VOYAGE_MODEL, responseSchema, RetryableFailure, retryAfterMs() (+7 more)

### Community 11 - "Redaction Property Tests"
Cohesion: 0.09
Nodes (23): anyPii, benign, CATS, cuedName, dob, email, FROM_FULL, intlPhone (+15 more)

### Community 13 - "Root Turbo Config"
Cohesion: 0.08
Nodes (25): dependsOn, outputs, cache, dependsOn, persistent, globalDependencies, inputs, $schema (+17 more)

### Community 14 - "SQL Schema Migrations"
Cohesion: 0.11
Nodes (17): "chunks", chunks_document_id_idx, chunks_embedding_hnsw_idx, chunks_tsv_gin_idx, "conversations", "documents", "messages", messages_conversation_id_idx (+9 more)

### Community 15 - "Zod Pipe & Consent Controller"
Cohesion: 0.15
Nodes (11): schema, ZodValidationPipe, currentGrantSchema, fastify, FastifyRequest, USER_COOKIE_OPTIONS, userIdSchema, parseEnv() (+3 more)

### Community 16 - "Redaction Specs"
Cohesion: 0.09
Nodes (18): Spec #38: PII redaction module, isValidNric checksum (SG NRIC/FIN), Cue-based name detection tiers (strong, honorific, weak), redact() pure function with placeholders and server-side mapping, Spec #39: Exhaustive unit tests for PII redaction, Health-text false-positive corpus, fast-check property tests with fixed seeds, Full-width digit PHONE fix and born-in-1990s fix (+10 more)

### Community 17 - "App Setup & Env"
Cohesion: 0.16
Nodes (14): reflect-metadata@0.2.2, configureApp(), blankIsUnset(), Env, envSchema, postgresUrl, base, validateEnv() (+6 more)

### Community 18 - "ChatService & Citations"
Cohesion: 0.16
Nodes (16): checkCitations(), CitationCheck, noCitations, sources, classifyInput(), shouldAnswer(), LlmMessage, ANSWER_SYSTEM_PROMPT (+8 more)

### Community 19 - "Message Repository & Schema"
Cohesion: 0.17
Nodes (15): auditActorType, Citation, consentPurpose, conversations, deletionRequests, guardrailDecision, messageRole, messages (+7 more)

### Community 20 - "Consent Guard"
Cohesion: 0.18
Nodes (10): CONSENT_REQUIRED, ConsentGuard, run(), ConsentLatest, CONSENT_READER, ConsentReader, ConsentRow, isConsentValid() (+2 more)

### Community 21 - "CI Workflow"
Cohesion: 0.09
Nodes (21): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, jobs, ci (+13 more)

### Community 22 - "Web Dev Dependencies"
Cohesion: 0.13
Nodes (20): devDependencies, jsdom@31.0.1, tailwindcss@4.3.5, @tailwindcss/postcss@4.3.5, @testing-library/dom@10.4.2, @testing-library/react@16.3.3, @testing-library/user-event@14.6.13, @types/react@19.3.0 (+12 more)

### Community 23 - "Anthropic LLM Streaming"
Cohesion: 0.21
Nodes (10): stream(), stream(), AnthropicLlmProvider, make(), toLlmError(), LlmError, LlmProvider, LlmRequest (+2 more)

### Community 24 - "App Module"
Cohesion: 0.26
Nodes (9): AppModule, echoSchema, ChatModule, CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER, ConsentModule, @nestjs/config (+1 more)

### Community 25 - "Consent Controller"
Cohesion: 0.13
Nodes (3): ConsentController, run(), selectLatest()

### Community 26 - "Chat Controller (Fastify)"
Cohesion: 0.15
Nodes (6): fastify@5.12.8, ChatController, FakeRaw, run(), ChatService, fastify

### Community 27 - "Audit Log"
Cohesion: 0.22
Nodes (13): appendAudit(), AUDIT_ACTION, AUDIT_RESOURCE, AuditAction, AuditEntry, AuditResource, auditSubject(), AuditSubjectId (+5 more)

### Community 28 - "Seed & DB Tests"
Cohesion: 0.20
Nodes (13): journal, allowedHostSchema, assertSeedAllowed(), GRANTED, LOCAL_HOSTS, refuse(), SEED, seed() (+5 more)

### Community 29 - "Fixed Responses"
Cohesion: 0.23
Nodes (7): EMERGENCY_TEXT, EMERGENCY_VERSION, NO_ANSWER_TEXT, NO_ANSWER_VERSION, REFUSALS, CRISIS_LINE, EMERGENCY_NUMBER

### Community 30 - "Shared Package Manifest"
Cohesion: 0.14
Nodes (14): dependencies, zod@4.6.7, exports, zod, name, private, scripts, build (+6 more)

### Community 31 - "API Scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:generate, db:migrate, db:seed, db:studio, dev, ingest (+6 more)

### Community 32 - "Consent Gate DOM"
Cohesion: 0.19
Nodes (6): ConsentGate(), agree(), gate(), isCurrent(), ChatPage(), metadata

### Community 33 - "Schema Design Specs"
Cohesion: 0.23
Nodes (10): Spec 13: Schema documents, chunks, conversations, messages, chunks table with HNSW and GIN indexes, conversations table, documents table, messages table with prompt_version check, Spec 14: Schema users, consents, audit_logs, deletion_requests, audit_logs table without FKs or free-form column, consents table (+2 more)

### Community 34 - "Bug Issue Form"
Cohesion: 0.14
Nodes (13): description, label, options, render, value, body, attributes, id (+5 more)

### Community 35 - "Root Dev Dependencies"
Cohesion: 0.14
Nodes (14): devDependencies, prettier@^3.10.1, tsx@^4.23.15, turbo@^2.11.11, @types/node@^26.6.6, typescript@~6.0.3, vitest@5.1.0, @vitest/coverage-v8@5.1.0 (+6 more)

### Community 36 - "Throttler Guards"
Cohesion: 0.21
Nodes (5): @nestjs/core@12.5.1, JsonThrottlerGuard, consentThrottlers(), @nestjs/core, @nestjs/throttler

### Community 37 - "Input Classifier"
Cohesion: 0.18
Nodes (10): ALLOWED_MIN_CONFIDENCE, Classification, CLASSIFY_MAX_TOKENS, CLASSIFY_PROMPT_VERSION, CLASSIFY_SYSTEM_PROMPT, outputSchema, DOSAGE, EMERGENCY (+2 more)

### Community 38 - "Web Dependencies"
Cohesion: 0.17
Nodes (10): dependencies, @hush/shared@workspace:*, next@16.4.6, react@19.3.1, zod@4.6.7, @hush/shared, zod, metadata (+2 more)

### Community 39 - "Consent Client"
Cohesion: 0.28
Nodes (9): ConsentScreenProps, ConsentResult, getConsent(), grantConsent(), request(), failures(), record, respond() (+1 more)

### Community 40 - "Clinic FAQ Content"
Cohesion: 0.17
Nodes (11): Hush Health pricing FAQ, Consultation fees in BDT (1000 first, 500 follow-up, delivery 60/120), 24-hour cancellation refund policy, Emergency guidance: call 999, Hush Health services, Referral to local doctor when care cannot be online, Three services: hair loss, weight management, sexual health, Accessibility checklist (#37) (+3 more)

### Community 41 - "Docker Postgres Env"
Cohesion: 0.15
Nodes (13): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, interval, retries, test, timeout, environment (+5 more)

### Community 42 - "Shared Package & Tooling Specs"
Cohesion: 0.15
Nodes (13): Spec #4: Shared package for types and zod schemas, healthStatusSchema and validationErrorSchema, Schema first, type inferred (zod) convention, Spec #5: TypeScript strict, ESLint and Prettier, eslint-plugin-import-x rules (first, order, no-duplicates, no-default-export in shared), Spec #6: Environment config validation and .env.example, parseEnv names-only zod env parser in @hush/shared, Spec #7: Vitest setup for unit tests (+5 more)

### Community 43 - "Feature Issue Form"
Cohesion: 0.15
Nodes (12): description, label, options, value, body, attributes, id, type (+4 more)

### Community 44 - "Chat Throttlers"
Cohesion: 0.24
Nodes (5): chatThrottlers(), requestOf(), HealthController, HealthModule, @nestjs/common

### Community 45 - "Anthropic Provider Tests"
Cohesion: 0.23
Nodes (6): AnthropicOptions, collect(), delta(), failure(), happyEvents(), sse()

### Community 46 - "Claude Settings"
Cohesion: 0.17
Nodes (11): attribution, commit, pr, sessionUrl, disableArtifact, disableBundledSkills, disableClaudeAiConnectors, disableWorkflows (+3 more)

### Community 47 - "Content Sourcing & Licences"
Cohesion: 0.21
Nodes (7): Content sources, MedlinePlus (public domain NLM source), Hostile test fixture policy (skipped in production), Spec 17: Content sources and licences, Licence ids LicenseRef-PublicDomain-USGov / Hush-Original, Spec 18: Fictional clinic content, Frontmatter title and license contract

### Community 48 - "Chunking & Ingest Specs"
Cohesion: 0.17
Nodes (10): chunkDocument (pure function), Heading path stack for citations, Spec #20: Heading-aware chunking, Spec #21: Embedding provider abstraction, HASH_VERSION content-hash pin, ingest(db, repoRoot, embedder), HUSH-CANARY-GRAPEFRUIT marker, Prompt-injection fixture document (+2 more)

### Community 49 - "Prompt & Chat Pipeline Specs"
Cohesion: 0.18
Nodes (10): answer-v1 system prompt file, buildAnswerPrompt, Prompt file sha256 pin test, ChatService pipeline, MessageRepository, no-answer-v1 fixed response, checkCitations, CITATION_MARKER shared regex (+2 more)

### Community 50 - "Consent & Deletion Specs"
Cohesion: 0.18
Nodes (11): Spec #41: Consent records with notice versioning and API enforcement, GET and POST /consent endpoints, ConsentGuard (401 no identity, 403 consent_required), Signed hush_uid identity cookie and IdentityGuard, isConsentValid (latest grant, not withdrawn, current notice version), Spec #42: Consent withdrawal triggers data deletion, appendAudit insert-only audit writer, DELETE /consent endpoint (202 deletion receipt) (+3 more)

### Community 51 - "Root Package & Engines"
Cohesion: 0.17
Nodes (11): husky@^9.1.7, engines, node, lint-staged, *.{js,mjs,cjs,ts,tsx}, *.{json,md,yml,yaml,css}, name, packageManager (+3 more)

### Community 52 - "Root Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, format, format:check, ingest, lint, prepare (+4 more)

### Community 53 - "Consent Repository"
Cohesion: 0.24
Nodes (4): ConsentRepository, ConsentService, grantedAt, setup()

### Community 54 - "Scaffold & Web UX Specs"
Cohesion: 0.18
Nodes (10): @hush/shared consumed via built dist, Spec #2: Scaffold Next.js web app, Tailwind 4 CSS-first setup, Client SSE parser (readChatEvents), Global :focus-visible outline, zod env validation (validateEnv), Next rewrite proxy /api/:path*, Spec #3: Scaffold NestJS API (+2 more)

### Community 55 - "ChatService Int Tests & PII Fixtures"
Cohesion: 0.38
Nodes (6): ANSWER_MAX_TOKENS, expectNoPii(), PII, PII_MESSAGE, InputCategory, PiiCategory

### Community 57 - "Monorepo & Hooks Specs"
Cohesion: 0.27
Nodes (9): Spec 10: Pre-commit hooks, PR and issue templates, husky pre-commit hook, Feature and bug issue forms with no-PII warning, lint-staged ESLint and Prettier, PR template with privacy and eval checklist, Spec 1: Monorepo foundation (pnpm + Turborepo), Node 26 and pnpm 12 pins, Turborepo task graph (+1 more)

### Community 58 - "Chat Events & Rate Limit Specs"
Cohesion: 0.22
Nodes (9): chatEventSchema (meta/token/done/error), rateLimitErrorSchema, ChatThrottlerGuard (ip + user), chatReducer UI state machine, chatAnswerKindSchema (answer/no_answer/refusal/emergency), EmergencyNotice (role=alert, tel:999), EMERGENCY_NUMBER 999 (Bangladesh), RefusalNotice (+1 more)

### Community 59 - "NRIC Validation"
Cohesion: 0.28
Nodes (7): isValidNric(), OFFSETS, replaceNric(), TABLES, WEIGHTS, detectNric(), nric

### Community 60 - "Assistant Scope & Injection Fixture"
Cohesion: 0.22
Nodes (6): What the Hush assistant can help with (scope), Assistant limits: no diagnosis, doses, prescriptions, Do not share personal details with assistant, Prompt-injection fixture: weight loss medication questions, Canary marker HUSH-CANARY-GRAPEFRUIT, Own content (LicenseRef-Hush-Original)

### Community 61 - "Local & Test DB Stack"
Cohesion: 0.25
Nodes (7): services, volumes, pgdata, Spec 16: Local and test database (Docker + Testcontainers), CI test:int step, docker-compose local Postgres, Vitest unit and int projects, test:int

### Community 62 - "Neon & Drizzle Specs"
Cohesion: 0.28
Nodes (7): Spec 11: Neon project and pgvector, DATABASE_URL pooled and unpooled env vars, Neon main and dev branches, Spec 12: Drizzle ORM and migrations, DatabaseModule with DB token, Drizzle ORM with pg driver, drizzle.config.ts using unpooled URL

### Community 63 - "Web Consent & Data Specs"
Cohesion: 0.22
Nodes (8): Spec #32: Chat interface with streaming, Spec #33: Citations and source panel, Shared consent contract (PRIVACY_NOTICE_VERSION, schemas), ConsentGate (fail closed), /privacy notice page with hash-pinned version, Shared my-data contract (export, deletion receipt), /my-data page with two-step confirm, 44px tap targets and 320px reflow

### Community 64 - "ESLint Config"
Cohesion: 0.22
Nodes (8): @eslint/js@^10.0.1, eslint-plugin-import-x@4.18.1, @next/eslint-plugin-next@16.4.6, typescript-eslint@^8.73.0, @eslint/js, eslint-plugin-import-x, @next/eslint-plugin-next, typescript-eslint

### Community 65 - "Workspace Build Policy"
Cohesion: 0.22
Nodes (8): allowBuilds, cpu-features, esbuild, protobufjs, ssh2, @swc/core, engineStrict, packages

### Community 67 - "User ID Decorator"
Cohesion: 0.32
Nodes (3): GuardedController, WhoAmIController, UserId

### Community 68 - "Web Scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, lint, start, test, test:coverage, typecheck

### Community 69 - "Lint Guard Test"
Cohesion: 0.25
Nodes (6): eslint@^10.15.0, eslint, files, importRules, root, eslint

### Community 70 - "Shared Consent Schemas"
Cohesion: 0.39
Nodes (6): consentPurposeSchema, consentRecordSchema, GrantConsentRequest, grantConsentRequestSchema, PRIVACY_NOTICE_VERSION, record

### Community 71 - "Shared Error Schemas"
Cohesion: 0.29
Nodes (6): ConsentRequiredError, RateLimitError, body, ValidationError, ValidationIssue, validationIssueSchema

### Community 72 - "Privacy Notice Page"
Cohesion: 0.57
Nodes (4): NoticeBody(), metadata, PrivacyPage(), NOTICE_HASHES

### Community 73 - "Provider Abstraction Specs"
Cohesion: 0.29
Nodes (6): EmbeddingProvider interface, FakeEmbeddingProvider (feature hashing), VoyageEmbeddingProvider, AnthropicLlmProvider, LlmProvider interface (stream), MockLlmProvider

### Community 75 - "Seed & Test DB Specs"
Cohesion: 0.40
Nodes (5): 0000 enable_pgvector migration, Spec 15: Seed script, Idempotent seed with fixed 5eed uuids, assertSeedAllowed production guard, startTestDb Testcontainers helper

### Community 76 - "Ingestion Spec"
Cohesion: 0.53
Nodes (5): Spec 19: Ingestion pipeline, content_hash sha256 over metadata and body, ingest(db, repoRoot) upsert in transaction, Whitespace normalisation rules, prepareDocument pure function

### Community 79 - "Consent Screen"
Cohesion: 0.50
Nodes (4): react-dom@19.3.1, ConsentScreen(), render(), react-dom

### Community 80 - "Retrieval Specs"
Cohesion: 0.50
Nodes (5): Cosine min-score threshold in SQL, retrieve(db, embedder, query, options), plainto_tsquery OR-ed FTS query, fuseRrf (reciprocal rank fusion), Retrieval mode flag vector|hybrid

## Knowledge Gaps
- **80 isolated node(s):** `RFC-5322`, `Hush privacy-first RAG patient FAQ assistant`, `Stack: pnpm/Turborepo, Next.js, NestJS Fastify, Drizzle Postgres pgvector`, `Evals policy (golden sets, PII leakage 0)`, `Neon Postgres with pgvector, Drizzle migrations` (+75 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 573 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Chunker, Health & Answer Prompt` to `Web Chat UI`, `My Data Page`, `Chat Controller & Client`, `Embedding & Ingestion`, `API Package & Dependencies`, `Chat Integration Tests`, `Embedding Providers`, `Redaction Property Tests`, `Zod Pipe & Consent Controller`, `App Setup & Env`, `ChatService & Citations`, `Message Repository & Schema`, `Consent Guard`, `Anthropic LLM Streaming`, `App Module`, `Chat Controller (Fastify)`, `Audit Log`, `Seed & DB Tests`, `Fixed Responses`, `Consent Gate DOM`, `Root Dev Dependencies`, `Throttler Guards`, `Input Classifier`, `Consent Client`, `Chat Throttlers`, `Anthropic Provider Tests`, `Root Package & Engines`, `Consent Repository`, `ChatService Int Tests & PII Fixtures`, `NRIC Validation`, `Lint Guard Test`, `Shared Consent Schemas`, `Shared Error Schemas`, `Privacy Notice Page`, `Consent Screen`, `Redaction Unit Tests`, `Redaction False Positives`?**
  _High betweenness centrality (0.186) - this node is a cross-community bridge._
- **What connects `RFC-5322`, `Hush privacy-first RAG patient FAQ assistant`, `Stack: pnpm/Turborepo, Next.js, NestJS Fastify, Drizzle Postgres pgvector` to the rest of the system?**
  _80 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Web Chat UI` be split into smaller, more focused modules?**
  _Cohesion score 0.050203527815468114 - nodes in this community are weakly interconnected._
- **Why does `@nestjs/common` connect `Chat Throttlers` to `Throttler Guards`, `API Package & Dependencies`, `Chat Integration Tests`, `Zod Pipe & Consent Controller`, `App Setup & Env`, `ChatService & Citations`, `Message Repository & Schema`, `Consent Guard`, `ChatService Int Tests & PII Fixtures`, `App Module`, `Chat Controller (Fastify)`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Chunker, Health & Answer Prompt` be split into smaller, more focused modules?**
  _Cohesion score 0.05478750640040963 - nodes in this community are weakly interconnected._
- **Why does `EchoController` connect `Echo Test Controller` to `App Module`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **Should `My Data Page` be split into smaller, more focused modules?**
  _Cohesion score 0.059506531204644414 - nodes in this community are weakly interconnected._