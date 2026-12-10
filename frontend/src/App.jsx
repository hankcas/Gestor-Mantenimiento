import { Navigate, Route, Routes } from "react-router";
import Marco from "./componentes/Marco/Marco";
import Ingreso from "./paginas/Ingreso/Ingreso";
import Maquinas from "./paginas/Maquinas";
import NoEncontrada from "./paginas/NoEncontrada";
import OrdenDetalle from "./paginas/OrdenDetalle/OrdenDetalle";
import OrdenNueva from "./paginas/OrdenNueva";
import Ordenes from "./paginas/Ordenes";
import Panel from "./paginas/Panel/Panel";
import { useSesion } from "./sesion/contexto";

function App() {
  const { usuario, esSupervisor } = useSesion();

  // Sin sesión se muestra el ingreso en la misma dirección: al entrar, la persona
  // queda en la página que había abierto
  if (!usuario) return <Ingreso />;

  // Ocultar páginas es por comodidad: quien de verdad revisa los permisos es la API
  const soloSupervisor = (pagina) => (esSupervisor ? pagina : <Navigate to="/ordenes" replace />);

  return (
    <Routes>
      <Route element={<Marco />}>
        <Route index element={<Navigate to={esSupervisor ? "/panel" : "/ordenes"} replace />} />
        <Route path="panel" element={soloSupervisor(<Panel />)} />
        <Route path="ordenes" element={<Ordenes />} />
        <Route path="ordenes/nueva" element={soloSupervisor(<OrdenNueva />)} />
        <Route path="ordenes/:id" element={<OrdenDetalle />} />
        <Route path="maquinas" element={<Maquinas />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}

export default App;
