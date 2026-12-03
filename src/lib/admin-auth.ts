/**
 * Acceso al admin del F&R Shop: las mismas cuentas de Supabase Auth que el
 * admin de moto (mismo proyecto), filtradas por la lista ADMIN_ALLOWED_EMAILS.
 */

import "server-only";
import { createSupabaseSesion } from "@/lib/supabase/sesion";

export function correosAdmin(): string[] {
	return (process.env.ADMIN_ALLOWED_EMAILS ?? "")
		.split(",")
		.map((e) => e.trim().toLowerCase())
		.filter(Boolean);
}

export function esCorreoAdmin(email: string | null | undefined): boolean {
	if (!email) return false;
	return correosAdmin().includes(email.trim().toLowerCase());
}

/** Usuario admin de esta petición, o null. Cada acción del admin lo vuelve a revisar. */
export async function usuarioAdmin(): Promise<{ id: string; email: string } | null> {
	const supabase = await createSupabaseSesion();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user?.email || !esCorreoAdmin(user.email)) return null;
	return { id: user.id, email: user.email };
}
