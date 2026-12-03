import type { Metadata } from "next";
import MarcoTienda from "@/components/tienda/MarcoTienda";
import CarritoCliente from "./CarritoCliente";

export const metadata: Metadata = {
	title: "Carrito · F&R Shop | Lhopital FR",
	robots: { index: false },
};

export default function CarritoPage() {
	return (
		<MarcoTienda titulo="Carrito" eyebrow="F&R Shop">
			<CarritoCliente />
		</MarcoTienda>
	);
}
