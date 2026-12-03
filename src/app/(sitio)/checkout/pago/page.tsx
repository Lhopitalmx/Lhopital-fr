/**
 * /checkout/pago?pedido=<uuid> — resumen + Card Payment Brick de Mercado Pago.
 * Solo la abre el navegador que creó el pedido (cookie firmada).
 */

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import MarcoTienda from "@/components/tienda/MarcoTienda";
import ResumenPedido from "@/components/tienda/ResumenPedido";
import { pedidoDelComprador } from "@/lib/pagos/pedidos";
import { mpMaxInstallments, mpPublicKey, pagosEnLineaActivos } from "@/lib/pagos/config";
import PagoBrick from "./PagoBrick";
import AccionesConfirmacion from "../confirmacion/AccionesConfirmacion";

export const metadata: Metadata = { title: "Pago · F&R Shop | Lhopital FR", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PagoPage({ searchParams }: { searchParams: Promise<{ pedido?: string }> }) {
	const { pedido: id } = await searchParams;
	const r = await pedidoDelComprador(id);

	if (r.tipo !== "ok") {
		return (
			<MarcoTienda titulo={r.tipo === "sin_acceso" ? "Este pedido no está disponible aquí" : "No encontramos este pedido"}>
				<p className="text-lg text-ink/75 mb-8 max-w-xl">
					{r.tipo === "sin_acceso"
						? "Por seguridad, solo puede pagar un pedido desde el navegador donde lo creó."
						: "Revise el enlace o vuelva a su carrito."}
				</p>
				<Link href="/carrito" className="underline underline-offset-4 hover:text-fr-red">
					Volver al carrito
				</Link>
			</MarcoTienda>
		);
	}

	const pedido = r.pedido;
	if (pedido.estado !== "pago_pendiente") redirect(`/checkout/confirmacion?pedido=${pedido.id}`);
	const enLinea = pagosEnLineaActivos();
	const publicKey = mpPublicKey();

	return (
		<MarcoTienda titulo={enLinea ? "Pago" : "Pedido apartado"} eyebrow={`F&R Shop · Pedido ${pedido.numero}`}>
			<div className="grid grid-cols-1 lg:grid-cols-[1fr_440px] gap-10 lg:gap-16 items-start">
				<div className="min-w-0 lg:order-2">
					{!enLinea ? (
						<div className="border border-ink/15 p-6">
							{/* El pedido ya quedó registrado: vacía el carrito (sin Purchase, no hay pago). */}
							<AccionesConfirmacion modo="pagada" pedidoId={pedido.id} />
							<h2 className="text-xl font-bold mb-3">Recibimos su pedido</h2>
							<p className="leading-relaxed text-ink/80">
								Un especialista de Lhopital FR le contactará a <strong>{pedido.email}</strong> o al{" "}
								<strong>{pedido.telefono}</strong> para confirmar existencias y la forma de pago. No se ha hecho
								ningún cargo.
							</p>
							<p className="mt-4 text-sm text-ink/60">contacto@lhopital-fr.mx · +52 (55) 9462 1951</p>
						</div>
					) : publicKey ? (
						<PagoBrick
							pedidoId={pedido.id}
							total={pedido.total}
							email={pedido.email}
							publicKey={publicKey}
							maxInstallments={mpMaxInstallments()}
						/>
					) : (
						<p className="text-fr-red">
							El pago con tarjeta no está disponible en este momento. Escríbanos a contacto@lhopital-fr.mx.
						</p>
					)}
				</div>
				<div className="lg:order-1">
					<ResumenPedido pedido={pedido} />
				</div>
			</div>
		</MarcoTienda>
	);
}
