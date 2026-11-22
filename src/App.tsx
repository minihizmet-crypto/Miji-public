import Joy from "./pages/Joy";
import AboutAhmet from "./pages/AboutAhmet";
import MiniApp from "./mini-ui/MiniApp";
import { Component, ReactNode, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import MobileCanvas from "./pages/MobileCanvas";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { supabase } from "@/integrations/supabase/client";
import Index from "./pages/Index.tsx";
import Landing from "./pages/Landing.tsx";
import Auth from "./pages/Auth.tsx";
import Admin from "./pages/Admin.tsx";
import PublishedSite from "./pages/PublishedSite.tsx";
import ApiDocs from "./pages/ApiDocs.tsx";
import CodeApi from "./pages/CodeApi.tsx";
import AgentPage from "./pages/AgentPage.tsx";
import ClaudeInputDemo from "./pages/ClaudeInputDemo.tsx";
import ParticleTextPage from "./pages/ParticleTextPage.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error("Mini AI Application Error Caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#faf7f5] dark:bg-[#0c0a09] text-stone-900 dark:text-stone-100 flex flex-col items-center justify-center p-6 text-center font-sans">
          <div className="max-w-md w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center mx-auto text-xl">
              ⚠️
            </div>
            <h2 className="text-lg font-bold">Arayüz Yenileniyor</h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Eski tarayıcı önbelleği veya oturum çakışması tespit edildi. Temiz bir oturum ile anında başlatabilirsiniz.
            </p>
            {this.state.error?.message && (
              <div className="text-[11px] p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 font-mono text-left overflow-auto max-h-24 select-all">
                {this.state.error.message}
              </div>
            )}
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => {
                  try {
                    sessionStorage.clear();
                    localStorage.removeItem("mini_ai_guest_mode");
                    localStorage.removeItem("mini_ai_google_user");
                  } catch {}
                  window.location.href = "/";
                }}
                className="w-full py-3 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold rounded-2xl text-xs hover:opacity-90 transition shadow-md cursor-pointer"
              >
                Önbelleği Temizle ve Başlat 🚀
              </button>
              <button
                onClick={() => window.location.reload()}
                className="w-full py-2.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-200 text-xs font-medium transition cursor-pointer"
              >
                Yeniden Dene
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Giriş noktası: yeni arayüze yönlendirir; Google giriş dönüşü (#id_token) varsa önce eski sayfa işlesin. */
const Entry = () => {
  const loc = useLocation();
  if (/access_token|id_token/.test(loc.hash)) return <Index />;
  return <Navigate to={{ pathname: "/yeni", search: loc.search, hash: loc.hash }} replace />;
};

const App = () => {
  useEffect(() => {
    try {
      if (Capacitor.isNativePlatform()) {
        CapApp.addListener("appUrlOpen", async (event) => {
          const url = event.url;
          if (url.includes("#access_token=")) {
            const hash = url.split("#")[1];
            const params = new URLSearchParams(hash);
            const access_token = params.get("access_token");
            const refresh_token = params.get("refresh_token");
            
            if (access_token && refresh_token) {
              await supabase.auth.setSession({
                access_token,
                refresh_token,
              });
              window.location.hash = "";
            }
          }
        }).catch(() => {});
      }
    } catch {}
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Entry />} />
              <Route path="/eski" element={<Index />} />
              <Route path="/joy" element={<Joy />} />
              <Route path="/joy-5-1" element={<Joy />} />
              <Route path="/hakkinda" element={<AboutAhmet />} />
              <Route path="/about" element={<AboutAhmet />} />
              <Route path="/yakinda" element={<Landing />} />
              <Route path="/app" element={<Entry />} />
              <Route path="/yeni/*" element={<MiniApp />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/site/:id" element={<PublishedSite />} />
              <Route path="/api-docs" element={<CodeApi />} />
              <Route path="/codeapi" element={<CodeApi />} />
              <Route path="/agent" element={<AgentPage />} />
              <Route path="/claude-demo" element={<ClaudeInputDemo />} />
              <Route path="/parçalımetin" element={<ParticleTextPage />} />
              <Route path="/parcalimetin" element={<ParticleTextPage />} />
              <Route path="/particle-text" element={<ParticleTextPage />} />
              <Route path="/canvas" element={<MobileCanvas />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
