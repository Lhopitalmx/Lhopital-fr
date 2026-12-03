import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { generateSEOMetadata } from "@/components/SEO";
import { ENVIO_MXN, existenciasTotales, formatoMXN } from "@/lib/tienda";
import { catalogoConInventario } from "@/lib/inventario";

/** Precio y existencias de Supabase: la página se regenera cada minuto. */
export const revalidate = 60;

const CATEGORIAS = ["Guantes de rescate", "Lentes de protección", "Goggles de protección"];

export const metadata: Metadata = generateSEOMetadata({
	title: "F&R Shop — Guantes de rescate, lentes y goggles HexArmor",
	description:
		"Compra en línea guantes de extracción vehicular HexArmor EXT Rescue 4011, 4012 y 4014, lentes Shockwave y goggles FireArmor MX600. Distribuidor autorizado HexArmor en México. Envío a toda la República.",
	keywords:
		"guantes HexArmor, EXT Rescue 4011, EXT Rescue 4012, EXT Rescue 4014, guantes de rescate, guantes extracción vehicular, HexArmor Shockwave, HexArmor MX600, goggles NFPA 1950, guantes bombero México",
	canonical: "/fr-shop",
});

export default async function FRShop() {
	const { productos } = await catalogoConInventario();
	return (
		<>
			{/* Portada */}
			<section className="relative w-full bg-ink overflow-hidden">
				<Image
					src="/tienda/4012-uso.webp"
					alt="Rescatista con guantes HexArmor EXT Rescue operando herramienta hidráulica"
					fill
					priority
					className="object-cover object-center opacity-60"
					sizes="100vw"
				/>
				<div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-transparent" />
				<div className="relative max-w-6xl mx-auto px-6 pt-40 pb-20 md:pt-48 md:pb-28">
					<p className="text-sm tracking-[0.25em] uppercase text-bone/70">F&amp;R Shop</p>
					<h1 className="mt-3 text-4xl md:text-6xl font-bold max-w-2xl leading-tight">
						Equipo HexArmor® para rescate y protección
					</h1>
					<ul className="mt-6 space-y-2 text-lg md:text-xl font-light max-w-xl text-bone/90">
						<li className="flex gap-3">
							<span aria-hidden className="mt-[0.6em] h-2 w-2 shrink-0 bg-fr-red" />
							<span>Guantes EXT Rescue® para extracción vehicular, con corte ANSI A8 y protección de impacto</span>
						</li>
						<li className="flex gap-3">
							<span aria-hidden className="mt-[0.6em] h-2 w-2 shrink-0 bg-fr-red" />
							<span>Protección ocular certificada para trabajo en exteriores e incendio forestal</span>
						</li>
					</ul>
					<p className="mt-5 text-base md:text-lg font-light max-w-xl text-bone/75">
						Somos distribuidores autorizados de HexArmor en México.
					</p>
					<p className="mt-6 inline-block border border-bone/40 px-4 py-2 text-sm tracking-wide">
						Envío de {formatoMXN(ENVIO_MXN)} a cualquier parte de la República
					</p>
				</div>
			</section>

			{/* Productos */}
			<section className="w-full bg-ivory text-ink px-6 py-16 md:py-24">
				<div className="max-w-6xl mx-auto grid gap-8 md:grid-cols-3">
					{[...productos].sort((a, b) => CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria)).map((p) => {
						const hay = existenciasTotales(p) > 0;
						const estado = p.existenciasPendientes ? "Existencias por confirmar" : !hay ? "Agotado" : p.aviso ? "Últimas piezas" : "Disponible";
						return (
							<Link
								key={p.slug}
								href={`/fr-shop/${p.slug}`}
								className="group flex flex-col bg-white border border-ink/10 hover:border-fr-red transition-colors"
							>
								<div className="relative aspect-square bg-white">
									<Image
										src={p.imagenes[0].src}
										alt={p.imagenes[0].alt}
										fill
										className={`${p.imagenes[0].fondo === "foto" ? "object-cover" : "object-contain p-8"} transition-transform duration-300 group-hover:scale-105`}
										sizes="(min-width: 768px) 33vw, 100vw"
									/>
								</div>
								<div className="flex flex-col flex-1 p-6 border-t border-ink/10">
									<p className="text-xs tracking-[0.2em] uppercase text-ink/60">{p.marca} · {p.categoria}</p>
									<h2 className="mt-1 text-2xl font-bold">{p.nombre}</h2>
									<p className="mt-3 text-ink/80 leading-relaxed flex-1">{p.resumen}</p>
									<div className="mt-6 flex items-end justify-between">
										<span className="text-xl font-bold">
											{p.precio !== null ? formatoMXN(p.precio) : "Precio por confirmar"}
										</span>
										<span className={`text-sm ${estado === "Agotado" || p.aviso ? "text-fr-red" : "text-ink/70"}`}>
											{estado}
										</span>
									</div>
									<span className="mt-6 block text-center bg-ink text-bone py-3 text-sm tracking-[0.2em] uppercase group-hover:bg-fr-red transition-colors">
										{p.tallas.length > 1 ? "Ver tallas" : "Ver detalle"}
									</span>
								</div>
							</Link>
						);
					})}
				</div>
			</section>

			{/* Comparativo rápido */}
			<section className="w-full bg-white text-ink px-6 pb-20">
				<div className="max-w-6xl mx-auto">
					<h2 className="text-2xl md:text-3xl font-bold mb-6">¿Qué guante elegir?</h2>
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse min-w-[560px]">
							<thead>
								<tr className="border-b-2 border-ink">
									<th className="py-3 pr-4 font-bold">Modelo</th>
									<th className="py-3 pr-4 font-bold">Corte</th>
									<th className="py-3 pr-4 font-bold">Punción</th>
									<th className="py-3 pr-4 font-bold">Impacto</th>
									<th className="py-3 font-bold">Para qué</th>
								</tr>
							</thead>
							<tbody className="text-ink/85">
								<tr className="border-b border-ink/10">
									<td className="py-3 pr-4 font-bold">4011</td>
									<td className="py-3 pr-4">A8</td>
									<td className="py-3 pr-4">4</td>
									<td className="py-3 pr-4">Nivel 3 en nudillos</td>
									<td className="py-3">Máxima protección del dorso en extracción pesada (últimas piezas, talla L)</td>
								</tr>
								<tr className="border-b border-ink/10">
									<td className="py-3 pr-4 font-bold">4012</td>
									<td className="py-3 pr-4">A8</td>
									<td className="py-3 pr-4">2</td>
									<td className="py-3 pr-4">Nivel 1</td>
									<td className="py-3">Más ajuste y tacto para operar herramienta</td>
								</tr>
								<tr className="border-b border-ink/10">
									<td className="py-3 pr-4 font-bold">4014</td>
									<td className="py-3 pr-4">A8</td>
									<td className="py-3 pr-4">3</td>
									<td className="py-3 pr-4">Nivel 1</td>
									<td className="py-3">Barrera contra sangre y fluidos para atención prehospitalaria</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p className="mt-4 text-sm text-ink/60">
						Clasificaciones según ANSI/ISEA 105-2024 y ANSI/ISEA 138-2019, de acuerdo con las fichas técnicas de
						HexArmor.
					</p>
				</div>
			</section>
		</>
	);
}
