import { Metadata } from 'next';
import { generateSEOMetadata } from '@/components/SEO';

export const metadata: Metadata = generateSEOMetadata({
	title: "Términos y Condiciones",
	description: "Términos y condiciones de uso del sitio de Lhopital FR y de las compras en F&R Shop.",
	canonical: "/terminos-y-condiciones",
});
