import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Admin · F&R Shop", robots: { index: false, follow: false } };

export default function LoginPage() {
	return (
		<main className="flex min-h-screen items-center justify-center bg-ink px-6 font-sans">
			<div className="w-full max-w-sm">
				<p className="mb-2 text-center text-xs font-bold uppercase tracking-[0.25em] text-fr-red">Lhopital FR</p>
				<h1 className="mb-8 text-center text-2xl font-bold text-bone">Admin · F&amp;R Shop</h1>
				<LoginForm />
			</div>
		</main>
	);
}
