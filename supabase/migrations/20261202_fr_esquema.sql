-- =============================================================================
-- F&R Shop · esquema `fr` en el proyecto de Supabase de Lhopital (lhopital-moto)
-- =============================================================================
-- Todo lo de FR vive en el esquema `fr`, separado de las tablas de moto
-- (`public`). Reutiliza los tipos de moto (estado_orden, canal_venta,
-- tipo_movimiento_stock) para que el ERP pueda unir pedidos de las dos
-- unidades de negocio con el mismo vocabulario.
--
-- Mismo flujo que moto:
--   checkout crea pedido (pago_pendiente) → reservar_stock → cobro MP
--   → confirmar_pago_db (pagada, reserva pasa a venta_online)
--   → si el pago no se completa: liberar_stock.
--
-- Solo existencias: no hay "bajo pedido" en FR.
-- Esta migración solo crea objetos nuevos en `fr`; no modifica `public`.
-- =============================================================================

create schema if not exists fr;

-- ─── Catálogo ────────────────────────────────────────────────────────────────

create table fr.productos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  modelo text not null,
  nombre text not null,
  marca text not null,
  categoria text not null,
  precio numeric(10,2),                     -- MXN, IVA incluido; null = no se vende
  unidad text not null default 'pieza',     -- 'par' | 'pieza'
  aviso text,                               -- p. ej. modelo descontinuado
  visible_publico boolean not null default true,
  orden int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table fr.variantes (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references fr.productos(id) on delete restrict,
  sku text not null unique,
  talla text not null,                      -- 'L', 'XS', 'Unitalla'…
  numero_talla int,                         -- número HexArmor (6–12)
  stock_actual int not null default 0 check (stock_actual >= 0),
  stock_minimo_alerta int not null default 1,
  visible_publico boolean not null default true,
  orden int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on fr.variantes (producto_id);

-- ─── Pedidos ─────────────────────────────────────────────────────────────────

create sequence fr.pedidos_folio_seq start 26001;

create table fr.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero_orden text not null unique default ('FR-' || nextval('fr.pedidos_folio_seq')),
  unidad_negocio text not null default 'fr',
  estado public.estado_orden not null default 'pago_pendiente',
  canal public.canal_venta not null default 'online',

  -- Cliente (invitado; FR no tiene cuentas de cliente)
  email text not null,
  nombre text not null,
  telefono text,
  direccion_envio jsonb,

  -- Montos (MXN, IVA incluido)
  subtotal numeric(10,2) not null default 0,
  descuento numeric(10,2) not null default 0,
  envio numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,

  -- Envío
  paqueteria text,
  numero_guia text,
  url_rastreo text,
  fecha_envio timestamptz,
  fecha_entrega_real timestamptz,

  -- Mercado Pago
  mp_order_id text,
  mp_payment_id text,
  mp_status text,
  mp_status_detail text,
  tarjeta_ultimos4 text,
  fecha_pago timestamptz,
  intentos_pago int not null default 0,
  pago_en_proceso_at timestamptz,

  -- Facturación (opcional; snapshot de lo que capturó el cliente)
  requiere_factura boolean not null default false,
  factura_rfc text,
  factura_razon_social text,
  factura_regimen_fiscal text,
  factura_uso_cfdi text,
  factura_cp text,
  factura_email text,
  factura_id text,
  factura_url text,

  -- Legales y notas
  acepto_terminos_at timestamptz,
  version_terminos date,
  notas_cliente text,
  notas_internas text,
  correo_confirmacion_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint factura_completa check (
    not requiere_factura or (
      factura_rfc is not null and factura_razon_social is not null and
      factura_regimen_fiscal is not null and factura_uso_cfdi is not null and factura_cp is not null
    )
  )
);
create index on fr.pedidos (estado, created_at desc);
create index on fr.pedidos (mp_order_id);

create table fr.pedido_items (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references fr.pedidos(id) on delete cascade,
  variante_id uuid not null references fr.variantes(id) on delete restrict,
  sku_snapshot text not null,
  nombre_snapshot text not null,
  precio_unitario numeric(10,2) not null,
  cantidad int not null check (cantidad > 0),
  subtotal numeric(10,2) not null,
  created_at timestamptz not null default now()
);
create index on fr.pedido_items (pedido_id);

-- ─── Movimientos de inventario ───────────────────────────────────────────────

