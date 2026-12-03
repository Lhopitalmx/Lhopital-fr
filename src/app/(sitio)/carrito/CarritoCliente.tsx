"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { ENVIO_MXN, formatoMXN } from "@/lib/tienda";
import type { LineaResuelta } from "@/lib/carrito-server";
import { enviarEventoTienda } from "@/lib/meta/pixel";
import { gaEvento } from "@/lib/analytics/ga";

type Estado = "cargando" | "listo" | "error";

export default function CarritoCliente() {
	const router = useRouter();
	const { items, hydrated, setQty, removeItem } = useCart();
	const [lineas, setLineas] = useState<Record<string, LineaResuelta>>({});
	const [resueltoPara, setResueltoPara] = useState<string | null>(null);
	const [estado, setEstado] = useState<Estado>("cargando");
	const [avisos, setAvisos] = useState<string[]>([]);

	// Solo vuelve a pedir datos cuando cambia el conjunto de productos, no la cantidad.
	const claveSkus = useMemo(() => items.map((i) => i.sku).sort().join("|"), [items]);

	useEffect(() => {
		if (!hydrated) return;
		if (!claveSkus) {
			setLineas({});
			setResueltoPara("");
			setEstado("listo");
			return;
		}
		let cancelado = false;
		setEstado("cargando");
		fetch("/api/carrito", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ skus: claveSkus.split("|") }),
		})
			.then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
			.then((data: { lineas: Record<string, LineaResuelta> }) => {
				if (cancelado) return;
				setLineas(data.lineas);
				setResueltoPara(claveSkus);
				setEstado("listo");
			})
			.catch(() => !cancelado && setEstado("error"));
		return () => {
			cancelado = true;
		};
	}, [claveSkus, hydrated]);

	// Ajusta cantidades que rebasan las existencias y quita lo que ya no está en el catálogo.
	useEffect(() => {
		if (estado !== "listo" || resueltoPara !== claveSkus) return;
		const nuevos: string[] = [];
		for (const item of items) {
			const l = lineas[item.sku];
			if (!l) {
				removeItem(item.sku);
				nuevos.push("Quitamos un producto que ya no está en el catálogo.");
			} else if (l.maxCantidad > 0 && item.qty > l.maxCantidad) {
				setQty(item.sku, l.maxCantidad);
				nuevos.push(
					`${l.nombre}${l.detalle ? ` (${l.detalle})` : ""}: solo hay ${l.maxCantidad} disponibles; ajustamos la cantidad.`
				);
			}
		}
		if (nuevos.length) setAvisos((prev) => [...prev, ...nuevos]);
	}, [estado, lineas, resueltoPara, claveSkus, items, setQty, removeItem]);

	const filas = items
		.map((item) => ({ item, linea: lineas[item.sku] }))
		.filter((f): f is { item: (typeof items)[number]; linea: LineaResuelta } => Boolean(f.linea));
	const disponibles = filas.filter((f) => f.linea.disponible);
	const hayAgotados = filas.length > disponibles.length;
	const subtotal = disponibles.reduce((s, f) => s + f.linea.precio * f.item.qty, 0);
	const total = subtotal + (disponibles.length ? ENVIO_MXN : 0);

	const irAPagar = () => {
		const piezas = disponibles.map((f) => ({ sku: f.item.sku, qty: f.item.qty }));
		enviarEventoTienda(
			"InitiateCheckout",
			{
				content_ids: [...new Set(disponibles.map((f) => f.linea.productoId))],
				contents: disponibles.map((f) => ({ id: f.linea.productoId, quantity: f.item.qty, item_price: f.linea.precio })),
				content_type: "product",
				currency: "MXN",
				value: subtotal,
				num_items: piezas.reduce((s, p) => s + p.qty, 0),
			},
			piezas
		);
		gaEvento("begin_checkout", {
			currency: "MXN",
			value: subtotal,
			items: disponibles.map((f) => ({
				item_id: f.linea.productoId,
				item_name: f.linea.nombre,
				item_brand: "HexArmor",
				item_category: f.linea.categoria,
				item_variant: f.linea.detalle ?? undefined,
				price: f.linea.precio,
				quantity: f.item.qty,
			})),
		});
		router.push("/checkout");
	};

	if (!hydrated || (estado === "cargando" && filas.length === 0 && items.length > 0)) {
		return <p className="text-ink/60">Cargando su carrito…</p>;
	}

	if (items.length === 0) {
		return (
			<div className="max-w-xl">
				<p className="text-lg text-ink/75 mb-8">Su carrito está vacío.</p>
				<Link
					href="/fr-shop"
					className="inline-block bg-fr-red text-white px-8 py-4 text-sm tracking-[0.2em] uppercase hover:bg-ink transition-colors"
				>
					Ir al F&amp;R Shop
				</Link>
			</div>
		);
	}

	return (
		<>
			{estado === "error" && (
				<div role="alert" className="mb-8 border border-fr-red/40 bg-fr-red/5 p-4 text-sm">
					No pudimos actualizar precios y existencias. Revise su conexión y recargue la página.
				</div>
			)}
			{avisos.length > 0 && (
				<div role="status" className="mb-8 border border-ink/20 bg-ivory p-4 text-sm space-y-1">
					{[...new Set(avisos)].map((a) => (
						<p key={a}>{a}</p>
					))}
				</div>
			)}

			<div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-10 lg:gap-16 items-start">
				<ul className="border-t border-ink/10">
					{filas.map(({ item, linea }) => (
						<li key={item.sku} className="flex gap-4 py-6 border-b border-ink/10">
							<Link href={linea.href} className="shrink-0 w-24 h-24 bg-ivory relative">
								{linea.imagen && (
									<Image src={linea.imagen} alt="" fill sizes="96px" className="object-contain p-2" />
								)}
							</Link>
							<div className="flex-1 min-w-0">
								<div className="flex justify-between gap-4">
									<div>
										<Link href={linea.href} className="font-bold hover:text-fr-red">
											{linea.nombre}
										</Link>
										{linea.detalle && <p className="text-sm text-ink/60">{linea.detalle}</p>}
										<p className="text-sm text-ink/60">
											{formatoMXN(linea.precio)} por {linea.unidad}
										</p>
									</div>
									<p className="font-bold whitespace-nowrap">
										{linea.disponible ? formatoMXN(linea.precio * item.qty) : "—"}
									</p>
								</div>

								<div className="mt-4 flex items-center justify-between gap-4">
									{linea.disponible ? (
										<div className="flex items-center border border-ink/30">
											<button
												type="button"
												className="px-3 py-1.5 disabled:opacity-30"
												onClick={() => setQty(item.sku, item.qty - 1)}
												disabled={item.qty <= 1}
												aria-label="Menos"
											>
												−
											</button>
											<span className="w-9 text-center text-sm" aria-live="polite">
												{item.qty}
											</span>
											<button
												type="button"
												className="px-3 py-1.5 disabled:opacity-30"
												onClick={() => setQty(item.sku, Math.min(item.qty + 1, linea.maxCantidad))}
												disabled={item.qty >= linea.maxCantidad}
												aria-label="Más"
											>
												+
											</button>
										</div>
									) : (
										<p className="text-sm font-bold text-fr-red">Agotado</p>
									)}
									<button
										type="button"
										onClick={() => removeItem(item.sku)}
										className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-fr-red"
									>
										<Trash2 size={16} aria-hidden="true" /> Quitar
									</button>
								</div>
							</div>
						</li>
					))}
				</ul>

				<aside className="bg-ivory p-6">
					<h2 className="text-lg font-bold mb-5">Resumen</h2>
					<dl className="space-y-3 text-[15px]">
						<div className="flex justify-between gap-4">
							<dt className="text-ink/70">Subtotal</dt>
							<dd>{formatoMXN(subtotal)}</dd>
						</div>
						<div className="flex justify-between gap-4">
							<dt className="text-ink/70">Envío a toda la República</dt>
							<dd>{formatoMXN(ENVIO_MXN)}</dd>
						</div>
						<div className="flex justify-between gap-4 pt-3 border-t border-ink/15 text-lg font-bold">
							<dt>Total</dt>
							<dd>{formatoMXN(total)}</dd>
						</div>
					</dl>
					<p className="mt-2 text-xs text-ink/55">Precios en pesos mexicanos, IVA incluido.</p>
					{hayAgotados && (
						<p className="mt-4 text-sm text-fr-red">Quite los productos agotados para continuar.</p>
					)}
					<button
						type="button"
						onClick={irAPagar}
						disabled={hayAgotados || disponibles.length === 0 || estado !== "listo"}
						className="mt-6 w-full bg-fr-red text-white py-4 text-sm tracking-[0.2em] uppercase hover:bg-ink transition-colors disabled:bg-ink/20 disabled:text-ink/50 disabled:cursor-not-allowed"
					>
						Continuar al pago
					</button>
					<Link href="/fr-shop" className="mt-4 block text-center text-sm underline underline-offset-4 hover:text-fr-red">
						Seguir comprando
					</Link>
				</aside>
			</div>
		</>
	);
}
