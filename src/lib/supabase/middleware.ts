import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/auth", "/admin/login"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and getUser: it refreshes the session.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  // If the auth user was deleted or the session is otherwise invalid,
  // do not treat the JWT as a valid Player/Admin session.
  const authenticatedUser = authError ? null : user;

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  const isAdminPath = path === "/admin" || path.startsWith("/admin/");

  if (!authenticatedUser && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = isAdminPath ? "/admin/login" : "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (isAdminPath && !isPublic && authenticatedUser?.app_metadata?.role !== "admin") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Player and Admin use the same Supabase project, so an Admin email session
  // can otherwise look like a valid Player session on "/". Keep the two entry
  // points separate: Admin sessions go to Admin, while "/login" remains available
  // so the user can explicitly switch to LINE Player login.
  const isAdminUser = authenticatedUser?.app_metadata?.role === "admin";

  if (isAdminUser && !isAdminPath && path !== "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (authenticatedUser && path === "/login" && !isAdminUser) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
