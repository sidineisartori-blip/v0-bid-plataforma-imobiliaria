"use client";

import { useEffect, useRef, useState } from "react";
import { registrarMetrica } from "./metrica";
import { CalendarCheck, CheckCircle2, MessageCircle } from "lucide-react";

interface Props {
  corretorId: string;
  imovelId: string;
  tipoImovel: string;
  cidade: string;
  bairro: string | null;
  negocio: "comprar" | "alugar";
  preco: string;
  sufixoPreco?: string;
  linhas: { rotulo: string; valor: string }[];
  whatsapp: string | null;
}

const PERIODOS = ["Manhã", "Tarde", "Fim de semana", "Qualquer horário"];

export function CaixaInteresse(p: Props) {
  useEffect(() => registrarMetrica(p.imovelId, "visualizacao"), [p.imovelId]);
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const agendarPeloRodape = () => {
    setAberto(true);
    setTimeout(
      () =>
        caixa.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
      50,
    );
  };
  const [nome, setNome] = useState("");
  const [whats, setWhats] = useState("");
  const [periodo, setPeriodo] = useState(PERIODOS[3]);
  const [optin, setOptin] = useState(true);
  const [estado, setEstado] = useState<"livre" | "enviando" | "ok" | "erro">(
    "livre",
  );
  const [erro, setErro] = useState("");

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const digitos = whats.replace(/\D/g, "");
    if (nome.trim().length < 3) return setErro("Digite seu nome.");
    if (digitos.length < 10 || digitos.length > 11)
      return setErro("Digite o WhatsApp com DDD.");
    setErro("");
    setEstado("enviando");
    try {
      const res = await fetch("/api/public/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "busca",
          corretorId: p.corretorId,
          dados: {
            nome: nome.trim(),
            whatsapp: digitos,
            whatsapp_optin: optin,
            imovel_interesse_id: p.imovelId,
            tipo_negocio: p.negocio === "comprar" ? "Comprar" : "Alugar",
            tipo_imovel: p.tipoImovel,
            cidade: p.cidade,
            bairro_desejado: p.bairro || undefined,
            observacoes: `Quer agendar visita — melhor período: ${periodo}`,
          },
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Não foi possível enviar agora.");
      }
      setEstado("ok");
      registrarMetrica(p.imovelId, "contato");
    } catch (err) {
      setErro(
        err instanceof Error ? err.message : "Não foi possível enviar agora.",
      );
      setEstado("erro");
    }
  };

  return (
    <>
      {/* Celular: barra fixa com preço e ações (esconde o botão flutuante do WhatsApp) */}
      <style>
        {
          "@media (max-width: 1023px) { .whats-flutuante { display: none !important } }"
        }
      </style>
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[var(--im-borda)] px-4 py-3 flex items-center gap-3 shadow-[0_-6px_20px_rgba(10,20,32,0.08)]">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-[var(--im-muted)]">
            {p.negocio === "comprar" ? "Valor do imóvel" : "Aluguel"}
          </p>
          <p className="text-lg font-bold text-[var(--im-ink)] truncate">
            {p.preco}
            {p.sufixoPreco && (
              <span className="text-sm font-medium text-[var(--im-muted)]">
                {p.sufixoPreco}
              </span>
            )}
          </p>
        </div>
        {p.whatsapp && (
          <a
            href={p.whatsapp}
            onClick={() => registrarMetrica(p.imovelId, "contato")}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Conversar no WhatsApp"
            className="shrink-0 w-11 h-11 grid place-items-center rounded-full bg-[#25D366] text-white"
          >
            <MessageCircle className="w-5 h-5" aria-hidden />
          </a>
        )}
        {estado !== "ok" && (
          <button
            type="button"
            onClick={agendarPeloRodape}
            className="shrink-0 h-11 px-5 rounded-full bg-[var(--im-pri)] text-white text-sm font-semibold"
          >
            Agendar visita
          </button>
        )}
      </div>
      <div
        ref={caixa}
        className="rounded-3xl border border-[var(--im-borda)] bg-white p-6 shadow-[0_8px_30px_rgba(10,20,32,0.06)]"
      >
        <p className="text-sm text-[var(--im-muted)]">
          {p.negocio === "comprar" ? "Valor do imóvel" : "Aluguel"}
        </p>
        <p className="mt-0.5 text-3xl font-bold text-[var(--im-ink)] tracking-tight">
          {p.preco}
          {p.sufixoPreco && (
            <span className="text-base font-medium text-[var(--im-muted)]">
              {p.sufixoPreco}
            </span>
          )}
        </p>
        {p.linhas.length > 0 && (
          <dl className="mt-4 space-y-2 text-sm">
            {p.linhas.map((l) => (
              <div key={l.rotulo} className="flex justify-between">
                <dt className="text-[var(--im-muted)]">{l.rotulo}</dt>
                <dd className="font-medium text-[var(--im-ink)]">{l.valor}</dd>
              </div>
            ))}
          </dl>
        )}

        {estado === "ok" ? (
          <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-emerald-800 text-sm flex gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden />
            <span>
              Pedido recebido! Vamos falar com você pelo WhatsApp para combinar
              a visita.
            </span>
          </div>
        ) : aberto ? (
          <form onSubmit={enviar} className="mt-6 space-y-3">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Seu nome"
              autoComplete="name"
              className="w-full h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px] outline-none focus:border-[var(--im-pri)]"
            />
            <input
              value={whats}
              onChange={(e) => setWhats(e.target.value)}
              placeholder="WhatsApp com DDD"
              inputMode="tel"
              autoComplete="tel"
              className="w-full h-11 px-4 rounded-xl border border-[var(--im-borda)] text-[15px] outline-none focus:border-[var(--im-pri)]"
            />
            <div>
              <p className="text-xs font-semibold text-[var(--im-ink)] mb-2">
                Melhor período para a visita
              </p>
              <div className="grid grid-cols-2 gap-2">
                {PERIODOS.map((x) => (
                  <button
                    key={x}
                    type="button"
                    onClick={() => setPeriodo(x)}
                    className={`h-9 rounded-full text-sm font-medium border ${
                      periodo === x
                        ? "border-[var(--im-pri)] bg-[var(--im-pri-claro)] text-[var(--im-pri)]"
                        : "border-[var(--im-borda)] text-[var(--im-txt)]"
                    }`}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex gap-2 items-start text-xs text-[var(--im-muted)] leading-snug">
              <input
                type="checkbox"
                checked={optin}
                onChange={(e) => setOptin(e.target.checked)}
                className="mt-0.5"
              />
              Aceito receber avisos de imóveis parecidos pelo WhatsApp.
            </label>
            {erro && <p className="text-sm text-red-600">{erro}</p>}
            <button
              type="submit"
              disabled={estado === "enviando"}
              className="w-full h-12 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] disabled:opacity-60 text-white font-semibold"
            >
              {estado === "enviando"
                ? "Enviando…"
                : "Confirmar pedido de visita"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="mt-6 w-full h-12 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white font-semibold inline-flex items-center justify-center gap-2"
          >
            <CalendarCheck className="w-4 h-4" aria-hidden /> Agendar visita
          </button>
        )}

        {p.whatsapp && (
          <a
            href={p.whatsapp}
            onClick={() => registrarMetrica(p.imovelId, "contato")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 w-full h-12 rounded-full bg-[var(--im-bg-2)] hover:bg-[var(--im-borda)] text-[var(--im-ink)] font-semibold inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" aria-hidden /> Conversar no
            WhatsApp
          </a>
        )}
      </div>
    </>
  );
}
