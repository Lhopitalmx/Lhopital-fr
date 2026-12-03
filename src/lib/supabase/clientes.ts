/**
 * Clientes de Supabase para el F&R Shop. Todo lo de FR vive en el esquema
 * `fr` del proyecto de Supabase de Lhopital (el mismo de moto), para que la
 * contabilidad y el ERP junten las dos unidades de negocio.
 *
 * Solo servidor.
 */

import "server-only";
import { createClient } from "@supabase/supabase-js";

const opciones = {
	db: { schema: "fr" },
	auth: { persistSession: false, autoRefreshToken: false },
} as const;

export function supabaseConfigurado(): boolean {
	return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** Lectura pública (anon): solo catálogo y existencias, protegido por RLS. */
export function supabasePublico() {
	return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opciones);
}

/**
 * Service role: ignora RLS. Solo para rutas de servidor de confianza
 * (checkout, cobro, webhook, cron). Nunca importar desde un componente cliente.
 */
export function supabaseAdmin() {
	const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
	if (!key) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
	return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, opciones);
}

/** Cliente apuntando al esquema `fr` (para tipar funciones que reciben uno). */
export type ClienteFR = ReturnType<typeof supabasePublico>;
