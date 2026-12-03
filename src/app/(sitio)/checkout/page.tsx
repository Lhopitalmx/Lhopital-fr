import type { Metadata } from "next";
import MarcoTienda from "@/components/tienda/MarcoTienda";
import CheckoutCliente from "./CheckoutCliente";

export const metadata: Metadata = {
	title: "Datos de envío · F&R Shop | Lhopital FR",
	robots: { index: false },
};

export default function CheckoutPage() {
	return (
		<MarcoTienda titulo="Datos de envío" eyebrow="F&R Shop · Paso 1 de 2">
			<CheckoutCliente />
		</MarcoTienda>
	);
}
