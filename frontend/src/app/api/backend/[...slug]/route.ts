import { type NextRequest } from 'next/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL!;

type Context = { params: Promise<{ slug: string[] }> };

async function proxy(request: NextRequest, { params }: Context): Promise<Response> {
  const { slug } = await params;
  const path = slug.join('/');
  const backendUrl = new URL(path + request.nextUrl.search, API_URL);
  const proxyRequest = new Request(backendUrl, request);

  try {
    return await fetch(proxyRequest);
  } catch {
    return new Response('Backend unavailable', { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const PUT = proxy;
