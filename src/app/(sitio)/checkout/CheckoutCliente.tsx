"use client";

import { cloneElement, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { ENVIO_MXN, formatoMXN } from "@/lib/tienda";
import type { LineaResuelta } from "@/lib/carrito-server";
import {
	CheckoutSchema,
	ESTADOS_MX,
	REGIMENES_FISCALES,
	USOS_CFDI,
	type CheckoutInput,
} from "@/lib/checkout-schema";

type Errores = Record<string, string>;

const vacio = {
	nombre: "",
	email: "",
	telefono: "",
	calle: "",
	colonia: "",
	cp: "",
	alcaldia: "",
	ciudad: "",
	estado: "",
	referencias: "",
	notas: "",
	rfc: "",
	razonSocial: "",
	regimen: "",
	usoCfdi: "",
	cpFiscal: "",
	emailFactura: "",
};
type Campos = typeof vacio;

function armar(c: Campos, requiereFactura: boolean, acepto: boolean, items: { sku: string; qty: number }[]): CheckoutInput {
	return {
		nombre: c.nombre,
		email: c.email,
		telefono: c.telefono,
		direccion: {
			calle: c.calle,
			colonia: c.colonia,
			cp: c.cp,
			alcaldia: c.alcaldia,
			ciudad: c.ciudad,
			estado: c.estado as (typeof ESTADOS_MX)[number],
			referencias: c.referencias,
		},
		requiereFactura,
		factura: requiereFactura
			? {
					rfc: c.rfc,
					razonSocial: c.razonSocial,
					regimen: c.regimen as (typeof REGIMENES_FISCALES)[number][0],
					usoCfdi: c.usoCfdi as (typeof USOS_CFDI)[number][0],
					cp: c.cpFiscal,
					email: c.emailFactura,
				}
			: undefined,
		notas: c.notas,
		acepto: acepto as true,
		items,
	};
}

/** Ruta de zod (direccion.cp, factura.rfc) → nombre del campo del formulario. */
function campoDeRuta(ruta: (string | number)[]): string {
	const [a, b] = ruta.map(String);
	if (a === "direccion") return b;
	if (a === "factura") return ({ cp: "cpFiscal", email: "emailFactura" } as Record<string, string>)[b] ?? b;
	return a;
}

export default function CheckoutCliente() {
	const router = useRouter();
	const { items, hydrated } = useCart();
	const [c, setC] = useState<Campos>(vacio);
	const [requiereFactura, setRequiereFactura] = useState(false);
	const [acepto, setAcepto] = useState(false);
	const [errores, setErrores] = useState<Errores>({});
	const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
	const [erroresProducto, setErroresProducto] = useState<{ nombre: string; mensaje: string }[]>([]);
	const [enviando, setEnviando] = useState(false);
	const [lineas, setLineas] = useState<Record<string, LineaResuelta> | null>(null);

	const claveSkus = useMemo(() => items.map((i) => i.sku).sort().join("|"), [items]);
	useEffect(() => {
		if (!hydrated) return;
		if (!claveSkus) return router.replace("/carrito");
		fetch("/api/carrito", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ skus: claveSkus.split("|") }),
		})
			.then((r) => (r.ok ? r.json() : Promise.reject()))
			.then((d: { lineas: Record<string, LineaResuelta> }) => setLineas(d.lineas))
			.catch(() => setLineas({}));
	}, [claveSkus, hydrated, router]);

	const set = (k: keyof Campos) => (e: { target: { value: string } }) => {
		setC((prev) => ({ ...prev, [k]: e.target.value }));
		if (errores[k]) setErrores(({ [k]: _omit, ...resto }) => resto);
	};

	const filas = items.map((i) => ({ item: i, linea: lineas?.[i.sku] })).filter((f) => f.linea);
	const subtotal = filas.reduce((s, f) => s + (f.linea!.precio * f.item.qty), 0);

	const enviar = async (e: React.FormEvent) => {
		e.preventDefault();
		setErrorGeneral(null);
		setErroresProducto([]);
		const datos = armar(c, requiereFactura, acepto, items);
		const v = CheckoutSchema.safeParse(datos);
		if (!v.success) {
			const errs: Errores = {};
			for (const issue of v.error.issues) {
				const k = campoDeRuta(issue.path);
				if (!errs[k]) errs[k] = issue.message;
			}
			setErrores(errs);
			setErrorGeneral("Revise los campos marcados.");
			document.querySelector("[aria-invalid='true']")?.scrollIntoView({ behavior: "smooth", block: "center" });
			return;
		}
		setEnviando(true);
		try {
			const r = await fetch("/api/checkout", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(datos),
			});
			const data = await r.json().catch(() => ({}));
			if (r.ok && data.pedido) {
				router.push(`/checkout/pago?pedido=${encodeURIComponent(data.pedido)}`);
				return;
			}
			if (r.status === 409 && Array.isArray(data.productos)) setErroresProducto(data.productos);
			setErrorGeneral(data.error ?? "No pudimos crear su pedido. Intente de nuevo.");
		} catch {
			setErrorGeneral("Sin conexión. Revise su internet e intente de nuevo.");
		}
		setEnviando(false);
	};

	if (!hydrated || lineas === null) return <p className="text-ink/60">Cargando…</p>;

	return (
		<form onSubmit={enviar} noValidate className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-10 lg:gap-16 items-start">
			<div className="space-y-10 min-w-0">
				{(errorGeneral || erroresProducto.length > 0) && (
					<div role="alert" className="border border-fr-red/40 bg-fr-red/5 p-4 text-sm space-y-1">
						{errorGeneral && <p className="font-bold">{errorGeneral}</p>}
						{erroresProducto.map((p) => (
							<p key={p.nombre}>
								{p.nombre}: {p.mensaje}
							</p>
						))}
						{erroresProducto.length > 0 && (
							<Link href="/carrito" className="underline underline-offset-4">
								Revisar carrito
							</Link>
						)}
					</div>
				)}

				<Grupo titulo="Contacto">
					<Campo id="nombre" etiqueta="Nombre completo" error={errores.nombre} className="sm:col-span-2">
						<input id="nombre" autoComplete="name" value={c.nombre} onChange={set("nombre")} />
					</Campo>
					<Campo id="email" etiqueta="Correo electrónico" error={errores.email}>
						<input id="email" type="email" autoComplete="email" value={c.email} onChange={set("email")} />
					</Campo>
					<Campo id="telefono" etiqueta="Teléfono (10 dígitos)" error={errores.telefono}>
						<input id="telefono" type="tel" autoComplete="tel-national" value={c.telefono} onChange={set("telefono")} />
					</Campo>
				</Grupo>

				<Grupo titulo="Dirección de envío" nota={`Envío de ${formatoMXN(ENVIO_MXN)} a cualquier parte de la República.`}>
					<Campo id="calle" etiqueta="Calle, número exterior e interior" error={errores.calle} className="sm:col-span-2">
						<input id="calle" autoComplete="address-line1" value={c.calle} onChange={set("calle")} />
					</Campo>
					<Campo id="colonia" etiqueta="Colonia" error={errores.colonia}>
						<input id="colonia" autoComplete="address-line2" value={c.colonia} onChange={set("colonia")} />
					</Campo>
					<Campo id="cp" etiqueta="Código postal" error={errores.cp}>
						<input id="cp" inputMode="numeric" maxLength={5} autoComplete="postal-code" value={c.cp} onChange={set("cp")} />
					</Campo>
					<Campo id="alcaldia" etiqueta="Alcaldía o municipio" error={errores.alcaldia}>
						<input id="alcaldia" value={c.alcaldia} onChange={set("alcaldia")} />
					</Campo>
					<Campo id="ciudad" etiqueta="Ciudad" error={errores.ciudad}>
						<input id="ciudad" autoComplete="address-level2" value={c.ciudad} onChange={set("ciudad")} />
					</Campo>
					<Campo id="estado" etiqueta="Estado" error={errores.estado}>
						<select id="estado" autoComplete="address-level1" value={c.estado} onChange={set("estado")}>
							<option value="">Elija un estado</option>
							{ESTADOS_MX.map((e) => (
								<option key={e}>{e}</option>
							))}
						</select>
					</Campo>
					<Campo id="referencias" etiqueta="Referencias (opcional)" error={errores.referencias}>
						<input id="referencias" value={c.referencias} onChange={set("referencias")} />
					</Campo>
				</Grupo>

				<section>
					<label className="flex items-start gap-3 cursor-pointer">
						<input
							type="checkbox"
							checked={requiereFactura}
							onChange={(e) => setRequiereFactura(e.target.checked)}
							className="mt-1 w-5 h-5 accent-fr-red"
						/>
						<span>
							<span className="font-bold">Requiero factura</span>
							<span className="block text-sm text-ink/60">Datos tal como aparecen en su Constancia de Situación Fiscal.</span>
						</span>
					</label>
					{requiereFactura && (
						<div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
							<Campo id="rfc" etiqueta="RFC" error={errores.rfc}>
								<input id="rfc" maxLength={13} className="uppercase" value={c.rfc} onChange={set("rfc")} />
							</Campo>
							<Campo id="cpFiscal" etiqueta="Código postal fiscal" error={errores.cpFiscal}>
								<input id="cpFiscal" inputMode="numeric" maxLength={5} value={c.cpFiscal} onChange={set("cpFiscal")} />
							</Campo>
							<Campo id="razonSocial" etiqueta="Nombre o razón social" error={errores.razonSocial} className="sm:col-span-2">
								<input id="razonSocial" value={c.razonSocial} onChange={set("razonSocial")} />
							</Campo>
							<Campo id="regimen" etiqueta="Régimen fiscal" error={errores.regimen} className="sm:col-span-2">
								<select id="regimen" value={c.regimen} onChange={set("regimen")}>
									<option value="">Elija el régimen fiscal</option>
									{REGIMENES_FISCALES.map(([cod, txt]) => (
										<option key={cod} value={cod}>
											{cod} · {txt}
										</option>
									))}
								</select>
							</Campo>
							<Campo id="usoCfdi" etiqueta="Uso del CFDI" error={errores.usoCfdi}>
								<select id="usoCfdi" value={c.usoCfdi} onChange={set("usoCfdi")}>
									<option value="">Elija el uso</option>
									{USOS_CFDI.map(([cod, txt]) => (
										<option key={cod} value={cod}>
											{cod} · {txt}
										</option>
									))}
								</select>
							</Campo>
							<Campo id="emailFactura" etiqueta="Correo para la factura (opcional)" error={errores.emailFactura}>
								<input id="emailFactura" type="email" value={c.emailFactura} onChange={set("emailFactura")} />
							</Campo>
						</div>
					)}
				</section>

				<Campo id="notas" etiqueta="Notas para su pedido (opcional)" error={errores.notas}>
					<textarea id="notas" rows={3} value={c.notas} onChange={set("notas")} />
				</Campo>
			</div>

			<aside className="bg-ivory p-6 lg:sticky lg:top-28">
				<h2 className="text-lg font-bold mb-5">Su pedido</h2>
				<ul className="space-y-3 mb-5 text-sm">
					{filas.map(({ item, linea }) => (
						<li key={item.sku} className="flex justify-between gap-4">
							<span>
								{item.qty} × {linea!.nombre}
								{linea!.detalle && <span className="block text-ink/60">{linea!.detalle}</span>}
							</span>
							<span className="whitespace-nowrap">{formatoMXN(linea!.precio * item.qty)}</span>
						</li>
					))}
				</ul>
				<dl className="space-y-2 text-[15px] border-t border-ink/15 pt-4">
					<div className="flex justify-between">
						<dt className="text-ink/70">Subtotal</dt>
						<dd>{formatoMXN(subtotal)}</dd>
					</div>
					<div className="flex justify-between">
						<dt className="text-ink/70">Envío</dt>
						<dd>{formatoMXN(ENVIO_MXN)}</dd>
					</div>
					<div className="flex justify-between pt-3 border-t border-ink/15 text-lg font-bold">
						<dt>Total</dt>
						<dd>{formatoMXN(subtotal + ENVIO_MXN)}</dd>
					</div>
				</dl>
				<p className="mt-2 text-xs text-ink/55">IVA incluido.</p>

				<label className="mt-6 flex items-start gap-3 text-sm cursor-pointer">
					<input
						type="checkbox"
						checked={acepto}
						onChange={(e) => {
							setAcepto(e.target.checked);
							if (errores.acepto) setErrores(({ acepto: _omit, ...r }) => r);
						}}
						aria-invalid={Boolean(errores.acepto)}
						className="mt-0.5 w-5 h-5 accent-fr-red shrink-0"
					/>
					<span>
						Acepto los{" "}
						<Link href="/terminos-y-condiciones" target="_blank" className="underline underline-offset-4">
							Términos y Condiciones
						</Link>{" "}
						y el{" "}
						<Link href="/aviso-de-privacidad" target="_blank" className="underline underline-offset-4">
							Aviso de privacidad
						</Link>
						.
					</span>
				</label>
				{errores.acepto && <p className="mt-1 text-sm text-fr-red">{errores.acepto}</p>}
				<p className="mt-3 text-xs text-ink/60">
					Los Términos incluyen la{" "}
					<Link href="/politica-de-envios" target="_blank" className="underline underline-offset-4">
						Política de envíos
					</Link>{" "}
					y la{" "}
					<Link href="/politica-de-devoluciones-y-garantia" target="_blank" className="underline underline-offset-4">
						Política de devoluciones, cambios y garantía
					</Link>
					.
				</p>

				<button
					type="submit"
					disabled={enviando || filas.length === 0}
					className="mt-6 w-full bg-fr-red text-white py-4 text-sm tracking-[0.2em] uppercase hover:bg-ink transition-colors disabled:opacity-50"
				>
					{enviando ? "Guardando…" : "Continuar al pago"}
				</button>
				<Link href="/carrito" className="mt-4 block text-center text-sm underline underline-offset-4 hover:text-fr-red">
					Volver al carrito
				</Link>
			</aside>
		</form>
	);
}

