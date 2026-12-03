import TextoLegal, { type DocumentoLegal } from "@/components/TextoLegal";
import doc from "@/lib/legales/privacidad.json";

export default function AvisoDePrivacidad() {
	return <TextoLegal doc={doc as DocumentoLegal} titulo="Aviso de Privacidad" />;
}
