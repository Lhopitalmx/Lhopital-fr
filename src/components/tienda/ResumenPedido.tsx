import { formatoMXN } from "@/lib/tienda";
import { lineasDireccion, type Pedido } from "@/lib/pagos/pedidos";

/** Resumen del pedido para las páginas de pago y confirmación. */
export default function ResumenPedido({ pedido }: { pedido: Pedido }) {
	const direccion = lineasDireccion(pedido.direccion);
	return (
		<section className="bg-ivory p-6 min-w-0">
			<h2 className="text-lg font-bold mb-5">Su pedido</h2>
			<ul className="divide-y divide-ink/10 mb-5">
				{pedido.partidas.map((p) => (
					<li key={p.id} className="flex justify-between gap-4 py-3 text-sm">
						<span>
							{p.nombre}
							<span className="block text-ink/60">Cant. {p.cantidad}</span>
						</span>
						<span className="whitespace-nowrap">{formatoMXN(p.subtotal)}</span>
					</li>
				))}
			</ul>
			<dl className="space-y-2 text-[15px] border-t border-ink/15 pt-4">
				<div className="flex justify-between">
					<dt className="text-ink/70">Subtotal</dt>
					<dd>{formatoMXN(pedido.subtotal)}</dd>
				</div>
				<div className="flex justify-between">
					<dt className="text-ink/70">Envío</dt>
					<dd>{formatoMXN(pedido.envio)}</dd>
				</div>
				<div className="flex justify-between pt-3 border-t border-ink/15 text-lg font-bold">
					<dt>Total</dt>
					<dd>{formatoMXN(pedido.total)}</dd>
				</div>
			</dl>
			<p className="mt-2 text-xs text-ink/55">IVA incluido.</p>
			{pedido.tarjetaUltimos4 && (
				<p className="mt-3 text-sm text-ink/60">Tarjeta terminación {pedido.tarjetaUltimos4}</p>
			)}
			{direccion.length > 0 && (
				<div className="mt-6 pt-5 border-t border-ink/15 text-sm text-ink/75 leading-relaxed">
					<p className="text-xs tracking-[0.15em] uppercase text-ink/50 mb-2">Se enviará a</p>
					{direccion.map((l, i) => (
						<p key={i}>{l}</p>
					))}
				</div>
			)}
			{pedido.requiereFactura && (
				<div className="mt-6 pt-5 border-t border-ink/15 text-sm text-ink/75 leading-relaxed">
					<p className="text-xs tracking-[0.15em] uppercase text-ink/50 mb-2">Factura</p>
					<p>
						{pedido.factura.razonSocial} · {pedido.factura.rfc}
					</p>
				</div>
			)}
		</section>
	);
}
