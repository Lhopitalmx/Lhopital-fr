"use client";

import Image from "next/image";
import { useState } from "react";
import type { Producto } from "@/lib/tienda";

export default function Galeria({ imagenes }: { imagenes: Producto["imagenes"] }) {
	const [activa, setActiva] = useState(0);
	const img = imagenes[activa];

	return (
		<div>
			<div className="relative aspect-square bg-white border border-ink/10">
				<Image
					key={img.src}
					src={img.src}
					alt={img.alt}
					fill
					priority
					className={img.fondo === "foto" ? "object-cover" : "object-contain p-8"}
					sizes="(min-width: 768px) 50vw, 100vw"
				/>
			</div>
			{imagenes.length > 1 && (
				<div className="mt-4 flex gap-3">
					{imagenes.map((im, i) => (
						<button
							key={im.src}
							type="button"
							onClick={() => setActiva(i)}
							aria-label={`Ver imagen ${i + 1}`}
							aria-pressed={i === activa}
							className={`relative h-20 w-20 bg-white border ${
								i === activa ? "border-fr-red border-2" : "border-ink/15 hover:border-ink/40"
							}`}
						>
							<Image
								src={im.src}
								alt=""
								fill
								className={im.fondo === "foto" ? "object-cover" : "object-contain p-2"}
								sizes="80px"
							/>
						</button>
					))}
				</div>
			)}
		</div>
	);
}
