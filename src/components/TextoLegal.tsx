import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Página legal a partir del texto aprobado por el abogado (src/lib/legales/*.json,
 * generados desde los .docx de Dropbox › COWORK › Proyecto FR manual).
 * No se edita la redacción aquí: solo se enlazan correos, teléfono y documentos.
 */

type Run = [boolean, string];
type Bloque =
	| { t: "h2" | "h3"; x: string }
	| { t: "p" | "li" | "ol"; r: Run[] };

export type DocumentoLegal = { titulo: string; fecha: string; bloques: Bloque[] };

const clase = "underline underline-offset-2 text-fr-red";

// Lo que se convierte en enlace dentro del texto (el orden importa: lo más largo primero).
const ENLACES: { re: RegExp; href: (m: string) => string; interno?: boolean }[] = [
	{ re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/, href: (m) => `mailto:${m}` },
	{ re: /\+52 \(55\) 9462 1951/, href: () => "tel:+525594621951" },
	{ re: /www\.lhopital-fr\.mx\/aviso-de-privacidad/, href: () => "/aviso-de-privacidad", interno: true },
	{ re: /www\.lhopital-fr\.mx\/fr-shop/, href: () => "/fr-shop", interno: true },
	{ re: /www\.lhopital-fr\.mx/, href: () => "/", interno: true },
	{ re: /Política de devoluciones, cambios y garantía/, href: () => "/politica-de-devoluciones-y-garantia", interno: true },
	{ re: /Política de envíos/, href: () => "/politica-de-envios", interno: true },
];
const PATRON = new RegExp(ENLACES.map((e) => `(${e.re.source})`).join("|"), "g");

function enlazar(texto: string, clave: string): ReactNode[] {
	const out: ReactNode[] = [];
	let ultimo = 0;
	for (const m of texto.matchAll(PATRON)) {
		const i = m.index ?? 0;
		if (i > ultimo) out.push(texto.slice(ultimo, i));
		const e = ENLACES[m.slice(1).findIndex((g) => g !== undefined)];
		const href = e.href(m[0]);
		out.push(
			e.interno ? (
				<Link key={`${clave}-${i}`} href={href} className={clase}>
					{m[0]}
				</Link>
			) : (
				<a key={`${clave}-${i}`} href={href} className={clase}>
					{m[0]}
				</a>
			),
		);
		ultimo = i + m[0].length;
	}
	if (ultimo < texto.length) out.push(texto.slice(ultimo));
	return out;
}

function Texto({ r, clave }: { r: Run[]; clave: string }) {
	return (
		<>
			{r.map(([negrita, t], i) =>
				negrita ? (
					<strong key={i} className="font-semibold">
						{enlazar(t, `${clave}-${i}`)}
					</strong>
				) : (
					<span key={i}>{enlazar(t, `${clave}-${i}`)}</span>
				),
			)}
		</>
	);
}

export default function TextoLegal({ doc, titulo }: { doc: DocumentoLegal; titulo: string }) {
	// Agrupa los renglones de lista consecutivos.
	const partes: ReactNode[] = [];
	let lista: { tipo: "li" | "ol"; items: Run[][] } | null = null;
	const cerrar = () => {
		if (!lista) return;
		const items = lista.items.map((r, i) => (
			<li key={i}>
				<Texto r={r} clave={`l${partes.length}-${i}`} />
			</li>
		));
		partes.push(
			lista.tipo === "ol" ? (
				<ol key={`lista-${partes.length}`} className="list-decimal pl-6 mb-3 space-y-1">
					{items}
				</ol>
			) : (
				<ul key={`lista-${partes.length}`} className="list-disc pl-6 mb-3 space-y-1">
					{items}
				</ul>
			),
		);
		lista = null;
	};

	doc.bloques.forEach((b, i) => {
		if (b.t === "li" || b.t === "ol") {
			if (lista && lista.tipo !== b.t) cerrar();
			if (!lista) lista = { tipo: b.t, items: [] };
			lista.items.push(b.r);
			return;
		}
		cerrar();
		if (b.t === "h2")
			partes.push(
				<h2 key={`b${i}`} className="text-xl font-semibold mt-8 mb-2 text-ink">
					{b.x}
				</h2>,
			);
		else if (b.t === "h3")
			partes.push(
				<h3 key={`b${i}`} className="font-semibold mt-4 mb-1 text-ink">
					{b.x}
				</h3>,
			);
		else if (b.t === "p")
			partes.push(
				<p key={`b${i}`} className="mb-2">
					<Texto r={b.r} clave={`p${i}`} />
				</p>,
			);
	});
	cerrar();

	return (
		<main className="bg-white text-black font-light">
			<div className="md:h-24 h-32 bg-black w-full" />
			<section className="max-w-4xl mx-auto px-6 py-20 text-sm md:text-base leading-relaxed">
				<h1 className="text-3xl font-bold mb-8 text-ink">{titulo}</h1>
				{partes}
				<p className="text-xs italic text-neutral-500 mt-8">Última actualización: {doc.fecha}</p>
			</section>
		</main>
	);
}
