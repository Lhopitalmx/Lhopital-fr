import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { ESTADOS_PAGADO } from "@/lib/pagos/pedidos";
import { ETIQUETA_ESTADO, Estado, fecha, mxn } from "../formato";

const ESTADOS = ["pago_pendiente", "pagada", "preparando", "enviada", "entregada", "cancelada", "reembolsada"];

const VISTAS = {
	todos: "Todos",
	enviar: "Pendientes de envío",
	facturar: "Por facturar",
} as const;
type Vista = keyof typeof VISTAS;

export default async function PedidosPage({ searchParams }: { searchParams: Promise<{ vista?: string; estado?: string }> }) {
	const { vista: v, estado: e } = await searchParams;
	const estado = e && ESTADOS.includes(e) ? e : null;
	const vista: Vista | null = estado ? null : v && v in VISTAS ? (v as Vista) : "todos";
	const supabase = supabaseAdmin();

	let q = supabase
		.from("pedidos")
		.select("id, numero_orden, created_at, estado, total, nombre, email, requiere_factura, factura_id, correo_confirmacion_at")
		.order("created_at", { ascending: false })
		.limit(300);
	if (vista === "enviar") q = q.in("estado", ["pagada", "preparando"]);
	if (vista === "facturar") q = q.eq("requiere_factura", true).is("factura_id", null).in("estado", ESTADOS_PAGADO);
	if (estado) q = q.eq("estado", estado);

	const { data: pedidos, error } = await q;

	return (
		<div>
			<h1 className="mb-6 text-2xl font-bold">Pedidos</h1>

			<div className="mb-3 flex flex-wrap gap-2">
				{(Object.keys(VISTAS) as Vista[]).map((k) => (
					<Filtro key={k} href={`/admin/pedidos?vista=${k}`} activo={k === vista}>
						{VISTAS[k]}
					</Filtro>
				))}
			</div>
			<div className="mb-6 flex flex-wrap gap-2">
				{ESTADOS.map((k) => (
					<Filtro key={k} href={`/admin/pedidos?estado=${k}`} activo={k === estado}>
						{ETIQUETA_ESTADO[k]}
					</Filtro>
				))}
			</div>

			{error && <p className="mb-4 text-sm text-fr-red">No se pudieron leer los pedidos: {error.message}</p>}

			<div className="overflow-x-auto bg-white">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-ink/10 text-left text-xs uppercase tracking-wide text-ink/50">
							<th className="px-4 py-3">Pedido</th>
							<th className="px-4 py-3">Cliente</th>
							<th className="px-4 py-3">Fecha</th>
							<th className="px-4 py-3">Estado</th>
							<th className="px-4 py-3">Factura</th>
							<th className="px-4 py-3 text-right">Total</th>
						</tr>
					</thead>
					<tbody>
						{(pedidos ?? []).length === 0 && (
							<tr>
								<td colSpan={6} className="px-4 py-8 text-center text-ink/50">
									No hay pedidos que mostrar.
								</td>
							</tr>
						)}
						{(pedidos ?? []).map((p) => (
							<tr key={p.id} className="border-b border-ink/5 hover:bg-ivory">
								<td className="px-4 py-3">
									<Link href={`/admin/pedidos/${p.id}`} className="font-bold underline-offset-2 hover:underline">
										{p.numero_orden}
									</Link>
								</td>
								<td className="px-4 py-3">
									{p.nombre}
									<span className="block text-xs text-ink/50">{p.email}</span>
								</td>
								<td className="px-4 py-3 whitespace-nowrap">{fecha(p.created_at)}</td>
								<td className="px-4 py-3">
									<Estado estado={p.estado} />
								</td>
								<td className="px-4 py-3 text-xs">
									{!p.requiere_factura ? "—" : p.factura_id ? "Emitida" : <span className="font-bold text-fr-red">Pendiente</span>}
								</td>
								<td className="px-4 py-3 text-right whitespace-nowrap">{mxn(p.total)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}

function Filtro({ href, activo, children }: { href: string; activo: boolean; children: React.ReactNode }) {
	return (
		<Link
			href={href}
			className={`rounded-full px-4 py-1.5 text-sm font-semibold ${activo ? "bg-ink text-bone" : "bg-[#E8E0CC] text-ink hover:bg-[#ddd3ba]"}`}
		>
			{children}
		</Link>
	);
}
