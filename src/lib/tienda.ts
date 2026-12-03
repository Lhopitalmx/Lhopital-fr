/**
 * Catálogo de la tienda en línea de Lhopital FR.
 *
 * Textos, fotos y fichas técnicas viven aquí: guantes HexArmor EXT Rescue®
 * 4011, 4012 y 4014, lentes Shockwave™ y goggles MX600. Precio y existencias
 * mandan desde Supabase (esquema `fr`, ver src/lib/inventario.ts); los
 * valores de aquí son solo respaldo si la base no responde (inventario de
 * Dropbox › HEXARMOR › INVENTARIO.xlsx, 2 dic 2026). Solo existencias.
 *
 * Fuente de los datos técnicos: fichas oficiales de HexArmor (4012 y 4014 en
 * español, 4011 en inglés) en Dropbox › LHOPITAL-FR › SALES TOOLS.
 */

const AVISO_LENTES =
	"Los equipos de protección no ofrecen protección ilimitada. Algunas operaciones requieren protección adicional (careta, filtros especiales u otro equipo) y prácticas de seguridad definidas para cada aplicación.";

/** Costo de envío fijo a cualquier parte de la República. */
export const ENVIO_MXN = 200;

export interface Talla {
	/** Lo que se elige: letra de talla (S, M, L…) o "Unitalla". */
	letra: string;
	/** Dato secundario bajo la letra: número de talla de HexArmor (7, 8, 9…). */
	numero?: number;
	/** Piezas (pares) disponibles. */
	existencias: number;
	/** SKU en Supabase (fr.variantes). Sin SKU no se puede agregar al carrito. */
	sku?: string;
}

export interface Clasificacion {
	norma: string;
	nombre: string;
	valor: string;
}

export interface Producto {
	slug: string;
	/** Identificador estable para Meta y GA (content_ids / item_id). */
	id: string;
	modelo: string;
	nombre: string;
	marca: string;
	/** Categoría para Meta y GA (content_category / item_category). */
	categoria: string;
	/** Aviso destacado en la tarjeta y la página (p. ej. modelo descontinuado). */
	aviso?: string;
	/** Frase corta para la tarjeta del catálogo. */
	resumen: string;
	/** Párrafos de la página del producto. */
	descripcion: string[];
	caracteristicas: string[];
	clasificaciones: Clasificacion[];
	/** Código EN 388:2016 (solo guantes). */
	en388?: string;
	/** true mientras no se cargan las existencias reales: se puede elegir y se muestra "por confirmar". */
	existenciasPendientes?: boolean;
	atributos: { nombre: string; valor: string }[];
	/** Rutas en /public. La primera es la portada. */
	imagenes: { src: string; alt: string; fondo?: "transparente" | "foto" }[];
	/** Precio en MXN, IVA incluido. null = por confirmar. */
	precio: number | null;
	/** Unidad del precio ("par", "pieza"). */
	unidad: string;
	tallas: Talla[];
}

const ADVERTENCIA =
	"Los productos HexArmor® son resistentes a cortes y perforaciones, no a prueba de cortes y perforaciones. No deben usarse con cuchillas o herramientas en movimiento o dentadas.";

/** Advertencia del fabricante según la categoría. */
export function advertencia(p: { categoria: string }): string {
	return p.categoria === "Guantes de rescate" ? ADVERTENCIA : AVISO_LENTES;
}

