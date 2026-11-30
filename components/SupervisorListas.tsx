"use client";

// As 4 listas do supervisor (uma linha por vendedor): Meta, Clientes sem compra, Pedidos e Títulos vencidos.
// Tocar no vendedor abre o raio-x dele.
import { useState } from "react";
import { Check } from "lucide-react";
import { AreaAzul, CabecalhoRitmo, FaixaPeriodo } from "./AreaRitmo";
import Esqueleto from "./Esqueleto";
import { FaixaFiltros, PainelFiltros } from "./Filtros";
import { useRitmo } from "./useRitmo";
import { chipsDosFiltros, inteiro, porcento, type Escolha, type LinhaRitmo } from "@/lib/ritmo";
import { juntarNomes, milhar, nomeProprio, parados, primeiroNome, quandoAtualizou, resumoVencido, situacao, type Equipe } from "@/lib/supervisor";
import { pct, plural, reais, reaisCent } from "@/lib/telas";
import v from "./vendedor.module.css";
import s from "./supervisor.module.css";
import r from "./ritmo.module.css";

export type FiltroMeta = "todos" | "abaixo" | "batendo";
type Base = { e: Equipe; onVendedor: (codusur: number) => void };

const atualizado = (e: Equipe) => (e.atualizado ? `atualizado ${quandoAtualizou(e.atualizado).texto}` : "");
const nomeMes = () => {
  const m = new Date().toLocaleDateString("pt-BR", { month: "long" });
  return m.charAt(0).toUpperCase() + m.slice(1);
};

