"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { buscarTudo, dataCurta, doVendedor, hojeISO, numero, pct, plural, reais } from "@/lib/telas";
import Esqueleto from "./Esqueleto";
import v from "./vendedor.module.css";
import styles from "./meta.module.css";

type Dia = { data: string; meta: number; realizado: number; pedidos: number; atualizado_em: string };
type Pedido = { numped: number; codcli: number | null; data: string; valor: number };
type Periodo = "mes" | "semana" | "dia";

// Cores dos gráficos (validadas: dá para separar também com daltonismo)
const COR_REALIZADO = "#1f4fd1";
const COR_BATEU = "#16a34a";
const COR_PROJECAO = "#d97706";
const COR_SEM_META = "#cbd5e1";
const COR_META = "#64748b";

const nomeDia = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  const n = new Date(a, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long" }).split("-")[0];
  return n;
};

// Segunda-feira da semana de uma data "AAAA-MM-DD"
function segundaDaSemana(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7; // 0 = segunda
  dt.setUTCDate(dt.getUTCDate() - dow);
  return dt.toISOString().slice(0, 10);
}
function somaDias(iso: string, n: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

// codusur: o supervisor vendo a tela de um vendedor da equipe (sem ele: a do próprio login)
export default function TelaMeta({ codusur }: { codusur?: number } = {}) {
  const [dias, setDias] = useState<Dia[] | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [carteira, setCarteira] = useState(0);
  const [erro, setErro] = useState(false);
  const [periodo, setPeriodo] = useState<Periodo>("mes");

  useEffect(() => {
    const contar = supabase.from("fca_clientes").select("codcli", { count: "exact", head: true });
    Promise.all([
      buscarTudo<Dia>("fca_vendas_dia", "data, meta, realizado, pedidos, atualizado_em", "data", doVendedor(codusur)),
      buscarTudo<Pedido>("fca_pedidos", "numped, codcli, data, valor", "data", doVendedor(codusur)),
      codusur === undefined ? contar : contar.eq("codusur", codusur),
    ])
      .then(([d, p, c]) => {
        setDias(d.map((x) => ({ ...x, meta: Number(x.meta), realizado: Number(x.realizado) })));
        setPedidos(p.map((x) => ({ ...x, valor: Number(x.valor) })));
        setCarteira(c.count ?? 0);
      })
      .catch(() => {
        setErro(true);
        setDias([]);
      });
  }, [codusur]);

  if (dias === null) {
    return (
      <section className={v.tela}>
        <Esqueleto linhas={1} altura={50} />
        <Esqueleto linhas={1} altura={200} />
        <Esqueleto linhas={2} altura={120} />
      </section>
    );
  }
  if (erro) return <p className={v.erro}>Não foi possível carregar a meta agora. Tente de novo em instantes.</p>;

  // ---------------- contas do mês
  const hoje = hojeISO();
  const mesAtual = hoje.slice(0, 7);
  const doMes = dias.filter((d) => d.data.startsWith(mesAtual));
  const [ano, mes] = mesAtual.split("-").map(Number);
  const ultimoDiaMes = new Date(ano, mes, 0).getDate();
  const porData = new Map(doMes.map((d) => [d.data, d]));
  const calendario = Array.from({ length: ultimoDiaMes }, (_, i) => {
    const data = `${mesAtual}-${String(i + 1).padStart(2, "0")}`;
    return porData.get(data) ?? { data, meta: 0, realizado: 0, pedidos: 0, atualizado_em: "" };
  });

  const metaMes = doMes.reduce((s, d) => s + d.meta, 0);
  const realizadoMes = doMes.reduce((s, d) => s + d.realizado, 0);
  const uteis = doMes.filter((d) => d.meta > 0);
  const passados = uteis.filter((d) => d.data < hoje);
  const restantes = uteis.filter((d) => d.data >= hoje);
  const realizadoAteOntem = doMes.filter((d) => d.data < hoje).reduce((s, d) => s + d.realizado, 0);
  const ritmo = uteis.length ? passados.length / uteis.length : 0;
  const projecao = passados.length ? (realizadoAteOntem / passados.length) * uteis.length : realizadoMes;
  const ultimo = passados.at(-1) ?? null;
  const proximo = restantes[0] ?? null;
  const faltaMes = Math.max(0, metaMes - realizadoMes);
  const precisaPorDia = restantes.length ? faltaMes / restantes.length : 0;
  const metaDiaMedia = uteis.length ? metaMes / uteis.length : 0;
  const atualizado = doMes.reduce((m, d) => (d.atualizado_em > m ? d.atualizado_em : m), "");

  // ---------------- período escolhido (Mês / Semana / Dia)
  const segunda = segundaDaSemana(hoje);
  const domingo = somaDias(segunda, 6);
  const noPeriodo =
    periodo === "mes" ? doMes : periodo === "semana" ? doMes.filter((d) => d.data >= segunda && d.data <= domingo) : doMes.filter((d) => d.data === hoje);
  const metaP = noPeriodo.reduce((s, d) => s + d.meta, 0);
  const realP = noPeriodo.reduce((s, d) => s + d.realizado, 0);
  const pctP = metaP > 0 ? (realP / metaP) * 100 : 0;
  const tituloP =
    periodo === "mes"
      ? `Meta de ${new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", { month: "long" })}`
      : periodo === "semana"
        ? `Semana de ${dataCurta(segunda)} a ${dataCurta(domingo)}`
        : `Hoje, ${dataCurta(hoje)}`;

  // ---------------- indicadores (mês atual x mês anterior até o mesmo dia)
  const diaHoje = Number(hoje.slice(8, 10));
  const mesAnterior = new Date(ano, mes - 2, 1);
  const prefixoAnterior = `${mesAnterior.getFullYear()}-${String(mesAnterior.getMonth() + 1).padStart(2, "0")}`;
  const nomeAnterior = mesAnterior.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  const pedMes = pedidos.filter((p) => p.data.startsWith(mesAtual));
  const pedAnt = pedidos.filter((p) => p.data.startsWith(prefixoAnterior) && Number(p.data.slice(8, 10)) <= diaHoje);
  const positivados = new Set(pedMes.map((p) => p.codcli).filter((c) => c !== null)).size;
  const ticket = pedMes.length ? pedMes.reduce((s, p) => s + p.valor, 0) / pedMes.length : 0;
  const ticketAnt = pedAnt.length ? pedAnt.reduce((s, p) => s + p.valor, 0) / pedAnt.length : 0;
  const difPedidos = pedMes.length - pedAnt.length;
  const difTicket = ticketAnt > 0 ? ((ticket - ticketAnt) / ticketAnt) * 100 : 0;

  if (metaMes === 0 && realizadoMes === 0) {
    return (
      <section className={v.tela}>
        <div className={v.topo}>
          <h1>Acompanhamento de meta</h1>
          <p>Ainda não há meta nem pedidos neste mês.</p>
        </div>
      </section>
    );
  }

  return (
    <section className={v.tela}>
      <div className={v.topo}>
        <h1>Acompanhamento de meta</h1>
        <p>
          {passados.length} de {uteis.length} dias úteis
          {atualizado && <> · atualizado {new Date(atualizado).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " às")}</>}
        </p>
      </div>

      <div className={v.chips} role="group" aria-label="Período">
        {(["mes", "semana", "dia"] as Periodo[]).map((p) => (
          <button key={p} type="button" className={p === periodo ? v.chipAtivo : v.chip} aria-pressed={p === periodo} onClick={() => setPeriodo(p)}>
            {p === "mes" ? "Mês" : p === "semana" ? "Semana" : "Dia"}
          </button>
        ))}
      </div>

      {/* Cartão principal: anel com o % da meta */}
      <div className={styles.hero}>
        <div className={styles.heroTopo}>
          <span>{tituloP}</span>
          <span className={styles.heroSelo}>Pedidos enviados</span>
        </div>
        <div className={styles.heroCorpo}>
          <Anel valor={metaP > 0 ? pctP : 0} />
          <dl className={styles.heroNumeros}>
            <div>
              <dt>Realizado</dt>
              <dd className={styles.heroGrande}>{reais(realP)}</dd>
            </div>
            <div>
              <dt>Meta</dt>
              <dd>{metaP > 0 ? reais(metaP) : "sem meta"}</dd>
            </div>
            <div>
              <dt>{realP >= metaP ? "Acima" : "Falta"}</dt>
              <dd style={{ color: realP >= metaP ? "#7FE3AE" : "#FFB47A" }}>{reais(Math.abs(metaP - realP))}</dd>
            </div>
          </dl>
        </div>
        {periodo === "mes" && metaMes > 0 && (
          <div className={styles.projecao}>
            <div className={styles.projecaoLinha}>
              <span>Projeção no ritmo atual</span>
              <b>
                {reais(projecao)} · {pct((projecao / metaMes) * 100)}
              </b>
            </div>
            <div className={styles.trilho} aria-hidden="true">
              <i style={{ width: `${Math.min(100, (realizadoMes / metaMes) * 100)}%` }} />
              {ritmo > 0 && ritmo < 1 && <b style={{ left: `${ritmo * 100}%` }} />}
            </div>
            <small>Marca branca = onde deveria estar hoje ({pct(ritmo * 100)})</small>
          </div>
        )}
      </div>

      {/* Último dia útil */}
      {ultimo && (
        <div className={v.cartao}>
          <div className={v.cartaoTopo}>
            <h2>
              Último dia útil · {nomeDia(ultimo.data).slice(0, 3)} {dataCurta(ultimo.data)}
            </h2>
            <span className={ultimo.realizado >= ultimo.meta ? v.seloVerde : v.seloLaranja}>
              {pct((ultimo.realizado / ultimo.meta) * 100, 0)} do dia
            </span>
          </div>
          <div className={styles.tres}>
            <div>
              <span>Meta do dia</span>
              <b>{reais(ultimo.meta)}</b>
            </div>
            <div>
              <span>Realizado</span>
              <b>{reais(ultimo.realizado)}</b>
            </div>
            <div>
              <span>{ultimo.realizado >= ultimo.meta ? "Acima" : "Faltou"}</span>
              <b style={{ color: ultimo.realizado >= ultimo.meta ? "var(--verde)" : "var(--perigo)" }}>
                {ultimo.realizado >= ultimo.meta ? "+" : "−"}
                {reais(Math.abs(ultimo.realizado - ultimo.meta))}
              </b>
            </div>
          </div>
          <div className={styles.barraDia} aria-hidden="true">
            <i
              style={{
                width: `${Math.min(100, (ultimo.realizado / ultimo.meta) * 100)}%`,
                background: ultimo.realizado >= ultimo.meta ? COR_BATEU : COR_PROJECAO,
              }}
            />
          </div>
        </div>
      )}

      {/* O que fazer para bater a meta */}
      {metaMes > 0 &&
        (faltaMes <= 0 ? (
          <p className={styles.bateu}>Meta do mês batida! {reais(realizadoMes - metaMes)} acima.</p>
        ) : proximo ? (
          <p className={v.aviso}>
            Falta {plural(restantes.length, "dia útil", "dias úteis")} (próximo: {nomeDia(proximo.data)}, {dataCurta(proximo.data)}). Para bater a meta,
            precisa vender <b>{reais(precisaPorDia)}</b> {restantes.length === 1 ? "nesse dia" : "por dia"}. A meta diária é {reais(metaDiaMedia)}.
          </p>
        ) : (
          <p className={v.aviso}>O mês acabou {reais(faltaMes)} abaixo da meta.</p>
        ))}

      <div className={styles.graficos}>
        <VendaPorDia dias={calendario} hoje={hoje} metaDia={metaDiaMedia} />
        <Acumulado dias={calendario} hoje={hoje} metaMes={metaMes} projecao={projecao} />
      </div>

      <div className={styles.indicadores}>
        <div className={v.numero}>
          <span>Positivação</span>
          <strong>
            {numero(positivados)}/{numero(carteira)}
          </strong>
          <small className={v.seloAzul}>{carteira ? pct((positivados / carteira) * 100, 0) : "–"}</small>
        </div>
        <div className={v.numero}>
          <span>Pedidos</span>
          <strong>{numero(pedMes.length)}</strong>
          <small className={difPedidos >= 0 ? v.seloVerde : v.seloVermelho}>
            {difPedidos >= 0 ? "+" : ""}
            {difPedidos} x {nomeAnterior}
          </small>
        </div>
        <div className={v.numero}>
          <span>Ticket médio</span>
          <strong>{reais(ticket)}</strong>
          <small className={difTicket >= 0 ? v.seloVerde : v.seloVermelho}>
            {difTicket >= 0 ? "+" : ""}
            {difTicket.toFixed(0)}% x {nomeAnterior}
          </small>
        </div>
      </div>
      <p className={v.dica}>
        Meta do dia = meta do mês ÷ {uteis.length} dias úteis. Projeção = realizado até ontem ÷ dias passados × dias úteis.
        Comparação com {nomeAnterior} até o dia {diaHoje}.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------- anel do %
function Anel({ valor }: { valor: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const cheio = Math.min(100, valor) / 100;
  return (
    <svg viewBox="0 0 100 100" className={styles.anel} role="img" aria-label={`${pct(valor)} da meta`}>
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="9" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke={valor >= 100 ? "#5BD69A" : "#7FA2FF"}
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={`${c * cheio} ${c}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="50" textAnchor="middle" fontSize="17" fontWeight="800" fill="#fff">
        {pct(valor)}
      </text>
      <text x="50" y="64" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,.7)">
        da meta
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------- venda por dia (barras)
function VendaPorDia({ dias, hoje, metaDia }: { dias: Dia[]; hoje: string; metaDia: number }) {
  const L = 340, A = 150, esq = 30, base = 128, topo = 12;
  const max = Math.max(metaDia * 1.3, ...dias.map((d) => d.realizado), 1);
  const y = (val: number) => base - (val / max) * (base - topo);
  const passo = (L - esq - 4) / dias.length;
  const larg = Math.max(3, passo - 2);
  const marcas = [0, max / 2, max].map((m) => Math.round(m / 1000) * 1000);

  return (
    <div className={v.cartao}>
      <div className={v.cartaoTopo}>
        <h2>Venda por dia</h2>
        <span className={v.dica}>┄ meta do dia {reais(metaDia)}</span>
      </div>
      <svg viewBox={`0 0 ${L} ${A}`} className={styles.grafico} role="img" aria-label="Venda por dia do mês">
        {marcas.map((m) => (
          <g key={m}>
            <line x1={esq} x2={L} y1={y(m)} y2={y(m)} stroke="var(--borda)" strokeWidth="1" />
            <text x={esq - 4} y={y(m) + 3} textAnchor="end" fontSize="8" fill="var(--texto-fraco)">
              {m >= 1000 ? `${Math.round(m / 1000)}k` : m}
            </text>
          </g>
        ))}
        {dias.map((d, i) => {
          const x = esq + i * passo + 1;
          const semMeta = d.meta <= 0;
          const cor = semMeta ? COR_SEM_META : d.realizado >= d.meta ? COR_BATEU : COR_REALIZADO;
          const h = Math.max(d.realizado > 0 ? 2 : 0, base - y(d.realizado));
          const futuro = d.data > hoje;
          return (
            <g key={d.data}>
              {h > 0 && (
                <path
                  d={`M${x},${base} v${-(h - Math.min(3, h))} q0,-${Math.min(3, h)} ${Math.min(3, larg / 2)},-${Math.min(3, h)} h${larg - 2 * Math.min(3, larg / 2)} q${Math.min(3, larg / 2)},0 ${Math.min(3, larg / 2)},${Math.min(3, h)} v${h - Math.min(3, h)} z`}
                  fill={cor}
                >
                  <title>{`${dataCurta(d.data)}: ${reais(d.realizado)}${d.meta > 0 ? ` de ${reais(d.meta)} (${pct((d.realizado / d.meta) * 100, 0)})` : " · sem meta"}`}</title>
                </path>
              )}
              {futuro && d.meta > 0 && <rect x={x} y={base - 2} width={larg} height="2" fill="var(--borda-forte)" />}
              {(i === 0 || (i + 1) % 5 === 0) && (
                <text x={x + larg / 2} y={A - 8} textAnchor="middle" fontSize="8" fill="var(--texto-fraco)">
                  {i + 1}
                </text>
              )}
            </g>
          );
        })}
        <line x1={esq} x2={L} y1={y(metaDia)} y2={y(metaDia)} stroke={COR_META} strokeWidth="1.5" strokeDasharray="4 3" />
        <line x1={esq} x2={L} y1={base} y2={base} stroke="var(--borda-forte)" strokeWidth="1" />
      </svg>
      <div className={styles.legenda}>
        <span><i style={{ background: COR_BATEU }} />bateu</span>
        <span><i style={{ background: COR_REALIZADO }} />abaixo</span>
        <span><i style={{ background: COR_SEM_META }} />sem meta (sábado/feriado)</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- acumulado x meta (linhas)
function Acumulado({ dias, hoje, metaMes, projecao }: { dias: Dia[]; hoje: string; metaMes: number; projecao: number }) {
  const L = 340, A = 150, esq = 30, base = 128, topo = 14, dir = 8;
  const n = dias.length;
  const x = (i: number) => esq + (i / (n - 1)) * (L - esq - dir);
  const max = Math.max(metaMes, projecao, ...dias.map((d) => d.realizado)) * 1.08 || 1;
  const y = (val: number) => base - (val / max) * (base - topo);

  let somaMeta = 0;
  let somaReal = 0;
  const pontosMeta: string[] = [];
  const pontosReal: string[] = [];
  let iHoje = -1;
  dias.forEach((d, i) => {
    somaMeta += d.meta;
    pontosMeta.push(`${x(i)},${y(somaMeta)}`);
    if (d.data <= hoje) {
      somaReal += d.realizado;
      pontosReal.push(`${x(i)},${y(somaReal)}`);
      iHoje = i;
    }
  });
  const marcas = [0, max / 2, max].map((m) => Math.round(m / 1000) * 1000);

  return (
    <div className={v.cartao}>
      <div className={v.cartaoTopo}>
        <h2>Acumulado x meta</h2>
      </div>
      <svg viewBox={`0 0 ${L} ${A}`} className={styles.grafico} role="img" aria-label="Realizado acumulado comparado com a meta ideal e a projeção">
        {marcas.map((m) => (
          <g key={m}>
            <line x1={esq} x2={L - dir} y1={y(m)} y2={y(m)} stroke="var(--borda)" strokeWidth="1" />
            <text x={esq - 4} y={y(m) + 3} textAnchor="end" fontSize="8" fill="var(--texto-fraco)">
              {m >= 1000 ? `${Math.round(m / 1000)}k` : m}
            </text>
          </g>
        ))}
        <polyline points={pontosMeta.join(" ")} fill="none" stroke={COR_META} strokeWidth="1.5" strokeDasharray="4 3">
          <title>{`Meta ideal: ${reais(metaMes)} no fim do mês`}</title>
        </polyline>
        {iHoje >= 0 && iHoje < n - 1 && (
          <line x1={x(iHoje)} y1={y(somaReal)} x2={x(n - 1)} y2={y(projecao)} stroke={COR_PROJECAO} strokeWidth="2" strokeDasharray="5 3">
            <title>{`Projeção: ${reais(projecao)}`}</title>
          </line>
        )}
        <polyline points={pontosReal.join(" ")} fill="none" stroke={COR_REALIZADO} strokeWidth="2" strokeLinejoin="round" />
        {iHoje >= 0 && (
          <g>
            <circle cx={x(iHoje)} cy={y(somaReal)} r="4" fill={COR_REALIZADO} stroke="#fff" strokeWidth="2">
              <title>{`Hoje: ${reais(somaReal)}`}</title>
            </circle>
            <text x={x(iHoje) - 6} y={y(somaReal) + 16} textAnchor="end" fontSize="9" fontWeight="700" fill="var(--texto)">
              hoje {reais(somaReal)}
            </text>
          </g>
        )}
        <text x={L - dir} y={y(metaMes) - 5} textAnchor="end" fontSize="9" fill="var(--texto-medio)">
          meta {reais(metaMes)}
        </text>
        <line x1={esq} x2={L - dir} y1={base} y2={base} stroke="var(--borda-forte)" strokeWidth="1" />
        {[1, 10, 20, n].map((d) => (
          <text key={d} x={x(d - 1)} y={A - 8} textAnchor="middle" fontSize="8" fill="var(--texto-fraco)">
            dia {d}
          </text>
        ))}
      </svg>
      <div className={styles.legenda}>
        <span><i style={{ background: COR_REALIZADO }} />realizado</span>
        <span><i className={styles.tracejado} style={{ borderColor: COR_META }} />meta ideal</span>
        <span><i className={styles.tracejado} style={{ borderColor: COR_PROJECAO }} />projeção</span>
      </div>
    </div>
  );
}
