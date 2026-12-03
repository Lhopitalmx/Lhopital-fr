"use client";

import { useActionState, useTransition, useState } from "react";
import { ajustarExistencias, cambiarVisibilidad, guardarPrecio, type Resultado } from "./acciones";

const campo = "border border-ink/20 bg-white px-2 py-1.5 text-sm focus:border-ink focus:outline-none";

function Mensaje({ r }: { r: Resultado }) {
	if (r.error) return <span className="text-xs text-fr-red">{r.error}</span>;
	if (r.ok) return <span className="text-xs text-emerald-700">{r.ok}</span>;
	return null;
}

export function FormPrecio({ productoId, precio }: { productoId: string; precio: number | null }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(guardarPrecio.bind(null, productoId), {});
	return (
		<form action={accion} className="flex flex-wrap items-center gap-2">
			<span className="text-sm">$</span>
			<input name="precio" inputMode="decimal" defaultValue={precio ?? ""} aria-label="Precio con IVA" className={`${campo} w-28`} />
			<button type="submit" disabled={enviando} className="bg-ink px-3 py-1.5 text-xs font-semibold text-bone disabled:opacity-50">
				{enviando ? "…" : "Guardar precio"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}

export function Interruptor({
	tabla,
	id,
	productoId,
	visible,
}: {
	tabla: "productos" | "variantes";
	id: string;
	productoId: string;
	visible: boolean;
}) {
	const [pendiente, iniciar] = useTransition();
	const [r, setR] = useState<Resultado>({});
	return (
		<span className="inline-flex items-center gap-2">
			<button
				type="button"
				disabled={pendiente}
				onClick={() => iniciar(async () => setR(await cambiarVisibilidad(tabla, id, productoId, !visible)))}
				className={`px-2.5 py-1 text-xs font-semibold disabled:opacity-50 ${visible ? "bg-emerald-100 text-emerald-900" : "bg-neutral-200 text-neutral-600"}`}
				title={visible ? "Clic para ocultar de la tienda" : "Clic para mostrar en la tienda"}
			>
				{pendiente ? "…" : visible ? "Visible" : "Oculto"}
			</button>
			{r.error && <Mensaje r={r} />}
		</span>
	);
}

export function FormExistencias({ varianteId, productoId, stock }: { varianteId: string; productoId: string; stock: number }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(
		ajustarExistencias.bind(null, varianteId, productoId, stock),
		{}
	);
	return (
		<form action={accion} className="flex flex-wrap items-center gap-2">
			<input name="stock" type="number" min={0} max={9999} defaultValue={stock} aria-label="Nuevas existencias" className={`${campo} w-20`} />
			<select name="motivo" defaultValue="" aria-label="Motivo" className={campo}>
				<option value="" disabled>
					Motivo…
				</option>
				<option value="recepcion">Llegó mercancía</option>
				<option value="conteo">Conteo físico</option>
				<option value="venta_directa">Venta directa (fuera de la tienda)</option>
				<option value="devolucion">Devolución</option>
				<option value="dano">Daño o merma</option>
			</select>
			<input name="detalle" placeholder="Detalle (opcional)" aria-label="Detalle" className={`${campo} w-44`} />
			<button type="submit" disabled={enviando} className="bg-ink px-3 py-1.5 text-xs font-semibold text-bone disabled:opacity-50">
				{enviando ? "…" : "Guardar"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}
