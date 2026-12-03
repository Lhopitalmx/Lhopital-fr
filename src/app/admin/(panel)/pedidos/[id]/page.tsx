import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { esUuid } from "@/lib/pagos/acceso";
import { lineasDireccion, type DireccionEnvio } from "@/lib/pagos/pedidos";
import { REGIMENES_FISCALES, USOS_CFDI } from "@/lib/checkout-schema";
import { Estado, fecha, mxn } from "../../formato";
import { BotonEstado, BotonReenviar, FormCancelar, FormEnvio, FormFactura, FormNotas, FormReembolso } from "./Formularios";

const PAGADOS = ["pagada", "preparando", "enviada", "entregada"];

function Caja({ titulo, children }: { titulo: string; children: React.ReactNode }) {
	return (
		<section className="bg-white p-5">
			<h2 className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-ink/50">{titulo}</h2>
			{children}
		</section>
	);
}

function Dato({ k, v }: { k: string; v: React.ReactNode }) {
	return (
		<p className="text-sm">
			<span className="text-ink/50">{k}: </span>
			{v ?? "—"}
		</p>
	);
}

export default async function PedidoPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	if (!esUuid(id)) notFound();

	const supabase = supabaseAdmin();
	const { data: p } = await supabase.from("pedidos").select("*").eq("id", id).maybeSingle();
	if (!p) notFound();
	const { data: items } = await supabase
		.from("pedido_items")
		.select("id, sku_snapshot, nombre_snapshot, precio_unitario, cantidad, subtotal")
		.eq("pedido_id", id)
		.order("created_at");

	const direccion = lineasDireccion(p.direccion_envio as DireccionEnvio | null);
	const pagado = PAGADOS.includes(p.estado);
	const regimen = REGIMENES_FISCALES.find(([c]) => c === p.factura_regimen_fiscal);
	const uso = USOS_CFDI.find(([c]) => c === p.factura_uso_cfdi);

	return (
		<div>
			<Link href="/admin/pedidos" className="text-sm text-ink/60 hover:text-ink">
				← Pedidos
			</Link>
			<div className="mt-3 mb-6 flex flex-wrap items-center gap-3">
				<h1 className="text-2xl font-bold">{p.numero_orden}</h1>
				<Estado estado={p.estado} />
				{p.requiere_factura && !p.factura_id && pagado && (
					<span className="bg-fr-red/10 px-2 py-0.5 text-xs font-semibold text-fr-red">Factura pendiente</span>
				)}
				<span className="text-sm text-ink/50">Creado {fecha(p.created_at)}</span>
			</div>

			<div className="grid gap-5 lg:grid-cols-[1fr_340px]">
				<div className="flex flex-col gap-5">
					<Caja titulo="Productos">
						<table className="w-full text-sm">
							<tbody>
								{(items ?? []).map((i) => (
									<tr key={i.id} className="border-b border-ink/5">
										<td className="py-2">
											{i.nombre_snapshot}
											<span className="block text-xs text-ink/50">SKU {i.sku_snapshot}</span>
										</td>
										<td className="py-2 text-center">
											{i.cantidad} × {mxn(i.precio_unitario)}
										</td>
										<td className="py-2 text-right">{mxn(i.subtotal)}</td>
									</tr>
								))}
							</tbody>
						</table>
						<div className="mt-3 space-y-1 text-right text-sm">
							<p>Subtotal {mxn(p.subtotal)}</p>
							<p>Envío {mxn(p.envio)}</p>
							<p className="text-base font-bold">Total {mxn(p.total)}</p>
						</div>
					</Caja>

					<div className="grid gap-5 md:grid-cols-2">
						<Caja titulo="Cliente">
							<Dato k="Nombre" v={p.nombre} />
							<Dato k="Correo" v={<a href={`mailto:${p.email}`} className="underline">{p.email}</a>} />
							<Dato k="Teléfono" v={p.telefono ? <a href={`tel:${p.telefono}`} className="underline">{p.telefono}</a> : null} />
							{p.notas_cliente && (
								<p className="mt-3 bg-ivory p-3 text-sm">
									<span className="block text-xs font-semibold text-ink/50">Notas del cliente</span>
									{p.notas_cliente}
								</p>
							)}
						</Caja>
						<Caja titulo="Dirección de envío">
							{direccion.length ? direccion.map((l, i) => <p key={i} className="text-sm">{l}</p>) : <p className="text-sm">—</p>}
						</Caja>
					</div>

					<div className="grid gap-5 md:grid-cols-2">
						<Caja titulo="Pago (Mercado Pago)">
							<Dato k="Pagado" v={p.fecha_pago ? fecha(p.fecha_pago) : "No"} />
							<Dato k="Tarjeta" v={p.tarjeta_ultimos4 ? `terminación ${p.tarjeta_ultimos4}` : null} />
							<Dato k="Estado MP" v={p.mp_status ? `${p.mp_status}${p.mp_status_detail ? ` · ${p.mp_status_detail}` : ""}` : null} />
							<Dato k="Intentos" v={p.intentos_pago} />
							<Dato k="Orden MP" v={p.mp_order_id} />
							<Dato k="Pago MP" v={p.mp_payment_id} />
							{pagado && (
								<div className="mt-3">
									<Dato k="Confirmación al cliente" v={p.correo_confirmacion_at ? `enviada ${fecha(p.correo_confirmacion_at)}` : <span className="font-semibold text-fr-red">no enviada</span>} />
									{!p.correo_confirmacion_at && (
										<div className="mt-2">
											<BotonReenviar id={p.id} />
										</div>
									)}
								</div>
							)}
						</Caja>
						<Caja titulo="Envío">
							<Dato k="Paquetería" v={p.paqueteria} />
							<Dato k="Guía" v={p.numero_guia} />
							<Dato k="Rastreo" v={p.url_rastreo ? <a href={p.url_rastreo} target="_blank" rel="noreferrer" className="underline">abrir</a> : null} />
							<Dato k="Salió" v={p.fecha_envio ? fecha(p.fecha_envio) : null} />
							<Dato k="Entregado" v={p.fecha_entrega_real ? fecha(p.fecha_entrega_real) : null} />
						</Caja>
					</div>

					{p.requiere_factura && (
						<Caja titulo="Datos de facturación">
							<div className="grid gap-x-6 md:grid-cols-2">
								<Dato k="RFC" v={p.factura_rfc} />
								<Dato k="Razón social" v={p.factura_razon_social} />
								<Dato k="Régimen" v={regimen ? `${regimen[0]} ${regimen[1]}` : p.factura_regimen_fiscal} />
								<Dato k="Uso de CFDI" v={uso ? `${uso[0]} ${uso[1]}` : p.factura_uso_cfdi} />
								<Dato k="C.P. fiscal" v={p.factura_cp} />
								<Dato k="Enviar factura a" v={p.factura_email} />
							</div>
						</Caja>
					)}
				</div>

				<div className="flex flex-col gap-5">
					<Caja titulo="Siguiente paso">
						<p className="mb-4 text-xs text-ink/50">
							Solo envío: Pagada → Preparando → Enviada (al capturar la guía, se avisa al cliente) → Entregada
						</p>
						{p.estado === "pagada" && (
							<div className="flex flex-col gap-4">
								<BotonEstado id={p.id} estado="preparando" texto="Marcar como preparando" />
								<p className="text-xs text-ink/50">O captura la guía directamente:</p>
								<FormEnvio id={p.id} />
							</div>
						)}
						{p.estado === "preparando" && <FormEnvio id={p.id} />}
						{p.estado === "enviada" && (
							<div className="flex flex-col gap-4">
								<BotonEstado id={p.id} estado="entregada" texto="Marcar como entregado" />
								<details>
									<summary className="cursor-pointer text-xs text-ink/60">Corregir paquetería o guía</summary>
									<div className="mt-3">
										<FormEnvio id={p.id} corregir valores={{ paqueteria: p.paqueteria, guia: p.numero_guia, url: p.url_rastreo }} />
									</div>
								</details>
							</div>
						)}
						{p.estado === "entregada" && <p className="text-sm">Pedido entregado. No hay más pasos.</p>}
						{p.estado === "pago_pendiente" && (
							<p className="text-sm">
								Esperando pago. Si el cliente no paga, el pedido se cancela solo a las 48 horas; también puedes cancelarlo abajo.
							</p>
						)}
						{(p.estado === "cancelada" || p.estado === "reembolsada") && <p className="text-sm">Pedido cerrado.</p>}
					</Caja>

					{p.requiere_factura && pagado && (
						<Caja titulo="Factura emitida">
							<FormFactura id={p.id} folio={p.factura_id} url={p.factura_url} />
						</Caja>
					)}

					<Caja titulo="Notas internas">
						<FormNotas id={p.id} notas={p.notas_internas} />
					</Caja>

					{p.estado === "pago_pendiente" && (
						<Caja titulo="Cancelar">
							<FormCancelar id={p.id} />
						</Caja>
					)}
					{pagado && (
						<Caja titulo="Reembolso">
							<details>
								<summary className="cursor-pointer text-sm">Cancelar y reembolsar este pedido</summary>
								<div className="mt-3">
									<FormReembolso id={p.id} salio={p.estado === "enviada" || p.estado === "entregada"} />
								</div>
							</details>
						</Caja>
					)}
				</div>
			</div>
		</div>
	);
}
