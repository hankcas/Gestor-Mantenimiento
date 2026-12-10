import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { pedir } from "../api";
import { Aviso, Cargando, ErrorConReintento } from "../componentes/Avisos";
import Campo from "../componentes/Campo/Campo";
import Titulo from "../componentes/Titulo";
import { useConsulta } from "../hooks/useConsulta";
import { PRIORIDAD, TIPO, fechaEnPlanta } from "../textos";
import styles from "./OrdenNueva.module.css";

function OrdenNueva() {
  const maquinas = useConsulta("/maquinas");
  const tecnicos = useConsulta("/tecnicos");
  const error = maquinas.error ?? tecnicos.error;

  const reintentar = () => {
    if (maquinas.error) maquinas.recargar();
    if (tecnicos.error) tecnicos.recargar();
  };

  return (
    <>
      <Titulo>Crear orden</Titulo>
      {error && <ErrorConReintento error={error} onReintentar={reintentar} />}
      {!error && !(maquinas.datos && tecnicos.datos) && <Cargando />}
      {maquinas.datos && tecnicos.datos && (
        <Formulario maquinas={maquinas.datos.maquinas} tecnicos={tecnicos.datos.tecnicos} />
      )}
    </>
  );
}

function Formulario({ maquinas, tecnicos }) {
  const navegar = useNavigate();
  const [parametros] = useSearchParams();
  const [tipo, setTipo] = useState("preventiva");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const formulario = useRef(null);

  // Tras un error, el cursor queda en el primer campo por corregir
  useEffect(() => {
    if (error) formulario.current.querySelector("[aria-invalid]")?.focus();
  }, [error]);

  const enviar = async (evento) => {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(evento.currentTarget));
    for (const campo of ["maquina_id", "tecnico_id"]) {
      if (!datos[campo]) delete datos[campo]; // sin elegir no es lo mismo que elegir mal
    }
    setEnviando(true);
    setError(null);
    try {
      const { orden } = await pedir("/ordenes", { metodo: "POST", datos });
      navegar(`/ordenes/${orden.id}`, { replace: true, state: { creada: true } });
    } catch (e) {
      setError(e);
      setEnviando(false);
    }
  };

  const campos = error?.campos ?? {};

  return (
    <form ref={formulario} className={`bloque ${styles.formulario}`} onSubmit={enviar} noValidate>
      {error && <Aviso>{error.message}</Aviso>}

      <Campo etiqueta="Qué hay que hacer" name="titulo" maxLength={120} error={campos.titulo} />
      <Campo
        como="textarea"
        etiqueta="Detalles para el técnico (opcional)"
        name="descripcion"
        rows={3}
        maxLength={2000}
        error={campos.descripcion}
      />

      <div className={styles.columnas}>
        <Campo
          como="select"
          etiqueta="Máquina"
          name="maquina_id"
          defaultValue={parametros.get("maquina") ?? ""}
          error={campos.maquina_id}
        >
          <option value="">Elige una máquina</option>
          {maquinas.map((m) => (
            <option key={m.id} value={m.id}>{m.codigo} {m.nombre}</option>
          ))}
        </Campo>
        <Campo como="select" etiqueta="Técnico" name="tecnico_id" defaultValue="" error={campos.tecnico_id}>
          <option value="">Elige un técnico</option>
          {tecnicos.map((t) => (
            <option key={t.id} value={t.id}>{t.nombre}</option>
          ))}
        </Campo>
        <Campo
          como="select"
          etiqueta="Tipo"
          name="tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          error={campos.tipo}
        >
          {Object.entries(TIPO).map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </Campo>
        <Campo como="select" etiqueta="Prioridad" name="prioridad" defaultValue="media" error={campos.prioridad}>
          {Object.entries(PRIORIDAD).map(([valor, texto]) => (
            <option key={valor} value={valor}>{texto}</option>
          ))}
        </Campo>
        <Campo
          etiqueta="Vence el"
          name="vence_el"
          type="date"
          min={fechaEnPlanta()}
          defaultValue={fechaEnPlanta(7)}
          error={campos.vence_el}
        />
      </div>

      {tipo === "correctiva" && (
        <p className="suave">Como es correctiva, también se registrará una falla de la máquina.</p>
      )}

      <div className={styles.acciones}>
        <button type="submit" className="boton principal" disabled={enviando}>
          {enviando ? "Creando…" : "Crear orden"}
        </button>
        <Link to="/ordenes" className="boton">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

export default OrdenNueva;
