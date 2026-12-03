"use client";

import { useActionState } from "react";
import {
	avanzarEstado,
	cancelarPedido,
	capturarEnvio,
	corregirEnvio,
	guardarNotas,
	marcarReembolsado,
	registrarFactura,
	reenviarConfirmacion,
	type Resultado,
} from "./acciones";

const campo = "w-full border border-ink/20 bg-white px-3 py-2 text-sm focus:border-ink focus:outline-none";
const boton = "bg-ink px-4 py-2 text-sm font-semibold text-bone disabled:opacity-50";
const botonSec = "border border-ink px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50";

function Mensaje({ r }: { r: Resultado }) {
	if (r.error) return <p className="text-sm text-fr-red">{r.error}</p>;
	if (r.ok) return <p className="text-sm text-emerald-700">{r.ok}</p>;
	return null;
}

export function BotonEstado({ id, estado, texto }: { id: string; estado: "preparando" | "entregada"; texto: string }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(avanzarEstado.bind(null, id), {});
	return (
		<form action={accion} className="flex flex-col gap-2">
			<input type="hidden" name="estado" value={estado} />
			<button type="submit" disabled={enviando} className={boton}>
				{enviando ? "Guardando…" : texto}
			</button>
			<Mensaje r={r} />
		</form>
	);
}

export function FormEnvio({
	id,
	corregir,
	valores,
}: {
	id: string;
	corregir?: boolean;
	valores?: { paqueteria: string | null; guia: string | null; url: string | null };
}) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(
		(corregir ? corregirEnvio : capturarEnvio).bind(null, id),
		{}
	);
	return (
		<form action={accion} className="flex flex-col gap-3">
			<label className="text-xs font-semibold">
				Paquetería
				<input name="paqueteria" required defaultValue={valores?.paqueteria ?? ""} placeholder="Estafeta, DHL, FedEx…" className={`${campo} mt-1`} />
			</label>
			<label className="text-xs font-semibold">
				Número de guía
				<input name="numero_guia" required defaultValue={valores?.guia ?? ""} className={`${campo} mt-1`} />
			</label>
			<label className="text-xs font-semibold">
				Liga de rastreo (opcional)
				<input name="url_rastreo" type="url" defaultValue={valores?.url ?? ""} placeholder="https://…" className={`${campo} mt-1`} />
			</label>
			{!corregir && (
				<label className="flex items-center gap-2 text-sm">
					<input type="checkbox" name="avisar" defaultChecked /> Enviar correo de rastreo al cliente
				</label>
			)}
			<button type="submit" disabled={enviando} className={corregir ? botonSec : boton}>
				{enviando ? "Guardando…" : corregir ? "Corregir datos de envío" : "Guardar guía y marcar como enviado"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}

export function FormFactura({ id, folio, url }: { id: string; folio: string | null; url: string | null }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(registrarFactura.bind(null, id), {});
	return (
		<form action={accion} className="flex flex-col gap-3">
			<label className="text-xs font-semibold">
				Folio o UUID del CFDI
				<input name="factura_id" defaultValue={folio ?? ""} className={`${campo} mt-1`} />
			</label>
			<label className="text-xs font-semibold">
				Liga al PDF/XML (opcional)
				<input name="factura_url" type="url" defaultValue={url ?? ""} placeholder="https://…" className={`${campo} mt-1`} />
			</label>
			<button type="submit" disabled={enviando} className={boton}>
				{enviando ? "Guardando…" : folio ? "Actualizar factura" : "Registrar factura emitida"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}

export function FormNotas({ id, notas }: { id: string; notas: string | null }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(guardarNotas.bind(null, id), {});
	return (
		<form action={accion} className="flex flex-col gap-3">
			<textarea name="notas" rows={4} defaultValue={notas ?? ""} className={campo} placeholder="Solo las ve el equipo." />
			<button type="submit" disabled={enviando} className={botonSec}>
				{enviando ? "Guardando…" : "Guardar notas"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}

export function FormCancelar({ id }: { id: string }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(cancelarPedido.bind(null, id), {});
	return (
		<form action={accion} className="flex flex-col gap-3">
			<input name="motivo" placeholder="Motivo (opcional)" className={campo} />
			<label className="flex items-center gap-2 text-sm">
				<input type="checkbox" name="confirmar" /> Sí, cancelar este pedido
			</label>
			<button type="submit" disabled={enviando} className="border border-fr-red px-4 py-2 text-sm font-semibold text-fr-red disabled:opacity-50">
				{enviando ? "Cancelando…" : "Cancelar pedido"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}

export function BotonReenviar({ id }: { id: string }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(() => reenviarConfirmacion(id), {});
	return (
		<form action={accion} className="flex flex-col gap-2">
			<button type="submit" disabled={enviando} className={botonSec}>
				{enviando ? "Enviando…" : "Reenviar confirmación al cliente"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}

export function FormReembolso({ id, salio }: { id: string; salio: boolean }) {
	const [r, accion, enviando] = useActionState<Resultado, FormData>(marcarReembolsado.bind(null, id), {});
	return (
		<form action={accion} className="flex flex-col gap-3">
			<p className="text-xs text-ink/60">Primero haz el reembolso en Mercado Pago; aquí solo se registra.</p>
			<input name="motivo" placeholder="Motivo (opcional)" className={campo} />
			<label className="flex items-center gap-2 text-sm">
				<input type="checkbox" name="regresar" defaultChecked={!salio} /> Regresar las piezas al inventario
			</label>
			<label className="flex items-center gap-2 text-sm">
				<input type="checkbox" name="confirmar" /> Sí, ya se reembolsó en Mercado Pago
			</label>
			<button type="submit" disabled={enviando} className="border border-fr-red px-4 py-2 text-sm font-semibold text-fr-red disabled:opacity-50">
				{enviando ? "Guardando…" : "Marcar como reembolsado"}
			</button>
			<Mensaje r={r} />
		</form>
	);
}
