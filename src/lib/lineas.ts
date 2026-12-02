/**
 * Líneas de producto por página. Se usa para ViewContent (Meta) y
 * view_item_list (GA4) al entrar a cada línea, y como lista blanca en el
 * servidor: solo estas rutas generan ViewContent.
 */

import { productoPorSlug } from "@/lib/tienda";

export interface Linea {
	/** Nombre visible de la línea (content_category / item_list_name). */
	categoria: string;
	/** Qué se vio (content_name). */
	nombre: string;
	/** Identificador estable (content_ids / item_list_id). */
	id: string;
	/** "producto" = página de un artículo de la tienda (view_item en GA). */
	tipo?: "linea" | "producto";
}

export const LINEAS: Record<string, Linea> = {
	"/rescate": { id: "rescate", categoria: "Rescate", nombre: "Rescate técnico" },
	"/hazmat": { id: "hazmat", categoria: "HAZMAT", nombre: "HAZMAT" },
	"/ventilacion": { id: "ventilacion", categoria: "Ventilación", nombre: "Ventilación" },
	"/ventilacion/calculadora": {
		id: "ventilacion-calculadora",
		categoria: "Ventilación",
		nombre: "Calculadora de ventilación",
	},
	"/fr-shop": { id: "fr-shop", categoria: "F&R Shop", nombre: "F&R Shop" },
	"/proteccion-personal": {
		id: "proteccion-personal",
		categoria: "Protección personal",
		nombre: "Protección personal",
	},
};

export function lineaDeRuta(pathname: string): Linea | null {
	const limpia = pathname.replace(/\/+$/, "") || "/";
	const producto = limpia.match(/^\/fr-shop\/([a-z0-9-]+)$/);
	if (producto) {
		const p = productoPorSlug(producto[1]);
		return p ? { id: p.id, categoria: p.categoria, nombre: `${p.marca} ${p.nombre}`, tipo: "producto" } : null;
	}
	return LINEAS[limpia] ?? null;
}
