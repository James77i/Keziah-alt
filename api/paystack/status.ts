import { getSupabaseConfig } from '../../server/paystackHandlers.js';

interface ApiRequest {
  method?: string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

export default function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const cfg = getSupabaseConfig();
  const paystackConfigured = Boolean(cfg.paystackSecretKey);
  const supabaseServiceRoleConfigured = Boolean(cfg.serviceRoleKey);
  res.status(200).json({
    paystackConfigured,
    supabaseServiceRoleConfigured,
    ready: paystackConfigured && supabaseServiceRoleConfigured
  });
}
