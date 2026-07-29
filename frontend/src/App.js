import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import "@/App.css";
import { ThemeProvider } from "@/lib/theme";
import Navbar from "@/components/Navbar";
import Detector from "@/pages/Detector";
import BatchUpload from "@/pages/BatchUpload";
import Dashboard from "@/pages/Dashboard";
import History from "@/pages/History";
import ModelInsights from "@/pages/ModelInsights";

function App() {
  return (
    <ThemeProvider>
      <div className="App bg-background text-foreground min-h-screen">
        <BrowserRouter>
          <Navbar />
          <main data-testid="main-content">
            <Routes>
              <Route path="/" element={<Detector />} />
              <Route path="/batch" element={<BatchUpload />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/history" element={<History />} />
              <Route path="/insights" element={<ModelInsights />} />
            </Routes>
          </main>
          <footer className="border-t border-border mt-16">
            <div className="max-w-7xl mx-auto px-6 py-8 flex items-center justify-between text-xs font-mono text-muted-foreground">
              <span>MailGuard · scikit-learn · TF-IDF + Naive Bayes · LIME</span>
              <span>Portfolio project — built for demos and interviews</span>
            </div>
          </footer>
        </BrowserRouter>
        <Toaster position="top-right" theme="system" toastOptions={{ style: { fontFamily: "IBM Plex Mono, monospace", fontSize: "13px" } }} />
      </div>
    </ThemeProvider>
  );
}

export default App;
