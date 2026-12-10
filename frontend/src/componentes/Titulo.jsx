/** Título visible de la página y el de la pestaña del navegador. */
function Titulo({ children }) {
  return (
    <>
      <title>{`${children} | Gestor de mantenimiento`}</title>
      <h1>{children}</h1>
    </>
  );
}

export default Titulo;
