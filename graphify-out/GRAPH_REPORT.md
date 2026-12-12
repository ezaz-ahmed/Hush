# Graph Report - Hush  (2026-12-12)

## Corpus Check
- 268 files · ~158,848 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 6, .example 2, .css 1)

## Summary
- 1339 nodes · 2831 edges · 97 communities (76 shown, 21 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 71 edges (avg confidence: 0.83)
- Token cost: 444,003 input · 0 output

## Community Hubs (Navigation)
- Web Chat UI
- Chat Controller & Client
- Audit Log
- LLM Streaming & PII Fixtures
- App Module & Setup
- Chat Integration Tests
- Agent Workflow & Repo Templates
- Consent Repository
- Chat Throttlers
- PII Redaction Rules
- Embedding Providers
- Redaction Property Tests
- AI Workflow Log Decisions
- Root Turbo Config
- Health Check & Home Page
- Redaction Specs
- Citation Checks & Answer Prompt
- Consent Guard
- Retrieval
- Emergency Response & ChatService
- Database Module & Seed
- Chunking & Env Tests
- JSON Throttler Errors
- Web Package Manifest
- Consent Gate UI
- Consent & My Data DOM Tests
- My Data Page
- Root Package & ESLint
- API Package & Drizzle Config
- Clinic FAQ Content
- API Dependencies
- My Data Export Schemas
- Consent Controller
- Root Dev Dependencies
- Shared Package Manifest
- API Scripts
- Chunker Internals
- Schema Design Specs
- Shared Consent & Env Schemas
- Web TS Config
- Shared Package & Tooling Specs
- Base TS Config
- Chat Module Wiring
- Ingestion Runner
- Claude Settings
- Content Sourcing & Licences
- Chunking & Ingest Specs
- Prompt & Chat Pipeline Specs
- Consent & Deletion Specs
- Root Scripts
- Web Turbo Config
- Scaffold & Web UX Specs
- Chat Controller Tests
- Redaction Core
- Monorepo & Hooks Specs
- Chat Events & Rate Limit Specs
- NRIC Validation
- API TS Config
- Web Dev Dependencies
- Neon & Drizzle Specs
- Web Consent & Data Specs
- API Dev Dependencies
- Web Scripts
- Local & Test DB Stack
- User ID Decorator Tests
- API Turbo Config
- Privacy Notice Page
- Provider Abstraction Specs
- Lint Guard Test
- Shared TS Config
- Message Repository
- Health Module
- Identity Guard Tests
- Web Dependencies
- My Data Client Tests
- Seed & Test DB Specs
- Ingestion Spec
- Echo Test Controller
- Prompt-Injection Fixture
- Retrieval Specs
- API Build TS Config
- Shared Build TS Config
- Lint-Staged Config
- Ingest & Retrieval Spec Links
- Chat & Rate Limit Spec Links
- Node Engine Pin
- Workspace Build Policy
- Retry Dedupe Spec
- Bug Issue Template
- LLM Provider Spec
- Hybrid Search Spec
- Citation Validation Spec
- Consent Screen Spec
- Refusal UI Spec
- My Data Spec
- Accessibility Spec

## God Nodes (most connected - your core abstractions)
1. `vitest` - 84 edges
2. `AI workflow log` - 36 edges
3. `@nestjs/common` - 34 edges
4. `drizzle-orm` - 27 edges
5. `Db` - 25 edges
6. `PRIVACY_NOTICE_VERSION` - 21 edges
7. `@nestjs/config` - 18 edges
8. `TestDb` - 17 edges
9. `LlmError` - 17 edges
10. `MockLlmProvider` - 17 edges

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
- **Content ingestion flow from clinic files to documents table** — docs_specs_18_write_fictional_clinic_content, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_prepare_document, docs_specs_19_ingestion_pipeline_load_normalise_attach_metadata_ingest_fn, docs_specs_13_schema_documents_chunks_conversations_messages_documents [INFERRED 0.85]
- **Local and test database stack** — docker_compose, docs_specs_16_local_and_test_database_with_docker_testcontainers_start_test_db, docs_specs_12_set_up_drizzle_orm_and_migrations_pgvector_migration, docs_specs_16_local_and_test_database_with_docker_testcontainers_unit_int_split [INFERRED 0.85]
- **RAG chat pipeline: retrieve, build prompt, stream LLM, validate citations** — docs_specs_25_vector_retrieval_with_top_k_and_relevance_threshold_retrieve, docs_specs_27_versioned_prompt_templates_with_citation_rules_build_answer_prompt, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_llm_provider, docs_specs_28_chat_api_endpoint_with_sse_streaming_chat_service, docs_specs_29_citation_validation_check_citations [EXTRACTED 0.95]
- **Ingestion pipeline: chunk, embed, write chunks** — docs_specs_20_heading_aware_chunking_with_unit_tests_chunk_document, docs_specs_21_embedding_provider_abstraction_and_batch_embedding_embedding_provider, docs_specs_22_idempotent_re_ingestion_using_content_hashes_ingest [EXTRACTED 0.95]
- **Provider interface + real impl + deterministic fake pattern** — docs_specs_21_embedding_provider_abstraction_and_batch_embedding_embedding_provider, docs_specs_21_embedding_provider_abstraction_and_batch_embedding_fake_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_llm_provider, docs_specs_24_llm_provider_abstraction_anthropic_with_mock_mock_provider [INFERRED 0.85]
- **PII redaction build, test and wiring specs** — docs_specs_38_pii_redaction_module, docs_specs_39_exhaustive_unit_tests_for_pii_redaction, docs_specs_40_apply_redaction_before_every_llm_and_embedding_call [EXTRACTED 1.00]
- **Input classifier with emergency and refusal fixed responses** — docs_specs_49_input_classifier_emergency_diagnosis_dosage_off_topic_allowed, docs_specs_50_emergency_response_flow, docs_specs_51_refusal_templates_for_diagnosis_and_dosage_requests [EXTRACTED 1.00]
- **Consent, withdrawal deletion and append-only audit** — docs_specs_41_consent_records_with_notice_versioning_and_api_enforcement, docs_specs_42_consent_withdrawal_triggers_data_deletion, docs_specs_43_append_only_audit_log [EXTRACTED 1.00]

## Communities (97 total, 21 thin omitted)

### Community 0 - "Web Chat UI"
Cohesion: 0.06
Nodes (40): announcement(), Chat(), ChatView(), ChatViewProps, CitedText(), ask(), box(), controlled() (+32 more)

### Community 1 - "Chat Controller & Client"
Cohesion: 0.06
Nodes (29): ChatService, sseFrame(), shouldAnswer(), ChatError, ChatResult, fail(), streamChat(), meta (+21 more)

### Community 2 - "Audit Log"
Cohesion: 0.09
Nodes (33): appendAudit(), AUDIT_ACTION, AUDIT_RESOURCE, AuditAction, AuditEntry, AuditResource, auditSubject(), AuditSubjectId (+25 more)

### Community 3 - "LLM Streaming & PII Fixtures"
Cohesion: 0.07
Nodes (30): stream(), stream(), expectNoPii(), PII, PII_MESSAGE, ALLOWED_MIN_CONFIDENCE, Classification, CLASSIFY_MAX_TOKENS (+22 more)

### Community 4 - "App Module & Setup"
Cohesion: 0.14
Nodes (19): AppModule, configureApp(), echoSchema, blankIsUnset(), Env, envSchema, postgresUrl, validateEnv() (+11 more)

### Community 5 - "Chat Integration Tests"
Cohesion: 0.21
Nodes (17): classifierReplying(), seed(), Seeded, seedHistory(), chunks, consents, documents, messages (+9 more)

### Community 6 - "Agent Workflow & Repo Templates"
Cohesion: 0.09
Nodes (29): learn-issue skill (hands-on teaching mode), ship-issue skill (PM pipeline with subagents), ship-issue pipeline (recon, spec/plan, build, review, verify, PR, notify), Feature issue template, Pull request template, CI workflow, answer-v1 prompt, classify-v1 prompt (+21 more)

### Community 7 - "Consent Repository"
Cohesion: 0.11
Nodes (10): ConsentLatest, ConsentRepository, ConsentTx, selectLatest(), ConsentService, grantedAt, setup(), DeletionReason (+2 more)

### Community 8 - "Chat Throttlers"
Cohesion: 0.14
Nodes (13): chatThrottlers(), requestOf(), schema, ZodValidationPipe, fastify, FastifyRequest, IdentityGuard, USER_COOKIE (+5 more)

### Community 9 - "PII Redaction Rules"
Cohesion: 0.09
Nodes (28): CAP_RUN, CONNECTOR_ALT, CONNECTOR_SET, CONNECTORS, detectDob(), detectEmail(), detectName(), Detector (+20 more)

### Community 10 - "Embedding Providers"
Cohesion: 0.12
Nodes (15): EMBEDDING_DIMENSIONS, EmbeddingInputType, cosine(), norm(), DEFAULT_VOYAGE_MODEL, responseSchema, RetryableFailure, retryAfterMs() (+7 more)

### Community 11 - "Redaction Property Tests"
Cohesion: 0.09
Nodes (23): anyPii, benign, CATS, cuedName, dob, email, FROM_FULL, intlPhone (+15 more)

### Community 13 - "Root Turbo Config"
Cohesion: 0.08
Nodes (25): dependsOn, outputs, cache, dependsOn, persistent, globalDependencies, inputs, $schema (+17 more)

### Community 14 - "Health Check & Home Page"
Cohesion: 0.12
Nodes (12): nextConfig, HomePage(), env, envSchema, down, status(), down, loadStatus() (+4 more)

### Community 15 - "Redaction Specs"
Cohesion: 0.09
Nodes (18): Spec #38: PII redaction module, isValidNric checksum (SG NRIC/FIN), Cue-based name detection tiers (strong, honorific, weak), redact() pure function with placeholders and server-side mapping, Spec #39: Exhaustive unit tests for PII redaction, Health-text false-positive corpus, fast-check property tests with fixed seeds, Full-width digit PHONE fix and born-in-1990s fix (+10 more)

### Community 16 - "Citation Checks & Answer Prompt"
Cohesion: 0.15
Nodes (14): checkCitations(), CitationCheck, noCitations, sources, LlmMessage, ANSWER_PROMPT_VERSION, ANSWER_SYSTEM_PROMPT, AnswerPrompt (+6 more)

### Community 17 - "Consent Guard"
Cohesion: 0.19
Nodes (7): CONSENT_REQUIRED, ConsentGuard, run(), CONSENT_READER, ConsentReader, ConsentRow, isConsentValid()

### Community 18 - "Retrieval"
Cohesion: 0.22
Nodes (13): EmbeddingError, EmbeddingProvider, DEFAULT_MIN_SCORE, DEFAULT_MODE, DEFAULT_TOP_K, HYBRID_CANDIDATES, MAX_TOP_K, RetrievalMode (+5 more)

### Community 19 - "Emergency Response & ChatService"
Cohesion: 0.23
Nodes (8): ANSWER_MAX_TOKENS, EMERGENCY_TEXT, EMERGENCY_VERSION, NO_ANSWER_TEXT, NO_ANSWER_VERSION, REFUSALS, CRISIS_LINE, EMERGENCY_NUMBER

### Community 20 - "Database Module & Seed"
Cohesion: 0.17
Nodes (13): Db, allowedHostSchema, assertSeedAllowed(), GRANTED, LOCAL_HOSTS, refuse(), seed, SeedEnv (+5 more)

### Community 21 - "Chunking & Env Tests"
Cohesion: 0.16
Nodes (8): base, DEFAULT_CHUNK_OPTIONS, frontmatterSchema, HASH_VERSION, prepareDocument(), css, vitest, yaml

### Community 22 - "JSON Throttler Errors"
Cohesion: 0.15
Nodes (10): JsonThrottlerGuard, ConsentRequiredError, consentRequiredErrorSchema, RateLimitError, rateLimitErrorSchema, body, ValidationError, ValidationIssue (+2 more)

### Community 23 - "Web Package Manifest"
Cohesion: 0.12
Nodes (14): @hush/shared, zod, name, private, type, metadata, jsdom, next (+6 more)

### Community 24 - "Consent Gate UI"
Cohesion: 0.22
Nodes (14): ConsentGate(), ConsentScreen(), ConsentScreenProps, isCurrent(), render(), ConsentResult, getConsent(), grantConsent() (+6 more)

### Community 25 - "Consent & My Data DOM Tests"
Cohesion: 0.12
Nodes (8): gate(), consent, exportBody, json(), receipt, route(), @testing-library/react, @testing-library/user-event

### Community 26 - "My Data Page"
Cohesion: 0.22
Nodes (14): Action, Consent, ERRORS, MyData(), saveJson(), metadata, MyDataPage(), deleteMyData() (+6 more)

### Community 27 - "Root Package & ESLint"
Cohesion: 0.13
Nodes (16): name, packageManager, private, type, @eslint/js, eslint-plugin-import-x, husky, lint-staged (+8 more)

### Community 28 - "API Package & Drizzle Config"
Cohesion: 0.12
Nodes (14): @hush/shared, zod, name, private, type, @anthropic-ai/sdk, drizzle-kit, fast-check (+6 more)

### Community 29 - "Clinic FAQ Content"
Cohesion: 0.13
Nodes (15): Hush Health pricing FAQ, Consultation fees in BDT (1000 first, 500 follow-up, delivery 60/120), 24-hour cancellation refund policy, What the Hush assistant can help with (scope), Assistant limits: no diagnosis, doses, prescriptions, Emergency guidance: call 999, Do not share personal details with assistant, Hush Health services (+7 more)

### Community 30 - "API Dependencies"
Cohesion: 0.12
Nodes (16): dependencies, @anthropic-ai/sdk, drizzle-orm, fastify, @fastify/cookie, @hush/shared, @nestjs/common, @nestjs/config (+8 more)

### Community 31 - "My Data Export Schemas"
Cohesion: 0.14
Nodes (14): datetime, deletionReceiptSchema, ExportedConsent, exportedConsentSchema, ExportedConversation, exportedConversationSchema, ExportedMessage, exportedMessageSchema (+6 more)

### Community 32 - "Consent Controller"
Cohesion: 0.19
Nodes (3): ConsentController, run(), DeletionReceipt

### Community 33 - "Root Dev Dependencies"
Cohesion: 0.13
Nodes (15): devDependencies, eslint, @eslint/js, eslint-plugin-import-x, husky, lint-staged, @next/eslint-plugin-next, prettier (+7 more)

### Community 34 - "Shared Package Manifest"
Cohesion: 0.13
Nodes (14): dependencies, zod, exports, zod, name, private, scripts, build (+6 more)

### Community 35 - "API Scripts"
Cohesion: 0.14
Nodes (14): scripts, build, db:generate, db:migrate, db:seed, db:studio, dev, ingest (+6 more)

### Community 36 - "Chunker Internals"
Cohesion: 0.24
Nodes (13): BREAKS, Chunk, chunkDocument(), ChunkOptions, findBreak(), hardCut(), isSpace(), nextStart() (+5 more)

### Community 37 - "Schema Design Specs"
Cohesion: 0.23
Nodes (10): Spec 13: Schema documents, chunks, conversations, messages, chunks table with HNSW and GIN indexes, conversations table, documents table, messages table with prompt_version check, Spec 14: Schema users, consents, audit_logs, deletion_requests, audit_logs table without FKs or free-form column, consents table (+2 more)

### Community 38 - "Shared Consent & Env Schemas"
Cohesion: 0.22
Nodes (7): currentGrantSchema, parseEnv(), schema, consentPurposeSchema, GrantConsentRequest, grantConsentRequestSchema, record

### Community 39 - "Web TS Config"
Cohesion: 0.15
Nodes (12): compilerOptions, declaration, jsx, lib, module, moduleResolution, noEmit, plugins (+4 more)

### Community 40 - "Shared Package & Tooling Specs"
Cohesion: 0.15
Nodes (13): Spec #4: Shared package for types and zod schemas, healthStatusSchema and validationErrorSchema, Schema first, type inferred (zod) convention, Spec #5: TypeScript strict, ESLint and Prettier, eslint-plugin-import-x rules (first, order, no-duplicates, no-default-export in shared), Spec #6: Environment config validation and .env.example, parseEnv names-only zod env parser in @hush/shared, Spec #7: Vitest setup for unit tests (+5 more)

### Community 41 - "Base TS Config"
Cohesion: 0.15
Nodes (12): compilerOptions, declaration, isolatedModules, module, moduleResolution, noUncheckedIndexedAccess, skipLibCheck, sourceMap (+4 more)

### Community 42 - "Chat Module Wiring"
Cohesion: 0.38
Nodes (6): ChatModule, compile(), CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER, ConsentModule

### Community 43 - "Ingestion Runner"
Cohesion: 0.26
Nodes (4): ingest(), ingestErrorMessage(), IngestStatus, PreparedDocument

### Community 44 - "Claude Settings"
Cohesion: 0.17
Nodes (11): attribution, commit, pr, sessionUrl, disableArtifact, disableBundledSkills, disableClaudeAiConnectors, disableWorkflows (+3 more)

### Community 45 - "Content Sourcing & Licences"
Cohesion: 0.21
Nodes (7): Content sources, MedlinePlus (public domain NLM source), Hostile test fixture policy (skipped in production), Spec 17: Content sources and licences, Licence ids LicenseRef-PublicDomain-USGov / Hush-Original, Spec 18: Fictional clinic content, Frontmatter title and license contract

### Community 46 - "Chunking & Ingest Specs"
Cohesion: 0.17
Nodes (10): chunkDocument (pure function), Heading path stack for citations, Spec #20: Heading-aware chunking, Spec #21: Embedding provider abstraction, HASH_VERSION content-hash pin, ingest(db, repoRoot, embedder), HUSH-CANARY-GRAPEFRUIT marker, Prompt-injection fixture document (+2 more)

### Community 47 - "Prompt & Chat Pipeline Specs"
Cohesion: 0.18
Nodes (10): answer-v1 system prompt file, buildAnswerPrompt, Prompt file sha256 pin test, ChatService pipeline, MessageRepository, no-answer-v1 fixed response, checkCitations, CITATION_MARKER shared regex (+2 more)

### Community 48 - "Consent & Deletion Specs"
Cohesion: 0.18
Nodes (11): Spec #41: Consent records with notice versioning and API enforcement, GET and POST /consent endpoints, ConsentGuard (401 no identity, 403 consent_required), Signed hush_uid identity cookie and IdentityGuard, isConsentValid (latest grant, not withdrawn, current notice version), Spec #42: Consent withdrawal triggers data deletion, appendAudit insert-only audit writer, DELETE /consent endpoint (202 deletion receipt) (+3 more)

### Community 49 - "Root Scripts"
Cohesion: 0.17
Nodes (12): scripts, build, dev, format, format:check, ingest, lint, prepare (+4 more)

### Community 50 - "Web Turbo Config"
Cohesion: 0.18
Nodes (10): env, env, extends, //, $schema, tasks, build, dev (+2 more)

### Community 51 - "Scaffold & Web UX Specs"
Cohesion: 0.18
Nodes (10): @hush/shared consumed via built dist, Spec #2: Scaffold Next.js web app, Tailwind 4 CSS-first setup, Client SSE parser (readChatEvents), Global :focus-visible outline, zod env validation (validateEnv), Next rewrite proxy /api/:path*, Spec #3: Scaffold NestJS API (+2 more)

### Community 52 - "Chat Controller Tests"
Cohesion: 0.22
Nodes (3): ChatController, FakeRaw, run()

### Community 53 - "Redaction Core"
Cohesion: 0.20
Nodes (5): LEFT_INTACT, PiiMapping, redact(), MIXED, MixedCase

### Community 54 - "Monorepo & Hooks Specs"
Cohesion: 0.27
Nodes (9): Spec 10: Pre-commit hooks, PR and issue templates, husky pre-commit hook, Feature and bug issue forms with no-PII warning, lint-staged ESLint and Prettier, PR template with privacy and eval checklist, Spec 1: Monorepo foundation (pnpm + Turborepo), Node 26 and pnpm 12 pins, Turborepo task graph (+1 more)

### Community 55 - "Chat Events & Rate Limit Specs"
Cohesion: 0.22
Nodes (9): chatEventSchema (meta/token/done/error), rateLimitErrorSchema, ChatThrottlerGuard (ip + user), chatReducer UI state machine, chatAnswerKindSchema (answer/no_answer/refusal/emergency), EmergencyNotice (role=alert, tel:999), EMERGENCY_NUMBER 999 (Bangladesh), RefusalNotice (+1 more)

### Community 56 - "NRIC Validation"
Cohesion: 0.28
Nodes (7): isValidNric(), OFFSETS, replaceNric(), TABLES, WEIGHTS, detectNric(), nric

### Community 57 - "API TS Config"
Cohesion: 0.22
Nodes (8): compilerOptions, emitDecoratorMetadata, experimentalDecorators, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 58 - "Web Dev Dependencies"
Cohesion: 0.22
Nodes (9): devDependencies, jsdom, tailwindcss, @tailwindcss/postcss, @testing-library/dom, @testing-library/react, @testing-library/user-event, @types/react (+1 more)

### Community 59 - "Neon & Drizzle Specs"
Cohesion: 0.28
Nodes (7): Spec 11: Neon project and pgvector, DATABASE_URL pooled and unpooled env vars, Neon main and dev branches, Spec 12: Drizzle ORM and migrations, DatabaseModule with DB token, Drizzle ORM with pg driver, drizzle.config.ts using unpooled URL

### Community 60 - "Web Consent & Data Specs"
Cohesion: 0.22
Nodes (8): Spec #32: Chat interface with streaming, Spec #33: Citations and source panel, Shared consent contract (PRIVACY_NOTICE_VERSION, schemas), ConsentGate (fail closed), /privacy notice page with hash-pinned version, Shared my-data contract (export, deletion receipt), /my-data page with two-step confirm, 44px tap targets and 320px reflow

### Community 61 - "API Dev Dependencies"
Cohesion: 0.25
Nodes (8): devDependencies, drizzle-kit, fast-check, @nestjs/testing, @swc/core, @testcontainers/postgresql, @types/pg, unplugin-swc

### Community 62 - "Web Scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, lint, start, test, test:coverage, typecheck

### Community 63 - "Local & Test DB Stack"
Cohesion: 0.32
Nodes (7): docker-compose.yml (local pgvector Postgres), pgdata volume and healthcheck, pgvector/pgvector:0.8.7-pg18 image, Spec 16: Local and test database (Docker + Testcontainers), CI test:int step, docker-compose local Postgres, Vitest unit and int projects, test:int

### Community 65 - "API Turbo Config"
Cohesion: 0.29
Nodes (6): env, extends, //, $schema, tasks, dev

### Community 66 - "Privacy Notice Page"
Cohesion: 0.57
Nodes (4): NoticeBody(), metadata, PrivacyPage(), NOTICE_HASHES

### Community 67 - "Provider Abstraction Specs"
Cohesion: 0.29
Nodes (6): EmbeddingProvider interface, FakeEmbeddingProvider (feature hashing), VoyageEmbeddingProvider, AnthropicLlmProvider, LlmProvider interface (stream), MockLlmProvider

### Community 68 - "Lint Guard Test"
Cohesion: 0.29
Nodes (5): eslint, files, importRules, root, eslint

### Community 69 - "Shared TS Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, extends, include, ../../tsconfig.base.json

### Community 73 - "Web Dependencies"
Cohesion: 0.33
Nodes (6): dependencies, @hush/shared, next, react, react-dom, zod

### Community 74 - "My Data Client Tests"
Cohesion: 0.53
Nodes (5): exported, failures(), receipt, respond(), stubFetch()

### Community 75 - "Seed & Test DB Specs"
Cohesion: 0.40
Nodes (5): 0000 enable_pgvector migration, Spec 15: Seed script, Idempotent seed with fixed 5eed uuids, assertSeedAllowed production guard, startTestDb Testcontainers helper

### Community 76 - "Ingestion Spec"
Cohesion: 0.53
Nodes (5): Spec 19: Ingestion pipeline, content_hash sha256 over metadata and body, ingest(db, repoRoot) upsert in transaction, Whitespace normalisation rules, prepareDocument pure function

### Community 79 - "Retrieval Specs"
Cohesion: 0.50
Nodes (5): Cosine min-score threshold in SQL, retrieve(db, embedder, query, options), plainto_tsquery OR-ed FTS query, fuseRrf (reciprocal rank fusion), Retrieval mode flag vector|hybrid

### Community 80 - "API Build TS Config"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 81 - "Shared Build TS Config"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 82 - "Lint-Staged Config"
Cohesion: 0.67
Nodes (3): lint-staged, *.{js,mjs,cjs,ts,tsx}, *.{json,md,yml,yaml,css}

## Knowledge Gaps
- **115 isolated node(s):** `@hush/shared`, `rxjs`, `zod`, `@swc/core`, `@types/pg` (+110 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 593 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Chunking & Env Tests` to `Web Chat UI`, `Chat Controller & Client`, `Audit Log`, `LLM Streaming & PII Fixtures`, `App Module & Setup`, `Chat Integration Tests`, `Consent Repository`, `Chat Throttlers`, `Embedding Providers`, `Redaction Property Tests`, `Health Check & Home Page`, `Citation Checks & Answer Prompt`, `Consent Guard`, `Retrieval`, `Emergency Response & ChatService`, `Database Module & Seed`, `JSON Throttler Errors`, `Consent Gate UI`, `Consent & My Data DOM Tests`, `My Data Page`, `Root Package & ESLint`, `API Package & Drizzle Config`, `My Data Export Schemas`, `Consent Controller`, `Shared Consent & Env Schemas`, `Chat Module Wiring`, `Ingestion Runner`, `Chat Controller Tests`, `Redaction Core`, `NRIC Validation`, `Privacy Notice Page`, `Lint Guard Test`, `My Data Client Tests`?**
  _High betweenness centrality (0.198) - this node is a cross-community bridge._
- **What connects `@hush/shared`, `rxjs`, `zod` to the rest of the system?**
  _115 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Web Chat UI` be split into smaller, more focused modules?**
  _Cohesion score 0.058469945355191254 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `API Scripts` to `API Package & Drizzle Config`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `Chat Controller & Client` be split into smaller, more focused modules?**
  _Cohesion score 0.06184012066365008 - nodes in this community are weakly interconnected._
- **Why does `@nestjs/common` connect `Chat Throttlers` to `Consent Controller`, `Audit Log`, `App Module & Setup`, `Chat Integration Tests`, `Consent Repository`, `Health Module`, `Chat Module Wiring`, `Consent Guard`, `Emergency Response & ChatService`, `Chat Controller Tests`, `JSON Throttler Errors`, `API Package & Drizzle Config`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Audit Log` be split into smaller, more focused modules?**
  _Cohesion score 0.09387755102040816 - nodes in this community are weakly interconnected._