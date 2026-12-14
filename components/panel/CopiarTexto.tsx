"use client";

import { useState } from "react";

/** Botón "Copiar" que avisa "Copiado" un momento. */
export default function CopiarTexto({ texto, etiqueta = "Copiar", className = "im-btn" }: { texto: string; etiqueta?: string; className?: string }) {
  const [listo, setListo] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setListo(true);
      setTimeout(() => setListo(false), 1800);
    } catch { /* sin permiso para copiar: no pasa nada */ }
  };
  return <button type="button" className={className} style={{ height: 30, fontSize: 12.5 }} onClick={copiar}>{listo ? "Copiado ✓" : etiqueta}</button>;
}
