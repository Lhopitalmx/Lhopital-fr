"use server";

import { revalidatePath } from "next/cache";
import { usuarioAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase/clientes";

export interface Resultado {
	ok?: string;
	error?: string;
}

const SIN_PERMISO: Resultado = { error: "Tu sesión expiró o no tienes permiso. Vuelve a entrar." };

/** La tienda se regenera cada 60 s; esto la actualiza al momento. */
async function refrescarTienda(productoId: string) {
	revalidatePath("/admin/productos");
	revalidatePath("/fr-shop");
	const { data } = await supabaseAdmin().from("productos").select("slug").eq("id", productoId).maybeSingle();
	if (data?.slug) revalidatePath(`/fr-shop/${data.slug}`);
}

export async function guardarPrecio(productoId: string, _prev: Resultado, formData: FormData): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	const texto = String(formData.get("precio") ?? "").replace(/[$,\s]/g, "");
	const precio = Number(texto);
	if (!texto || !Number.isFinite(precio) || precio <= 0 || precio > 999999) {
		return { error: "Escribe un precio mayor a 0, en pesos con IVA." };
	}
	const redondeado = Math.round(precio * 100) / 100;
	const { error } = await supabaseAdmin().from("productos").update({ precio: redondeado }).eq("id", productoId);
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	await refrescarTienda(productoId);
	return { ok: "Precio guardado." };
}

export async function cambiarVisibilidad(
	tabla: "productos" | "variantes",
	id: string,
	productoId: string,
	visible: boolean
): Promise<Resultado> {
	if (!(await usuarioAdmin())) return SIN_PERMISO;
	if (tabla !== "productos" && tabla !== "variantes") return { error: "Solicitud no válida." };
	const { error } = await supabaseAdmin().from(tabla).update({ visible_publico: visible }).eq("id", id);
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	await refrescarTienda(productoId);
	return { ok: visible ? "Visible en la tienda." : "Oculto de la tienda." };
}

const MOTIVOS = {
	recepcion: { tipo: "recepcion_embarque", texto: "Llegó mercancía" },
	conteo: { tipo: "ajuste_manual", texto: "Ajuste por conteo físico" },
	venta_directa: { tipo: "venta_pos", texto: "Venta fuera de la tienda en línea" },
	devolucion: { tipo: "devolucion", texto: "Devolución de cliente" },
	dano: { tipo: "baja_por_daño", texto: "Baja por daño o merma" },
} as const;

/**
 * Fija las existencias de una talla y lo deja en el historial. Si hubo una
 * venta entre que se abrió la página y se guardó, no la pisa: pide recargar.
 */
export async function ajustarExistencias(
	varianteId: string,
	productoId: string,
	anterior: number,
	_prev: Resultado,
	formData: FormData
): Promise<Resultado> {
	const admin = await usuarioAdmin();
	if (!admin) return SIN_PERMISO;
	const nuevo = Number(formData.get("stock"));
	const motivo = String(formData.get("motivo") ?? "") as keyof typeof MOTIVOS;
	const detalle = String(formData.get("detalle") ?? "").trim().slice(0, 200);

	if (!Number.isInteger(nuevo) || nuevo < 0 || nuevo > 9999) return { error: "Cantidad entera entre 0 y 9999." };
	if (!MOTIVOS[motivo]) return { error: "Elige un motivo." };
	if (nuevo === anterior) return { error: "Es la misma cantidad." };

	const supabase = supabaseAdmin();
	const { data: actualizada, error } = await supabase
		.from("variantes")
		.update({ stock_actual: nuevo })
		.eq("id", varianteId)
		.eq("stock_actual", anterior)
		.select("id")
		.maybeSingle();
	if (error) return { error: "No se pudo guardar. Intenta de nuevo." };
	if (!actualizada) return { error: "Las existencias cambiaron mientras tanto (quizá hubo una venta). Recarga la página." };

	const { error: errMov } = await supabase.from("movimientos_stock").insert({
		variante_id: varianteId,
		tipo: MOTIVOS[motivo].tipo,
		cantidad: nuevo - anterior,
		stock_anterior: anterior,
		stock_nuevo: nuevo,
		canal: motivo === "venta_directa" ? "pos_fisico" : null,
		usuario_id: admin.id,
		notas: `${MOTIVOS[motivo].texto}${detalle ? ` · ${detalle}` : ""} · ${admin.email}`,
	});
	if (errMov) console.error("[admin/productos] historial", errMov.message);

	await refrescarTienda(productoId);
	return { ok: `Guardado: ${anterior} → ${nuevo}` };
}
