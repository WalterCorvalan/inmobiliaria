import type { ReactNode } from "react";
import IconoWhatsapp from "@/components/ui/IconoWhatsapp";

// Botón que abre WhatsApp (regla de Walter, 28/12/2026): SIEMPRE con el logo y el verde de WhatsApp, nunca con el color de
// la empresa ni gris. Todo link a wa.me del panel usa este componente (lo vigila components/inmo/botonWhatsapp.test.ts).
export const VERDE_WHATSAPP = "#25D366";

const TAMANO = {
  md: "h-[38px] px-3.5 gap-2 text-[13px] rounded-[11px]",
  sm: "h-[30px] px-2.5 gap-1.5 text-[12.5px] rounded-[9px]",
  icono: "w-8 h-8 justify-center rounded-full",
} as const;

export default function BotonWhatsapp({ href, children, tamano = "md", onClick, className = "", ariaLabel, title }: {
  href: string; children?: ReactNode; tamano?: keyof typeof TAMANO; onClick?: () => void; className?: string; ariaLabel?: string; title?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} aria-label={ariaLabel} title={title}
      className={`inline-flex shrink-0 items-center font-semibold text-white bg-[#25D366] hover:bg-[#1EBE5A] shadow-[0_6px_14px_-8px_rgba(37,211,102,.9)] transition active:scale-95 whitespace-nowrap ${TAMANO[tamano]} ${className}`}>
      <IconoWhatsapp className={tamano === "md" ? "w-[17px] h-[17px]" : "w-4 h-4"} />
      {tamano !== "icono" && children}
    </a>
  );
}
