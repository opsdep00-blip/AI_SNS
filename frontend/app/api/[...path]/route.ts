import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RAW_BACKEND_BASE = (
  process.env.BACKEND_API_BASE ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000/api"
).trim();
const BACKEND_API_BASE = RAW_BACKEND_BASE.replace(/\/$/, "");
const ALLOWED_METHODS = new Set([
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
]);

const normalizeSegments = (segments: readonly string[] | undefined) =>
  (segments ?? [])
    .map((segment) => segment.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean);

const toPathArray = (raw: string | string[] | undefined) => {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === "string" && raw.length > 0) {
    return [raw];
  }
  return [];
};

type NextRouteContext = {
  params: Promise<Record<string, string | string[] | undefined>>;
};

type ProxyRouteContext = { params: { path: string[] } };

const resolveRouteContext = async (
  context: NextRouteContext
): Promise<ProxyRouteContext> => {
  const rawParams = context?.params ? await context.params : undefined;
  return {
    params: {
      path: normalizeSegments(toPathArray(rawParams?.path)),
    },
  };
};

async function proxyRequest(request: NextRequest, context: ProxyRouteContext) {
  if (!BACKEND_API_BASE || !/^https?:\/\//.test(BACKEND_API_BASE)) {
    console.error("backend api base is not configured or is not absolute", {
      BACKEND_API_BASE,
    });
    return new Response("Backend API base is not configured", { status: 500 });
  }

  if (!ALLOWED_METHODS.has(request.method)) {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const pathSegments = context.params.path;
  const incomingUrl = new URL(request.url);
  const joinedPath = pathSegments.filter(Boolean).join("/");
  const preserveTrailingSlash = incomingUrl.pathname.endsWith("/");
  const backendPath = joinedPath
    ? `${joinedPath}/`
    : preserveTrailingSlash
      ? "/"
      : "";
  const targetUrl = new URL(backendPath, `${BACKEND_API_BASE}/`);
  targetUrl.search = incomingUrl.search;

  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("content-length");
  headers.set("accept-encoding", "identity");
  headers.set("x-forwarded-proto", incomingUrl.protocol.replace(/:$/, ""));
  headers.set("x-forwarded-host", incomingUrl.host);

  let body: BodyInit | undefined;
  if (
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.method !== "OPTIONS"
  ) {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > 0) {
      body = Buffer.from(bytes);
    }
  }

  const upstreamResponse = await fetch(targetUrl, {
    method: request.method,
    headers,
    body,
    redirect: "follow",
    cache: "no-store",
  });

  const responseHeaders = new Headers(upstreamResponse.headers);
  responseHeaders.delete("transfer-encoding");
  responseHeaders.delete("content-length");

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    headers: responseHeaders,
  });
}

export async function GET(request: NextRequest, context: NextRouteContext) {
  return proxyRequest(request, await resolveRouteContext(context));
}

export async function HEAD(request: NextRequest, context: NextRouteContext) {
  return proxyRequest(request, await resolveRouteContext(context));
}

export async function POST(request: NextRequest, context: NextRouteContext) {
  return proxyRequest(request, await resolveRouteContext(context));
}

export async function PUT(request: NextRequest, context: NextRouteContext) {
  return proxyRequest(request, await resolveRouteContext(context));
}

export async function PATCH(request: NextRequest, context: NextRouteContext) {
  return proxyRequest(request, await resolveRouteContext(context));
}

export async function DELETE(request: NextRequest, context: NextRouteContext) {
  return proxyRequest(request, await resolveRouteContext(context));
}

export async function OPTIONS(request: NextRequest, context: NextRouteContext) {
  return proxyRequest(request, await resolveRouteContext(context));
}