create table fr.movimientos_stock (
  id uuid primary key default gen_random_uuid(),
  variante_id uuid not null references fr.variantes(id) on delete restrict,
  tipo public.tipo_movimiento_stock not null,
  cantidad int not null,
  stock_anterior int not null,
  stock_nuevo int not null,
  pedido_id uuid references fr.pedidos(id) on delete set null,
  referencia_externa text,
  canal public.canal_venta,
  notas text,
  usuario_id uuid,
  created_at timestamptz not null default now()
);
create index on fr.movimientos_stock (variante_id, created_at desc);
create index on fr.movimientos_stock (pedido_id);

-- ─── Webhooks de Mercado Pago (bitácora) ─────────────────────────────────────

create table fr.mp_webhook_eventos (
  id bigint generated always as identity primary key,
  request_id text,
  mp_order_id text,
  action text,
  payload jsonb,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);

-- ─── updated_at ──────────────────────────────────────────────────────────────

create or replace function fr.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_updated_at before update on fr.productos for each row execute function fr.set_updated_at();
create trigger set_updated_at before update on fr.variantes for each row execute function fr.set_updated_at();
create trigger set_updated_at before update on fr.pedidos for each row execute function fr.set_updated_at();

-- ─── Ajuste manual de inventario (admin) ─────────────────────────────────────
-- Fija el stock de una variante y deja el movimiento registrado.

