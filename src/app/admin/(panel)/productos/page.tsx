import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { fecha } from "../formato";
import { FormExistencias, FormPrecio, Interruptor } from "./Formularios";

const TIPO: Record<string, string> = {
	venta_online: "Venta en línea",
	venta_pos: "Venta directa",
	devolucion: "Devolución",
	ajuste_manual: "Ajuste",
	recepcion_embarque: "Entrada",
	"baja_por_daño": "Baja",
	baja_inventario_inicial: "Inventario inicial",
	reserva_pago: "Apartado (pagando)",
	liberacion_reserva: "Se liberó apartado",
};

interface Variante {
	id: string;
	sku: string;
	talla: string;
	stock_actual: number;
	stock_minimo_alerta: number;
	visible_publico: boolean;
	orden: number;
}

export default async function ProductosPage() {
	const supabase = supabaseAdmin();
	const [{ data: productos, error }, { data: movimientos }] = await Promise.all([
		supabase
			.from("productos")
			.select("id, slug, nombre, modelo, precio, unidad, visible_publico, orden, variantes(id, sku, talla, stock_actual, stock_minimo_alerta, visible_publico, orden)")
			.order("orden"),
		supabase
			.from("movimientos_stock")
			.select("id, tipo, cantidad, stock_anterior, stock_nuevo, notas, created_at, variantes(sku), pedidos(id, numero_orden)")
			.order("created_at", { ascending: false })
			.limit(40),
	]);

	return (
		<div>
			<h1 className="mb-2 text-2xl font-bold">Productos e inventario</h1>
			<p className="mb-6 text-sm text-ink/60">
				Precios en pesos con IVA. Los cambios se ven en la tienda al momento. Las ventas en línea descuentan existencias solas;
				aquí solo se registran entradas, conteos, ventas directas y bajas.
			</p>
			{error && <p className="mb-4 text-sm text-fr-red">No se pudo leer el catálogo: {error.message}</p>}

			<div className="flex flex-col gap-5">
				{(productos ?? []).map((p) => {
					const variantes = [...((p.variantes ?? []) as Variante[])].sort((a, b) => a.orden - b.orden);
					const total = variantes.reduce((s, v) => s + v.stock_actual, 0);
					return (
						<section key={p.id} className={`bg-white p-5 ${p.visible_publico ? "" : "opacity-70"}`}>
							<div className="mb-4 flex flex-wrap items-start justify-between gap-4">
								<div>
									<h2 className="text-lg font-bold">{p.nombre}</h2>
									<p className="text-xs text-ink/50">
										Modelo {p.modelo} · {total} {p.unidad === "par" ? (total === 1 ? "par" : "pares") : total === 1 ? "pieza" : "piezas"} en total ·{" "}
										<Link href={`/fr-shop/${p.slug}`} target="_blank" className="underline">
											ver en la tienda
										</Link>
									</p>
								</div>
								<div className="flex flex-col items-end gap-2">
									<Interruptor tabla="productos" id={p.id} productoId={p.id} visible={p.visible_publico} />
									<FormPrecio productoId={p.id} precio={p.precio === null ? null : Number(p.precio)} />
								</div>
							</div>

							<table className="w-full text-sm">
								<thead>
									<tr className="border-b border-ink/10 text-left text-xs uppercase tracking-wide text-ink/50">
										<th className="py-2 pr-3">Talla</th>
										<th className="py-2 pr-3">SKU</th>
										<th className="py-2 pr-3 text-center">Existencias</th>
										<th className="py-2 pr-3">Ajustar</th>
										<th className="py-2 text-right">Tienda</th>
									</tr>
								</thead>
								<tbody>
									{variantes.map((v) => (
										<tr key={v.id} className="border-b border-ink/5 align-middle">
											<td className="py-2 pr-3 font-semibold">{v.talla}</td>
											<td className="py-2 pr-3 text-xs text-ink/60">{v.sku}</td>
											<td className="py-2 pr-3 text-center">
												<span
													className={`font-bold ${v.stock_actual === 0 ? "text-ink/40" : v.stock_actual <= v.stock_minimo_alerta ? "text-fr-red" : ""}`}
												>
													{v.stock_actual}
												</span>
											</td>
											<td className="py-2 pr-3">
												<FormExistencias key={v.stock_actual} varianteId={v.id} productoId={p.id} stock={v.stock_actual} />
											</td>
											<td className="py-2 text-right">
												<Interruptor tabla="variantes" id={v.id} productoId={p.id} visible={v.visible_publico} />
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</section>
					);
				})}
			</div>

			<h2 className="mt-10 mb-3 text-lg font-bold">Últimos movimientos</h2>
			<div className="overflow-x-auto bg-white">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-ink/10 text-left text-xs uppercase tracking-wide text-ink/50">
							<th className="px-4 py-3">Fecha</th>
							<th className="px-4 py-3">SKU</th>
							<th className="px-4 py-3">Movimiento</th>
							<th className="px-4 py-3 text-center">Cambio</th>
							<th className="px-4 py-3">Detalle</th>
						</tr>
					</thead>
					<tbody>
						{(movimientos ?? []).map((m) => {
							const variante = m.variantes as unknown as { sku: string } | null;
							const pedido = m.pedidos as unknown as { id: string; numero_orden: string } | null;
							return (
								<tr key={m.id} className="border-b border-ink/5">
									<td className="px-4 py-2 whitespace-nowrap">{fecha(m.created_at)}</td>
									<td className="px-4 py-2 text-xs">{variante?.sku}</td>
									<td className="px-4 py-2">
										{TIPO[m.tipo] ?? m.tipo}
										{pedido && (
											<Link href={`/admin/pedidos/${pedido.id}`} className="ml-1 underline">
												{pedido.numero_orden}
											</Link>
										)}
									</td>
									<td className="px-4 py-2 text-center whitespace-nowrap">
										{m.stock_anterior} → {m.stock_nuevo}{" "}
										<span className={m.cantidad < 0 ? "text-fr-red" : "text-emerald-700"}>
											({m.cantidad > 0 ? "+" : ""}
											{m.cantidad})
										</span>
									</td>
									<td className="px-4 py-2 text-xs text-ink/60">{m.notas}</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
		</div>
	);
}
