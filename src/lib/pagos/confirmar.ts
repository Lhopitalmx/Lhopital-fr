/**
 * Confirmación de pago — compartida por /api/pagos/procesar, el webhook de
 * Mercado Pago y el cron. Idempotente: la base solo pasa el pedido a
 * `pagada` si seguía en `pago_pendiente` y convierte la reserva en venta.
 *
 * Solo servidor.
 */

import "server-only";
import { supabaseAdmin } from "@/lib/supabase/clientes";
import { correosPedidoPagado } from "@/lib/pagos/correos";

export async function confirmarPago(
	pedidoId: string,
	mp: { orderId?: string | null; paymentId?: string | null; status?: string | null; statusDetail?: string | null }
): Promise<{ confirmadoAhora: boolean }> {
	const { data, error } = await supabaseAdmin().rpc("confirmar_pago_db", {
		p_pedido_id: pedidoId,
		p_mp_order_id: mp.orderId ?? null,
		p_mp_payment_id: mp.paymentId ?? null,
		p_mp_status: mp.status ?? null,
		p_mp_status_detail: mp.statusDetail ?? null,
	});
	if (error) throw new Error(`confirmar_pago_db: ${error.message}`);
	// Aunque ya estuviera confirmado, reintenta el correo por si falló antes.
	await correosPedidoPagado(pedidoId);
	return { confirmadoAhora: data === true };
}
