/**
 * Configuración de cobro del F&R Shop — solo servidor.
 * Misma cuenta y app de Mercado Pago que Lhopital Moto (LHOPITALMX · LHOPITAL).
 */

/** Interruptor: sin PAGOS_EN_LINEA=activo el pedido se aparta y un especialista contacta al cliente. */
export function pagosEnLineaActivos(): boolean {
	return process.env.PAGOS_EN_LINEA === "activo";
}

export function mpPublicKey(): string | null {
	return process.env.NEXT_PUBLIC_MP_PUBLIC_KEY || process.env.MP_PUBLIC_KEY || process.env.MP_PUBLIC_KEY_TEST || null;
}

export function mpAccessToken(): string | null {
	return process.env.MP_ACCESS_TOKEN || process.env.MP_ACCESS_TOKEN_TEST || null;
}

export function mpWebhookSecret(): string | null {
	return process.env.MP_WEBHOOK_SECRET || null;
}

/** Pago de contado por defecto; los MSI se activan en la cuenta de MP. */
export function mpMaxInstallments(): number {
	const n = parseInt(process.env.MP_MAX_INSTALLMENTS ?? "1", 10);
	return Number.isFinite(n) && n >= 1 ? Math.min(n, 24) : 1;
}

/**
 * external_reference de la order en MP. Lleva prefijo porque la app de MP es
 * la misma de moto: el webhook de moto reconoce "fr_" y reenvía el aviso aquí.
 */
export const PREFIJO_REFERENCIA = "fr_";
export const referenciaMP = (pedidoId: string) => `${PREFIJO_REFERENCIA}${pedidoId}`;
export function pedidoDeReferencia(ref: string | null | undefined): string | null {
	return ref?.startsWith(PREFIJO_REFERENCIA) ? ref.slice(PREFIJO_REFERENCIA.length) : null;
}

/** Versión de los Términos aceptados en el checkout (fecha de "Última actualización" de los Términos). */
export const VERSION_TERMINOS = "2026-12-03";
