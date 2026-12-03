import type { Metadata } from "next";
import Link from "next/link";
import { cerrarSesion } from "./acciones";

export const metadata: Metadata = { title: "Admin · F&R Shop", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className="min-h-screen bg-bone font-sans text-ink">
			<nav className="flex flex-wrap items-center justify-between gap-4 bg-ink px-6 py-4 text-bone">
				<Link href="/admin/pedidos" className="text-sm font-bold">
					Lhopital FR · <span className="text-fr-red">F&amp;R Shop</span> · Admin
				</Link>
				<div className="flex items-center gap-5 text-sm">
					<Link href="/admin/pedidos" className="opacity-80 hover:opacity-100">
						Pedidos
					</Link>
					<Link href="/admin/productos" className="opacity-80 hover:opacity-100">
						Productos e inventario
					</Link>
					<form action={cerrarSesion}>
						<button type="submit" className="border border-white/30 px-3 py-1.5 text-xs hover:border-white">
							Cerrar sesión
						</button>
					</form>
				</div>
			</nav>
			<main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
		</div>
	);
}
