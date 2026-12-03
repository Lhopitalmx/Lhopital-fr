/**
 * POST /api/pagos/procesar — cobra un pedido del F&R Shop con la API de
 * Orders de Mercado Pago (misma cuenta y app que moto).
 *
 * 1. Valida cuerpo (zod) y cookie del pedido; debe estar en `pago_pendiente`.
 * 2. iniciar_intento_pago: suma un intento y bloquea un segundo envío
 *    simultáneo. Idempotency key = `fr-${pedido}-${intento}`.
 * 3. reservar_stock: si algo ya se vendió, 409 y NO se cobra.
 * 4. Cobra el total guardado en Supabase (nunca el del navegador).
 * 5. Aprobado → confirmarPago · Rechazado → liberar_stock · Pendiente →
 *    se queda apartado y lo cierra el webhook (o el cron).
 */

import { NextResponse, after } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { esUuid, nombreCookieOrden, verificarFirmaOrden } from "@/lib/pagos/acceso";
import { crearOrdenTarjeta, mensajeRechazo } from "@/lib/pagos/mp-orders";
import { mpMaxInstallments, pagosEnLineaActivos, referenciaMP } from "@/lib/pagos/config";
import { confirmarPago } from "@/lib/pagos/confirmar";
import { avisoInterno } from "@/lib/pagos/correos";
import { contextoDesde } from "@/lib/meta/capi";
import { enviarPurchase } from "@/lib/meta/compra";

export const dynamic = "force-dynamic";

const Body = z.object({
	pedidoId: z.string().refine(esUuid, "Pedido inválido"),
	token: z.string().min(16).max(200),
	payment_method_id: z.string().min(2).max(40),
	payment_type: z.enum(["credit_card", "debit_card"]).catch("credit_card"),
	installments: z.coerce.number().int().min(1).max(24).catch(1),
	payer: z.object({ email: z.string().email().max(160) }).partial().optional(),
	last4: z.string().regex(/^\d{4}$/).optional().catch(undefined),
});

