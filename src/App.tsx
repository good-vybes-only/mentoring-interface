import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import MainApp from "./pages/MainApp";
import TransferKnowledge from "./pages/TransferKnowledge";

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <MainApp />
            </ProtectedRoute>
          }
        />
        {/* fallback so you never get a white page */}
        <Route path="*" element={<Navigate to="/login" replace />} />
        <Route path="/transfer" element={<ProtectedRoute><TransferKnowledge /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}
