/**
 * POST /api/meta/event — copia de servidor (Conversions API) de PageView y
 * ViewContent, con el mismo event_id que el Pixel para deduplicar.
 *
 * - AddToCart e InitiateCheckout (F&R Shop): precio y nombre se vuelven a
 *   leer de Supabase por SKU; los del navegador no se usan.
 * - Lead lo manda /api/contact al enviarse el formulario, nunca desde aquí.
 * - Purchase lo mandan el cobro y la página de confirmación, nunca desde aquí.
 * - Requiere la cookie de consentimiento y que la petición venga del sitio.
 * - La línea de ViewContent sale de la URL (lista blanca), no del navegador.
 * - Siempre responde 204: un fallo de Meta no afecta la página.
 */

import { NextResponse, after } from "next/server";
import { cookies, headers } from "next/headers";
import { contextoDesde, enviarEventoCapi, metaConfigurado } from "@/lib/meta/capi";
import { lineaDeRuta } from "@/lib/lineas";
import { supabaseConfigurado, supabasePublico } from "@/lib/supabase/clientes";
import { resolverSkus } from "@/lib/carrito-server";

const EVENTOS = ["PageView", "ViewContent", "AddToCart", "InitiateCheckout"] as const;
type EventoPermitido = (typeof EVENTOS)[number];

export const dynamic = "force-dynamic";

const vacio = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
	if (!metaConfigurado()) return vacio();

	const hs = await headers();
	const host = hs.get("host");
	const origen = hs.get("origin");
	if (!host || (origen && new URL(origen).host !== host)) return vacio();

	const b = (await req.json().catch(() => null)) as {
		event_name?: unknown;
		event_id?: unknown;
		event_source_url?: unknown;
		items?: unknown;
	} | null;
	if (!b || !EVENTOS.includes(b.event_name as EventoPermitido)) return vacio();
	if (typeof b.event_id !== "string" || b.event_id.length < 8 || b.event_id.length > 80) return vacio();

	// La URL del evento debe ser de este mismo sitio
	let url: URL | null = null;
	if (typeof b.event_source_url === "string" && b.event_source_url.length <= 2000) {
		try {
			const u = new URL(b.event_source_url);
			if (u.host === host) url = u;
		} catch {
			// ignorar
		}
	}

	const contexto = contextoDesde(await cookies(), hs, url?.toString() ?? null);
	if (!contexto.consent) return vacio();

	let customData: Record<string, unknown> | undefined;
	if (b.event_name === "ViewContent") {
		const linea = url ? lineaDeRuta(url.pathname) : null;
		if (!linea) return vacio();
		customData = {
			content_ids: [linea.id],
			content_name: linea.nombre,
			content_category: linea.categoria,
			content_type: linea.tipo === "producto" ? "product" : "product_group",
		};
	}

	if (b.event_name === "AddToCart" || b.event_name === "InitiateCheckout") {
		customData = await datosCarrito(b.items);
		if (!customData) return vacio();
	}

	const nombre = b.event_name as EventoPermitido;
	const eventId = b.event_id;
	after(() => enviarEventoCapi({ nombre, eventId, contexto, customData }));
	return vacio();
}

/** content_ids/contents/value con precios de Supabase. null si no hay nada válido. */
async function datosCarrito(items: unknown): Promise<Record<string, unknown> | undefined> {
	if (!Array.isArray(items) || !supabaseConfigurado()) return undefined;
	const qty = new Map<string, number>();
	for (const it of items.slice(0, 50)) {
		const { sku, qty: q } = (it ?? {}) as { sku?: unknown; qty?: unknown };
		const n = Math.floor(Number(q));
		if (typeof sku === "string" && sku.length <= 80 && n >= 1 && n <= 99) qty.set(sku, (qty.get(sku) ?? 0) + n);
	}
	if (qty.size === 0) return undefined;
	try {
		const lineas = await resolverSkus(supabasePublico(), [...qty.keys()]);
		const contents = [...lineas.values()].map((l) => ({
			id: l.productoId,
			quantity: qty.get(l.sku) ?? 1,
			item_price: l.precio,
		}));
		if (contents.length === 0) return undefined;
		return {
			content_ids: [...new Set(contents.map((c) => c.id))],
			contents,
			content_type: "product",
			currency: "MXN",
			value: contents.reduce((s, c) => s + c.item_price * c.quantity, 0),
			num_items: contents.reduce((s, c) => s + c.quantity, 0),
		};
	} catch {
		return undefined;
	}
}
