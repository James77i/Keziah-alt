import { handlePaystackInitialize } from '../../server/paystackHandlers.js';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

function getHeader(headers: ApiRequest['headers'], key: string): string | undefined {
  const val = headers[key.toLowerCase()];
  return Array.isArray(val) ? val[0] : val;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const result = await handlePaystackInitialize({
    authHeader: getHeader(req.headers, 'authorization'),
    body: req.body,
    originHeader: getHeader(req.headers, 'origin'),
    refererHeader: getHeader(req.headers, 'referer'),
    hostHeader: getHeader(req.headers, 'x-forwarded-host') || getHeader(req.headers, 'host')
  });
  res.status(result.status).json(result.payload);
}
