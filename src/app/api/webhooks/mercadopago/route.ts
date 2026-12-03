/**
 * POST /api/webhooks/mercadopago — evento "Order (Mercado Pago)" del F&R Shop.
 *
 * La app de Mercado Pago es la misma de moto, así que el aviso llega primero
 * a lhopital.mx; su webhook reconoce external_reference "fr_<uuid>" y lo
 * reenvía aquí tal cual (mismos headers y cuerpo), con la misma firma.
 *
 * 1. Valida x-signature (401 si no cuadra).
 * 2. Registra el evento en fr.mp_webhook_eventos (x-request-id único).
 * 3. No confía en el cuerpo: consulta GET /v1/orders/{id} a MP.
 * 4. Busca el pedido por external_reference y verifica que el monto pagado
 *    sea igual al total.
 * 5. processed/accredited → confirmarPago · canceled/failed → liberar_stock
 *    (expired → cancelada) · refunded → reembolsada.
 */

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { mpWebhookSecret, pedidoDeReferencia } from "@/lib/pagos/config";
import { firmaValida } from "@/lib/pagos/mp-webhook";
import { clasificarOrden, obtenerOrden } from "@/lib/pagos/mp-orders";
import { confirmarPago } from "@/lib/pagos/confirmar";
import { avisoInterno } from "@/lib/pagos/correos";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
	const url = new URL(req.url);
	const requestId = req.headers.get("x-request-id");
	const firma = req.headers.get("x-signature");
	const secret = mpWebhookSecret();
	if (!secret) {
		console.error("[webhook mp] falta MP_WEBHOOK_SECRET");
		return NextResponse.json({ error: "not configured" }, { status: 500 });
	}

	const raw = await req.text();
	let body: { type?: string; action?: string; data?: { id?: string } } = {};
	try {
		body = raw ? JSON.parse(raw) : {};
	} catch {
		// cuerpo inválido: la firma decide igual
	}
	const dataId = url.searchParams.get("data.id") ?? body.data?.id ?? null;

	if (!firmaValida({ secret, header: firma, requestId, dataId })) {
		return NextResponse.json({ error: "invalid signature" }, { status: 401 });
	}

	const supabase = supabaseAdmin();
	const tipo = url.searchParams.get("type") ?? body.type ?? null;

	const { data: evento, error: errEvento } = await supabase
		.from("mp_webhook_eventos")
		.insert({ request_id: requestId ?? `${dataId}:${firma}`, mp_order_id: dataId, action: body.action ?? tipo, payload: body })
		.select("id")
		.single();
	if (errEvento) {
		if (errEvento.code === "23505") return NextResponse.json({ ok: true, duplicado: true });
		console.error("[webhook mp] registro", errEvento.message);
		return NextResponse.json({ error: "db" }, { status: 500 });
	}
	const cerrar = (error: string | null = null) =>
		supabase.from("mp_webhook_eventos").update({ processed_at: new Date().toISOString(), error }).eq("id", evento.id);

	try {
		if (tipo !== "order" || !dataId) {
			await cerrar("ignorado: no es evento de order");
			return NextResponse.json({ ok: true, ignorado: true });
		}

		const mpOrden = await obtenerOrden(dataId);
		if (!mpOrden) {
			await cerrar(`order ${dataId} no existe en Mercado Pago`);
			return NextResponse.json({ ok: true, sinOrden: true });
		}

		const pedidoId = pedidoDeReferencia(mpOrden.external_reference);
		const { data: pedido } = pedidoId
			? await supabase.from("pedidos").select("id, numero_orden, estado, total, mp_order_id").eq("id", pedidoId).maybeSingle()
			: { data: null };
		if (!pedido) {
			await cerrar(`pedido no encontrado (external_reference=${mpOrden.external_reference ?? "—"})`);
			return NextResponse.json({ ok: true });
		}

		const pago = mpOrden.transactions?.payments?.[0];
		const { resultado, detalle } = clasificarOrden(mpOrden);
		const esUltimoIntento = !pedido.mp_order_id || pedido.mp_order_id === mpOrden.id;

		if (resultado === "approved") {
			const pagado = Number(mpOrden.total_paid_amount ?? pago?.paid_amount ?? mpOrden.total_amount);
			if (Math.abs(pagado - Number(pedido.total)) > 0.009) {
				await cerrar(`monto pagado ${pagado} ≠ total ${pedido.total}`);
				await avisoInterno(
					`F&R Shop · Revisar pedido ${pedido.numero_orden}: monto no coincide`,
					`Mercado Pago reporta ${pagado} MXN pagados (order ${mpOrden.id}), pero el pedido ${pedido.numero_orden} es por ${pedido.total} MXN. No se confirmó automáticamente.`
				);
				return NextResponse.json({ ok: true });
			}
			await confirmarPago(pedido.id, { orderId: mpOrden.id, paymentId: pago?.id, status: mpOrden.status, statusDetail: detalle });
		} else if (mpOrden.status === "refunded") {
			await supabase
				.from("pedidos")
				.update({ estado: "reembolsada", mp_status: "refunded", mp_status_detail: detalle })
				.eq("id", pedido.id)
				.eq("estado", "pagada");
		} else if (resultado === "rejected" && esUltimoIntento && pedido.estado === "pago_pendiente") {
			await supabase.rpc("liberar_stock", { p_pedido_id: pedido.id });
			await supabase
				.from("pedidos")
				.update({ mp_status: mpOrden.status, mp_status_detail: detalle, ...(detalle === "expired" ? { estado: "cancelada" } : {}) })
				.eq("id", pedido.id)
				.eq("estado", "pago_pendiente");
		}
		// pending (processing / action_required): nada; llegará otro aviso.

		await cerrar();
		return NextResponse.json({ ok: true });
	} catch (e) {
		const msg = e instanceof Error ? e.message : String(e);
		console.error("[webhook mp]", dataId, msg);
		await cerrar(msg);
		// Permite que MP reintente: libera el request_id.
		await supabase.from("mp_webhook_eventos").update({ request_id: `${requestId}:fallo:${Date.now()}` }).eq("id", evento.id);
		return NextResponse.json({ error: "processing" }, { status: 500 });
	}
}
