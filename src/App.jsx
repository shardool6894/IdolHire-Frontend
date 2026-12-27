import { BrowserRouter, useLocation } from "react-router-dom";
import ThemeButton from "./components/ThemeButton.jsx";
import AppRoutes from "./context/routes.jsx";

// The public pages (home, About) carry the toggle in their header; every other page gets it in the corner.
function CornerThemeButton() {
  const { pathname } = useLocation();
  return pathname === "/" || pathname === "/about" ? null : <ThemeButton floating />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
      <CornerThemeButton />
    </BrowserRouter>
  );
}
