// The only Better Auth endpoints Flimsy exposes. Everything else it ships (password reset, profile changes, its own
// verification links, ...) answers 404. A slice that needs another endpoint adds it here.
import { getAuth } from "./auth";
import { getDb } from "./db";
import { parseSignIn, parseSignUp } from "./input";

const failure = (status: number, code: string, message: string): Response =>
  Response.json({ code, message }, { status });

const notFound = (): Response => new Response(null, { status: 404 });

const withBody = (request: Request, body: unknown): Request => {
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.set("content-type", "application/json");
  return new Request(request.url, { method: request.method, headers, body: JSON.stringify(body) });
};

const readJson = async (request: Request): Promise<unknown> => {
  try {
    return await request.json();
  } catch {
    return null;
  }
};

const userExists = async (column: "id" | "email", value: string): Promise<boolean> =>
  Boolean(await getDb().selectFrom("user").select("id").where(column, "=", value).executeTakeFirst());

// Temporary until S010b (S010a-AC8, AC9). With email verification required, Better Auth answers a duplicate sign-up
// with a made-up user; a concurrent one that loses at the unique constraint gets FAILED_TO_CREATE_USER.
const isDuplicateSignUp = async (response: Response, email: string): Promise<boolean> => {
  if (response.status !== 200 && response.status !== 422) return false;
  const body = (await response.clone().json()) as { code?: string; user?: { id: string } };
  if (response.status === 200) return Boolean(body.user) && !(await userExists("id", body.user!.id));
  return body.code === "FAILED_TO_CREATE_USER" && (await userExists("email", email));
};

const signUp = async (request: Request): Promise<Response> => {
  const input = parseSignUp(await readJson(request));
  if (!input.ok) return failure(400, input.code, input.message);
  const response = await getAuth().handler(withBody(request, input.body));
  return (await isDuplicateSignUp(response, input.body.email))
    ? failure(422, "USER_ALREADY_EXISTS", "User already exists")
    : response;
};

const signIn = async (request: Request): Promise<Response> => {
  const input = parseSignIn(await readJson(request));
  if (!input.ok) return failure(input.code === "INVALID_EMAIL" ? 400 : 401, input.code, input.message);
  return getAuth().handler(withBody(request, input.body));
};

type Handler = (request: Request) => Promise<Response>;

const passThrough: Handler = (request) => getAuth().handler(request);

const ROUTES: Record<string, Handler> = {
  "GET /api/auth/get-session": passThrough,
  "POST /api/auth/sign-up/email": signUp,
  "POST /api/auth/sign-in/email": signIn,
  "POST /api/auth/sign-out": passThrough,
};

// The session token is what the HttpOnly cookie protects, so no response body hands it to scripts in the page. Better
// Auth puts it at `token` (sign-in) and `session.token` (get-session); this covers every exposed route.
const withoutToken = async (response: Response): Promise<Response> => {
  if (!response.ok) return response;
  const body = (await response.clone().json()) as { token?: unknown; session?: { token?: unknown } } | null;
  if (!body) return response;
  delete body.token;
  delete body.session?.token;
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return Response.json(body, { status: response.status, headers });
};

export const handleAuth: Handler = async (request) => {
  const handler = ROUTES[`${request.method} ${new URL(request.url).pathname}`];
  return handler ? withoutToken(await handler(request)) : notFound();
};