function json(body: unknown, status = 200) {
	return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
	if (!pagosEnLineaActivos()) {
		return json({ error: "El pago en línea está en pausa. Un especialista le contactará. No se hizo ningún cargo." }, 503);
	}
	const parsed = Body.safeParse(await req.json().catch(() => null));
	if (!parsed.success) return json({ error: "Datos de pago incompletos. Intente de nuevo." }, 400);
	const datos = parsed.data;
	const { pedidoId } = datos;

	const jar = await cookies();
	if (!verificarFirmaOrden(pedidoId, jar.get(nombreCookieOrden(pedidoId))?.value)) {
		return json({ error: "No pudimos verificar su pedido. Vuelva a abrirlo desde el carrito." }, 403);
	}

	const supabase = supabaseAdmin();
	const { data: pedido } = await supabase
		.from("pedidos")
		.select("id, numero_orden, estado, total, email")
		.eq("id", pedidoId)
		.maybeSingle();
	if (!pedido) return json({ error: "No encontramos su pedido." }, 404);
	if (pedido.estado === "pagada") return json({ result: "approved" });
	if (pedido.estado !== "pago_pendiente") return json({ error: "Este pedido ya no se puede pagar." }, 409);

	// 2. Intento + candado anti doble envío
	const { data: intento, error: errIntento } = await supabase.rpc("iniciar_intento_pago", { p_pedido_id: pedidoId });
	if (errIntento) {
		if (errIntento.message.includes("EN_PROCESO")) {
			return json({ error: "Ya estamos procesando su pago. Espere unos segundos." }, 409);
		}
		console.error("[pagos] iniciar_intento", errIntento.message);
		return json({ error: "No pudimos iniciar el pago. Intente de nuevo." }, 500);
	}
	const terminar = () => supabase.rpc("terminar_intento_pago", { p_pedido_id: pedidoId });

	// 3. Apartar existencias antes de cobrar
	const { error: errReserva } = await supabase.rpc("reservar_stock", { p_pedido_id: pedidoId });
	if (errReserva) {
		await terminar();
		const m = errReserva.message.match(/SIN_STOCK:([^\s"]+)/);
		if (m) {
			const skus = m[1].split(",");
			const { data: items } = await supabase
				.from("pedido_items")
				.select("nombre_snapshot")
				.eq("pedido_id", pedidoId)
				.in("sku_snapshot", skus);
			return json(
				{
					error: `Esta pieza se acaba de vender: ${(items ?? []).map((i) => i.nombre_snapshot).join(", ") || skus.join(", ")}. No se hizo ningún cargo.`,
					agotado: skus,
				},
				409
			);
		}
		console.error("[pagos] reservar_stock", errReserva.message);
		return json({ error: "No pudimos apartar su pedido. Intente de nuevo." }, 500);
	}

	// 4. Cobro por el total guardado en Supabase
	let mp;
	try {
		mp = await crearOrdenTarjeta({
			ordenId: referenciaMP(pedidoId),
			total: Number(pedido.total),
			email: datos.payer?.email || pedido.email,
			cardToken: datos.token,
			paymentMethodId: datos.payment_method_id,
			paymentType: datos.payment_type,
			installments: Math.min(datos.installments, mpMaxInstallments()),
			idempotencyKey: `fr-${pedidoId}-${intento}`,
		});
	} catch (e) {
		// Sin respuesta de MP: no se sabe si se cobró. Queda apartado; el
		// webhook confirma si sí entró y el cron libera si no.
		console.error("[pagos] MP sin respuesta", pedidoId, e instanceof Error ? e.message : e);
		await terminar();
		return json({ result: "pending" });
	}

	console.info("[pagos]", pedido.numero_orden, "intento", intento, "→", mp.httpStatus, mp.orden?.id, mp.orden?.status, mp.detalle);

	await supabase
		.from("pedidos")
		.update({
			mp_order_id: mp.orden?.id ?? null,
			mp_payment_id: mp.pago?.id ?? null,
			mp_status: mp.orden?.status ?? `http_${mp.httpStatus}`,
			mp_status_detail: mp.detalle,
			tarjeta_ultimos4: datos.last4 ?? null,
		})
		.eq("id", pedidoId);

	// 5. Resultado
	if (mp.resultado === "approved") {
		try {
			await confirmarPago(pedidoId, {
				orderId: mp.orden?.id,
				paymentId: mp.pago?.id,
				status: mp.orden?.status,
				statusDetail: mp.detalle,
			});
		} catch (e) {
			// El cobro sí entró: el webhook o el cron reintentan la confirmación.
			console.error("[pagos] confirmarPago", pedidoId, e instanceof Error ? e.message : e);
		}
		const contextoMeta = contextoDesde(jar, await headers());
		after(() => enviarPurchase(pedidoId, contextoMeta));
		return json({ result: "approved" });
	}

	if (mp.resultado === "pending") {
		await terminar();
		return json({ result: "pending" });
	}

	await supabase.rpc("liberar_stock", { p_pedido_id: pedidoId });
	await terminar();

	// 401/403 sin order: Mercado Pago no autorizó la llamada (credenciales o cuenta), no fue el banco.
	if (!mp.orden && (mp.httpStatus === 401 || mp.httpStatus === 403)) {
		console.error("[pagos] MP no autorizó la llamada", pedidoId, mp.httpStatus);
		after(() =>
			avisoInterno(
				"F&R Shop · Pago bloqueado por Mercado Pago (revisar credenciales)",
				`Mercado Pago respondió ${mp.httpStatus} al cobrar el pedido ${pedido.numero_orden}. No se hizo cargo. Revisen las credenciales de producción en Vercel (proyecto FR).`
			)
		);
		return json({
			result: "rejected",
			reason: "No pudimos procesar el pago en este momento. No se hizo ningún cargo. Intente más tarde o escríbanos a contacto@lhopital-fr.mx.",
		});
	}

	return json({ result: "rejected", reason: mensajeRechazo(mp.detalle) });
}
