import TextoLegal, { type DocumentoLegal } from "@/components/TextoLegal";
import doc from "@/lib/legales/terminos.json";

export default function TerminosYCondiciones() {
	return <TextoLegal doc={doc as DocumentoLegal} titulo="Términos y Condiciones" />;
}
