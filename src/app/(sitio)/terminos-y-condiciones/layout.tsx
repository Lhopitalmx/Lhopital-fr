import type { ReactNode } from "react";
import { metadata as pageMetadata } from "./metadata";

// La metadata vive en ./metadata.ts; este layout la aplica
// (título, descripción y canonical propios de la página).
export const metadata = pageMetadata;

export default function Layout({ children }: { children: ReactNode }) {
	return children;
}
