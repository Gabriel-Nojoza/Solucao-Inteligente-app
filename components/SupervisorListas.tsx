"use client";

// As 4 listas do supervisor (uma linha por vendedor): Meta, Clientes sem compra, Pedidos e Títulos vencidos.
// Tocar no vendedor abre o raio-x dele.
import { useState } from "react";
import { Check } from "lucide-react";
import { AreaAzul, CabecalhoRitmo, FaixaPeriodo } from "./AreaRitmo";
import { bate, CampoBusca } from "./CampoBusca";
import Esqueleto from "./Esqueleto";
import { FaixaFiltros, PainelFiltros } from "./Filtros";
import { useRitmo } from "./useRitmo";
import {
  chipsDosFiltros,
  GRUPOS_TELA,
  inteiro,
  nomePeriodo,
  NOME_VENCIMENTO,
  porcento,
  type Abertos,
  type Compras,
  type Escolha,
  type FiltrosRitmo,
  type Grupos,
  type LinhaRitmo,
  type Vencidos,
} from "@/lib/ritmo";
import { juntarNomes, milhar, nomeProprio, primeiroNome, resumoVencido, situacao, type Equipe, type Vendedor } from "@/lib/supervisor";
import { dataCurta, diasEntre, pct, plural, reais, reaisCent } from "@/lib/telas";
import v from "./vendedor.module.css";
import s from "./supervisor.module.css";
import r from "./ritmo.module.css";

