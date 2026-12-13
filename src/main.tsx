import { createRoot } from "react-dom/client";
import App from "./App";
import TauriApp from "./TauriApp";
import { isTauri } from "./services/backend";
import "./styles/index.css";

createRoot(document.getElementById("root")!).render(isTauri ? <TauriApp /> : <App />);
