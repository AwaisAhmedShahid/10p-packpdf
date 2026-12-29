import { AuthGate } from "./auth/AuthGate";
import { AuthProvider } from "./auth/AuthProvider";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { PackScreen } from "./packing/PackScreen";
import { ThemeProvider } from "./theme/ThemeProvider";

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AuthGate>
            <PackScreen />
          </AuthGate>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
