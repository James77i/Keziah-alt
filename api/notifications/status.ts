import { getEmailProviderStatus } from '../../server/notificationHandlers.js';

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

  try {
    res.status(200).json(getEmailProviderStatus());
  } catch (err) {
    res.status(500).json({
      configured: false,
      provider: 'none',
      error: err instanceof Error ? err.message : 'Unable to inspect email status.'
    });
  }
}
