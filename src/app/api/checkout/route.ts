/**
 * POST /api/checkout — crea el pedido del F&R Shop en `pago_pendiente`.
 *
 * 1. Valida con zod.
 * 2. Relee precio y existencias de cada SKU en Supabase; rechaza lo que ya
 *    no esté disponible o rebase las existencias (mensaje por producto).
 * 3. Calcula subtotal + envío ($200 fijo) aquí, nunca en el navegador.
 * 4. Inserta el pedido y sus partidas con precios del servidor y guarda la
 *    aceptación de términos y los datos de factura (si los pidió).
 *
 * No descuenta existencias: se apartan al cobrar (reservar_stock).
 */

import { NextResponse, after } from "next/server";
import { z } from "zod";
import { CheckoutSchema } from "@/lib/checkout-schema";
import { supabaseAdmin, supabaseConfigurado } from "@/lib/supabase/clientes";
import { resolverSkus, type LineaResuelta } from "@/lib/carrito-server";
import { ENVIO_MXN } from "@/lib/tienda";
import { pagosEnLineaActivos, VERSION_TERMINOS } from "@/lib/pagos/config";
import { firmarOrden, nombreCookieOrden, OPCIONES_COOKIE_ORDEN } from "@/lib/pagos/acceso";
import { correosPedidoApartado } from "@/lib/pagos/correos";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
	return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
	const parsed = CheckoutSchema.safeParse(await req.json().catch(() => null));
	if (!parsed.success) {
		return json({ error: "Revise los datos del formulario.", campos: z.flattenError(parsed.error).fieldErrors }, 400);
	}
	if (!supabaseConfigurado() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
		return json({ error: "La tienda no está disponible en este momento." }, 503);
	}
	const d = parsed.data;
	const supabase = supabaseAdmin();

	const qtyPorSku = new Map<string, number>();
	for (const it of d.items) qtyPorSku.set(it.sku, (qtyPorSku.get(it.sku) ?? 0) + it.qty);

	let catalogo: Map<string, LineaResuelta>;
	try {
		catalogo = await resolverSkus(supabase, [...qtyPorSku.keys()]);
	} catch (e) {
		console.error("[checkout] catálogo", e instanceof Error ? e.message : e);
		return json({ error: "No pudimos verificar existencias. Intente de nuevo." }, 503);
	}

	const errores: { sku: string; nombre: string; mensaje: string }[] = [];
	const partidas: { linea: LineaResuelta; qty: number }[] = [];
	for (const [sku, qty] of qtyPorSku) {
		const l = catalogo.get(sku);
		const nombre = l ? `${l.nombre}${l.detalle ? ` · ${l.detalle}` : ""}` : sku;
		if (!l) errores.push({ sku, nombre, mensaje: "Este producto ya no está en el catálogo." });
		else if (!l.disponible) errores.push({ sku, nombre, mensaje: "Ya no hay existencias." });
		else if (qty > l.maxCantidad)
			errores.push({ sku, nombre, mensaje: `Solo ${l.maxCantidad === 1 ? "queda 1" : `quedan ${l.maxCantidad}`}.` });
		else partidas.push({ linea: l, qty });
	}
	if (errores.length) return json({ error: "Algunos productos cambiaron de disponibilidad.", productos: errores }, 409);

	const subtotal = partidas.reduce((s, p) => s + p.linea.precio * p.qty, 0);
	const envio = ENVIO_MXN;
	const total = subtotal + envio;
	const f = d.requiereFactura ? d.factura : undefined;

	const { data: pedido, error: errPedido } = await supabase
		.from("pedidos")
		.insert({
			estado: "pago_pendiente",
			canal: "online",
			email: d.email,
			nombre: d.nombre,
			telefono: d.telefono,
			direccion_envio: {
				nombre_completo: d.nombre,
				telefono: d.telefono,
				calle: d.direccion.calle,
				colonia: d.direccion.colonia,
				alcaldia_municipio: d.direccion.alcaldia,
				ciudad: d.direccion.ciudad,
				estado: d.direccion.estado,
				cp: d.direccion.cp,
				referencias: d.direccion.referencias || null,
			},
			subtotal,
			descuento: 0,
			envio,
			total,
			requiere_factura: Boolean(f),
			factura_rfc: f?.rfc ?? null,
			factura_razon_social: f?.razonSocial ?? null,
			factura_regimen_fiscal: f?.regimen ?? null,
			factura_uso_cfdi: f?.usoCfdi ?? null,
			factura_cp: f?.cp ?? null,
			factura_email: f ? f.email || d.email : null,
			notas_cliente: d.notas || null,
			acepto_terminos_at: new Date().toISOString(),
			version_terminos: VERSION_TERMINOS,
		})
		.select("id, numero_orden")
		.single();

	if (errPedido || !pedido) {
		console.error("[checkout] pedido", errPedido?.message);
		return json({ error: "No pudimos crear su pedido. Intente de nuevo." }, 500);
	}

	const { error: errItems } = await supabase.from("pedido_items").insert(
		partidas.map(({ linea, qty }) => ({
			pedido_id: pedido.id,
			variante_id: linea.varianteId,
			sku_snapshot: linea.sku,
			nombre_snapshot: linea.detalle ? `${linea.nombre} · ${linea.detalle}` : linea.nombre,
			precio_unitario: linea.precio,
			cantidad: qty,
			subtotal: linea.precio * qty,
		}))
	);
	if (errItems) {
		console.error("[checkout] partidas", errItems.message);
		// Sin transacciones vía REST: se borra el pedido para no dejarlo huérfano.
		await supabase.from("pedidos").delete().eq("id", pedido.id);
		return json({ error: "No pudimos crear su pedido. Intente de nuevo." }, 500);
	}

	// Cobro en línea en pausa: acuse al cliente y aviso al equipo para contactarlo.
	if (!pagosEnLineaActivos()) after(() => correosPedidoApartado(pedido.id));

	// Solo este navegador podrá abrir la página de pago del pedido.
	const res = json({ pedido: pedido.id, numero: pedido.numero_orden });
	res.cookies.set(nombreCookieOrden(pedido.id), firmarOrden(pedido.id), OPCIONES_COOKIE_ORDEN);
	return res;
}
