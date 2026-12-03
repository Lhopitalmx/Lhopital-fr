/**
 * Purchase del F&R Shop por Conversions API. Solo con el pedido pagado y
 * desde una petición del propio comprador (cobro o página de
 * confirmación), donde hay consentimiento, IP y cookies _fbp/_fbc.
 * event_id = id del pedido, igual que el Pixel: Meta lo cuenta una vez.
 *
 * Solo servidor. Nunca lanza.
 */

import "server-only";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { ESTADOS_PAGADO, leerPedido, type Pedido } from "@/lib/pagos/pedidos";
import { PRODUCTOS } from "@/lib/tienda";
import { enviarEventoCapi, type ContextoNavegador } from "./capi";

/** Meta deduplica por event_id dentro de 48 h; después ya no se reenvía. */
const VENTANA_MS = 48 * 60 * 60 * 1000;

/** Prefijo de SKU en fr.variantes → id de producto en tienda.ts. */
const PRODUCTO_POR_SKU: [string, string][] = [
	["HEX-4011-", "hexarmor-4011"],
	["HEX-4012-", "hexarmor-4012"],
	["HEX-4014-", "hexarmor-4014"],
	["HEX-13-11006-", "hexarmor-shockwave"],
	["HEX-12-13001-", "hexarmor-mx600"],
];

function productoDeSku(sku: string): { id: string; nombre: string; categoria: string } {
	const id = PRODUCTO_POR_SKU.find(([pre]) => sku.startsWith(pre))?.[1];
	const p = id ? PRODUCTOS.find((x) => x.id === id) : undefined;
	return p ? { id: p.id, nombre: `${p.marca} ${p.nombre}`, categoria: p.categoria } : { id: sku, nombre: sku, categoria: "F&R Shop" };
}

export function datosPurchase(p: Pick<Pedido, "total" | "partidas">) {
	const contents = p.partidas.map((i) => ({ id: productoDeSku(i.sku).id, quantity: i.cantidad, item_price: i.precio }));
	return {
		content_ids: [...new Set(contents.map((c) => c.id))],
		contents,
		content_type: "product",
		value: p.total,
		currency: "MXN",
		num_items: contents.reduce((s, c) => s + c.quantity, 0),
	};
}

export function datosPurchaseGA(p: Pick<Pedido, "numero" | "total" | "envio" | "partidas">) {
	return {
		transaction_id: p.numero,
		currency: "MXN",
		value: p.total,
		shipping: p.envio,
		items: p.partidas.map((i) => {
			const prod = productoDeSku(i.sku);
			return {
				item_id: prod.id,
				item_name: prod.nombre,
				item_brand: "HexArmor",
				item_category: prod.categoria,
				item_variant: i.nombre.match(/Talla (\w+)/)?.[1],
				price: i.precio,
				quantity: i.cantidad,
			};
		}),
	};
}

export function purchaseVigente(p: Pick<Pedido, "estado" | "creado">): boolean {
	return ESTADOS_PAGADO.includes(p.estado) && Date.now() - new Date(p.creado).getTime() < VENTANA_MS;
}

export async function enviarPurchase(pedidoId: string, contexto: ContextoNavegador, pedido?: Pedido | null) {
	try {
		if (!contexto.consent) return;
		const p = pedido ?? (await leerPedido(supabaseAdmin(), pedidoId));
		if (!p || !purchaseVigente(p)) return;
		await enviarEventoCapi({
			nombre: "Purchase",
			eventId: p.id,
			contexto,
			customData: datosPurchase(p),
			persona: { email: p.email, telefono: p.telefono, nombre: p.nombre },
		});
	} catch (e) {
		console.error("[meta purchase]", pedidoId, e instanceof Error ? e.message : e);
	}
}
