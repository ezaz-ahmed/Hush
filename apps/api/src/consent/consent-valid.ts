export interface ConsentRow {
  noticeVersion: string;
  withdrawnAt: Date | null;
}

/** Valid = the user's latest grant is not withdrawn and is for the current notice. */
export const isConsentValid = (latest: ConsentRow | undefined, currentVersion: string): boolean =>
  latest !== undefined && latest.withdrawnAt === null && latest.noticeVersion === currentVersion;
