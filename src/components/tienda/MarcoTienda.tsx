import type { ReactNode } from "react";

/** Marco de las páginas de carrito, checkout y pago: franja oscura bajo el menú fijo y fondo claro. */
export default function MarcoTienda({ titulo, eyebrow, children }: { titulo: string; eyebrow?: string; children: ReactNode }) {
	return (
		<>
			<div className="bg-ink h-24 md:h-28" />
			<section className="w-full bg-white text-ink px-6 pt-10 pb-20">
				<div className="max-w-6xl mx-auto">
					{eyebrow && <p className="text-xs tracking-[0.2em] uppercase text-fr-red font-bold mb-2">{eyebrow}</p>}
					<h1 className="text-3xl md:text-4xl font-bold mb-10">{titulo}</h1>
					{children}
				</div>
			</section>
		</>
	);
}
