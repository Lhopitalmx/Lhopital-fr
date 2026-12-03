/**
 * Validación del checkout del F&R Shop — la usan el formulario (mensajes en
 * vivo) y /api/checkout (la que manda). Precios y envío nunca vienen del
 * navegador. Solo envío a domicilio ($200 a toda la República).
 */

import { z } from "zod";

export const ESTADOS_MX = [
	"Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas",
	"Chihuahua", "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México",
	"Guanajuato", "Guerrero", "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit",
	"Nuevo León", "Oaxaca", "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí",
	"Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
] as const;

/** Catálogo c_RegimenFiscal del SAT (CFDI 4.0). */
export const REGIMENES_FISCALES = [
	["601", "General de Ley Personas Morales"],
	["603", "Personas Morales con Fines no Lucrativos"],
	["605", "Sueldos y Salarios e Ingresos Asimilados a Salarios"],
	["606", "Arrendamiento"],
	["607", "Régimen de Enajenación o Adquisición de Bienes"],
	["608", "Demás ingresos"],
	["610", "Residentes en el Extranjero sin Establecimiento Permanente en México"],
	["611", "Ingresos por Dividendos (socios y accionistas)"],
	["612", "Personas Físicas con Actividades Empresariales y Profesionales"],
	["614", "Ingresos por intereses"],
	["615", "Régimen de los ingresos por obtención de premios"],
	["616", "Sin obligaciones fiscales"],
	["620", "Sociedades Cooperativas de Producción que optan por diferir sus ingresos"],
	["621", "Incorporación Fiscal"],
	["622", "Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras"],
	["623", "Opcional para Grupos de Sociedades"],
	["624", "Coordinados"],
	["625", "Actividades Empresariales con ingresos a través de Plataformas Tecnológicas"],
	["626", "Régimen Simplificado de Confianza"],
] as const;

/** Usos de CFDI que aplican a la compra de equipo. */
export const USOS_CFDI = [
	["G01", "Adquisición de mercancías"],
	["G03", "Gastos en general"],
	["I08", "Otra maquinaria y equipo"],
	["S01", "Sin efectos fiscales"],
] as const;

const codigos = <T extends readonly (readonly [string, string])[]>(lista: T) =>
	lista.map(([c]) => c) as unknown as [T[number][0], ...T[number][0][]];

const texto = (min: number, max: number, msg: string) =>
	z.string().trim().min(min, msg).max(max, `Máximo ${max} caracteres`);

export const DireccionSchema = z.object({
	calle: texto(3, 160, "Escriba calle y número"),
	colonia: texto(2, 120, "Escriba la colonia"),
	cp: z.string().trim().regex(/^\d{5}$/, "El código postal tiene 5 dígitos"),
	alcaldia: texto(2, 120, "Escriba la alcaldía o municipio"),
	ciudad: texto(2, 120, "Escriba la ciudad"),
	estado: z.enum(ESTADOS_MX, { errorMap: () => ({ message: "Elija un estado" }) }),
	referencias: z.string().trim().max(300, "Máximo 300 caracteres").optional().default(""),
});

export const FacturaSchema = z.object({
	rfc: z
		.string()
		.trim()
		.toUpperCase()
		.regex(/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/, "Revise el RFC (12 caracteres para persona moral, 13 para física)"),
	razonSocial: texto(2, 250, "Escriba el nombre o razón social tal como aparece en la Constancia de Situación Fiscal"),
	regimen: z.enum(codigos(REGIMENES_FISCALES), { errorMap: () => ({ message: "Elija el régimen fiscal" }) }),
	usoCfdi: z.enum(codigos(USOS_CFDI), { errorMap: () => ({ message: "Elija el uso del CFDI" }) }),
	cp: z.string().trim().regex(/^\d{5}$/, "El código postal fiscal tiene 5 dígitos"),
	email: z.string().trim().toLowerCase().email("Revise el correo").max(160).optional().or(z.literal("")),
});

export const CheckoutSchema = z
	.object({
		nombre: texto(3, 120, "Escriba su nombre completo").refine(
			(v) => v.split(/\s+/).length >= 2,
			"Escriba nombre y apellido"
		),
		email: z.string().trim().toLowerCase().email("Revise su correo").max(160),
		telefono: z
			.string()
			.transform((v) => v.replace(/[\s\-().]/g, "").replace(/^\+?52/, ""))
			.pipe(z.string().regex(/^\d{10}$/, "El teléfono tiene 10 dígitos")),
		direccion: DireccionSchema,
		requiereFactura: z.boolean().default(false),
		factura: FacturaSchema.optional(),
		notas: z.string().trim().max(500, "Máximo 500 caracteres").optional().default(""),
		acepto: z.literal(true, {
			errorMap: () => ({ message: "Debe aceptar los Términos y Condiciones y el Aviso de privacidad" }),
		}),
		items: z
			.array(z.object({ sku: z.string().min(1).max(80), qty: z.number().int().min(1).max(99) }))
			.min(1, "Su carrito está vacío")
			.max(50),
	})
	.superRefine((v, ctx) => {
		if (v.requiereFactura && !v.factura) {
			ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["factura"], message: "Faltan los datos de facturación" });
		}
	});

export type CheckoutInput = z.input<typeof CheckoutSchema>;
export type CheckoutDatos = z.output<typeof CheckoutSchema>;
