"use server";

import { redirect } from "next/navigation";
import { createSupabaseSesion } from "@/lib/supabase/sesion";

export async function cerrarSesion() {
	const supabase = await createSupabaseSesion();
	await supabase.auth.signOut();
	redirect("/admin/login");
}