create or replace function fr.ajustar_stock(p_variante_id uuid, p_stock_nuevo int, p_notas text, p_usuario_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_actual int;
begin
  if p_stock_nuevo < 0 then raise exception 'STOCK_NEGATIVO'; end if;
  select stock_actual into v_actual from fr.variantes where id = p_variante_id for update;
  if not found then raise exception 'VARIANTE_NO_ENCONTRADA'; end if;
  if v_actual = p_stock_nuevo then return; end if;

  update fr.variantes set stock_actual = p_stock_nuevo where id = p_variante_id;
  insert into fr.movimientos_stock (variante_id, tipo, cantidad, stock_anterior, stock_nuevo, canal, notas, usuario_id)
  values (p_variante_id, 'ajuste_manual', p_stock_nuevo - v_actual, v_actual, p_stock_nuevo, null, p_notas, p_usuario_id);
end;
$$;

-- ─── Reserva, liberación y confirmación (mismo contrato que moto) ────────────

create or replace function fr.reservar_stock(p_pedido_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  r record;
  v_faltantes text[] := '{}';
begin
  perform 1 from fr.pedidos where id = p_pedido_id for update;
  if not found then raise exception 'ORDEN_NO_ENCONTRADA'; end if;

  -- Reserva vigente o venta ya registrada → nada que hacer
  if exists (
    select 1 from fr.movimientos_stock
     where pedido_id = p_pedido_id
       and (tipo = 'venta_online' or (tipo = 'reserva_pago' and referencia_externa is null))
  ) then
    return;
  end if;

  -- Bloquea las variantes en orden fijo (evita deadlocks entre compradores)
  perform 1 from fr.variantes v
   where v.id in (select variante_id from fr.pedido_items where pedido_id = p_pedido_id)
   order by v.id
   for update;

  for r in
    select i.variante_id, sum(i.cantidad)::int as qty, v.sku, v.stock_actual as stock
      from fr.pedido_items i
      join fr.variantes v on v.id = i.variante_id
     where i.pedido_id = p_pedido_id
     group by i.variante_id, v.sku, v.stock_actual
  loop
    if r.stock < r.qty then
      v_faltantes := array_append(v_faltantes, r.sku);
    end if;
  end loop;

  if array_length(v_faltantes, 1) > 0 then
    raise exception 'SIN_STOCK:%', array_to_string(v_faltantes, ',');
  end if;

  for r in
    select i.variante_id, sum(i.cantidad)::int as qty, v.stock_actual as stock
      from fr.pedido_items i
      join fr.variantes v on v.id = i.variante_id
     where i.pedido_id = p_pedido_id
     group by i.variante_id, v.stock_actual
  loop
    update fr.variantes set stock_actual = r.stock - r.qty where id = r.variante_id;
    insert into fr.movimientos_stock (variante_id, tipo, cantidad, stock_anterior, stock_nuevo, pedido_id, canal, notas)
    values (r.variante_id, 'reserva_pago', -r.qty, r.stock, r.stock - r.qty, p_pedido_id, 'online',
            'Reserva durante el cobro con Mercado Pago');
  end loop;
end;
$$;

create or replace function fr.liberar_stock(p_pedido_id uuid)
returns void language plpgsql set search_path = '' as $$
declare
  r record;
  v_stock int;
begin
  perform 1 from fr.pedidos where id = p_pedido_id for update;

  for r in
    select m.id, m.variante_id, -m.cantidad as qty
      from fr.movimientos_stock m
     where m.pedido_id = p_pedido_id and m.tipo = 'reserva_pago' and m.referencia_externa is null
     order by m.variante_id
  loop
    select stock_actual into v_stock from fr.variantes where id = r.variante_id for update;
    update fr.variantes set stock_actual = v_stock + r.qty where id = r.variante_id;
    insert into fr.movimientos_stock (variante_id, tipo, cantidad, stock_anterior, stock_nuevo, pedido_id, canal, notas)
    values (r.variante_id, 'liberacion_reserva', r.qty, v_stock, v_stock + r.qty, p_pedido_id, 'online',
            'Pago no completado: se libera la reserva');
    update fr.movimientos_stock set referencia_externa = 'liberada' where id = r.id;
  end loop;
end;
$$;

create or replace function fr.confirmar_pago_db(
  p_pedido_id uuid, p_mp_order_id text, p_mp_payment_id text, p_mp_status text, p_mp_status_detail text
) returns boolean language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  update fr.pedidos
     set estado = 'pagada',
         fecha_pago = now(),
         mp_order_id = coalesce(p_mp_order_id, mp_order_id),
         mp_payment_id = coalesce(p_mp_payment_id, mp_payment_id),
         mp_status = p_mp_status,
         mp_status_detail = p_mp_status_detail,
         pago_en_proceso_at = null
   where id = p_pedido_id and estado = 'pago_pendiente'
  returning id into v_id;

  if v_id is null then
    return false;  -- ya estaba confirmada (o no existe)
  end if;

  -- Si la reserva se había liberado (pago que tardó), se intenta reservar de
  -- nuevo; si ya no hay stock, la orden queda pagada y se anota para el admin.
  if not exists (
    select 1 from fr.movimientos_stock
     where pedido_id = p_pedido_id and tipo = 'reserva_pago' and referencia_externa is null
  ) then
    begin
      perform fr.reservar_stock(p_pedido_id);
    exception when others then
      update fr.pedidos
         set notas_internas = trim(both ' ' from coalesce(notas_internas, '') || ' [Pagada sin stock reservado: ' || sqlerrm || ']')
       where id = p_pedido_id;
    end;
  end if;

  update fr.movimientos_stock
     set tipo = 'venta_online', notas = 'Venta online confirmada (Mercado Pago)'
   where pedido_id = p_pedido_id and tipo = 'reserva_pago' and referencia_externa is null;

  return true;
end;
$$;

create or replace function fr.iniciar_intento_pago(p_pedido_id uuid)
returns int language plpgsql set search_path = '' as $$
declare
  v fr.pedidos%rowtype;
begin
  select * into v from fr.pedidos where id = p_pedido_id for update;
  if not found then raise exception 'ORDEN_NO_ENCONTRADA'; end if;
  if v.estado <> 'pago_pendiente' then raise exception 'ORDEN_NO_PENDIENTE'; end if;
  if v.pago_en_proceso_at is not null and v.pago_en_proceso_at > now() - interval '90 seconds' then
    raise exception 'EN_PROCESO';
  end if;

  update fr.pedidos
     set intentos_pago = intentos_pago + 1, pago_en_proceso_at = now()
   where id = p_pedido_id
  returning intentos_pago into v.intentos_pago;

  return v.intentos_pago;
end;
$$;

create or replace function fr.terminar_intento_pago(p_pedido_id uuid)
returns void language sql set search_path = '' as $$
  update fr.pedidos set pago_en_proceso_at = null where id = p_pedido_id;
$$;

-- ─── Permisos y RLS ──────────────────────────────────────────────────────────
-- El sitio lee el catálogo con la llave pública (anon); todo lo demás (pedidos,
-- inventario, funciones) solo desde el servidor con la service role.

alter table fr.productos enable row level security;
alter table fr.variantes enable row level security;
alter table fr.pedidos enable row level security;
alter table fr.pedido_items enable row level security;
alter table fr.movimientos_stock enable row level security;
alter table fr.mp_webhook_eventos enable row level security;

create policy "Catálogo FR público" on fr.productos for select to anon, authenticated using (visible_publico);
create policy "Variantes FR públicas" on fr.variantes for select to anon, authenticated using (visible_publico);

grant usage on schema fr to anon, authenticated, service_role;
grant select on fr.productos, fr.variantes to anon, authenticated;
grant all on all tables in schema fr to service_role;
grant all on all sequences in schema fr to service_role;

revoke all on all functions in schema fr from public, anon, authenticated;
grant execute on all functions in schema fr to service_role;

-- ─── Catálogo inicial (inventario 2 dic 2026) ────────────────────────────────

with p as (
  insert into fr.productos (slug, modelo, nombre, marca, categoria, precio, unidad, aviso, orden) values
    ('hexarmor-ext-rescue-4011', '4011', 'EXT Rescue® 4011', 'HexArmor®', 'Guantes de rescate', 1600, 'par',
     'Modelo descontinuado: últimas piezas, solo en talla L.', 10),
    ('hexarmor-ext-rescue-4012', '4012', 'EXT Rescue® 4012', 'HexArmor®', 'Guantes de rescate', 1450, 'par', null, 20),
    ('hexarmor-ext-rescue-4014', '4014', 'EXT Rescue® 4014 Barrier', 'HexArmor®', 'Guantes de rescate', 1650, 'par', null, 30),
    ('hexarmor-shockwave', 'Shockwave', 'Shockwave™ lentes de protección', 'HexArmor®', 'Lentes de protección', 1160, 'pieza', null, 40),
    ('hexarmor-firearmor-mx600', 'MX600', 'FireArmor® Wildland MX600 goggles', 'HexArmor®', 'Goggles de protección', 990, 'pieza', null, 50)
  returning id, slug
)
insert into fr.variantes (producto_id, sku, talla, numero_talla, stock_actual, orden)
select p.id, v.sku, v.talla, v.numero, v.stock, v.orden
  from p join (values
    ('hexarmor-ext-rescue-4011', 'HEX-4011-L',   'L',   9,  4, 4),
    ('hexarmor-ext-rescue-4012', 'HEX-4012-XS',  'XS',  6, 12, 1),
    ('hexarmor-ext-rescue-4012', 'HEX-4012-S',   'S',   7, 10, 2),
    ('hexarmor-ext-rescue-4012', 'HEX-4012-M',   'M',   8, 22, 3),
    ('hexarmor-ext-rescue-4012', 'HEX-4012-L',   'L',   9, 12, 4),
    ('hexarmor-ext-rescue-4012', 'HEX-4012-XL',  'XL', 10,  0, 5),
    ('hexarmor-ext-rescue-4012', 'HEX-4012-XXL', 'XXL',11,  0, 6),
    ('hexarmor-ext-rescue-4014', 'HEX-4014-S',   'S',   7,  0, 2),
    ('hexarmor-ext-rescue-4014', 'HEX-4014-M',   'M',   8,  0, 3),
    ('hexarmor-ext-rescue-4014', 'HEX-4014-L',   'L',   9, 13, 4),
    ('hexarmor-ext-rescue-4014', 'HEX-4014-XL',  'XL', 10,  0, 5),
    ('hexarmor-ext-rescue-4014', 'HEX-4014-XXL', 'XXL',11,  0, 6),
    ('hexarmor-ext-rescue-4014', 'HEX-4014-XXXL','XXXL',12, 0, 7),
    ('hexarmor-shockwave',       'HEX-13-11006-15', 'Unitalla', null, 2, 1),
    ('hexarmor-firearmor-mx600', 'HEX-12-13001-04', 'Unitalla', null, 10, 1)
  ) as v(slug, sku, talla, numero, stock, orden) on v.slug = p.slug;

-- Movimiento inicial para que el historial de inventario cuadre desde el día uno
insert into fr.movimientos_stock (variante_id, tipo, cantidad, stock_anterior, stock_nuevo, canal, notas)
select id, 'recepcion_embarque', stock_actual, 0, stock_actual, null, 'Inventario inicial (INVENTARIO.xlsx, 2 dic 2026)'
  from fr.variantes where stock_actual > 0;
