/**
 * Correos del F&R Shop (Resend). Remitente: TIENDA_EMAIL_FROM, o el mismo
 * del formulario de contacto. Copia interna: TIENDA_EMAIL_INTERNO, o
 * RESEND_TO_EMAIL.
 *
 * Solo servidor. Nunca lanza.
 */

import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { leerPedido } from "@/lib/pagos/pedidos";
import { PedidoEmail, type VariantePedidoEmail } from "@/emails/PedidoEmail";

function remitente(): string | null {
	return (
		process.env.TIENDA_EMAIL_FROM ||
		(process.env.RESEND_FROM_EMAIL_VERIFIED && process.env.RESEND_DOMAIN_VERIFIED === "true"
			? process.env.RESEND_FROM_EMAIL_VERIFIED
			: process.env.RESEND_FROM_EMAIL_FALLBACK) ||
		null
	);
}

function internos(): string[] {
	return (process.env.TIENDA_EMAIL_INTERNO || process.env.RESEND_TO_EMAIL || "")
		.split(",")
		.map((e) => e.trim())
		.filter(Boolean);
}

async function enviar(para: string[], asunto: string, react: React.ReactElement): Promise<boolean> {
	const from = remitente();
	if (!from || !process.env.RESEND_API_KEY || para.length === 0) {
		console.error("[correo tienda] falta configuración de Resend");
		return false;
	}
	try {
		const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from, to: para, subject: asunto, react });
		if (error) {
			console.error("[correo tienda]", error.message);
			return false;
		}
		return true;
	} catch (e) {
		console.error("[correo tienda]", e instanceof Error ? e.message : e);
		return false;
	}
}

export async function avisoInterno(asunto: string, texto: string) {
	const from = remitente();
	if (!from || !process.env.RESEND_API_KEY || internos().length === 0) return;
	try {
		await new Resend(process.env.RESEND_API_KEY).emails.send({ from, to: internos(), subject: asunto, text: texto });
	} catch (e) {
		console.error("[aviso interno]", e instanceof Error ? e.message : e);
	}
}

/**
 * Confirmación de pago al cliente + aviso interno, una sola vez: reclama
 * `correo_confirmacion_at` de forma atómica; si Resend falla, lo libera
 * para reintentar en el siguiente aviso.
 */
export async function correosPedidoPagado(pedidoId: string): Promise<void> {
	const supabase = supabaseAdmin();
	const { data: reclamo } = await supabase
		.from("pedidos")
		.update({ correo_confirmacion_at: new Date().toISOString() })
		.eq("id", pedidoId)
		.eq("estado", "pagada")
		.is("correo_confirmacion_at", null)
		.select("id")
		.maybeSingle();
	if (!reclamo) return;

	const pedido = await leerPedido(supabase, pedidoId);
	const ok =
		pedido &&
		(await enviar([pedido.email], `Su pedido Lhopital FR ${pedido.numero} está confirmado`, <PedidoEmail pedido={pedido} variante="cliente_pagado" />));
	if (!pedido) {
		await supabase.from("pedidos").update({ correo_confirmacion_at: null }).eq("id", pedidoId);
		return;
	}
	// El aviso interno sale aunque falle el del cliente: el equipo debe enterarse
	// de cada venta. La confirmación al cliente se puede reenviar desde el admin.
	if (!ok) await supabase.from("pedidos").update({ correo_confirmacion_at: null }).eq("id", pedidoId);
	await enviar(
		internos(),
		`F&R Shop · Nuevo pedido ${pedido.numero} · ${pedido.total.toLocaleString("es-MX", { style: "currency", currency: "MXN" })}${pedido.requiereFactura ? " · FACTURA" : ""}${ok ? "" : " · NO SE PUDO CONFIRMAR AL CLIENTE"}`,
		<PedidoEmail pedido={pedido} variante="interno_pagado" />
	);
}

/** Admin: reenvía la confirmación de pago al cliente (sin aviso interno). */
export async function reenviarConfirmacionCliente(pedidoId: string): Promise<boolean> {
	const supabase = supabaseAdmin();
	const pedido = await leerPedido(supabase, pedidoId);
	if (!pedido) return false;
	const ok = await enviar(
		[pedido.email],
		`Su pedido Lhopital FR ${pedido.numero} está confirmado`,
		<PedidoEmail pedido={pedido} variante="cliente_pagado" />
	);
	if (ok) await supabase.from("pedidos").update({ correo_confirmacion_at: new Date().toISOString() }).eq("id", pedidoId);
	return ok;
}

/** Admin: aviso de envío con paquetería y guía. */
export async function correoPedidoEnviado(pedidoId: string): Promise<boolean> {
	const pedido = await leerPedido(supabaseAdmin(), pedidoId);
	if (!pedido) return false;
	return enviar([pedido.email], `Su pedido Lhopital FR ${pedido.numero} va en camino`, <PedidoEmail pedido={pedido} variante="cliente_enviado" />);
}

/** Pedido creado con el cobro en línea en pausa: acuse al cliente y aviso al equipo. */
export async function correosPedidoApartado(pedidoId: string): Promise<void> {
	const pedido = await leerPedido(supabaseAdmin(), pedidoId);
	if (!pedido) return;
	await enviar([pedido.email], `Recibimos su pedido Lhopital FR ${pedido.numero}`, <PedidoEmail pedido={pedido} variante="cliente_apartado" />);
	await enviar(internos(), `F&R Shop · Pedido SIN PAGO ${pedido.numero} · contactar al cliente`, <PedidoEmail pedido={pedido} variante="interno_apartado" />);
}

export type { VariantePedidoEmail };
