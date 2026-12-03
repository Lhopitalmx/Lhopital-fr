"use client";

import { useActionState } from "react";
import { iniciarSesion, type EstadoLogin } from "./actions";

export function LoginForm() {
	const [estado, accion, enviando] = useActionState<EstadoLogin, FormData>(iniciarSesion, {});

	return (
		<form action={accion} className="flex flex-col gap-3">
			<input
				type="email"
				name="email"
				required
				autoComplete="username"
				placeholder="tu@correo.com"
				className="border border-white/20 bg-white/5 px-4 py-3 text-sm text-bone placeholder:text-bone/40 focus:outline-none focus:border-bone"
			/>
			<input
				type="password"
				name="password"
				required
				autoComplete="current-password"
				placeholder="Contraseña"
				className="border border-white/20 bg-white/5 px-4 py-3 text-sm text-bone placeholder:text-bone/40 focus:outline-none focus:border-bone"
			/>
			<button
				type="submit"
				disabled={enviando}
				className="bg-fr-red py-3 text-sm font-bold uppercase tracking-[0.15em] text-white disabled:opacity-60"
			>
				{enviando ? "Entrando…" : "Entrar"}
			</button>
			{estado.error && <p className="text-sm text-red-300">{estado.error}</p>}
			<p className="mt-2 text-xs leading-relaxed text-bone/50">
				Es la misma cuenta del admin de Lhopital Moto. Si olvidaste tu contraseña, cámbiala en{" "}
				<a href="https://www.lhopital.mx/admin/login" className="underline">
					lhopital.mx/admin
				</a>
				.
			</p>
		</form>
	);
}