// ---------------------------------------------------------------- 1. Meta por vendedor
// Área azul com os indicadores da equipe + a tabela da tela de Ritmo do BI, vendedor por vendedor
// (rola para o lado com o nome fixo). O logo "BI ▾" abre os filtros. Dados: robô ritmo-bi.
const COR_PILULA: Record<string, string> = { batendo: r.pVerde, ritmo: r.pAzul, abaixo: r.pLaranja, longe: r.pVermelho };
const casa1 = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function ListaMeta({
  nome,
  equipe,
  situacaoInicial,
  onVendedor,
}: {
  nome: string;
  equipe: Escolha[];
  situacaoInicial?: FiltroMeta;
  onVendedor: (codusur: number) => void;
}) {
  const { filtros, aplicar, dados, erro, carregando, painel, abrir, fechar, opcoes, erroOpcoes, tentarDeNovo } = useRitmo("equipe", undefined, situacaoInicial);
  const quem = `Equipe ${nome ? `de ${primeiroNome(nome)}` : ""}`.trim();
  const chips = chipsDosFiltros(filtros, { supervisor: true });
  const painelFiltros = (
    <PainelFiltros
      aberto={painel}
      valor={filtros}
      opcoes={opcoes}
      erroOpcoes={erroOpcoes}
      supervisor
      equipe={equipe}
      onAplicar={aplicar}
      onFechar={fechar}
    />
  );

  if (!dados) {
    return (
      <section className={v.tela}>
        <CabecalhoRitmo titulo="Meta por vendedor" quem={quem} atualizado={null} onFiltros={abrir} />
        <FaixaFiltros chips={chips} onClick={abrir} />
        {erro ? (
          <div className={r.erro}>
            {erro}
            <button type="button" onClick={tentarDeNovo}>
              Tentar de novo
            </button>
          </div>
        ) : (
          <>
            <Esqueleto linhas={1} altura={46} />
            <Esqueleto linhas={1} altura={340} />
            <Esqueleto linhas={1} altura={260} />
          </>
        )}
        {painelFiltros}
      </section>
    );
  }

  const p = dados.periodo;
  const ritmo = p.diasRestantes > 0 ? p.ritmo : 1;
  const comMeta = dados.vendedores.filter((x) => x.pct !== null);
  const sit = (x: LinhaRitmo) => situacao(x.pct ?? 0, ritmo);
  const batendo = comMeta.filter((x) => sit(x) === "batendo");
  const noRitmo = comMeta.filter((x) => sit(x) === "ritmo");
  const abaixo = comMeta.filter((x) => sit(x) === "abaixo" || sit(x) === "longe");
  const linhas =
    filtros.situacao === "abaixo" ? abaixo : filtros.situacao === "batendo" ? batendo : dados.vendedores;
  const t = dados.total;
  const mes = new Date(`${p.mesIni}T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });
  const titulo = p.mesIni.slice(0, 7) === p.mesFim.slice(0, 7) ? `Meta da equipe · ${mes}` : "Meta da equipe · período";
  const trocaSituacao = (s: FiltroMeta) => aplicar({ ...filtros, situacao: filtros.situacao === s ? "todos" : s });
  const abrirLinha = (codusur: number) => (ev: React.KeyboardEvent) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      onVendedor(codusur);
    }
  };

  return (
    <section className={v.tela}>
      <CabecalhoRitmo titulo="Meta por vendedor" quem={quem} atualizado={dados.atualizado} onFiltros={abrir} />
      <FaixaFiltros chips={chips} onClick={abrir} />
      {erro && (
        <div className={r.erro}>
          {erro}
          <button type="button" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
        </div>
      )}

      <div className={carregando ? r.recalculando : undefined} aria-busy={carregando}>
        <div className={v.tela} style={{ padding: 0 }}>
          <FaixaPeriodo dados={dados} filtros={filtros} />
          <AreaAzul dados={dados} titulo={titulo} equipe />

          <div className={r.kpi3}>
            <button type="button" aria-pressed={filtros.situacao === "batendo"} onClick={() => trocaSituacao("batendo")}>
              <span>Batendo</span>
              <strong style={{ color: "var(--verde)" }}>
                {batendo.length} de {comMeta.length}
              </strong>
              <small>≥ 100%</small>
            </button>
            <div>
              <span>No ritmo</span>
              <strong style={{ color: "#1d4ed8" }}>{noRitmo.length}</strong>
              <small>{ritmo < 1 ? `${pct(ritmo * 100)} a 99%` : "–"}</small>
            </div>
            <button type="button" aria-pressed={filtros.situacao === "abaixo"} onClick={() => trocaSituacao("abaixo")}>
              <span>Abaixo</span>
              <strong style={{ color: "var(--perigo)" }}>{abaixo.length}</strong>
              <small>{abaixo.length ? "precisam de ajuda" : "ninguém"}</small>
            </button>
          </div>

          <div className={r.tituloTabela}>
            <span>
              <b>Vendedores</b> · ordenado por %
              {filtros.situacao !== "todos" && ` · só ${filtros.situacao === "abaixo" ? "abaixo do ritmo" : "batendo"}`}
            </span>
            <span>arraste para o lado →</span>
          </div>

          {linhas.length === 0 ? (
            <div className={s.semAvisos}>
              <Check size={18} /> {filtros.situacao === "abaixo" ? "Ninguém abaixo do ritmo." : filtros.situacao === "batendo" ? "Ninguém bateu a meta ainda." : "Nenhum vendedor com venda no período."}
            </div>
          ) : (
            <div className={r.tabelaCaixa} tabIndex={0} aria-label="Tabela de vendedores. Role para o lado para ver mais colunas.">
              <table className={r.tabela}>
                <thead>
                  <tr>
                    {["Vendedor", "Meta", "Ped. env.", "Faturado", "Em aberto", "Fat+Abe", "Saldo", "Diária", "%", "Desc.", "Cad.", "PMR", "Clientes", "Pedidos", "Mix", "Vd méd."].map((c, i) => (
                      <th key={c} className={i === 0 ? r.fixo : undefined} scope="col">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((x) => {
                    const pos = comMeta.indexOf(x);
                    return (
                      <tr key={x.codusur} className={r.link} tabIndex={0} onClick={() => onVendedor(x.codusur)} onKeyDown={abrirLinha(x.codusur)}>
                        <td className={r.fixo} title={nomeProprio(x.nome)}>
                          {pos >= 0 ? `${pos + 1}. ` : ""}
                          {nomeProprio(x.nome).split(" ").slice(0, 2).join(" ")} ›
                        </td>
                        <td>{x.meta > 0 ? inteiro(x.meta) : "—"}</td>
                        <td>{inteiro(x.ped)}</td>
                        <td>{inteiro(x.fat)}</td>
                        <td>{inteiro(x.aberto)}</td>
                        <td>
                          <b>{inteiro(x.fatAberto)}</b>
                        </td>
                        <td className={x.saldo > 0 ? r.neg : undefined}>{x.meta > 0 ? inteiro(x.saldo) : "—"}</td>
                        <td>{x.meta > 0 && x.diaria !== null ? inteiro(x.diaria) : "—"}</td>
                        <td>{x.pct === null ? "sem meta" : <span className={`${r.p} ${COR_PILULA[sit(x)]}`}>{porcento(x.pct)}</span>}</td>
                        <td>{x.desconto === null ? "–" : `${casa1(x.desconto)}%`}</td>
                        <td>{inteiro(x.cadastros)}</td>
                        <td>{x.pmr === null ? "–" : casa1(x.pmr)}</td>
                        <td>{inteiro(x.clientes)}</td>
                        <td>{inteiro(x.pedidos)}</td>
                        <td>{inteiro(x.mix)}</td>
                        <td>{inteiro(x.vendaMedia)}</td>
                      </tr>
                    );
                  })}
                  {filtros.situacao === "todos" && (
                    <tr className={r.total}>
                      <td className={r.fixo}>Total equipe</td>
                      <td>{inteiro(t.meta)}</td>
                      <td>{inteiro(t.ped)}</td>
                      <td>{inteiro(t.fat)}</td>
                      <td>{inteiro(t.aberto)}</td>
                      <td>{inteiro(t.fatAberto)}</td>
                      <td className={t.saldo > 0 ? r.neg : undefined}>{inteiro(t.saldo)}</td>
                      <td>{t.diaria !== null ? inteiro(t.diaria) : "—"}</td>
                      <td>{t.pct === null ? "–" : <span className={`${r.p} ${COR_PILULA[situacao(t.pct, ritmo)]}`}>{porcento(t.pct)}</span>}</td>
                      <td>{t.desconto === null ? "–" : `${casa1(t.desconto)}%`}</td>
                      <td>{inteiro(t.cadastros)}</td>
                      <td>{t.pmr === null ? "–" : casa1(t.pmr)}</td>
                      <td>{inteiro(t.clientes)}</td>
                      <td>{inteiro(t.pedidos)}</td>
                      <td>{inteiro(t.mix)}</td>
                      <td>{inteiro(t.vendaMedia)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <p className={r.rodape}>Toque no vendedor para abrir o raio-x dele.</p>
        </div>
      </div>
      {painelFiltros}
    </section>
  );
}

// ---------------------------------------------------------------- 2. Clientes sem compra
const FAIXAS = [20, 30, 60, 90];

export function ListaClientes({ e, onVendedor }: Base) {
  const [faixa, setFaixa] = useState(30);
  const linhas = e.vendedores
    .filter((x) => x.carteira.length > 0)
    .map((x) => {
      const p = parados(x.carteira, faixa, e.hoje);
      return { x, parados: p.length, risco: p.reduce((t, c) => t + c.media_mensal, 0), pct: (p.length / x.carteira.length) * 100 };
    });
  const comParados = linhas.filter((l) => l.parados > 0).sort((a, b) => b.risco - a.risco || b.parados - a.parados);
  const semParados = linhas.filter((l) => l.parados === 0);
  const totalParados = linhas.reduce((t, l) => t + l.parados, 0);
  const totalClientes = linhas.reduce((t, l) => t + l.x.carteira.length, 0);
  const totalRisco = linhas.reduce((t, l) => t + l.risco, 0);

  return (
    <section className={v.tela}>
      <div className={s.topo}>
        <h1>Clientes sem compra</h1>
        <p>Equipe{e.atualizado && ` · ${atualizado(e)}`}</p>
      </div>

      <div>
        <p className={s.sub} style={{ marginBottom: 6, fontWeight: 600 }}>
          Sem comprar há mais de
        </p>
        <div className={v.chips} role="group" aria-label="Dias sem comprar">
          {FAIXAS.map((f) => (
            <button key={f} type="button" className={f === faixa ? v.chipAtivo : v.chip} aria-pressed={f === faixa} onClick={() => setFaixa(f)}>
              {f} dias
            </button>
          ))}
        </div>
      </div>

      <div className={v.grade2}>
        <div className={v.numero}>
          <span>Clientes parados</span>
          <strong>{totalParados.toLocaleString("pt-BR")}</strong>
          <small>
            {totalClientes ? pct((totalParados / totalClientes) * 100, 0) : "–"} de {plural(totalClientes, "cliente", "clientes")}
          </small>
        </div>
        <div className={v.numero}>
          <span>Compravam por mês</span>
          <strong style={{ color: totalRisco > 0 ? "var(--perigo)" : undefined }}>{reais(totalRisco)}</strong>
          <small>venda em risco</small>
        </div>
      </div>

      <div className={s.ordenar}>
        <span>
          Ordenar: <b>venda em risco</b>
        </span>
        <span>por vendedor</span>
      </div>

      {comParados.length === 0 ? (
        <div className={s.semAvisos}>
          <Check size={18} /> Nenhum cliente parado há mais de {faixa} dias.
        </div>
      ) : (
        <ul className={s.lista}>
          {comParados.map((l) => {
            const cor = l.pct >= 60 ? "var(--perigo)" : l.pct >= 40 ? "#d97706" : "#1d4ed8";
            return (
              <li key={l.x.codusur}>
                <button type="button" className={s.linha} onClick={() => onVendedor(l.x.codusur)}>
                  <span className={s.cima}>
                    <span className={s.nm}>{l.x.nome}</span>
                    <span className={s.valorVermelho}>{milhar(l.risco)}/mês</span>
                  </span>
                  <span className={s.trilho} aria-hidden="true">
                    <i style={{ width: `${l.pct}%`, background: cor }} />
                  </span>
                  <span className={s.baixo}>
                    <span>
                      {l.parados} de {plural(l.x.carteira.length, "cliente parado", "clientes parados")}
                    </span>
                    <span>{pct(l.pct, 0)} da carteira</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {semParados.length > 0 && (
        <p className={s.rodape}>
          {semParados.map((l) => l.x.nome).join(", ")}: nenhum cliente parado.
        </p>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- 3. Pedidos da equipe
export function ListaPedidos({ e, onVendedor }: Base) {
  const comBloq = e.vendedores.filter((x) => x.bloqueados.length > 0).sort((a, b) => b.bloqueados.length - a.bloqueados.length);
  const comAbertos = e.vendedores
    .filter((x) => x.abertos.length > 0)
    .map((x) => ({ x, valor: x.abertos.reduce((t, p) => t + p.valor, 0) }))
    .sort((a, b) => b.valor - a.valor);
  const abertos = comAbertos.reduce((t, l) => t + l.x.abertos.length, 0);
  const valorAbertos = comAbertos.reduce((t, l) => t + l.valor, 0);
  const bloqueados = comBloq.reduce((t, x) => t + x.bloqueados.length, 0);

  return (
    <section className={v.tela}>
      <div className={s.topo}>
        <h1>Pedidos da equipe</h1>
        <p>
          {nomeMes()}
          {e.atualizado && ` · ${atualizado(e)}`}
        </p>
      </div>

      <div className={v.grade2}>
        <div className={v.numero}>
          <span>Em aberto</span>
          <strong style={{ color: abertos ? "var(--laranja)" : undefined }}>{plural(abertos, "pedido", "pedidos")}</strong>
          <small>{reais(valorAbertos)}</small>
        </div>
        <div className={v.numero}>
          <span>Bloqueados</span>
          <strong style={{ color: bloqueados ? "var(--perigo)" : undefined }}>{plural(bloqueados, "pedido", "pedidos")}</strong>
          <small>{comBloq.length ? plural(comBloq.length, "vendedor", "vendedores") : "nenhum parado"}</small>
        </div>
      </div>

      {comBloq.length > 0 && (
        <div className={s.bloqueados}>
          <div className={s.cima}>
            <h2>Bloqueados</h2>
            <span className={v.seloVermelho}>resolver hoje</span>
          </div>
          <ul>
            {comBloq.map((x) => (
              <li key={x.codusur}>
                <button type="button" className={s.linha} onClick={() => onVendedor(x.codusur)}>
                  <span className={s.cima}>
                    <span className={s.nm}>
                      {x.nome} <em>›</em>
                    </span>
                    <span className={v.seloVermelho}>
                      {x.bloqueados.length} · {reaisCent(x.bloqueados.reduce((t, p) => t + p.valor, 0))}
                    </span>
                  </span>
                  <span className={s.sub}>{juntarNomes([...new Set(x.bloqueados.map((p) => p.cliente ?? `Cliente ${p.codcli}`))])}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={s.ordenar}>
        <span>Em aberto por vendedor</span>
        <span>
          <b>valor</b>
        </span>
      </div>

      {comAbertos.length === 0 ? (
        <div className={s.semAvisos}>
          <Check size={18} /> Nenhum pedido em aberto no mês.
        </div>
      ) : (
        <ul className={s.lista}>
          {comAbertos.map(({ x, valor }) => (
            <li key={x.codusur}>
              <button type="button" className={`${s.linha} ${s.linhaUma}`} onClick={() => onVendedor(x.codusur)}>
                <span className={s.nm}>{x.nome}</span>
                <span className={s.baixo} style={{ whiteSpace: "nowrap" }}>
                  <span>
                    {x.abertos.length} ped. · <b>{milhar(valor)}</b>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className={v.dica}>Em aberto = pedidos do mês que ainda não foram faturados (posição diferente de F). Bloqueado = parou no crédito ou no comercial.</p>
    </section>
  );
}

// ---------------------------------------------------------------- 4. Títulos vencidos
export function ListaTitulos({ e, onVendedor }: Base) {
  const [ordem, setOrdem] = useState<"valor" | "atraso">("valor");
  const linhas = e.vendedores
    .filter((x) => x.vencidos.length > 0)
    .map((x) => ({ x, ...resumoVencido(x.vencidos, e.hoje) }))
    .sort((a, b) => (ordem === "valor" ? b.valor - a.valor : b.atraso - a.atraso));
  const total = linhas.reduce((t, l) => t + l.valor, 0);
  const clientes = new Set(e.vendedores.flatMap((x) => x.vencidos.map((t) => t.codcli))).size;
  const porValor = [...linhas].sort((a, b) => b.valor - a.valor);
  const top2 = porValor.slice(0, 2).reduce((t, l) => t + l.valor, 0);
  const maior = porValor[0]?.valor ?? 0;

  return (
    <section className={v.tela}>
      <div className={s.topo}>
        <h1>Títulos vencidos</h1>
        <p>Equipe{e.atualizado && ` · ${atualizado(e)}`}</p>
      </div>

      <div className={v.grade2}>
        <div className={v.numero}>
          <span>Vencido na equipe</span>
          <strong style={{ color: total > 0 ? "var(--perigo)" : undefined }}>{reais(total)}</strong>
          <small>{plural(clientes, "cliente", "clientes")}</small>
        </div>
        <div className={v.numero}>
          <span>Concentração</span>
          <strong>{total > 0 ? pct((top2 / total) * 100, 0) : "–"}</strong>
          <small>em {plural(Math.min(2, linhas.length), "vendedor", "vendedores")}</small>
        </div>
      </div>

      <div className={s.ordenar}>
        <button type="button" aria-pressed={ordem === "valor"} onClick={() => setOrdem("valor")}>
          Ordenar: valor vencido
        </button>
        <button type="button" aria-pressed={ordem === "atraso"} onClick={() => setOrdem("atraso")}>
          maior atraso
        </button>
      </div>

      {linhas.length === 0 ? (
        <div className={s.semAvisos}>
          <Check size={18} /> Nenhum título vencido na equipe.
        </div>
      ) : (
        <ul className={s.lista}>
          {linhas.map((l) => (
            <li key={l.x.codusur}>
              <button type="button" className={s.linha} onClick={() => onVendedor(l.x.codusur)}>
                <span className={s.cima}>
                  <span className={s.nm}>{l.x.nome}</span>
                  <span className={s.valorVermelho}>{milhar(l.valor)}</span>
                </span>
                <span className={s.trilho} aria-hidden="true">
                  <i style={{ width: `${maior ? (l.valor / maior) * 100 : 0}%`, background: "var(--perigo)", opacity: 0.75 }} />
                </span>
                <span className={s.cima}>
                  <span className={s.sub}>{plural(l.clientes, "cliente com vencido", "clientes com vencido")}</span>
                  <span className={l.atraso > 90 ? v.seloVermelho : l.atraso > 30 ? v.seloLaranja : v.seloAzul}>mais antigo: {l.atraso} dias</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className={v.dica}>Vencido = título sem pagamento com vencimento antes de hoje. Vermelho = atraso acima de 90 dias.</p>
    </section>
  );
}
