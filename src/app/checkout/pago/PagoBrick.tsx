'use client';

/**
 * Card Payment Brick de Mercado Pago con el tema del sitio.
 * La tarjeta se captura en los campos seguros de MP; aquí solo recibimos
 * el token y lo mandamos a /api/pagos/procesar, que cobra el total de la
 * orden guardado en Supabase (el `amount` de aquí es solo visual).
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CardPayment, initMercadoPago } from '@mercadopago/sdk-react';

interface Props {
  pedidoId: string;
  total: number;
  email: string;
  publicKey: string;
  maxInstallments: number;
}

let mpIniciado: string | null = null;

// Fuera del componente: el Brick se reinicia si estos objetos cambian.
const VISUAL = {
    hideFormTitle: true,
  texts: {
    formSubmit: 'Pagar',
  },
  style: {
    theme: 'default' as const,
    customVariables: {
      textPrimaryColor: '#111111',
      textSecondaryColor: 'rgba(17,17,17,0.62)',
      inputBackgroundColor: '#FFFFFF',
      formBackgroundColor: '#FFFFFF',
      baseColor: '#B01F29',
      baseColorFirstVariant: '#8E1820',
      baseColorSecondVariant: '#6E1218',
      errorColor: '#B01F29',
      successColor: '#15803D',
      outlinePrimaryColor: 'rgba(17,17,17,0.30)',
      outlineSecondaryColor: 'rgba(17,17,17,0.12)',
      buttonTextColor: '#FFFFFF',
      fontSizeExtraSmall: '12px',
      fontSizeSmall: '13px',
      fontSizeMedium: '16px',
      fontSizeLarge: '18px',
      fontSizeExtraLarge: '22px',
      fontWeightNormal: '400',
      fontWeightSemiBold: '600',
      inputVerticalPadding: '12px',
      inputHorizontalPadding: '16px',
      inputBorderWidth: '1px',
      inputFocusedBorderWidth: '1px',
      inputFocusedBoxShadow: '0 0 0 1px #111111',
      inputErrorFocusedBoxShadow: '0 0 0 1px #B01F29',
      borderRadiusSmall: '0px',
      borderRadiusMedium: '0px',
      borderRadiusLarge: '0px',
      borderRadiusFull: '0px',
      formPadding: '0px',
    },
  },
};

type Respuesta =
  | { result: 'approved' | 'pending' }
  | { result: 'rejected'; reason: string }
  | { error: string };

export default function PagoBrick({ pedidoId, total, email, publicKey, maxInstallments }: Props) {
  if (mpIniciado !== publicKey) {
    initMercadoPago(publicKey, { locale: 'es-MX' });
    mpIniciado = publicKey;
  }

  const router = useRouter();
  const [procesando, setProcesando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  // El Brick no permite un segundo envío después del primero: tras un rechazo
  // se vuelve a montar (key nueva) para que el cliente capture otra vez la tarjeta.
  const [montaje, setMontaje] = useState(0);
  const enviandoRef = useRef(false);

  const initialization = useMemo(() => ({ amount: total, payer: { email } }), [total, email]);
  const customization = useMemo(
    () => ({
      paymentMethods: {
        maxInstallments,
        types: { included: ['credit_card' as const, 'debit_card' as const] },
      },
      visual: VISUAL,
    }),
    [maxInstallments]
  );

  const onSubmit = useCallback(
    async (
      formData: { token: string; payment_method_id: string; installments: number; payer: { email?: string } },
      additional?: { paymentTypeId?: string; lastFourDigits?: string }
    ) => {
      if (enviandoRef.current) return; // sin doble envío
      enviandoRef.current = true;
      setMensaje(null);
      setProcesando(true);

      try {
        const r = await fetch('/api/pagos/procesar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pedidoId,
            token: formData.token,
            payment_method_id: formData.payment_method_id,
            payment_type: additional?.paymentTypeId,
            installments: formData.installments,
            payer: { email: formData.payer?.email || email },
            last4: additional?.lastFourDigits,
          }),
        });
        const data: Respuesta = await r.json().catch(() => ({ error: 'Respuesta inválida' }));

        if ('result' in data && (data.result === 'approved' || data.result === 'pending')) {
          router.replace(`/checkout/confirmacion?pedido=${pedidoId}`);
          return; // la pantalla de "procesando" se queda hasta que cambie la página
        }
        setListo(false);
        setMontaje((n) => n + 1);
        setMensaje(
          'result' in data && data.result === 'rejected'
            ? data.reason
            : 'error' in data
            ? data.error
            : 'No pudimos procesar el pago. Intente de nuevo.'
        );
      } catch {
        setListo(false);
        setMontaje((n) => n + 1);
        setMensaje('Sin conexión. Revise su internet e intente de nuevo; no se hizo ningún cargo.');
      }
      setProcesando(false);
      enviandoRef.current = false;
    },
    [pedidoId, email, router]
  );

  const onReady = useCallback(() => setListo(true), []);
  const onError = useCallback((e: unknown) => {
    console.error('[Brick]', e);
  }, []);

  return (
    <div className="relative">
      <h2 className="text-xl font-bold mb-5">Tarjeta de crédito o débito</h2>

      {mensaje && (
        <div role="alert" className="mb-5 border border-fr-red/40 bg-fr-red/5 p-4 text-sm">
          {mensaje}
        </div>
      )}

      {!listo && <p className="text-sm text-ink/55 mb-4">Cargando formulario seguro…</p>}

      <div aria-busy={procesando} className={`font-sans ${procesando ? 'pointer-events-none opacity-40' : ''}`}>
        <CardPayment
          key={montaje}
          initialization={initialization}
          customization={customization}
          onSubmit={onSubmit}
          onReady={onReady}
          onError={onError}
          locale="es-MX"
        />
      </div>

      {procesando && (
        <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/90 text-center px-6">
          <span className="w-8 h-8 border-2 border-fr-red border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-lg font-bold">Procesando su pago…</p>
          <p className="text-sm text-ink/60 mt-2">No cierre ni recargue esta página.</p>
        </div>
      )}

      <p className="mt-6 text-xs leading-relaxed text-ink/55">
        Pago seguro procesado por Mercado Pago. Lhopital FR no almacena los datos de su tarjeta.
      </p>
    </div>
  );
}
