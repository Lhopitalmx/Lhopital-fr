/**
 * POST /api/carrito — { skus: string[] } → datos frescos de cada línea
 * (nombre, precio, foto, existencias). Los precios que muestra el carrito
 * salen de aquí, nunca de localStorage.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseConfigurado, supabasePublico } from "@/lib/supabase/clientes";
import { resolverSkus } from "@/lib/carrito-server";

export const dynamic = "force-dynamic";

const Body = z.object({ skus: z.array(z.string().min(1).max(80)).max(50) });

export async function POST(req: Request) {
	const parsed = Body.safeParse(await req.json().catch(() => null));
	if (!parsed.success) return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
	if (!supabaseConfigurado()) return NextResponse.json({ error: "Tienda no disponible" }, { status: 503 });

	try {
		const lineas = await resolverSkus(supabasePublico(), parsed.data.skus);
		return NextResponse.json({ lineas: Object.fromEntries(lineas) }, { headers: { "Cache-Control": "no-store" } });
	} catch (e) {
		console.error("[api/carrito]", e instanceof Error ? e.message : e);
		return NextResponse.json({ error: "No se pudo cargar el carrito" }, { status: 500 });
	}
}
