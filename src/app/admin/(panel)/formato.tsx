export const ETIQUETA_ESTADO: Record<string, string> = {
	pago_pendiente: "Sin pagar",
	pagada: "Pagada",
	preparando: "Preparando",
	enviada: "Enviada",
	entregada: "Entregada",
	cancelada: "Cancelada",
	reembolsada: "Reembolsada",
};

export const COLOR_ESTADO: Record<string, string> = {
	pago_pendiente: "bg-amber-100 text-amber-900",
	pagada: "bg-fr-red text-white",
	preparando: "bg-orange-100 text-orange-900",
	enviada: "bg-sky-100 text-sky-900",
	entregada: "bg-emerald-100 text-emerald-900",
	cancelada: "bg-neutral-200 text-neutral-600",
	reembolsada: "bg-neutral-200 text-neutral-600",
};

export const mxn = (n: number | string | null) =>
	Number(n ?? 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });

export const fecha = (iso: string | null) =>
	iso
		? new Date(iso).toLocaleString("es-MX", {
				day: "numeric",
				month: "short",
				year: "numeric",
				hour: "2-digit",
				minute: "2-digit",
				timeZone: "America/Mexico_City",
			})
		: "—";

export function Estado({ estado }: { estado: string }) {
	return (
		<span className={`inline-block px-2 py-0.5 text-xs font-semibold ${COLOR_ESTADO[estado] ?? "bg-neutral-100"}`}>
			{ETIQUETA_ESTADO[estado] ?? estado}
		</span>
	);
}
