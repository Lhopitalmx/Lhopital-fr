/**
 * Cliente de Supabase con la sesión del admin (cookies). Solo sirve para
 * saber quién inició sesión; los datos de FR se leen con supabaseAdmin().
 */

import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createSupabaseSesion() {
	const cookieStore = await cookies();
	return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
		cookies: {
			getAll() {
				return cookieStore.getAll();
			},
			setAll(cookiesToSet) {
				try {
					cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
				} catch {
					// Server Component: el middleware ya refresca la sesión.
				}
			},
		},
	});
}
