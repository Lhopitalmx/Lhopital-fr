/**
 * Correos del F&R Shop: confirmación al cliente y aviso interno.
 * Un solo template con variantes para no duplicar el resumen del pedido.
 */

import { Body, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from "@react-email/components";
import type { Pedido } from "@/lib/pagos/pedidos";
import { lineasDireccion } from "@/lib/pagos/pedidos";
import { REGIMENES_FISCALES, USOS_CFDI } from "@/lib/checkout-schema";

const mxn = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

const ROJO = "#B01F29";
const TINTA = "#111111";
const s = {
	body: { fontFamily: "Arial, Helvetica, sans-serif", backgroundColor: "#f4f1ec", padding: "32px 0", color: TINTA },
	contenedor: { backgroundColor: "#ffffff", maxWidth: "600px", margin: "0 auto", padding: "32px" },
	eyebrow: { color: ROJO, fontSize: "12px", letterSpacing: "2px", textTransform: "uppercase" as const, fontWeight: 700, margin: 0 },
	h1: { fontSize: "24px", margin: "8px 0 16px", color: TINTA },
	p: { fontSize: "15px", lineHeight: "22px", margin: "0 0 12px" },
	pequeno: { fontSize: "13px", lineHeight: "19px", color: "#555", margin: "0 0 6px" },
	fila: { fontSize: "14px", margin: "0 0 6px" },
	h2: { fontSize: "16px", margin: "24px 0 8px", color: TINTA },
};

export type VariantePedidoEmail =
	| "cliente_pagado"
	| "cliente_apartado"
	| "cliente_enviado"
	| "interno_pagado"
	| "interno_apartado";

export function PedidoEmail({ pedido, variante }: { pedido: Pedido; variante: VariantePedidoEmail }) {
	const interno = variante.startsWith("interno");
	const apartado = variante.endsWith("apartado");
	const enviado = variante === "cliente_enviado";
	const nombre = pedido.nombre.split(" ")[0];
	const direccion = lineasDireccion(pedido.direccion);
	const regimen = REGIMENES_FISCALES.find(([c]) => c === pedido.factura.regimen);
	const uso = USOS_CFDI.find(([c]) => c === pedido.factura.usoCfdi);

	const titulo = interno
		? apartado
			? `Pedido apartado SIN PAGO ${pedido.numero}`
			: `Nuevo pedido pagado ${pedido.numero}`
		: enviado
			? `Su pedido va en camino, ${nombre}`
			: apartado
				? `Recibimos su pedido, ${nombre}`
				: `Gracias, ${nombre}. Su pedido está confirmado.`;

	return (
		<Html lang="es">
			<Head />
			<Preview>{titulo}</Preview>
			<Body style={s.body}>
				<Container style={s.contenedor}>
					<Text style={s.eyebrow}>F&amp;R Shop · Pedido {pedido.numero}</Text>
					<Heading style={s.h1}>{titulo}</Heading>

					{!interno && apartado && (
						<Text style={s.p}>
							Apartamos las piezas de su pedido. Un especialista de Lhopital FR le contactará para confirmar
							existencias y la forma de pago. No se ha hecho ningún cargo.
						</Text>
					)}
					{enviado && (
						<Section>
							<Text style={s.p}>Su pedido salió de nuestro almacén. Estos son los datos para rastrearlo:</Text>
							<Text style={s.fila}>Paquetería: {pedido.paqueteria}</Text>
							<Text style={s.fila}>Número de guía: {pedido.numeroGuia}</Text>
							{pedido.urlRastreo && (
								<Text style={s.fila}>
									<Link href={pedido.urlRastreo} style={{ color: ROJO }}>
										Rastrear envío
									</Link>
								</Text>
							)}
						</Section>
					)}
					{!interno && !apartado && !enviado && (
						<Text style={s.p}>
							Recibimos su pago. Le enviaremos el número de guía por correo cuando su pedido salga.
						</Text>
					)}
					{interno && (
						<Text style={s.p}>
							{pedido.nombre} · {pedido.email} · {pedido.telefono ?? "sin teléfono"}
						</Text>
					)}

					<Heading as="h2" style={s.h2}>
						Resumen
					</Heading>
					{pedido.partidas.map((p) => (
						<Text key={p.id} style={s.fila}>
							{p.cantidad} × {p.nombre} — {mxn(p.subtotal)}
							{interno ? ` (SKU ${p.sku})` : ""}
						</Text>
					))}
					<Hr />
					<Text style={s.fila}>Subtotal: {mxn(pedido.subtotal)}</Text>
					<Text style={s.fila}>Envío: {mxn(pedido.envio)}</Text>
					<Text style={{ ...s.fila, fontWeight: 700 }}>Total: {mxn(pedido.total)} (IVA incluido)</Text>
					{pedido.tarjetaUltimos4 && (
						<Text style={s.pequeno}>Pagado con tarjeta terminación {pedido.tarjetaUltimos4}</Text>
					)}

					<Heading as="h2" style={s.h2}>
						Envío
					</Heading>
					{direccion.map((l, i) => (
						<Text key={i} style={s.fila}>
							{l}
						</Text>
					))}

					{pedido.requiereFactura && (
						<Section>
							<Heading as="h2" style={s.h2}>
								Factura
							</Heading>
							<Text style={s.fila}>RFC: {pedido.factura.rfc}</Text>
							<Text style={s.fila}>Razón social: {pedido.factura.razonSocial}</Text>
							<Text style={s.fila}>
								Régimen: {regimen ? `${regimen[0]} ${regimen[1]}` : pedido.factura.regimen}
							</Text>
							<Text style={s.fila}>Uso de CFDI: {uso ? `${uso[0]} ${uso[1]}` : pedido.factura.usoCfdi}</Text>
							<Text style={s.fila}>C.P. fiscal: {pedido.factura.cp}</Text>
							{pedido.factura.email && <Text style={s.fila}>Enviar a: {pedido.factura.email}</Text>}
							{!interno && !enviado && (
								<Text style={s.pequeno}>Le enviaremos su factura por correo.</Text>
							)}
						</Section>
					)}

					{pedido.notasCliente && (
						<>
							<Heading as="h2" style={s.h2}>
								Notas del cliente
							</Heading>
							<Text style={s.p}>{pedido.notasCliente}</Text>
						</>
					)}

					<Hr />
					<Text style={s.pequeno}>
						Lhopital FR · contacto@lhopital-fr.mx · +52 (55) 9462 1951 · www.lhopital-fr.mx
					</Text>
				</Container>
			</Body>
		</Html>
	);
}
