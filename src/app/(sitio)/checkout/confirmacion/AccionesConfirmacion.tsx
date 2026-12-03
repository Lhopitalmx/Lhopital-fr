'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/lib/cart-context';
import { EVENTO_CONSENT, leerConsent } from '@/lib/consent';
import { track } from '@/lib/meta/pixel';
import { gaEvento } from '@/lib/analytics/ga';

/**
 * - pagada: vacía el carrito (solo aquí y solo con el pago confirmado) y
 *   manda Purchase al Pixel con event_id = id de la orden (y purchase a GA4),
 *   una vez por navegador.
 * - esperando: recarga el estado cada 3 s hasta 60 s.
 */
export default function AccionesConfirmacion({
  modo,
  pedidoId,
  purchaseMeta = null,
  purchaseGA = null,
}: {
  modo: 'pagada' | 'esperando';
  pedidoId: string;
  purchaseMeta?: Record<string, unknown> | null;
  purchaseGA?: Record<string, unknown> | null;
}) {
  const router = useRouter();
  const { clear, hydrated } = useCart();
  const [agotado, setAgotado] = useState(false);

  useEffect(() => {
    if (modo === 'pagada' && hydrated) clear();
  }, [modo, hydrated, clear]);

  useEffect(() => {
    if (modo !== 'pagada' || !purchaseMeta) return;
    const clave = `lh-fr-purchase-${pedidoId}`;
    const enviar = () => {
      if (leerConsent() !== 'granted') return;
      try {
        if (localStorage.getItem(clave)) return;
      } catch {
        // sin localStorage: Meta deduplica por event_id
      }
      // El Pixel puede tardar un instante en inicializarse tras aceptar cookies.
      setTimeout(() => {
        track('Purchase', purchaseMeta, pedidoId);
        if (purchaseGA) gaEvento('purchase', purchaseGA);
        try {
          localStorage.setItem(clave, '1');
        } catch {
          // ignorar
        }
      }, 0);
    };
    enviar();
    window.addEventListener(EVENTO_CONSENT, enviar);
    return () => window.removeEventListener(EVENTO_CONSENT, enviar);
    // purchaseMeta y purchaseGA vienen del servidor y no cambian en esta página
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, pedidoId]);

  useEffect(() => {
    if (modo !== 'esperando') return;
    const inicio = Date.now();
    const id = setInterval(() => {
      if (Date.now() - inicio > 60_000) {
        clearInterval(id);
        setAgotado(true);
        return;
      }
      router.refresh();
    }, 3000);
    return () => clearInterval(id);
  }, [modo, router, pedidoId]);

  if (modo === 'esperando' && agotado) {
    return (
      <p role="status" className="mb-8 border border-ink/15 p-4 text-sm text-ink/80">
        Sigue en proceso. Le avisaremos por correo en cuanto se confirme; no necesita volver a pagar.
      </p>
    );
  }
  return null;
}
