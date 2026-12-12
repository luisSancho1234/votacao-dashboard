"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlacarResponse } from "@/lib/google-sheets";

const TEMAS_PERGUNTA = [
  { badge: "bg-indigo-500/15 text-indigo-300 border-indigo-400/30", glow: "#6366f1" },
  { badge: "bg-cyan-500/15 text-cyan-300 border-cyan-400/30", glow: "#22d3ee" },
  { badge: "bg-pink-500/15 text-pink-300 border-pink-400/30", glow: "#f472b6" },
  { badge: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30", glow: "#34d399" },
];

const CORES_PODIO = [
  { from: "#f59e0b", to: "#fbbf24" }, // 1º Ouro
  { from: "#0ea5e9", to: "#38bdf8" }, // 2º Prata/Ciano
  { from: "#f97316", to: "#fb923c" }, // 3º Bronze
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

  const perguntas = dados?.perguntas ?? [];

  return (
    <div className="min-h-screen w-full flex flex-col px-6 py-6 lg:px-14 lg:py-8">
      {/* Cabeçalho */}
      <header className="flex items-center justify-between mb-6 lg:mb-8 fade-in">
        <div className="flex items-center gap-4">
          <div className="h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_12px_4px_rgba(52,211,153,0.6)] animate-pulseGlow" />
          <div>
            <h1 className="text-3xl lg:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
              Votação ao Vivo
            </h1>
            <p className="text-xs lg:text-sm uppercase tracking-widest text-white/40 mt-1">
              Top 3 mais votados por pergunta
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs lg:text-sm uppercase tracking-widest text-white/40">
            {relogio
              ? relogio.toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                })
              : " "}
          </div>
          <div className="text-2xl lg:text-4xl font-mono font-bold text-white/90 tabular-nums">
            {relogio ? relogio.toLocaleTimeString("pt-BR") : "--:--:--"}
          </div>
        </div>
      </header>

      {/* Status / totais */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 lg:mb-8 fade-in">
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

        <div className="flex items-center gap-4">
          <div className="rounded-2xl bg-panel/80 border border-white/5 px-5 py-2.5 flex items-center gap-3">
            <span className="text-white/50 text-xs lg:text-sm uppercase tracking-wide">
              Respostas
            </span>
            <span className="text-2xl lg:text-4xl font-extrabold text-accent2 tabular-nums">
              {dados ? dados.totalRespostas.toLocaleString("pt-BR") : "—"}
            </span>
          </div>
          <div className="rounded-2xl bg-panel/80 border border-white/5 px-5 py-2.5 flex items-center gap-3">
            <span className="text-white/50 text-xs lg:text-sm uppercase tracking-wide">
              Total de votos
            </span>
            <span className="text-2xl lg:text-4xl font-extrabold text-white/90 tabular-nums">
              {dados ? dados.totalVotos.toLocaleString("pt-BR") : "—"}
            </span>
          </div>
        </div>
      </div>

      {erro && (
        <div className="mb-6 rounded-xl border border-red-400/30 bg-red-400/10 px-5 py-3 text-red-200 text-sm fade-in">
          Não foi possível atualizar os dados agora ({erro}). Mostrando o último
          resultado conhecido.
        </div>
      )}

      {/* Grade de rankings por pergunta */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-7">
        {carregandoInicial &&
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl bg-panel/60 border border-white/5 p-6 flex flex-col gap-4"
            >
              <div className="h-7 w-2/3 rounded-lg shimmer-bg" />
              <div className="h-16 rounded-xl shimmer-bg" />
              <div className="h-16 rounded-xl shimmer-bg" />
              <div className="h-16 rounded-xl shimmer-bg" />
            </div>
          ))}

        {!carregandoInicial && perguntas.length === 0 && (
          <div className="col-span-full flex-1 flex items-center justify-center text-white/40 text-xl py-16">
            Nenhuma pergunta encontrada na planilha.
          </div>
        )}

        {perguntas.map((pergunta, pIdx) => {
          const tema = TEMAS_PERGUNTA[pIdx % TEMAS_PERGUNTA.length];
          const maiorVotos =
            pergunta.top3.length > 0 ? pergunta.top3[0].votos : 0;

          return (
            <section
              key={`${pergunta.coluna}-${pIdx}`}
              className="relative rounded-2xl bg-panel/80 border border-white/10 p-6 lg:p-7 flex flex-col gap-5 overflow-hidden fade-in"
              style={{ animationDelay: `${pIdx * 80}ms` }}
            >
              {/* Detalhe sutil no topo do card */}
              <div
                className="absolute inset-x-0 top-0 h-1 opacity-80"
                style={{
                  background: `linear-gradient(90deg, ${tema.glow}, transparent)`,
                }}
              />

              {/* Cabeçalho da pergunta */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold uppercase tracking-wider ${tema.badge}`}
                  >
                    Pergunta {pIdx + 1} · Top 3
                  </span>
                  <span className="text-xs lg:text-sm font-medium text-white/45 tabular-nums">
                    {pergunta.totalVotos.toLocaleString("pt-BR")}{" "}
                    {pergunta.totalVotos === 1 ? "voto" : "votos"}
                  </span>
                </div>
                <h2
                  className="text-xl lg:text-2xl font-bold text-white leading-snug line-clamp-2"
                  title={pergunta.titulo}
                >
                  {pergunta.titulo}
                </h2>
              </div>

              {/* Lista dos 3 mais votados */}
              <div className="flex-1 flex flex-col justify-center gap-3">
                {pergunta.top3.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-white/35 text-sm lg:text-base">
                    Nenhum voto registrado ainda para esta pergunta.
                  </div>
                ) : (
                  pergunta.top3.map((opcao, idx) => {
                    const cor = CORES_PODIO[idx % CORES_PODIO.length];
                    const largura =
                      maiorVotos > 0
                        ? Math.max(6, (opcao.votos / maiorVotos) * 100)
                        : 0;

                    return (
                      <div
                        key={opcao.nome}
                        className={`relative rounded-xl bg-white/[0.03] border overflow-hidden ${
                          idx === 0 ? "border-amber-400/25" : "border-white/5"
                        }`}
                      >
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

                        <div className="relative z-10 flex items-center justify-between gap-4 px-4 py-3.5 lg:px-5 lg:py-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-2xl lg:text-3xl flex-shrink-0">
                              {MEDALHAS[idx] ?? `${idx + 1}º`}
                            </span>
                            <span
                              className="text-base lg:text-xl font-bold truncate"
                              title={opcao.nome}
                            >
                              {opcao.nome}
                            </span>
                          </div>

                          <div className="flex items-baseline gap-3 flex-shrink-0">
                            <span className="text-sm lg:text-base font-semibold text-white/60 tabular-nums">
                              {opcao.votos.toLocaleString("pt-BR")}{" "}
                              <span className="text-xs lg:text-sm font-normal text-white/45">
                                {opcao.votos === 1 ? "voto" : "votos"}
                              </span>
                            </span>
                            <span
                              className="text-xl lg:text-2xl font-extrabold tabular-nums min-w-[4.2rem] text-right"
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
                  })
                )}
              </div>
            </section>
          );
        })}
      </main>

      <footer className="mt-8 text-center text-white/25 text-xs lg:text-sm fade-in">
        Dados sincronizados automaticamente com o Google Sheets a cada{" "}
        {Math.round(REFRESH_MS / 1000)}s
      </footer>
    </div>
  );
}
