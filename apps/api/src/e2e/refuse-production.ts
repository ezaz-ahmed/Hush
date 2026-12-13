/** The e2e server swaps in mock providers, so it must never run as production. Same check as seed and eval. */
export function refuseProduction(env: { NODE_ENV?: string | undefined }): void {
  if (env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new Error('e2e server: refusing to run with NODE_ENV=production');
  }
}
