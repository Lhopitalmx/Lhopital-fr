/**
 * /checkout/confirmacion?pedido=<uuid> — estado del pago para el comprador.
 * Misma cookie firmada que /checkout/pago.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import MarcoTienda from "@/components/tienda/MarcoTienda";
import ResumenPedido from "@/components/tienda/ResumenPedido";
import { ESTADOS_PAGADO, pedidoDelComprador } from "@/lib/pagos/pedidos";
import { contextoDesde } from "@/lib/meta/capi";
import { datosPurchase, datosPurchaseGA, enviarPurchase, purchaseVigente } from "@/lib/meta/compra";
import AccionesConfirmacion from "./AccionesConfirmacion";

export const metadata: Metadata = { title: "Confirmación · F&R Shop | Lhopital FR", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ConfirmacionPage({ searchParams }: { searchParams: Promise<{ pedido?: string }> }) {
	const { pedido: id } = await searchParams;
	const r = await pedidoDelComprador(id);

	if (r.tipo !== "ok") {
		return (
			<MarcoTienda titulo="No encontramos este pedido">
				<Link href="/fr-shop" className="underline underline-offset-4 hover:text-fr-red">
					Ir al F&amp;R Shop
				</Link>
			</MarcoTienda>
		);
	}

	const pedido = r.pedido;
	if (pedido.estado === "pago_pendiente" && pedido.mpOrderId) {
		return (
			<MarcoTienda titulo="Estamos confirmando su pago…" eyebrow={`F&R Shop · Pedido ${pedido.numero}`}>
				<AccionesConfirmacion modo="esperando" pedidoId={pedido.id} />
				<p className="text-lg text-ink/75 leading-relaxed max-w-xl">
					Su banco está procesando el cargo. Esta página se actualiza sola; si tarda, le avisaremos por correo a{" "}
					<strong className="text-ink">{pedido.email}</strong> en cuanto se confirme.
				</p>
			</MarcoTienda>
		);
	}
	if (!ESTADOS_PAGADO.includes(pedido.estado)) redirect(`/checkout/pago?pedido=${pedido.id}`);

	// Purchase: CAPI aquí (después de responder) + Pixel en AccionesConfirmacion, event_id = id del pedido.
	const purchaseMeta = purchaseVigente(pedido) ? datosPurchase(pedido) : null;
	const purchaseGA = purchaseMeta ? datosPurchaseGA(pedido) : null;
	if (purchaseMeta) {
		const contexto = contextoDesde(await cookies(), await headers());
		after(() => enviarPurchase(pedido.id, contexto, pedido));
	}

	const nombre = pedido.nombre.split(" ")[0];
	return (
		<MarcoTienda titulo={`Gracias, ${nombre}. Su pedido está confirmado.`} eyebrow={`F&R Shop · Pedido ${pedido.numero}`}>
			<AccionesConfirmacion modo="pagada" pedidoId={pedido.id} purchaseMeta={purchaseMeta} purchaseGA={purchaseGA} />
			<div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
				<div className="space-y-4 leading-relaxed text-ink/80">
					<p>
						Le enviamos la confirmación a <strong className="text-ink">{pedido.email}</strong>.
					</p>
					<p>Le enviaremos el número de guía por correo cuando su pedido salga.</p>
					{pedido.requiereFactura && <p>Recibimos sus datos de facturación; le enviaremos la factura por correo.</p>}
					<p className="pt-4 border-t border-ink/15 text-sm text-ink/60">
						¿Dudas sobre su pedido? contacto@lhopital-fr.mx · +52 (55) 9462 1951
					</p>
					<Link href="/fr-shop" className="inline-block text-sm underline underline-offset-4 hover:text-fr-red">
						Volver al F&amp;R Shop
					</Link>
				</div>
				<ResumenPedido pedido={pedido} />
			</div>
		</MarcoTienda>
	);
}
