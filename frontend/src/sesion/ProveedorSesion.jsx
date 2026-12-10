import { useEffect, useState } from "react";
import { SESION_TERMINADA, pedir } from "../api";
import { Cargando, ErrorConReintento } from "../componentes/Avisos";
import { ContextoSesion } from "./contexto";

function ProveedorSesion({ children }) {
  const [sesion, setSesion] = useState({ revisada: false, usuario: null, error: null, aviso: null });
  const [intento, setIntento] = useState(0);

  // Al abrir la página se pregunta si ya había una sesión abierta
  useEffect(() => {
    let vigente = true;
    const terminar = (cambios) => {
      if (vigente) setSesion({ revisada: true, usuario: null, error: null, aviso: null, ...cambios });
    };
    pedir("/sesion").then(
      ({ usuario }) => terminar({ usuario }),
      (error) => terminar(error.estado === 401 ? {} : { error })
    );
    return () => {
      vigente = false;
    };
  }, [intento]);

  useEffect(() => {
    const alTerminar = () =>
      setSesion((s) => ({ ...s, usuario: null, aviso: "Tu sesión terminó. Ingresa de nuevo para continuar." }));
    window.addEventListener(SESION_TERMINADA, alTerminar);
    return () => window.removeEventListener(SESION_TERMINADA, alTerminar);
  }, []);

  if (!sesion.revisada) return <Cargando texto="Abriendo el gestor…" />;
  if (sesion.error) {
    return <ErrorConReintento error={sesion.error} onReintentar={() => setIntento((n) => n + 1)} />;
  }

  const abrir = async (ruta, datos) => {
    const { usuario } = await pedir(ruta, { metodo: "POST", datos });
    setSesion((s) => ({ ...s, usuario, aviso: null }));
  };

  const valor = {
    usuario: sesion.usuario,
    esSupervisor: sesion.usuario?.rol === "supervisor",
    aviso: sesion.aviso,
    ingresar: (datos) => abrir("/sesion", datos),
    ingresarDemo: (rol) => abrir("/sesion/demo", { rol }),
    salir: async () => {
      await pedir("/sesion", { metodo: "DELETE" });
      setSesion((s) => ({ ...s, usuario: null, aviso: null }));
    },
  };
  return <ContextoSesion value={valor}>{children}</ContextoSesion>;
}

export default ProveedorSesion;
