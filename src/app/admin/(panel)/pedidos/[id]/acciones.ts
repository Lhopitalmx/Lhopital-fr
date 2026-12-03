"use server";

import { revalidatePath } from "next/cache";
import { usuarioAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { correoPedidoEnviado, reenviarConfirmacionCliente } from "@/lib/pagos/correos";

export interface Resultado {
	ok?: string;
	error?: string;
}

function refrescar(id: string) {
	revalidatePath(`/admin/pedidos/${id}`);
	revalidatePath("/admin/pedidos");
}

const SIN_PERMISO: Resultado = { error: "Tu sesión expiró o no tienes permiso. Vuelve a entrar." };

/** Pagada → Preparando, o Enviada → Entregada. */
export async function avanzarEstado(id: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	const nuevo = String(formData.get("estado") ?? "");
	const desde = nuevo === "preparando" ? "pagada" : nuevo === "entregada" ? "enviada" : null;
	if (!desde) return { error: "Cambio de estado no válido." };

	const { data, error } = await supabaseAdmin()
		.from("pedidos")
		.update({ estado: nuevo, ...(nuevo === "entregada" ? { fecha_entrega_real: new Date().toISOString() } : {}) })
		.eq("id", id)
		.eq("estado", desde)
		.select("id");
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	if (!data?.length) return { error: "El pedido cambió mientras tanto. Recarga la página." };
	refrescar(id);
	return { ok: nuevo === "entregada" ? "Marcado como entregado." : "Marcado como preparando." };
}

/** Captura paquetería y guía; el pedido pasa a Enviada y (si se pide) se avisa al cliente. */
export async function capturarEnvio(id: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	const paqueteria = String(formData.get("paqueteria") ?? "").trim();
	const guia = String(formData.get("numero_guia") ?? "").trim();
	const url = String(formData.get("url_rastreo") ?? "").trim();
	const avisar = formData.get("avisar") === "on";

	if (!paqueteria || !guia) return { error: "Paquetería y número de guía son obligatorios." };
	if (url && !/^https?:\/\//i.test(url)) return { error: "La liga de rastreo debe empezar con https://" };

	const { data, error } = await supabaseAdmin()
		.from("pedidos")
		.update({
			paqueteria,
			numero_guia: guia,
			url_rastreo: url || null,
			fecha_envio: new Date().toISOString(),
			estado: "enviada",
		})
		.eq("id", id)
		.in("estado", ["pagada", "preparando"])
		.select("id");
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	if (!data?.length) return { error: "Solo se captura la guía en pedidos pagados que no han salido. Recarga la página." };

	refrescar(id);
	if (!avisar) return { ok: "Guía guardada. No se avisó al cliente." };
	const enviado = await correoPedidoEnviado(id);
	return enviado
		? { ok: "Guía guardada y correo de rastreo enviado al cliente." }
		: { error: "La guía se guardó, pero no se pudo enviar el correo al cliente." };
}

/** Corrige paquetería o guía de un pedido ya enviado, sin volver a avisar. */
export async function corregirEnvio(id: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	const paqueteria = String(formData.get("paqueteria") ?? "").trim();
	const guia = String(formData.get("numero_guia") ?? "").trim();
	const url = String(formData.get("url_rastreo") ?? "").trim();
	if (!paqueteria || !guia) return { error: "Paquetería y número de guía son obligatorios." };
	if (url && !/^https?:\/\//i.test(url)) return { error: "La liga de rastreo debe empezar con https://" };

	const { error } = await supabaseAdmin()
		.from("pedidos")
		.update({ paqueteria, numero_guia: guia, url_rastreo: url || null })
		.eq("id", id);
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	refrescar(id);
	return { ok: "Datos de envío corregidos." };
}

/** Folio (UUID del CFDI) y liga de la factura emitida. Vacío = sin factura. */
export async function registrarFactura(id: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	const folio = String(formData.get("factura_id") ?? "").trim();
	const url = String(formData.get("factura_url") ?? "").trim();
	if (url && !/^https?:\/\//i.test(url)) return { error: "La liga debe empezar con https://" };
	if (!folio && url) return { error: "Escribe el folio o UUID de la factura." };

	const { error } = await supabaseAdmin()
		.from("pedidos")
		.update({ factura_id: folio || null, factura_url: url || null })
		.eq("id", id);
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	refrescar(id);
	return { ok: folio ? "Factura registrada." : "Se quitó la factura del pedido." };
}

export async function guardarNotas(id: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	const notas = String(formData.get("notas") ?? "").trim().slice(0, 4000);
	const { error } = await supabaseAdmin()
		.from("pedidos")
		.update({ notas_internas: notas || null })
		.eq("id", id);
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	refrescar(id);
	return { ok: "Notas guardadas." };
}

/**
 * Cancela un pedido sin pagar y regresa al inventario lo que tuviera
 * apartado. No se permite si hay un cobro en curso (últimos 15 min).
 * Los pedidos pagados se reembolsan en Mercado Pago, no aquí.
 */
export async function cancelarPedido(id: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	const admin = await usuarioAdmin();
	if (!admin) return SIN_PERMISO;
	if (formData.get("confirmar") !== "on") return { error: "Marca la casilla para confirmar la cancelación." };
	const motivo = String(formData.get("motivo") ?? "").trim().slice(0, 300);

	const supabase = supabaseAdmin();
	const { data: p } = await supabase
		.from("pedidos")
		.select("estado, pago_en_proceso_at, notas_internas")
		.eq("id", id)
		.maybeSingle();
	if (!p) return { error: "No se encontró el pedido." };
	if (p.estado !== "pago_pendiente") return { error: "Solo se cancelan pedidos sin pagar." };
	if (p.pago_en_proceso_at && Date.now() - new Date(p.pago_en_proceso_at).getTime() < 15 * 60 * 1000) {
		return { error: "El cliente está pagando en este momento. Intenta en 15 minutos." };
	}

	const nota = `[Cancelado en admin por ${admin.email}${motivo ? `: ${motivo}` : ""}]`;
	const { data, error } = await supabase
		.from("pedidos")
		.update({ estado: "cancelada", notas_internas: [p.notas_internas, nota].filter(Boolean).join(" ") })
		.eq("id", id)
		.eq("estado", "pago_pendiente")
		.select("id");
	if (error) return { error: "No se pudo cancelar. Intenta de nuevo." };
	if (!data?.length) return { error: "El pedido cambió mientras tanto. Recarga la página." };

	const { error: errLib } = await supabase.rpc("liberar_stock", { p_pedido_id: id });
	if (errLib) console.error("[admin] liberar_stock", errLib.message);
	refrescar(id);
	revalidatePath("/admin/productos");
	return { ok: "Pedido cancelado." };
}

export async function reenviarConfirmacion(id: string): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	const ok = await reenviarConfirmacionCliente(id);
	refrescar(id);
	return ok ? { ok: "Confirmación enviada al cliente." } : { error: "No se pudo enviar el correo." };
}

/**
 * Pedido pagado → Reembolsado (el reembolso se hace antes en Mercado Pago).
 * Si las piezas no salieron o regresaron, se devuelven al inventario.
 */
export async function marcarReembolsado(id: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	const admin = await usuarioAdmin();
	if (!admin) return SIN_PERMISO;
	if (formData.get("confirmar") !== "on") return { error: "Marca la casilla para confirmar." };
	const regresar = formData.get("regresar") === "on";
	const motivo = String(formData.get("motivo") ?? "").trim().slice(0, 300);

	const supabase = supabaseAdmin();
	const { data: p } = await supabase.from("pedidos").select("estado, notas_internas").eq("id", id).maybeSingle();
	if (!p) return { error: "No se encontró el pedido." };
	if (!["pagada", "preparando", "enviada", "entregada"].includes(p.estado)) {
		return { error: "Solo se marcan como reembolsados los pedidos pagados." };
	}

	const nota = `[Reembolsado, registrado por ${admin.email}${motivo ? `: ${motivo}` : ""}${regresar ? " · piezas regresadas al inventario" : ""}]`;
	const { data, error } = await supabase
		.from("pedidos")
		.update({ estado: "reembolsada", notas_internas: [p.notas_internas, nota].filter(Boolean).join(" ") })
		.eq("id", id)
		.eq("estado", p.estado)
		.select("id");
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	if (!data?.length) return { error: "El pedido cambió mientras tanto. Recarga la página." };

	let avisoStock = "";
	if (regresar) {
		const { data: items } = await supabase.from("pedido_items").select("variante_id, cantidad").eq("pedido_id", id);
		for (const it of items ?? []) {
			if (!it.variante_id) continue;
			// Reintenta si otra venta cambió las existencias entre la lectura y la escritura.
			let hecho = false;
			for (let intento = 0; intento < 3 && !hecho; intento++) {
				const { data: v } = await supabase.from("variantes").select("stock_actual").eq("id", it.variante_id).maybeSingle();
				if (!v) break;
				const nuevo = v.stock_actual + it.cantidad;
				const { data: ok } = await supabase
					.from("variantes")
					.update({ stock_actual: nuevo })
					.eq("id", it.variante_id)
					.eq("stock_actual", v.stock_actual)
					.select("id");
				if (ok?.length) {
					hecho = true;
					await supabase.from("movimientos_stock").insert({
						variante_id: it.variante_id,
						tipo: "devolucion",
						cantidad: it.cantidad,
						stock_anterior: v.stock_actual,
						stock_nuevo: nuevo,
						pedido_id: id,
						canal: "online",
						usuario_id: admin.id,
						notas: `Pedido reembolsado: piezas de vuelta al inventario · ${admin.email}`,
					});
				}
			}
			if (!hecho) avisoStock = " Revisa el inventario: no se pudieron regresar todas las piezas.";
		}
		revalidatePath("/admin/productos");
		revalidatePath("/fr-shop");
	}

	refrescar(id);
	return avisoStock ? { error: `Marcado como reembolsado.${avisoStock}` } : { ok: "Marcado como reembolsado." };
}
