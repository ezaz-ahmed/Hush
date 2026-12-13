import { existsSync, readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';
import { validateEnv } from '../config/env.js';
import * as schema from '../database/schema.js';
import { VoyageEmbeddingProvider } from '../embedding/voyage-embedding-provider.js';
import { AnthropicLlmProvider } from '../llm/anthropic-llm-provider.js';
import { parseDatasets } from './dataset.js';
import { evalErrorMessage } from './errors.js';
import { summarize } from './metrics.js';
import { withEvalPipeline } from './pipeline.js';
import { runEval } from './run.js';

// Same as run-ingest.ts: loadEnvFile never overrides vars already set in the process.
if (existsSync('.env')) process.loadEnvFile('.env');

const fmt = (n: number | null) => (n === null ? '-' : n.toFixed(2));

async function main(): Promise<void> {
  // Before anything else, so no pool is opened: evals write to whatever DATABASE_URL points at.
  if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new Error('evals: refusing to run with NODE_ENV=production');
  }
  const env = validateEnv(process.env);
  if (!env.ANTHROPIC_API_KEY)
    throw new Error('Invalid env: ANTHROPIC_API_KEY is required for eval');
  if (!env.VOYAGE_API_KEY) throw new Error('Invalid env: VOYAGE_API_KEY is required for eval');

  // Eval-only, so parsed here rather than in the API's envSchema.
  const delayMs = z.coerce
    .number()
    .int()
    .min(0)
    .default(0)
    .parse(process.env.EVAL_CASE_DELAY_MS?.trim() || undefined);

  const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
  const datasetDir = join(repoRoot, 'evals/datasets');
  const files = readdirSync(datasetDir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort();
  if (files.length === 0) throw new Error('evals: no datasets in evals/datasets');
  const cases = parseDatasets(
    files.map((f) => ({ file: f, text: readFileSync(join(datasetDir, f), 'utf8') })),
  );

  const llm = new AnthropicLlmProvider({
    apiKey: env.ANTHROPIC_API_KEY,
    model: env.ANTHROPIC_MODEL,
  });
  const embedder = new VoyageEmbeddingProvider({ apiKey: env.VOYAGE_API_KEY });
  const startedAt = new Date().toISOString();
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  try {
    const db = drizzle({ client: pool, schema });
    const results = await withEvalPipeline(db, llm, embedder, (ask, retrieveSources) =>
      runEval(cases, ask, { retrieveSources, delayMs }),
    );
    const summary = summarize(results);

    console.table(
      Object.fromEntries(
        Object.entries(summary.byCategory).map(([k, v]) => [
          k,
          {
            passed: v.passed,
            total: v.total,
            kindAccuracy: v.kindAccuracy.toFixed(2),
            scored: v.retrieval.scored,
            'recall@5': fmt(v.retrieval.recallAt5),
            MRR: fmt(v.retrieval.mrr),
          },
        ]),
      ),
    );
    console.log(
      `kind accuracy ${summary.kindAccuracy.toFixed(2)} (${summary.passed}/${summary.total}), ${summary.errors} errors`,
    );
    const r = summary.retrieval;
    console.log(
      `retrieval recall@5 ${fmt(r.recallAt5)} MRR ${fmt(r.mrr)} (${r.scored} scored, ${r.errors} errors)`,
    );

    const outDir = join(repoRoot, 'evals/results');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
      join(outDir, 'latest.json'),
      JSON.stringify({ startedAt, model: llm.model, datasets: files, summary, results }, null, 2) +
        '\n',
    );
  } finally {
    await pool.end();
  }
}

try {
  await main();
} catch (err) {
  console.error(evalErrorMessage(err));
  process.exitCode = 1;
}
