import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { generateSEOMetadata } from "@/components/SEO";
import CompraProducto from "@/components/tienda/CompraProducto";
import Galeria from "@/components/tienda/Galeria";
import { PRODUCTOS, advertencia, productoPorSlug, tallasDelModelo } from "@/lib/tienda";
import { conInventario, leerInventario, productoVisible } from "@/lib/inventario";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
	return PRODUCTOS.map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;
/** Precio y existencias de Supabase: la página se regenera cada minuto. */
export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
	const p = productoPorSlug((await params).slug);
	if (!p) return {};
	return generateSEOMetadata({
		title: `${p.marca} ${p.nombre}`,
		description: `${p.resumen} Distribuidor autorizado HexArmor en México. Envío a toda la República.`,
		keywords: `HexArmor ${p.modelo}, ${p.nombre}, ${p.categoria.toLowerCase()}, HexArmor México, distribuidor autorizado HexArmor`,
		canonical: `/fr-shop/${p.slug}`,
	});
}

export default async function PaginaProducto({ params }: { params: Promise<Params> }) {
	const ficha = productoPorSlug((await params).slug);
	if (!ficha) notFound();
	const inv = await leerInventario();
	if (!productoVisible(ficha.slug, inv)) notFound();
	const p = conInventario(ficha, inv);

	return (
		<>
			{/* Franja oscura bajo el menú fijo */}
			<div className="bg-ink h-24 md:h-28" />

			<section className="w-full bg-white text-ink px-6 pt-8 pb-16">
				<div className="max-w-6xl mx-auto">
					<nav className="text-sm text-ink/60 mb-8" aria-label="Ruta">
						<Link href="/fr-shop" className="hover:underline">
							F&amp;R Shop
						</Link>
						<span className="mx-2">/</span>
						<span className="text-ink">{p.nombre}</span>
					</nav>

					<div className="grid gap-10 md:grid-cols-2 md:gap-16">
						<Galeria imagenes={p.imagenes} />

						<div>
							<p className="text-xs tracking-[0.2em] uppercase text-ink/60">{p.marca}</p>
							<h1 className="mt-1 text-3xl md:text-4xl font-bold">{p.nombre}</h1>
							{p.aviso && (
								<p className="mt-4 inline-block bg-fr-red text-white text-sm px-3 py-1">{p.aviso}</p>
							)}
							<p className="mt-4 text-lg text-ink/80 leading-relaxed">{p.resumen}</p>
							<CompraProducto
								id={p.id}
								nombre={`${p.marca} ${p.nombre}`}
								categoria={p.categoria}
								precio={p.precio}
								unidad={p.unidad}
								tallas={p.tallas}
								pendientes={p.existenciasPendientes ?? false}
								guiaTallas={p.categoria === "Guantes de rescate" ? tallasDelModelo(p) : undefined}
							/>
						</div>
					</div>
				</div>
			</section>

			<section className="w-full bg-ivory text-ink px-6 py-16">
				<div className="max-w-6xl mx-auto grid gap-12 md:grid-cols-2 md:gap-16">
					<div>
						<h2 className="text-2xl font-bold mb-4">Descripción</h2>
						<div className="space-y-4 leading-relaxed text-ink/85">
							{p.descripcion.map((t, i) => (
								<p key={i}>{t}</p>
							))}
						</div>
						<h2 className="text-2xl font-bold mt-10 mb-4">Características</h2>
						<ul className="space-y-2 text-ink/85">
							{p.caracteristicas.map((c) => (
								<li key={c} className="flex gap-3">
									<span className="mt-2 h-1.5 w-1.5 shrink-0 bg-fr-red" aria-hidden />
									<span>{c}</span>
								</li>
							))}
						</ul>
					</div>

					<div>
						<h2 className="text-2xl font-bold mb-4">Clasificaciones</h2>
						<table className="w-full border-collapse">
							<tbody>
								{p.clasificaciones.map((c) => (
									<tr key={c.nombre} className="border-b border-ink/10">
										<td className="py-3 pr-4">
											<span className="block text-xs text-ink/50">{c.norma}</span>
											{c.nombre}
										</td>
										<td className="py-3 text-right text-xl font-bold">{c.valor}</td>
									</tr>
								))}
								{p.en388 && (
									<tr className="border-b border-ink/10">
										<td className="py-3 pr-4">
											<span className="block text-xs text-ink/50">CE</span>EN 388:2016
										</td>
										<td className="py-3 text-right text-xl font-bold">{p.en388}</td>
									</tr>
								)}
							</tbody>
						</table>

						<h2 className="text-2xl font-bold mt-10 mb-4">Atributos</h2>
						<dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
							{p.atributos.map((a) => (
								<div key={a.nombre} className="contents">
									<dt className="text-ink/60">{a.nombre}</dt>
									<dd>{a.valor}</dd>
								</div>
							))}
						</dl>

						<p className="mt-10 text-sm text-ink/60 leading-relaxed">{advertencia(p)}</p>
					</div>
				</div>
			</section>
		</>
	);
}
