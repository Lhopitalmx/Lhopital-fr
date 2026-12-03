import type { Metadata } from "next";
import { generateSEOMetadata } from "@/components/SEO";
import TextoLegal, { type DocumentoLegal } from "@/components/TextoLegal";
import doc from "@/lib/legales/envios.json";

export const metadata: Metadata = generateSEOMetadata({
	title: "Política de envíos",
	description: "Cobertura, costo y tiempos de entrega de las compras en F&R Shop de Lhopital FR.",
	canonical: "/politica-de-envios",
});

export default function PoliticaDeEnvios() {
	return <TextoLegal doc={doc as DocumentoLegal} titulo="Política de envíos" />;
}