function Grupo({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
	return (
		<fieldset>
			<legend className="text-xl font-bold mb-1">{titulo}</legend>
			{nota && <p className="text-sm text-ink/60 mb-4">{nota}</p>}
			<div className={`grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 ${nota ? "" : "mt-4"}`}>{children}</div>
		</fieldset>
	);
}

/** Etiqueta + control + mensaje de error. Da estilo al input/select/textarea hijo. */
function Campo({
	id,
	etiqueta,
	error,
	className = "",
	children,
}: {
	id: string;
	etiqueta: string;
	error?: string;
	className?: string;
	children: React.ReactElement<Record<string, unknown>>;
}) {
	const control = cloneElement(children, {
		"aria-invalid": Boolean(error),
		"aria-describedby": error ? `${id}-error` : undefined,
		className: `w-full border px-3 py-2.5 bg-white text-ink outline-none focus:border-ink ${
			error ? "border-fr-red" : "border-ink/30"
		} ${(children.props.className as string) ?? ""}`,
	});
	return (
		<div className={className}>
			<label htmlFor={id} className="block text-sm font-bold mb-1.5">
				{etiqueta}
			</label>
			{control}
			{error && (
				<p id={`${id}-error`} className="mt-1 text-sm text-fr-red">
					{error}
				</p>
			)}
		</div>
	);
}
