import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher(["/dashboard(.*)", "/(app)/dashboard(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (req.nextUrl.pathname === "/not-authorized") {
    return NextResponse.next();
  }

  if (isProtectedRoute(req)) {
    auth.protect();

    const { userId } = await auth();
    if (userId) {
      const authorizedCookie = req.cookies.get("nozel-authorized")?.value;
      if (authorizedCookie !== "1") {
        const { data, error } = await supabaseAdmin
          .from("users")
          .select("id")
          .eq("id", userId)
          .single();

        if (error || !data) {
          const url = new URL("/not-authorized", req.url);
          return NextResponse.redirect(url);
        }

        const response = NextResponse.next();
        response.cookies.set("nozel-authorized", "1", { maxAge: 300, path: "/" });
        return response;
      }
    }
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/api/:path*",
    "/trpc/:path*",
  ],
};
