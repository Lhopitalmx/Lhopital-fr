/**
 * Guía de tallas de guantes HexArmor, traducida de "Glove Sizing Guide"
 * (HexArmor, 2021). Resalta las tallas que maneja el modelo.
 */

const TALLAS = [
	{ talla: "5/XXS", ancho: "8.1 cm (3.18 in)", alto: "22.5 cm (8.85 in)", color: "#C8102E" },
	{ talla: "6/XS", ancho: "8.5 cm (3.3 in)", alto: "23.5 cm (9.25 in)", color: "#FFFFFF" },
	{ talla: "7/S", ancho: "8.7 cm (3.4 in)", alto: "24.5 cm (9.6 in)", color: "#FFE500" },
	{ talla: "8/M", ancho: "9 cm (3.5 in)", alto: "25.5 cm (10 in)", color: "#0072CE" },
	{ talla: "9/L", ancho: "9.7 cm (3.8 in)", alto: "26 cm (10.2 in)", color: "#00953A" },
	{ talla: "10/XL", ancho: "10.2 cm (4 in)", alto: "26.5 cm (10.4 in)", color: "#6E4A2E" },
	{ talla: "11/XXL", ancho: "10.7 cm (4.2 in)", alto: "27.5 cm (10.8 in)", color: "#111111" },
	{ talla: "12/XXXL", ancho: "11.1 cm (4.4 in)", alto: "28.5 cm (11.2 in)", color: "#4B2C8C" },
];

/** `numeros`: números de talla que maneja el modelo (p. ej. [6, 7, 8, 9, 10, 11]). */
export default function GuiaTallas({ numeros }: { numeros: number[] }) {
	return (
		<div className="text-ink text-base leading-relaxed space-y-5">
			<p>
				Los guantes de rescate ajustan distinto que la mayoría de los guantes por los materiales que dan la
				protección. Use esta tabla como referencia general: cada estilo puede medir ligeramente diferente.
			</p>

			<div>
				<h3 className="font-bold mb-1">Cómo medir su mano</h3>
				<ul className="space-y-1 list-disc pl-5">
					<li>
						<strong>Ancho de palma:</strong> mida de lado a lado la palma, en la línea donde la mano se dobla de
						forma natural.
					</li>
					<li>
						<strong>Alto de mano:</strong> mida desde la punta del dedo medio hasta donde terminará el puño del
						guante en el antebrazo.
					</li>
				</ul>
				<p className="mt-2">Compare sus medidas con la tabla para encontrar su talla.</p>
			</div>

			<div className="overflow-x-auto">
				<table className="w-full text-left border-collapse text-sm">
					<thead>
						<tr className="bg-ink text-bone">
							<th className="py-2 px-3 font-bold">Ancho de palma</th>
							<th className="py-2 px-3 font-bold">Alto de mano</th>
							<th className="py-2 px-3 font-bold">Talla HexArmor®</th>
						</tr>
					</thead>
					<tbody>
						{TALLAS.map((t) => {
							const maneja = numeros.includes(Number.parseInt(t.talla, 10));
							return (
								<tr
									key={t.talla}
									className={`border-b border-ink/10 ${maneja ? "" : "text-ink/35"}`}
								>
									<td className="py-2 px-3">{t.ancho}</td>
									<td className="py-2 px-3">{t.alto}</td>
									<td className="py-2 px-3 font-bold whitespace-nowrap">
										<span
											className="inline-block h-3 w-3 mr-2 align-middle border border-ink/30"
											style={{ backgroundColor: t.color }}
											aria-hidden
										/>
										{t.talla}
										{!maneja && <span className="ml-2 font-normal text-xs">(no disponible en este modelo)</span>}
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>

			<p className="text-sm text-ink/60">
				Fuente: guía de tallas de HexArmor. Si aún tiene dudas sobre la talla, escríbanos con el botón
				&quot;Solicitar con un especialista&quot; y le ayudamos a elegirla.
			</p>
		</div>
	);
}
