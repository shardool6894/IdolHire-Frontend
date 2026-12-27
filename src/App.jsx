import { BrowserRouter } from "react-router-dom";
import ThemeButton from "./components/ThemeButton.jsx";
import AppRoutes from "./context/routes.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
      <ThemeButton />
    </BrowserRouter>
  );
}
