import { AlertOctagon, RotateCcw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "./button";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "An unexpected error occurred.",
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Never ship stack traces or file names to third-party trackers.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
          <div role="alert" className="w-full max-w-md rounded-2xl border border-danger/30 bg-surface p-6 shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
              <AlertOctagon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-lg font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm text-foreground-muted">{this.state.message}</p>
            <p className="mt-2 text-xs text-foreground-muted">
              No images were uploaded. Reloading resets the workspace cleanly.
            </p>
            <Button
              type="button"
              variant="accent"
              className="mt-5 w-full"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.reload();
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reload workspace
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
