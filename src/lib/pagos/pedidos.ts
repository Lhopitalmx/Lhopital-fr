/**
 * Lectura de pedidos del F&R Shop (fr.pedidos + fr.pedido_items) para las
 * páginas del comprador, los correos y el admin.
 *
 * Solo servidor.
 */

import "server-only";
import { cookies } from "next/headers";
import type { ClienteFR } from "@/lib/supabase/clientes";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { esUuid, nombreCookieOrden, verificarFirmaOrden } from "@/lib/pagos/acceso";

export interface PartidaPedido {
	id: string;
	sku: string;
	nombre: string;
	precio: number;
	cantidad: number;
	subtotal: number;
}

export interface DireccionEnvio {
	nombre_completo?: string;
	telefono?: string;
	calle?: string;
	colonia?: string;
	alcaldia_municipio?: string;
	ciudad?: string;
	estado?: string;
	cp?: string;
	referencias?: string | null;
}

export interface Pedido {
	id: string;
	numero: string;
	estado: string;
	creado: string;
	email: string;
	nombre: string;
	telefono: string | null;
	direccion: DireccionEnvio | null;
	subtotal: number;
	envio: number;
	total: number;
	tarjetaUltimos4: string | null;
	mpOrderId: string | null;
	requiereFactura: boolean;
	factura: {
		rfc: string | null;
		razonSocial: string | null;
		regimen: string | null;
		usoCfdi: string | null;
		cp: string | null;
		email: string | null;
	};
	notasCliente: string | null;
	paqueteria: string | null;
	numeroGuia: string | null;
	urlRastreo: string | null;
	partidas: PartidaPedido[];
}

export const ESTADOS_PAGADO = ["pagada", "preparando", "lista_para_recoger", "enviada", "entregada"];

export async function leerPedido(supabase: ClienteFR, id: string): Promise<Pedido | null> {
	const { data: p, error } = await supabase.from("pedidos").select("*").eq("id", id).maybeSingle();
	if (error || !p) return null;
	const { data: items } = await supabase
		.from("pedido_items")
		.select("id, sku_snapshot, nombre_snapshot, precio_unitario, cantidad, subtotal")
		.eq("pedido_id", id)
		.order("created_at");
	return {
		id: p.id,
		numero: p.numero_orden,
		estado: p.estado,
		creado: p.created_at,
		email: p.email,
		nombre: p.nombre,
		telefono: p.telefono,
		direccion: p.direccion_envio,
		subtotal: Number(p.subtotal),
		envio: Number(p.envio),
		total: Number(p.total),
		tarjetaUltimos4: p.tarjeta_ultimos4,
		mpOrderId: p.mp_order_id,
		requiereFactura: p.requiere_factura,
		factura: {
			rfc: p.factura_rfc,
			razonSocial: p.factura_razon_social,
			regimen: p.factura_regimen_fiscal,
			usoCfdi: p.factura_uso_cfdi,
			cp: p.factura_cp,
			email: p.factura_email,
		},
		notasCliente: p.notas_cliente,
		paqueteria: p.paqueteria,
		numeroGuia: p.numero_guia,
		urlRastreo: p.url_rastreo,
		partidas: (items ?? []).map((i) => ({
			id: i.id,
			sku: i.sku_snapshot,
			nombre: i.nombre_snapshot,
			precio: Number(i.precio_unitario),
			cantidad: i.cantidad,
			subtotal: Number(i.subtotal),
		})),
	};
}

export type ResultadoPedido = { tipo: "ok"; pedido: Pedido } | { tipo: "sin_acceso" } | { tipo: "no_encontrado" };

/** Pedido para las páginas del comprador: solo con la cookie firmada de este navegador. */
export async function pedidoDelComprador(id: string | undefined): Promise<ResultadoPedido> {
	if (!esUuid(id)) return { tipo: "no_encontrado" };
	const jar = await cookies();
	if (!verificarFirmaOrden(id, jar.get(nombreCookieOrden(id))?.value)) return { tipo: "sin_acceso" };
	const pedido = await leerPedido(supabaseAdmin(), id);
	return pedido ? { tipo: "ok", pedido } : { tipo: "no_encontrado" };
}

export function lineasDireccion(d: DireccionEnvio | null): string[] {
	if (!d) return [];
	return [
		d.nombre_completo,
		d.calle,
		[d.colonia, d.alcaldia_municipio].filter(Boolean).join(", "),
		[d.ciudad, d.estado, d.cp].filter(Boolean).join(", "),
		d.referencias ? `Referencias: ${d.referencias}` : null,
	].filter((l): l is string => Boolean(l));
}