export const PRODUCTOS: Producto[] = [
	{
		slug: "hexarmor-ext-rescue-4011",
		id: "hexarmor-4011",
		modelo: "4011",
		nombre: "EXT Rescue® 4011",
		marca: "HexArmor®",
		categoria: "Guantes de rescate",
		aviso: "Modelo descontinuado: últimas piezas, solo en talla L.",
		resumen: "Máxima protección contra impacto: exoesqueleto IR-X® nivel 3 en nudillos y punción nivel 4.",
		descripcion: [
			"En extracción vehicular el riesgo para las manos está en el dorso: golpes contra carrocería, postes y herramientas hidráulicas. El 4011 responde con el exoesqueleto IR-X® Impact Exoskeleton™, que alcanza nivel 3 de impacto en nudillos y nivel 2 en dedos según ANSI/ISEA 138.",
			"La palma TP-X® con capa interior SuperFabric® ofrece resistencia al corte A8 y la mayor resistencia a punción de la serie (nivel 4), pensada para trabajar entre vidrio roto, lámina y metal torcido sin perder destreza.",
			"HexArmor desarrolló la serie EXT Rescue® junto con rescatistas en activo, quienes definieron qué necesitaban de un guante de rescate.",
		],
		caracteristicas: [
			"Exoesqueleto IR-X® en el dorso: nivel 3 de impacto en nudillos y nivel 2 en dedos (ANSI/ISEA 138)",
			"Material SuperFabric® en la capa interior de la palma para resistencia al corte",
			"Palma TP-X® durable con costura reforzada y agarre en seco o mojado",
			"Refuerzo en índice y en la zona del pulgar",
			"Puño de neopreno con cierre de gancho y bucle (Velcro®) para un ajuste seguro",
			"Color de alta visibilidad en el dorso",
			"Lengüeta para colocarlo",
			"Lavable",
		],
		clasificaciones: [
			{ norma: "ANSI/ISEA 105-2024", nombre: "Corte", valor: "A8" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Puntuación en gramos", valor: "5475" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Punción", valor: "4" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Abrasión", valor: "6" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Calor por contacto", valor: "2" },
			{ norma: "ANSI/ISEA 138-2019", nombre: "Impacto", valor: "2" },
		],
		en388: "4X43FP",
		atributos: [
			{ nombre: "Estilo", valor: "Mecánico" },
			{ nombre: "Agarre", valor: "En seco o mojado" },
			{ nombre: "Puño", valor: "Neopreno con gancho y bucle" },
			{ nombre: "Talla disponible", valor: "9/L (últimas piezas)" },
		],
		imagenes: [
			{ src: "/tienda/4011-par.webp", alt: "Par de guantes HexArmor EXT Rescue 4011, dorso y palma", fondo: "transparente" },
			{ src: "/tienda/4011-dorso.webp", alt: "Guante HexArmor EXT Rescue 4011, vista del dorso", fondo: "transparente" },
		],
		precio: 1600,
		unidad: "par",
		// Descontinuado: no se vuelve a surtir; solo quedan estas piezas en L.
		tallas: [{ letra: "L", numero: 9, existencias: 4 }],
	},
	{
		slug: "hexarmor-ext-rescue-4012",
		id: "hexarmor-4012",
		modelo: "4012",
		nombre: "EXT Rescue® 4012",
		marca: "HexArmor®",
		categoria: "Guantes de rescate",
		resumen: "Ajuste y tacto para trabajar rápido, con corte A8 en la palma y protección de impacto en el dorso.",
		descripcion: [
			"En un rescate, un guante voluminoso cuesta segundos. El 4012 está diseñado para no obligar a elegir entre protección y ajuste: palma con resistencia al corte A8 y protectores de impacto en el dorso, con el tacto necesario para operar herramienta y manipular al paciente.",
			"El diseño precurvado, las costuras laterales de doble pespunte y la construcción de la punta de los dedos dan el ajuste y la sensibilidad que pide la extracción vehicular frente a metal torcido y vidrio roto.",
		],
		caracteristicas: [
			"Material SuperFabric® en la capa interior para resistencia al corte",
			"Protectores de impacto en el dorso: nivel 1 en nudillos y dedos",
			"Palma TP-X® durable con patrón de costura reforzado; agarre en aplicaciones húmedas o secas",
			"Refuerzo en índice y pulgar para mayor duración",
			"Puntas de los dedos TP-X® resistentes a la abrasión",
			"Puño elástico de alta visibilidad con cierre de gancho y bucle",
			"Color de alta visibilidad y cinta reflejante en el dorso",
			"Cumple con REACH · Lavable",
		],
		clasificaciones: [
			{ norma: "ANSI/ISEA 105-2024", nombre: "Corte", valor: "A8" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Puntuación en gramos", valor: "5139" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Punción", valor: "2" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Abrasión", valor: "6" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Calor por contacto", valor: "2" },
			{ norma: "ANSI/ISEA 138-2019", nombre: "Impacto", valor: "1" },
		],
		en388: "4X41FP",
		atributos: [
			{ nombre: "Estilo", valor: "Mecánico" },
			{ nombre: "Agarre", valor: "En seco o mojado" },
			{ nombre: "Puño", valor: "Neopreno con gancho y bucle" },
			{ nombre: "Tallas", valor: "6/XS a 11/XXL" },
		],
		imagenes: [
			{ src: "/tienda/4012-par.webp", alt: "Par de guantes HexArmor EXT Rescue 4012, dorso y palma", fondo: "transparente" },
			{ src: "/tienda/4012-dorso.webp", alt: "Guante HexArmor EXT Rescue 4012, vista del dorso", fondo: "transparente" },
			{ src: "/tienda/4012-uso.webp", alt: "Rescatista operando herramienta hidráulica con guantes HexArmor EXT Rescue 4012", fondo: "foto" },
			{ src: "/tienda/4012-uso2.webp", alt: "Rescatista con guantes HexArmor EXT Rescue 4012 durante una extracción vehicular", fondo: "foto" },
		],
		precio: 1450,
		unidad: "par",
		tallas: [
			{ letra: "XS", numero: 6, existencias: 12 },
			{ letra: "S", numero: 7, existencias: 10 },
			{ letra: "M", numero: 8, existencias: 22 },
			{ letra: "L", numero: 9, existencias: 12 },
			{ letra: "XL", numero: 10, existencias: 0 },
			{ letra: "XXL", numero: 11, existencias: 0 },
		],
	},
	{
		slug: "hexarmor-ext-rescue-4014",
		id: "hexarmor-4014",
		modelo: "4014",
		nombre: "EXT Rescue® 4014 Barrier",
		marca: "HexArmor®",
		categoria: "Guantes de rescate",
		resumen: "Con barrera impermeable H2X® contra patógenos transmitidos por sangre y fluidos. Corte A8, punción 3.",
		descripcion: [
			"El primer respondiente trabaja entre vidrio, metal y fluidos corporales al mismo tiempo. El 4014 suma a la protección mecánica de la serie una barrera impermeable H2X® que cumple ASTM F1670/F1671 contra patógenos transmitidos por sangre y virus transmitidos por fluidos, en línea con los requisitos de OSHA.",
			"La palma con SuperFabric® da resistencia al corte A8 y a la punción nivel 3, de modo que el rescatista puede manipular vidrio roto y metal torcido sin cambiar de guante para la atención del paciente.",
		],
		caracteristicas: [
			"Barrera impermeable H2X® (capa interior) conforme a ASTM F1670/F1671",
			"Material SuperFabric® en la capa interior para resistencia al corte",
			"Protectores de impacto en el dorso: nivel 1 en nudillos y dedos",
			"Palma TP-X® durable con patrón de costura reforzado; agarre en aplicaciones húmedas o secas",
			"Refuerzo en índice y pulgar para mayor duración",
			"Puño elástico de alta visibilidad con cierre de gancho y bucle",
			"Color de alta visibilidad y cinta reflejante en el dorso",
			"Cumple con REACH · Lavable",
		],
		clasificaciones: [
			{ norma: "ANSI/ISEA 105-2024", nombre: "Corte", valor: "A8" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Puntuación en gramos", valor: "5068" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Punción", valor: "3" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Abrasión", valor: "6" },
			{ norma: "ANSI/ISEA 105-2024", nombre: "Calor por contacto", valor: "2" },
			{ norma: "ANSI/ISEA 138-2019", nombre: "Impacto", valor: "1" },
		],
		en388: "4X41FP",
		atributos: [
			{ nombre: "Estilo", valor: "Mecánico" },
			{ nombre: "Agarre", valor: "En seco o mojado" },
			{ nombre: "Puño", valor: "Neopreno con gancho y bucle" },
			{ nombre: "Barrera", valor: "Resistente a líquidos (H2X®)" },
			{ nombre: "Tallas", valor: "7/S a 12/XXXL" },
		],
		imagenes: [
			{ src: "/tienda/4014-par.webp", alt: "Par de guantes HexArmor EXT Rescue 4014 Barrier, dorso y palma", fondo: "transparente" },
			{ src: "/tienda/4014-dorso.webp", alt: "Guante HexArmor EXT Rescue 4014 Barrier, vista del dorso", fondo: "transparente" },
		],
		precio: 1650,
		unidad: "par",
		tallas: [
			{ letra: "S", numero: 7, existencias: 0 },
			{ letra: "M", numero: 8, existencias: 0 },
			{ letra: "L", numero: 9, existencias: 13 },
			{ letra: "XL", numero: 10, existencias: 0 },
			{ letra: "XXL", numero: 11, existencias: 0 },
			{ letra: "XXXL", numero: 12, existencias: 0 },
		],
	},
	{
		slug: "hexarmor-shockwave",
		id: "hexarmor-shockwave",
		modelo: "Shockwave",
		nombre: "Shockwave™ lentes de protección",
		marca: "HexArmor®",
		categoria: "Lentes de protección",
		resumen: "Lentes envolventes con mica de alto contraste polarizada, ANSI Z87+ y 100% de protección UV. Armazón blanco y negro.",
		descripcion: [
			"En exteriores, el reflejo sobre pavimento, agua o carrocería reduce la lectura de la escena justo cuando más se necesita. La mica de alto contraste polarizada del Shockwave corta ese reflejo y mejora la definición, con protección contra polvo, tierra y partículas.",
			"La mica amplia y envolvente cubre el campo visual completo, y el puente nasal ajustable en dos ejes, con cuatro posiciones de inclinación, permite un ajuste a la medida de cada rostro. Cuenta con clasificación de alto impacto ANSI Z87+ y certificación CE EN166.",
		],
		caracteristicas: [
			"Mica amplia y envolvente",
			"Mica de alto contraste polarizada con recubrimiento antirrayaduras (interior y exterior)",
			"Puente nasal ajustable en dos ejes con cuatro posiciones de inclinación",
			"Armazón blanco y negro",
			"100% de protección UV",
			"Empaque individual",
		],
		clasificaciones: [
			{ norma: "ANSI/ISEA Z87.1-2020", nombre: "Alto impacto", valor: "Z87+" },
			{ norma: "CE", nombre: "EN 166", valor: "Cumple" },
			{ norma: "Protección UV", nombre: "UV", valor: "100%" },
		],
		atributos: [
			{ nombre: "Armazón", valor: "Blanco y negro" },
			{ nombre: "Mica", valor: "Alto contraste polarizada" },
			{ nombre: "Recubrimiento", valor: "Antirrayaduras" },
			{ nombre: "Número de parte", valor: "13-11006-15" },
			{ nombre: "Talla", valor: "Unitalla" },
		],
		imagenes: [
			{ src: "/tienda/shockwave-34.webp", alt: "Lentes de protección HexArmor Shockwave, armazón blanco y negro con mica polarizada, vista de tres cuartos", fondo: "transparente" },
			{ src: "/tienda/shockwave-frente.webp", alt: "Lentes HexArmor Shockwave, vista frontal", fondo: "transparente" },
			{ src: "/tienda/shockwave-lado.webp", alt: "Lentes HexArmor Shockwave, vista lateral", fondo: "transparente" },
			{ src: "/tienda/shockwave-bn-polarizada.webp", alt: "Lentes HexArmor Shockwave, vista posterior", fondo: "transparente" },
		],
		precio: 1160,
		unidad: "pieza",
		tallas: [{ letra: "Unitalla", existencias: 2 }],
	},
	{
		slug: "hexarmor-firearmor-mx600",
		id: "hexarmor-mx600",
		modelo: "MX600",
		nombre: "FireArmor® Wildland MX600 goggles",
		marca: "HexArmor®",
		categoria: "Goggles de protección",
		resumen: "Goggles para incendio forestal certificados NFPA 1950-2025, con antiempañante permanente y clasificación D5 contra polvo fino.",
		descripcion: [
			"En combate de incendios forestales el riesgo para los ojos combina calor radiante, humo, ceniza fina y empañamiento constante. El MX600 está certificado bajo NFPA 1950-2025, la norma para combate de incendios forestales, y su ventilación cerrada protege contra humo y partículas.",
			"El recubrimiento antiempañante permanente TruShield®S mantiene la visibilidad en condiciones de esfuerzo y humedad, y la clasificación D5 lo sella contra polvo fino. Se ajusta sobre la mayoría de los lentes graduados y es compatible con respirador.",
		],
		caracteristicas: [
			"Certificado NFPA 1950-2025 para combate de incendios forestales",
			"Resistente al calor y retardante de flama",
			"Clasificaciones D3, D4 y D5 (salpicaduras, polvo y polvo fino)",
			"Antiempañante permanente y antirrayaduras TruShield®S",
			"Ventilación cerrada: protección contra humo",
			"Componentes suaves que se adaptan al rostro y forman un sello cómodo",
			"Mica panorámica LTX® para un campo visual amplio",
			"Correa de tela totalmente ajustable",
			"Se usa sobre la mayoría de los lentes graduados; compatible con respirador",
			"Sin metal · 100% de protección UV",
		],
		clasificaciones: [
			{ norma: "NFPA 1950-2025", nombre: "Incendio forestal", valor: "Cumple" },
			{ norma: "ANSI/ISEA Z87.1", nombre: "Alto impacto", valor: "Z87+" },
			{ norma: "ANSI/ISEA Z87.1", nombre: "Salpicaduras / polvo / polvo fino", valor: "D3 D4 D5" },
			{ norma: "CE", nombre: "EN 166", valor: "Cumple" },
			{ norma: "CSA", nombre: "Z94.3", valor: "Cumple" },
			{ norma: "Protección UV", nombre: "UV", valor: "100%" },
		],
		atributos: [
			{ nombre: "Mica", valor: "Transparente" },
			{ nombre: "Recubrimiento", valor: "TruShield®S antiempañante permanente" },
			{ nombre: "Correa", valor: "Tela, ajustable" },
			{ nombre: "Número de parte", valor: "12-13001-04" },
			{ nombre: "Talla", valor: "Unitalla" },
		],
		imagenes: [
			{ src: "/tienda/mx600-34.webp", alt: "Goggles HexArmor FireArmor Wildland MX600, vista de tres cuartos", fondo: "transparente" },
			{ src: "/tienda/mx600-frente.webp", alt: "Goggles HexArmor MX600, vista frontal", fondo: "transparente" },
			{ src: "/tienda/mx600-lado.webp", alt: "Goggles HexArmor MX600, vista lateral con correa", fondo: "transparente" },
			{ src: "/tienda/mx600-arriba.webp", alt: "Goggles HexArmor MX600, vista superior del sello y la correa", fondo: "transparente" },
		],
		precio: 990,
		unidad: "pieza",
		tallas: [{ letra: "Unitalla", existencias: 10 }],
	},
];

export function productoPorSlug(slug: string): Producto | null {
	return PRODUCTOS.find((p) => p.slug === slug) ?? null;
}

/**
 * Números de talla que fabrica el modelo, para la guía de tallas. Sale del
 * atributo "Tallas" (p. ej. "6/XS a 11/XXL"); si no lo hay, de las tallas a la venta.
 */
export function tallasDelModelo(p: Producto): number[] {
	const rango = p.atributos.find((a) => a.nombre === "Tallas")?.valor.match(/(\d+)\/\w+ a (\d+)\//);
	if (rango) {
		const [desde, hasta] = [Number(rango[1]), Number(rango[2])];
		return Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
	}
	return p.tallas.flatMap((t) => (t.numero !== undefined ? [t.numero] : []));
}

export function existenciasTotales(p: Producto): number {
	return p.tallas.reduce((s, t) => s + t.existencias, 0);
}

export function formatoMXN(n: number): string {
	return n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
}
