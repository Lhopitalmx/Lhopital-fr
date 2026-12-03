"use server";

import { redirect } from "next/navigation";
import { createSupabaseSesion } from "@/lib/supabase/sesion";
import { esCorreoAdmin } from "@/lib/admin-auth";

export interface EstadoLogin {
	error?: string;
}

export async function iniciarSesion(_prev: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
	const email = String(formData.get("email") ?? "").trim().toLowerCase();
	const password = String(formData.get("password") ?? "");

	if (!email || !password) return { error: "Escribe tu correo y contraseña." };
	if (!esCorreoAdmin(email)) return { error: "Ese correo no tiene acceso al admin." };

	const supabase = await createSupabaseSesion();
	const { error } = await supabase.auth.signInWithPassword({ email, password });
	if (error) {
		console.error("[admin/login]", error.message);
		return { error: "Correo o contraseña incorrectos." };
	}
	redirect("/admin/pedidos");
}
