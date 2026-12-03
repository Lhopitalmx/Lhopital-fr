/**
 * Precio y existencias del F&R Shop desde Supabase (esquema `fr`).
 *
 * Los textos, fotos y fichas técnicas siguen en src/lib/tienda.ts; aquí
 * solo se toma lo que cambia con la operación: precio, existencias por
 * talla, SKU y si el producto está visible. Si la base no responde, las
 * páginas muestran el catálogo de tienda.ts sin botón de compra.
 *
 * Solo servidor.
 */

import "server-only";
import { supabaseConfigurado, supabasePublico } from "@/lib/supabase/clientes";
import { PRODUCTOS, type Producto, type Talla } from "@/lib/tienda";

export interface VarianteInventario {
	sku: string;
	talla: string;
	existencias: number;
}

export interface ProductoInventario {
	precio: number | null;
	visible: boolean;
	variantes: VarianteInventario[];
}

interface Fila {
	slug: string;
	precio: number | string | null;
	visible_publico: boolean;
	variantes: { sku: string; talla: string; stock_actual: number; visible_publico: boolean; orden: number }[];
}

/** slug → inventario. null si la base no está configurada o no respondió. */
export async function leerInventario(): Promise<Map<string, ProductoInventario> | null> {
	if (!supabaseConfigurado()) return null;
	try {
		const { data, error } = await supabasePublico()
			.from("productos")
			.select("slug, precio, visible_publico, variantes(sku, talla, stock_actual, visible_publico, orden)");
		if (error) throw new Error(error.message);
		const mapa = new Map<string, ProductoInventario>();
		for (const f of (data ?? []) as Fila[]) {
			mapa.set(f.slug, {
				precio: f.precio === null ? null : Number(f.precio),
				visible: f.visible_publico,
				variantes: [...(f.variantes ?? [])]
					.filter((v) => v.visible_publico)
					.sort((a, b) => a.orden - b.orden)
					.map((v) => ({ sku: v.sku, talla: v.talla, existencias: Math.max(0, v.stock_actual) })),
			});
		}
		return mapa;
	} catch (e) {
		console.error("[inventario]", e instanceof Error ? e.message : e);
		return null;
	}
}

/**
 * Producto con precio y existencias de la base. Las tallas se toman de
 * tienda.ts (orden y número HexArmor) y se les pone el SKU y las
 * existencias reales; sin inventario, quedan sin SKU (no se pueden comprar).
 */
export function conInventario(p: Producto, inv: Map<string, ProductoInventario> | null): Producto {
	const fila = inv?.get(p.slug);
	if (!fila) return { ...p, tallas: p.tallas.map((t) => ({ ...t, sku: undefined })) };
	// Las tallas ocultas en el admin no llegan de la base: se quitan de la ficha.
	const tallas: Talla[] = p.tallas.flatMap((t) => {
		const v = fila.variantes.find((x) => x.talla === t.letra);
		return v ? [{ ...t, sku: v.sku, existencias: v.existencias }] : [];
	});
	return { ...p, precio: fila.precio, tallas };
}

/**
 * ¿Se muestra el producto? Con la base en línea, solo los que ella devuelve
 * (RLS oculta los marcados como no visibles en el admin). Sin base, todos.
 */
export function productoVisible(slug: string, inv: Map<string, ProductoInventario> | null): boolean {
	if (!inv) return true;
	return inv.get(slug)?.visible === true;
}

/** Catálogo visible con inventario aplicado. */
export async function catalogoConInventario(): Promise<{ productos: Producto[]; enLinea: boolean }> {
	const inv = await leerInventario();
	const productos = PRODUCTOS.filter((p) => productoVisible(p.slug, inv)).map((p) => conInventario(p, inv));
	return { productos, enLinea: inv !== null };
}
