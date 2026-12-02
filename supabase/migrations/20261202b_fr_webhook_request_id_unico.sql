-- Un reintento de Mercado Pago con el mismo x-request-id no se procesa dos veces.
create unique index if not exists mp_webhook_eventos_request_id_key on fr.mp_webhook_eventos (request_id);
