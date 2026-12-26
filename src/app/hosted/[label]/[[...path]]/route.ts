import type { NextRequest } from 'next/server';
import { serveSite, sitesHostPage } from '@/features/hosting/serve';

/** Reachable only through the sites host: src/proxy.ts writes the name of the site and the address into the request. */
export async function GET(req: NextRequest, { params }: RouteContext<'/hosted/[label]/[[...path]]'>): Promise<Response> {
  const { label } = await params;
  return label === '_' ? sitesHostPage() : serveSite(label, req.headers.get('x-kc-path') ?? '/', req.headers);
}
