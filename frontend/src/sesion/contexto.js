import { createContext, useContext } from "react";

export const ContextoSesion = createContext(null);

/** Quién ingresó: { usuario, esSupervisor, aviso, ingresar, ingresarDemo, salir } */
export const useSesion = () => useContext(ContextoSesion);
