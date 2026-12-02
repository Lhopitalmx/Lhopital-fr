/**
 * Resuelve líneas del carrito contra Supabase: nombre, precio y
 * existencias salen de aquí, nunca del navegador. Lo usan /api/carrito,
 * el checkout (precios finales del pedido) y los eventos de Meta.
 *
 * Solo servidor.
 */

import "server-only";
import type { ClienteFR } from "@/lib/supabase/clientes";
import { productoPorSlug } from "@/lib/tienda";

export interface LineaResuelta {
	sku: string;
	varianteId: string;
	/** Id estable del producto para Meta y GA (tienda.ts). */
	productoId: string;
	nombre: string;
	/** "Talla L", o null para unitalla. */
	detalle: string | null;
	categoria: string;
	unidad: string;
	precio: number;
	imagen: string | null;
	href: string;
	disponible: boolean;
	maxCantidad: number;
}

interface Fila {
	id: string;
	sku: string;
	talla: string;
	stock_actual: number;
	visible_publico: boolean;
	productos: {
		slug: string;
		nombre: string;
		marca: string;
		categoria: string;
		precio: number | string | null;
		unidad: string;
		visible_publico: boolean;
	} | null;
}

/** Devuelve las líneas encontradas por SKU. Los SKU desconocidos se omiten. */
export async function resolverSkus(supabase: ClienteFR, skus: string[]): Promise<Map<string, LineaResuelta>> {
	const unicos = [...new Set(skus)].slice(0, 50);
	const resultado = new Map<string, LineaResuelta>();
	if (unicos.length === 0) return resultado;

	const { data, error } = await supabase
		.from("variantes")
		.select(
			"id, sku, talla, stock_actual, visible_publico, productos!inner(slug, nombre, marca, categoria, precio, unidad, visible_publico)"
		)
		.in("sku", unicos);
	if (error) throw new Error(`No se pudo leer el catálogo: ${error.message}`);

	for (const f of (data ?? []) as unknown as Fila[]) {
		const p = f.productos;
		if (!p) continue;
		const ficha = productoPorSlug(p.slug);
		const precio = p.precio === null ? null : Number(p.precio);
		const visible = p.visible_publico && f.visible_publico;
		const stock = Math.max(0, f.stock_actual);
		const disponible = visible && precio !== null && precio > 0 && stock > 0;
		resultado.set(f.sku, {
			sku: f.sku,
			varianteId: f.id,
			productoId: ficha?.id ?? p.slug,
			nombre: `${p.marca} ${p.nombre}`,
			detalle: f.talla && f.talla !== "Unitalla" ? `Talla ${f.talla}` : null,
			categoria: p.categoria,
			unidad: p.unidad,
			precio: precio ?? 0,
			imagen: ficha?.imagenes[0]?.src ?? null,
			href: `/fr-shop/${p.slug}`,
			disponible,
			maxCantidad: disponible ? Math.min(stock, 99) : 0,
		});
	}
	return resultado;
}
