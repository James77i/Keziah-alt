import type { IncomingMessage } from 'node:http';
import { handlePaystackWebhook } from '../../server/paystackHandlers.js';

export const config = {
  api: {
    bodyParser: false
  }
};

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

async function readRawBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req: IncomingMessage, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawBody = await readRawBody(req);
  const sigHeader = req.headers['x-paystack-signature'];
  const signature = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
  const result = await handlePaystackWebhook({ rawBody, signatureHeader: signature });
  res.status(result.status).json(result.payload);
}
