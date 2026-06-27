export interface AnalyticsFilter {
  brandId: string;
  dateFrom?: Date;
  dateTo?: Date;
  promptIds?: string[];
  competitorIds?: string[];
  providerKeys?: string[];
  countryCodes?: string[];
  languageCodes?: string[];
  intentTypes?: string[];
  sourceTypes?: string[];
  aioOnly?: boolean;
  llmOnly?: boolean;
  mentionedOnly?: boolean;
  recommendedOnly?: boolean;
}

export function defaultDateRange(days = 30): { dateFrom: Date; dateTo: Date } {
  const dateTo = new Date();
  const dateFrom = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return { dateFrom, dateTo };
}

export function prevPeriod(dateFrom: Date, dateTo: Date): { dateFrom: Date; dateTo: Date } {
  const span = dateTo.getTime() - dateFrom.getTime();
  return { dateFrom: new Date(dateFrom.getTime() - span), dateTo: new Date(dateFrom) };
}
