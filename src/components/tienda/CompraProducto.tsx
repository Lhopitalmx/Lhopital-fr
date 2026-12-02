"use client";

import { useState } from "react";
import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import Modal from "@/components/Modal";
import GuiaTallas from "@/components/tienda/GuiaTallas";
import { ENVIO_MXN, formatoMXN, type Talla } from "@/lib/tienda";
import { useCart } from "@/lib/cart-context";
import { enviarEventoTienda } from "@/lib/meta/pixel";
import { gaEvento } from "@/lib/analytics/ga";

interface Props {
	id: string;
	nombre: string;
	categoria: string;
	precio: number | null;
	unidad: string;
	tallas: Talla[];
	/** Existencias aún sin cargar: se puede elegir y se avisa "por confirmar". */
	pendientes: boolean;
	/** Números de talla para la guía de tallas (solo guantes). */
	guiaTallas?: number[];
}

/**
 * Selector de talla y cantidad + "Agregar al carrito". Una talla sin SKU
 * (la base no respondió) no se puede comprar en línea: queda la opción de
 * solicitarla con un especialista.
 */
export default function CompraProducto({ id, nombre, categoria, precio, unidad, tallas, pendientes, guiaTallas }: Props) {
	const { addItem, items } = useCart();
	const [agregado, setAgregado] = useState(false);
	const primeraDisponible = tallas.find((t) => pendientes || t.existencias > 0)?.letra ?? null;
	const [talla, setTalla] = useState<string | null>(primeraDisponible);
	const [cantidad, setCantidad] = useState(1);
	const [contacto, setContacto] = useState(false);
	const [guia, setGuia] = useState(false);

	const elegida = tallas.find((t) => t.letra === talla) ?? null;
	const max = pendientes ? 10 : (elegida?.existencias ?? 0);
	const agotado = !primeraDisponible;
	const enCarrito = elegida?.sku ? (items.find((i) => i.sku === elegida.sku)?.qty ?? 0) : 0;
	const restante = Math.max(0, max - enCarrito);
	const comprable = !pendientes && precio !== null && Boolean(elegida?.sku) && restante > 0;

	const agregar = () => {
		if (!elegida?.sku || precio === null) return;
		const qty = Math.min(cantidad, restante);
		if (qty <= 0) return;
		addItem(elegida.sku, qty, elegida.existencias);
		setAgregado(true);
		setCantidad(1);
		const valor = precio * qty;
		enviarEventoTienda(
			"AddToCart",
			{
				content_ids: [id],
				contents: [{ id, quantity: qty, item_price: precio }],
				content_name: nombre,
				content_category: categoria,
				content_type: "product",
				currency: "MXN",
				value: valor,
			},
			[{ sku: elegida.sku, qty }]
		);
		gaEvento("add_to_cart", {
			currency: "MXN",
			value: valor,
			items: [
				{
					item_id: id,
					item_name: nombre,
					item_brand: "HexArmor",
					item_category: categoria,
					item_variant: elegida.letra,
					price: precio,
					quantity: qty,
				},
			],
		});
	};

	return (
		<div className="mt-8">
			<p className="text-3xl font-bold">{precio !== null ? formatoMXN(precio) : "Precio por confirmar"}</p>
			<p className="mt-1 text-sm text-ink/60">
				Por {unidad}, IVA incluido · Envío de {formatoMXN(ENVIO_MXN)} a cualquier parte de la República
			</p>

			<fieldset className="mt-8">
				<legend className="w-full mb-3 flex items-baseline justify-between">
					<span className="text-sm font-bold tracking-[0.15em] uppercase">Talla</span>
					{guiaTallas && (
						<button
							type="button"
							onClick={() => setGuia(true)}
							className="text-sm underline underline-offset-4 hover:text-fr-red"
						>
							Guía de tallas
						</button>
					)}
				</legend>
				<div className="flex flex-wrap gap-2">
					{tallas.map((t) => {
						const sin = !pendientes && t.existencias === 0;
						const activa = t.letra === talla;
						return (
							<button
								key={t.letra}
								type="button"
								disabled={sin}
								onClick={() => {
									setTalla(t.letra);
									setCantidad(1);
									setAgregado(false);
								}}
								aria-pressed={activa}
								className={`min-w-[4.5rem] px-3 py-2 border text-center leading-tight ${
									sin
										? "border-ink/10 text-ink/30 line-through cursor-not-allowed"
										: activa
											? "border-ink bg-ink text-bone"
											: "border-ink/30 hover:border-ink"
								}`}
							>
								<span className="block font-bold">{t.letra}</span>
								{t.numero !== undefined && <span className="block text-xs opacity-70">{t.numero}</span>}
							</button>
						);
					})}
				</div>
				<p className="mt-3 text-sm text-ink/60">
					{pendientes
						? "Existencias por confirmar."
						: agotado
						? "Por ahora no hay existencias de este modelo."
						: elegida
							? `${elegida.existencias} ${elegida.existencias === 1 ? `${unidad} disponible` : `${unidad === "par" ? "pares" : "piezas"} disponibles`}${tallas.length > 1 ? ` en talla ${elegida.letra}` : ""}`
							: "Elija una talla."}
				</p>
			</fieldset>

			{!agotado && (
				<div className="mt-6 flex items-center gap-4">
					<span className="text-sm font-bold tracking-[0.15em] uppercase">Cantidad</span>
					<div className="flex items-center border border-ink/30">
						<button
							type="button"
							className="px-4 py-2 disabled:opacity-30"
							onClick={() => setCantidad((c) => Math.max(1, c - 1))}
							disabled={cantidad <= 1}
							aria-label="Menos"
						>
							−
						</button>
						<span className="w-10 text-center" aria-live="polite">
							{cantidad}
						</span>
						<button
							type="button"
							className="px-4 py-2 disabled:opacity-30"
							onClick={() => setCantidad((c) => Math.min(Math.max(1, restante), c + 1))}
							disabled={cantidad >= restante}
							aria-label="Más"
						>
							+
						</button>
					</div>
				</div>
			)}

			<button
				type="button"
				onClick={agregar}
				disabled={!comprable}
				className="mt-8 w-full bg-fr-red text-white py-4 text-sm tracking-[0.2em] uppercase hover:bg-ink transition-colors disabled:bg-ink/20 disabled:text-ink/50 disabled:cursor-not-allowed"
			>
				{agotado ? "Agotado" : enCarrito > 0 && restante === 0 ? "Ya tiene todas en su carrito" : "Agregar al carrito"}
			</button>
			{agregado && (
				<p role="status" className="mt-3 text-sm">
					Agregado a su carrito.{" "}
					<Link href="/carrito" className="font-bold underline underline-offset-4 hover:text-fr-red">
						Ver carrito
					</Link>
				</p>
			)}
			<button
				type="button"
				onClick={() => setContacto(true)}
				className="mt-3 w-full border-2 border-ink/30 text-ink py-4 text-sm tracking-[0.2em] uppercase hover:border-ink transition-colors"
			>
				Solicitar con un especialista
			</button>
			<p className="mt-3 text-sm text-ink/60">
				Pago seguro con tarjeta de crédito o débito a través de Mercado Pago. Para compras por volumen o
				factura a nombre de una institución, un especialista le atiende.
			</p>

			{guiaTallas && (
				<Modal isOpen={guia} onClose={() => setGuia(false)} titulo="Guía de tallas" subtitulo="">
					<GuiaTallas numeros={guiaTallas} />
				</Modal>
			)}

			<Modal isOpen={contacto} onClose={() => setContacto(false)}>
				<ContactForm />
			</Modal>
		</div>
	);
}
