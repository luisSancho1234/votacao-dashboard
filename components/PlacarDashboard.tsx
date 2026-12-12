"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlacarResponse } from "@/lib/google-sheets";

const CORES = [
  { from: "#6366f1", to: "#818cf8" }, // indigo
  { from: "#22d3ee", to: "#67e8f9" }, // cyan
  { from: "#f472b6", to: "#f9a8d4" }, // pink
  { from: "#fbbf24", to: "#fcd34d" }, // amber
  { from: "#34d399", to: "#6ee7b7" }, // emerald
  { from: "#fb7185", to: "#fda4af" }, // rose
  { from: "#a78bfa", to: "#c4b5fd" }, // violet
  { from: "#38bdf8", to: "#7dd3fc" }, // sky
  { from: "#f97316", to: "#fb923c" }, // orange
  { from: "#2dd4bf", to: "#5eead4" }, // teal
];

const MEDALHAS = ["🥇", "🥈", "🥉"];

const REFRESH_MS = Number(process.env.NEXT_PUBLIC_REFRESH_INTERVAL_MS) || 5000;

function formatarHora(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "--:--:--";
  }
}

function useRelogio() {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => {
    setAgora(new Date());
    const id = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return agora;
}

export default function PlacarDashboard() {
  const [dados, setDados] = useState<PlacarResponse | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregandoInicial, setCarregandoInicial] = useState(true);
  const [online, setOnline] = useState(true);
  const relogio = useRelogio();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const buscar = useCallback(async () => {
    try {
      const res = await fetch("/api/placar", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.detalhe || json?.erro || "Falha ao buscar o placar");
      }
      setDados(json as PlacarResponse);
      setErro(null);
      setOnline(true);
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : "Erro desconhecido");
      setOnline(false);
    } finally {
      setCarregandoInicial(false);
    }
  }, []);

  useEffect(() => {
    buscar();
    timerRef.current = setInterval(buscar, REFRESH_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [buscar]);

  const opcoes = dados?.opcoes ?? [];
  const maiorVotos = opcoes.length > 0 ? opcoes[0].votos : 0;

  return (
    <div className="min-h-screen w-full flex flex-col px-10 py-8 lg:px-16 lg:py-10">
      {/* Cabeçalho */}
      <header className="flex items-center justify-between mb-10 fade-in">
        <div className="flex items-center gap-4">
          <div className="h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_12px_4px_rgba(52,211,153,0.6)] animate-pulseGlow" />
          <h1 className="text-3xl lg:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
            Votação ao Vivo
          </h1>
        </div>
        <div className="text-right">
          <div className="text-xs lg:text-sm uppercase tracking-widest text-white/40">
            {relogio
              ? relogio.toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                })
              : " "}
          </div>
          <div className="text-2xl lg:text-4xl font-mono font-bold text-white/90 tabular-nums">
            {relogio ? relogio.toLocaleTimeString("pt-BR") : "--:--:--"}
          </div>
        </div>
      </header>

      {/* Status / total de votos */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-10 fade-in">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium border ${
              online
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                : "border-red-400/30 bg-red-400/10 text-red-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                online ? "bg-emerald-400 animate-pulse" : "bg-red-400"
              }`}
            />
            {online ? "Conectado à planilha" : "Reconectando..."}
          </span>
          {dados && (
            <span className="text-sm text-white/40">
              Atualizado às {formatarHora(dados.atualizadoEm)}
            </span>
          )}
        </div>

        <div className="rounded-2xl bg-panel/80 border border-white/5 px-6 py-3 flex items-center gap-3">
          <span className="text-white/50 text-sm lg:text-base uppercase tracking-wide">
            Total de votos
          </span>
          <span className="text-3xl lg:text-5xl font-extrabold text-accent2 tabular-nums">
            {dados ? dados.totalVotos.toLocaleString("pt-BR") : "—"}
          </span>
        </div>
      </div>

      {erro && (
        <div className="mb-8 rounded-xl border border-red-400/30 bg-red-400/10 px-5 py-3 text-red-200 text-sm fade-in">
          Não foi possível atualizar os dados agora ({erro}). Mostrando o último
          resultado conhecido.
        </div>
      )}

      {/* Lista de opções */}
      <main className="flex-1 flex flex-col gap-5 lg:gap-6">
        {carregandoInicial &&
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-20 lg:h-24 rounded-2xl shimmer-bg border border-white/5"
            />
          ))}

        {!carregandoInicial && opcoes.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-white/40 text-xl">
            Nenhum voto registrado ainda. Aguardando respostas...
          </div>
        )}

        {opcoes.map((opcao, idx) => {
          const cor = CORES[idx % CORES.length];
          const largura =
            maiorVotos > 0 ? Math.max(4, (opcao.votos / maiorVotos) * 100) : 0;

          return (
            <div
              key={opcao.nome}
              className="relative rounded-2xl bg-panel/70 border border-white/5 overflow-hidden fade-in"
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              {/* barra de fundo animada */}
              <div
                className="bar-fill absolute inset-y-0 left-0 opacity-20"
                style={{
                  width: `${largura}%`,
                  background: `linear-gradient(90deg, ${cor.from}, ${cor.to})`,
                }}
              />
              <div
                className="bar-fill absolute inset-y-0 left-0 h-full"
                style={{
                  width: `${largura}%`,
                  background: `linear-gradient(90deg, ${cor.from}22, ${cor.to}55)`,
                  borderRight: `3px solid ${cor.to}`,
                }}
              />

              <div className="relative z-10 flex items-center justify-between gap-6 px-6 py-5 lg:px-8 lg:py-6">
                <div className="flex items-center gap-4 lg:gap-6 min-w-0">
                  <div className="w-12 lg:w-14 flex-shrink-0 text-center">
                    {idx < 3 ? (
                      <span className="text-3xl lg:text-4xl">
                        {MEDALHAS[idx]}
                      </span>
                    ) : (
                      <span className="text-xl lg:text-2xl font-bold text-white/30">
                        {idx + 1}º
                      </span>
                    )}
                  </div>
                  <span className="text-xl lg:text-3xl font-bold truncate">
                    {opcao.nome}
                  </span>
                </div>

                <div className="flex items-baseline gap-4 lg:gap-6 flex-shrink-0">
                  <span className="text-lg lg:text-2xl font-semibold text-white/50 tabular-nums">
                    {opcao.votos.toLocaleString("pt-BR")}{" "}
                    <span className="text-sm lg:text-base font-normal">
                      {opcao.votos === 1 ? "voto" : "votos"}
                    </span>
                  </span>
                  <span
                    className="text-3xl lg:text-5xl font-extrabold tabular-nums"
                    style={{ color: cor.to }}
                  >
                    {opcao.percentual.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                    %
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </main>

      <footer className="mt-10 text-center text-white/20 text-xs lg:text-sm fade-in">
        Dados sincronizados automaticamente com o Google Sheets a cada{" "}
        {Math.round(REFRESH_MS / 1000)}s
      </footer>
    </div>
  );
}
