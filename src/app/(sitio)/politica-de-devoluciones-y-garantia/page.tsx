import type { Metadata } from "next";
import { generateSEOMetadata } from "@/components/SEO";
import TextoLegal, { type DocumentoLegal } from "@/components/TextoLegal";
import doc from "@/lib/legales/devoluciones.json";

export const metadata: Metadata = generateSEOMetadata({
	title: "Política de devoluciones, cambios y garantía",
	description: "Revocación, devoluciones, cambios de talla y garantía de las compras en F&R Shop de Lhopital FR.",
	canonical: "/politica-de-devoluciones-y-garantia",
});

export default function PoliticaDeDevoluciones() {
	return <TextoLegal doc={doc as DocumentoLegal} titulo="Política de devoluciones, cambios y garantía" />;
}
