export interface GenerateReportJob {
  profile_id: string;
  user_id: string;
  report_type: 'weekly' | 'monthly';
  period: string; // '2026-W14' or '2026-04'
}

export interface ReportGeneratedJob {
  profile_id: string;
  report_type: 'weekly' | 'monthly';
  period: string;
  cache_key: string;
}
