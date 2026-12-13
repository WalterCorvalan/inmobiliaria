"use client";
// Si el panel se está viendo en modo demo (del sitio o del visitante). Lo decide el servidor en app/panel/layout.tsx y lo
// reparte PanelLayoutClient, así el servidor y el navegador dibujan lo mismo.
import { createContext, useContext } from "react";
import { esModoDemo } from "./modo";

export const ModoDemoContexto = createContext<boolean>(esModoDemo());
export const useModoDemo = () => useContext(ModoDemoContexto);
