"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart-context";

/** Bolsa con el número de piezas. Solo aparece cuando hay algo en el carrito. */
export default function IconoCarrito({ onClick }: { onClick?: () => void }) {
	const { itemCount, hydrated } = useCart();
	if (!hydrated || itemCount === 0) return null;
	return (
		<Link
			href="/carrito"
			onClick={onClick}
			aria-label={`Carrito: ${itemCount} ${itemCount === 1 ? "pieza" : "piezas"}`}
			className="relative inline-flex items-center justify-center w-11 h-11 text-white hover:text-fr-red transition-colors"
		>
			<ShoppingBag size={24} strokeWidth={1.75} aria-hidden="true" />
			<span className="absolute top-0.5 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-fr-red text-white text-[11px] font-bold leading-[18px] text-center">
				{itemCount > 99 ? "99+" : itemCount}
			</span>
		</Link>
	);
}
