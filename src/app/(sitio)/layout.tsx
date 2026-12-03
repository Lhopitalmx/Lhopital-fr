import { ReactNode } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Medicion from "@/components/Medicion";
import CookieBanner from "@/components/CookieBanner";
import { Analytics } from "@vercel/analytics/next";
import { LocalBusinessSchema } from "@/components/SEO";
import { CartProvider } from "@/lib/cart-context";

/** Sitio público: encabezado, carrito, pie, banner de cookies y medición. El admin no los usa. */
export default function SitioLayout({ children }: { children: ReactNode }) {
	return (
		<>
			<LocalBusinessSchema />
			<CartProvider>
				<Header />
				<main className="min-h-screen flex-1">{children}</main>
			</CartProvider>
			<Footer />
			{/* Google Analytics, Microsoft Clarity y Meta Pixel: solo con consentimiento */}
			<Medicion />
			<CookieBanner />
			{/* Vercel Web Analytics: sin cookies, no depende del consentimiento */}
			<Analytics />
		</>
	);
}