export type FiltroMeta = "todos" | "abaixo" | "batendo";
type Base = { e: Equipe; onVendedor: (codusur: number) => void };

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
    <PainelFiltros aberto={painel} valor={filtros} opcoes={opcoes} erroOpcoes={erroOpcoes} supervisor equipe={equipe} onAplicar={aplicar} onFechar={fechar} />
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
  const linhas = filtros.situacao === "abaixo" ? abaixo : filtros.situacao === "batendo" ? batendo : dados.vendedores;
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
              <b>Vendedores</b> · ordenado por %{filtros.situacao !== "todos" && ` · só ${filtros.situacao === "abaixo" ? "abaixo do ritmo" : "batendo"}`}
            </span>
            <span>arraste para o lado →</span>
          </div>

          {linhas.length === 0 ? (
            <div className={s.semAvisos}>
              <Check size={18} />{" "}
              {filtros.situacao === "abaixo"
                ? "Ninguém abaixo do ritmo."
                : filtros.situacao === "batendo"
                  ? "Ninguém bateu a meta ainda."
                  : "Nenhum vendedor com venda no período."}
            </div>
          ) : (
            <div className={r.tabelaCaixa} tabIndex={0} aria-label="Tabela de vendedores. Role para o lado para ver mais colunas.">
              <table className={r.tabela}>
                <thead>
                  <tr>
                    {[
                      "Vendedor",
                      "Meta",
                      "Ped. env.",
                      "Faturado",
                      "Em aberto",
                      "Fat+Abe",
                      "Saldo",
                      "Diária",
                      "%",
                      "Desc.",
                      "Cad.",
                      "PMR",
                      "Clientes",
                      "Pedidos",
                      "Mix",
                      "Vd méd.",
                    ].map((c, i) => (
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

// ---------------------------------------------------------------- telas com os filtros do logo (Clientes, Pedidos, Títulos)
// Mesmo painel da Equipe e a MESMA memória de filtros: escolheu um vendedor numa tela, vale em todas.
// Os números vêm do Power BI na hora (robô ritmo-bi), já com tipo de venda, filial, fornecedor e período.
type ComFiltros = Base & { nome: string };

const equipeParaBusca = (e: Equipe): Escolha[] => e.vendedores.map((x) => ({ cod: x.codusur, nome: x.nome }));

// Vendedores que aparecem na lista: filtro de vendedor e de situação (abaixo do ritmo / batendo)
function visiveis(e: Equipe, f: FiltrosRitmo): Vendedor[] {
  return e.vendedores.filter((x) => {
    if (f.vendedor && x.codusur !== f.vendedor.cod) return false;
    if (f.situacao === "todos") return true;
    if (!x.temMeta) return false;
    const sit = situacao(x.pct, e.ritmo);
    return f.situacao === "batendo" ? sit === "batendo" : sit === "abaixo" || sit === "longe";
  });
}

// Título + logo dos filtros + faixa "Filtros:" + painel; mostra o esqueleto ou o erro até os dados chegarem
function TelaComFiltros<T>({
  titulo,
  sub,
  e,
  b,
  grupos,
  filho,
}: {
  titulo: string;
  sub: string;
  e: Equipe;
  b: ReturnType<typeof useRitmo<T>>;
  grupos: Grupos;
  filho: (dados: T) => React.ReactNode;
}) {
  return (
    <section className={v.tela}>
      <CabecalhoRitmo titulo={titulo} quem={sub} atualizado={e.atualizado} onFiltros={b.abrir} />
      <FaixaFiltros chips={chipsDosFiltros(b.filtros, { grupos })} onClick={b.abrir} />
      {b.erro && (
        <div className={r.erro}>
          {b.erro}
          <button type="button" onClick={b.tentarDeNovo}>
            Tentar de novo
          </button>
        </div>
      )}
      {b.dados ? (
        <div className={b.carregando ? r.recalculando : undefined} aria-busy={b.carregando}>
          <div className={v.tela} style={{ padding: 0 }}>
            {filho(b.dados)}
          </div>
        </div>
      ) : (
        !b.erro && (
          <>
            <Esqueleto linhas={1} altura={80} />
            <Esqueleto linhas={4} altura={70} />
          </>
        )
      )}
      <PainelFiltros
        aberto={b.painel}
        valor={b.filtros}
        opcoes={b.opcoes}
        erroOpcoes={b.erroOpcoes}
        supervisor
        equipe={equipeParaBusca(e)}
        grupos={grupos}
        onAplicar={b.aplicar}
        onFechar={b.fechar}
      />
    </section>
  );
}

const subEquipe = (nome: string, f: FiltrosRitmo) => (f.vendedor ? `Só ${f.vendedor.nome}` : `Equipe ${nome ? `de ${primeiroNome(nome)}` : ""}`.trim());

// ---------------------------------------------------------------- 2. Clientes sem compra
const FAIXAS = [20, 30, 60, 90];

export function ListaClientes({ e, nome, onVendedor }: ComFiltros) {
  const [faixa, setFaixa] = useState(30);
  const b = useRitmo<Compras>("equipe", undefined, undefined, "clientes");
  return (
    <TelaComFiltros
      titulo="Clientes sem compra"
      sub={subEquipe(nome, b.filtros)}
      e={e}
      b={b}
      grupos={GRUPOS_TELA.clientes}
      filho={(d) => {
        // Última compra COM o vendedor e média dos 6 meses cheios, já com os filtros (tipo, filial, fornecedor)
        const compra = new Map(d.compras.map((c) => [`${c.codusur}|${c.codcli}`, c]));
        const linhas = visiveis(e, b.filtros)
          .filter((x) => x.carteira.length > 0)
          .map((x) => {
            let qtd = 0;
            let risco = 0;
            for (const c of x.carteira) {
              const k = compra.get(`${x.codusur}|${c.codcli}`);
              if (!k?.ultima || diasEntre(k.ultima, d.hoje) > faixa) {
                qtd += 1;
                risco += k?.media ?? 0;
              }
            }
            return { x, parados: qtd, risco, pct: (qtd / x.carteira.length) * 100 };
          });
        const comParados = linhas.filter((l) => l.parados > 0).sort((a, z) => z.risco - a.risco || z.parados - a.parados);
        const semParados = linhas.filter((l) => l.parados === 0);
        const totalParados = linhas.reduce((t, l) => t + l.parados, 0);
        const totalClientes = linhas.reduce((t, l) => t + l.x.carteira.length, 0);
        const totalRisco = linhas.reduce((t, l) => t + l.risco, 0);
        return (
          <>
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
                <Check size={18} /> {linhas.length ? `Nenhum cliente parado há mais de ${faixa} dias.` : "Nenhum vendedor com esses filtros."}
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
            {semParados.length > 0 && <p className={s.rodape}>{semParados.map((l) => l.x.nome).join(", ")}: nenhum cliente parado.</p>}
            <p className={v.dica}>
              Parado = sem compra com o vendedor há mais de {faixa} dias, contando só{" "}
              {b.filtros.tipos.length ? `o tipo de venda ${b.filtros.tipos.join(", ")}` : "nenhum tipo"}
              {b.filtros.fornecedor ? ` do fornecedor ${b.filtros.fornecedor.nome}` : ""}. Venda em risco = média por mês dos últimos {d.meses} meses.
            </p>
          </>
        );
      }}
    />
  );
}

// ---------------------------------------------------------------- 3. Pedidos da equipe
const POSICAO: Record<string, [string, string]> = {
  B: ["bloqueado", v.seloVermelho],
  P: ["pendente", v.seloLaranja],
  L: ["liberado", v.seloAzul],
  M: ["montado", v.seloAzul],
};

export function ListaPedidos({ e, nome, onVendedor }: ComFiltros) {
  const b = useRitmo<Abertos>("equipe", undefined, undefined, "pedidos");
  const [busca, setBusca] = useState("");
  return (
    <TelaComFiltros
      titulo="Pedidos da equipe"
      sub={subEquipe(nome, b.filtros)}
      e={e}
      b={b}
      grupos={GRUPOS_TELA.pedidos}
      filho={(d) => {
        const porVendedor = new Map<number, Abertos["pedidos"]>();
        for (const p of d.pedidos) porVendedor.set(p.codusur, [...(porVendedor.get(p.codusur) ?? []), p]);
        // Em aberto = não faturado e NÃO bloqueado; bloqueado fica só no quadro "Bloqueados"
        const linhas = visiveis(e, b.filtros).map((x) => {
          const todos = porVendedor.get(x.codusur) ?? [];
          const abertos = todos.filter((p) => p.posicao !== "B");
          return { x, abertos, bloqueados: todos.filter((p) => p.posicao === "B"), valor: abertos.reduce((t, p) => t + p.valor, 0) };
        });
        const nomeVend = new Map(linhas.map((l) => [l.x.codusur, l.x.nome]));
        const achados = busca.trim()
          ? d.pedidos
              .filter((p) => nomeVend.has(p.codusur) && bate(busca, [p.codcli, p.numped], [p.cliente]))
              .sort((a, z) => (GRAV[z.posicao] ?? 0) - (GRAV[a.posicao] ?? 0) || z.data.localeCompare(a.data))
          : null;
        const comBloq = linhas.filter((l) => l.bloqueados.length > 0).sort((a, z) => z.bloqueados.length - a.bloqueados.length);
        const comAbertos = linhas.filter((l) => l.abertos.length > 0).sort((a, z) => z.valor - a.valor);
        const abertos = comAbertos.reduce((t, l) => t + l.abertos.length, 0);
        const valorAbertos = comAbertos.reduce((t, l) => t + l.valor, 0);
        const bloqueados = comBloq.reduce((t, l) => t + l.bloqueados.length, 0);
        return (
          <>
            <CampoBusca valor={busca} onMudar={setBusca} texto="Buscar por cliente, código ou nº do pedido" rotulo="Buscar pedido da equipe" />
            {achados ? (
              <Achados
                vazio={`Nenhum pedido em aberto ou bloqueado com “${busca.trim()}”.`}
                itens={achados.map((p) => ({
                  chave: `${p.codusur}-${p.numped}`,
                  codusur: p.codusur,
                  titulo: nomeProprio(p.cliente ?? `Cliente ${p.codcli}`),
                  sub: `Pedido ${p.numped} · ${dataCurta(p.data)} · ${nomeVend.get(p.codusur)}`,
                  valor: reaisCent(p.valor),
                  selo: POSICAO[p.posicao] ?? [p.posicao, v.selo],
                }))}
                onVendedor={onVendedor}
              />
            ) : (
              <>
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
                      {comBloq.map((l) => (
                        <li key={l.x.codusur}>
                          <button type="button" className={s.linha} onClick={() => onVendedor(l.x.codusur)}>
                            <span className={s.cima}>
                              <span className={s.nm}>
                                {l.x.nome} <em>›</em>
                              </span>
                              <span className={v.seloVermelho}>
                                {l.bloqueados.length} · {reaisCent(l.bloqueados.reduce((t, p) => t + p.valor, 0))}
                              </span>
                            </span>
                            <span className={s.sub}>{juntarNomes([...new Set(l.bloqueados.map((p) => nomeProprio(p.cliente ?? `Cliente ${p.codcli}`)))])}</span>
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
                    <Check size={18} /> {linhas.length ? "Nenhum pedido em aberto no período." : "Nenhum vendedor com esses filtros."}
                  </div>
                ) : (
                  <ul className={s.lista}>
                    {comAbertos.map((l) => (
                      <li key={l.x.codusur}>
                        <button type="button" className={`${s.linha} ${s.linhaUma}`} onClick={() => onVendedor(l.x.codusur)}>
                          <span className={s.nm}>{l.x.nome}</span>
                          <span className={s.baixo} style={{ whiteSpace: "nowrap" }}>
                            <span>
                              {l.abertos.length} ped. · <b>{milhar(l.valor)}</b>
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
            <p className={v.dica}>
              {nomePeriodo(b.filtros)}. Em aberto = pedido ainda não faturado (enviado, liberado, montado ou pendente). Bloqueado = parou no crédito ou no
              comercial e aparece só no quadro de bloqueados.
            </p>
          </>
        );
      }}
    />
  );
}

// ---------------------------------------------------------------- 4. Títulos vencidos
export function ListaTitulos({ e, nome, onVendedor }: ComFiltros) {
  const [ordem, setOrdem] = useState<"valor" | "atraso">("valor");
  const [busca, setBusca] = useState("");
  const b = useRitmo<Vencidos>("equipe", undefined, undefined, "titulos");
  return (
    <TelaComFiltros
      titulo="Títulos vencidos"
      sub={subEquipe(nome, b.filtros)}
      e={e}
      b={b}
      grupos={GRUPOS_TELA.titulos}
      filho={(d) => {
        const porVendedor = new Map<number, Vencidos["titulos"]>();
        for (const t of d.titulos) porVendedor.set(t.codusur, [...(porVendedor.get(t.codusur) ?? []), t]);
        const linhas = visiveis(e, b.filtros)
          .map((x) => ({ x, tit: porVendedor.get(x.codusur) ?? [] }))
          .filter((l) => l.tit.length > 0)
          .map((l) => ({ x: l.x, ...resumoVencido(l.tit, d.hoje) }))
          .sort((a, z) => (ordem === "valor" ? z.valor - a.valor : z.atraso - a.atraso));
        const total = linhas.reduce((t, l) => t + l.valor, 0);
        const clientes = linhas.reduce((t, l) => t + l.clientes, 0);
        const porValor = [...linhas].sort((a, z) => z.valor - a.valor);
        const top2 = porValor.slice(0, 2).reduce((t, l) => t + l.valor, 0);
        const maior = porValor[0]?.valor ?? 0;
        // Busca: um cartão por cliente (com o vendedor dele)
        const nomeVend = new Map(visiveis(e, b.filtros).map((x) => [x.codusur, x.nome]));
        type Achado = { codusur: number; codcli: number; cliente: string | null; valor: number; titulos: number; antigo: string };
        const porCliente = new Map<string, Achado>();
        if (busca.trim()) {
          for (const x of d.titulos) {
            if (!nomeVend.has(x.codusur) || !bate(busca, [x.codcli], [x.cliente])) continue;
            const k = `${x.codusur}-${x.codcli}`;
            const a = porCliente.get(k) ?? { codusur: x.codusur, codcli: x.codcli, cliente: x.cliente, valor: 0, titulos: 0, antigo: x.vencimento };
            a.valor += x.valor;
            a.titulos += x.quantidade;
            if (x.vencimento < a.antigo) a.antigo = x.vencimento;
            porCliente.set(k, a);
          }
        }
        const achados = busca.trim() ? [...porCliente.values()].sort((a, z) => z.valor - a.valor) : null;
        return (
          <>
            <CampoBusca valor={busca} onMudar={setBusca} texto="Buscar por nome ou código do cliente" rotulo="Buscar cliente nos títulos" />
            {achados ? (
              <Achados
                vazio={`Nenhum cliente com título vencido com “${busca.trim()}”.`}
                itens={achados.map((a) => {
                  const atraso = diasEntre(a.antigo, d.hoje);
                  const selo: [string, string] = [`${atraso} dias`, atraso > 90 ? v.seloVermelho : atraso > 30 ? v.seloLaranja : v.seloAzul];
                  return {
                    chave: `${a.codusur}-${a.codcli}`,
                    codusur: a.codusur,
                    titulo: nomeProprio(a.cliente ?? `Cliente ${a.codcli}`),
                    sub: `Cód. ${a.codcli} · ${plural(a.titulos, "título", "títulos")} · ${nomeVend.get(a.codusur)}`,
                    valor: reaisCent(a.valor),
                    selo,
                  };
                })}
                onVendedor={onVendedor}
              />
            ) : (
              <>
                <div className={v.grade2}>
                  <div className={v.numero}>
                    <span>{b.filtros.vendedor ? "Vencido" : "Vencido na equipe"}</span>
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
                    <Check size={18} /> Nenhum título vencido com esses filtros.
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
              </>
            )}
            <p className={v.dica}>
              {NOME_VENCIMENTO[b.filtros.vencimento]}: títulos sem pagamento com vencimento antes de hoje. Vermelho = atraso acima de 90 dias.
            </p>
          </>
        );
      }}
    />
  );
}

// ---------------------------------------------------------------- resultado da busca (Pedidos e Títulos do supervisor)
// Tocar abre o raio-x do vendedor daquele cliente.
const GRAV: Record<string, number> = { B: 5, P: 4, L: 3, M: 2 };

function Achados({
  itens,
  vazio,
  onVendedor,
}: {
  itens: { chave: string; codusur: number; titulo: string; sub: string; valor: string; selo: [string, string] }[];
  vazio: string;
  onVendedor: (codusur: number) => void;
}) {
  if (itens.length === 0) return <div className={s.semAvisos}>{vazio}</div>;
  return (
    <>
      <p className={s.sub}>{plural(itens.length, "resultado", "resultados")} · toque para abrir o raio-x do vendedor</p>
      <ul className={s.lista}>
        {itens.slice(0, 60).map((i) => (
          <li key={i.chave}>
            <button type="button" className={s.linha} onClick={() => onVendedor(i.codusur)}>
              <span className={s.cima}>
                <span className={s.nm}>{i.titulo}</span>
                <b style={{ whiteSpace: "nowrap" }}>{i.valor}</b>
              </span>
              <span className={s.cima}>
                <span className={s.sub}>{i.sub}</span>
                <span className={i.selo[1]}>{i.selo[0]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {itens.length > 60 && <p className={s.rodape}>Mostrando 60 de {itens.length}. Digite mais para achar.</p>}
    </>
  );
}
