import React, { useState, useEffect } from 'react';
import { Smartphone, Download, X, Share2, PlusSquare, Sparkles } from 'lucide-react';
import { usePwaInstall } from '../utils/pwa';

export const PwaInstallBanner: React.FC = () => {
  const { canInstall, isInstalled, isIos, install } = usePwaInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    // Verifica se o usuário dispensou o banner nas últimas 24 horas
    const dismissedTime = localStorage.getItem('superlocucao_pwa_dismissed');
    if (dismissedTime) {
      const diffHours = (Date.now() - Number(dismissedTime)) / (1000 * 60 * 60);
      if (diffHours < 24) {
        setDismissed(true);
      }
    }
  }, []);

  if (isInstalled || dismissed) {
    return null;
  }

  // Se não estiver em Android/Chrome (sem canInstall) e não for iOS, oculta
  if (!canInstall && !isIos) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem('superlocucao_pwa_dismissed', Date.now().toString());
  };

  const handleInstallClick = async () => {
    if (isIos) {
      setShowIosGuide(true);
      return;
    }

    const outcome = await install();
    if (outcome === 'accepted') {
      setDismissed(true);
    }
  };

  return (
    <>
      <div className="fixed bottom-4 left-3 right-auto max-w-[calc(100vw-24px)] sm:left-6 sm:bottom-6 sm:max-w-md z-40 animate-in fade-in slide-in-from-bottom-4 duration-300">
        <div className="bg-gradient-to-r from-[#181a24] via-[#1c1f2e] to-[#181a24] border border-orange-500/30 rounded-2xl p-4 shadow-2xl shadow-black/60 backdrop-blur-md flex items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-orange-600 to-amber-500 flex items-center justify-center p-0.5 shrink-0 shadow-lg shadow-orange-600/30">
              <img
                src="/pwa-192x192.png?v=3"
                alt="SuperLocução App"
                className="w-full h-full object-cover rounded-[10px]"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight text-white truncate">
                  Instalar SuperLocução
                </span>
                <span className="bg-orange-500/20 text-orange-400 border border-orange-500/40 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full uppercase">
                  App Web
                </span>
              </div>
              <p className="text-xs text-zinc-300 truncate mt-0.5">
                Instale no celular para acesso rápido e em tela cheia!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleInstallClick}
              className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-md shadow-orange-500/20 flex items-center gap-1.5 transition active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Instalar</span>
            </button>
            <button
              onClick={handleDismiss}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              title="Fechar aviso"
              aria-label="Fechar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Instruções para iPhone / iPad (iOS) */}
      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#181a26] border border-orange-500/30 rounded-2xl p-6 max-w-sm w-full text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-orange-400" />
                <h3 className="font-bold text-base text-zinc-100">Instalar no iPhone / iPad</h3>
              </div>
              <button
                onClick={() => setShowIosGuide(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              No Safari da Apple, adicione o SuperLocução à tela de início em 2 toques rápidos:
            </p>

            <div className="space-y-3 bg-[#11131a] p-3.5 rounded-xl border border-zinc-800 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-400 font-bold flex items-center justify-center shrink-0">
                  1
                </div>
                <div className="space-y-0.5">
                  <p className="font-semibold text-zinc-200 flex items-center gap-1">
                    Toque no botão <Share2 className="w-3.5 h-3.5 text-blue-400 inline" /> Compartilhar
                  </p>
                  <p className="text-zinc-400">Localizado na barra inferior do Safari.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-400 font-bold flex items-center justify-center shrink-0">
                  2
                </div>
                <div className="space-y-0.5">
                  <p className="font-semibold text-zinc-200 flex items-center gap-1">
                    Selecione <PlusSquare className="w-3.5 h-3.5 text-orange-400 inline" /> "Adicionar à Tela de Início"
                  </p>
                  <p className="text-zinc-400">O ícone do SuperLocução será adicionado como um app.</p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowIosGuide(false)}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm py-2.5 rounded-xl transition cursor-pointer"
            >
              Entendi!
            </button>
          </div>
        </div>
      )}
    </>
  );
};
