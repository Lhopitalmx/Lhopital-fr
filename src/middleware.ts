import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Protege /admin: sesión de Supabase y correo en ADMIN_ALLOWED_EMAILS. */
function esCorreoAdmin(email: string | undefined): boolean {
	if (!email) return false;
	return (process.env.ADMIN_ALLOWED_EMAILS ?? "")
		.split(",")
		.map((e) => e.trim().toLowerCase())
		.includes(email.toLowerCase());
}

export async function middleware(request: NextRequest) {
	let response = NextResponse.next({ request });

	const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
		cookies: {
			getAll() {
				return request.cookies.getAll();
			},
			setAll(cookiesToSet) {
				cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
				response = NextResponse.next({ request });
				cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
			},
		},
	});

	const {
		data: { user },
	} = await supabase.auth.getUser();
	const autorizado = Boolean(user && esCorreoAdmin(user.email));
	const enLogin = request.nextUrl.pathname === "/admin/login";

	if (!enLogin && !autorizado) {
		const url = request.nextUrl.clone();
		url.pathname = "/admin/login";
		url.search = "";
		return NextResponse.redirect(url);
	}
	if (enLogin && autorizado) {
		const url = request.nextUrl.clone();
		url.pathname = "/admin/pedidos";
		return NextResponse.redirect(url);
	}

	response.headers.set("X-Robots-Tag", "noindex, nofollow");
	return response;
}

export const config = {
	matcher: ["/admin/:path*"],
};
