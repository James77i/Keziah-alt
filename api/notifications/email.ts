import { handleNotificationEmail } from '../../server/notificationHandlers.js';

interface ApiRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

function readHeader(headers: ApiRequest['headers'], name: string): string | undefined {
  const value = headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const result = await handleNotificationEmail({
    authHeader: readHeader(req.headers, 'authorization'),
    body: req.body,
    originHeader: readHeader(req.headers, 'origin'),
    refererHeader: readHeader(req.headers, 'referer'),
    hostHeader: readHeader(req.headers, 'x-forwarded-host') || readHeader(req.headers, 'host')
  });
  res.status(result.status).json(result.payload);
}
