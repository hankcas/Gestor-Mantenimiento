import { Link } from "react-router";
import Titulo from "../componentes/Titulo";

function NoEncontrada() {
  return (
    <>
      <Titulo>Esta página no existe</Titulo>
      <p>
        Revisa la dirección o <Link to="/">vuelve al inicio</Link>.
      </p>
    </>
  );
}

export default NoEncontrada;
