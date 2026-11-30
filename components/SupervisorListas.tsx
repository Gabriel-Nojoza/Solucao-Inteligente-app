"use client";

// As 4 listas do supervisor (uma linha por vendedor): Meta, Clientes sem compra, Pedidos e Títulos vencidos.
// Tocar no vendedor abre o raio-x dele.
import { useState } from "react";
import { Check } from "lucide-react";
import { COR_SITUACAO, juntarNomes, milhar, parados, quandoAtualizou, ranking, resumoVencido, situacao, type Equipe } from "@/lib/supervisor";
import { pct, plural, reais, reaisCent } from "@/lib/telas";
import v from "./vendedor.module.css";
import s from "./supervisor.module.css";

export type FiltroMeta = "todos" | "abaixo" | "batendo";
type Base = { e: Equipe; onVendedor: (codusur: number) => void };

const SELO: Record<string, string> = { batendo: v.seloVerde, ritmo: s.seloRitmo, abaixo: v.seloLaranja, longe: v.seloVermelho };
const atualizado = (e: Equipe) => (e.atualizado ? `atualizado ${quandoAtualizou(e.atualizado).texto}` : "");
const nomeMes = () => {
  const m = new Date().toLocaleDateString("pt-BR", { month: "long" });
  return m.charAt(0).toUpperCase() + m.slice(1);
};

// ---------------------------------------------------------------- 1. Meta por vendedor
export function ListaMeta({ e, filtro, onFiltro, onVendedor }: Base & { filtro: FiltroMeta; onFiltro: (f: FiltroMeta) => void }) {
  const rank = ranking(e);
  const ritmo = e.ritmo * 100;
  const batendo = rank.filter((x) => x.pct >= 100);
  const noRitmo = rank.filter((x) => x.pct < 100 && x.pct >= ritmo);
  const abaixo = rank.filter((x) => x.pct < ritmo);
  const lista = filtro === "abaixo" ? abaixo : filtro === "batendo" ? batendo : rank;
  const semMeta = e.vendedores.filter((x) => !x.temMeta);

  return (
    <section className={v.tela}>
      <div className={s.topo}>
        <h1>Meta por vendedor</h1>
        <p>
          {e.diasUteis > 0 ? `${e.diasPassados} de ${e.diasUteis} dias úteis` : "Sem dias úteis com meta"}
          {e.atualizado && ` · ${atualizado(e)}`}
        </p>
      </div>

      <div className={s.kpi3}>
        <div className={s.kpi}>
          <span>Batendo</span>
          <strong style={{ color: "var(--verde)" }}>
            {batendo.length} de {rank.length}
          </strong>
          <small>≥ 100%</small>
        </div>
        <div className={s.kpi}>
          <span>No ritmo</span>
          <strong style={{ color: "#1d4ed8" }}>{noRitmo.length}</strong>
          <small>{ritmo > 0 && ritmo < 100 ? `${pct(ritmo)} a 99%` : "–"}</small>
        </div>
        <div className={s.kpi}>
          <span>Abaixo</span>
          <strong style={{ color: "var(--perigo)" }}>{abaixo.length}</strong>
          <small>{abaixo.length ? "precisam de ajuda" : "ninguém"}</small>
        </div>
      </div>

      <div className={v.chips} role="group" aria-label="Quem mostrar">
        {(
          [
            ["todos", "Todos"],
            ["abaixo", "Abaixo do ritmo"],
            ["batendo", "Batendo"],
          ] as [FiltroMeta, string][]
        ).map(([id, rotulo]) => (
          <button key={id} type="button" className={id === filtro ? v.chipAtivo : v.chip} aria-pressed={id === filtro} onClick={() => onFiltro(id)}>
            {rotulo}
          </button>
        ))}
      </div>

      <div className={s.ordenar}>
        <span>
          Ordenar: <b>% da meta</b>
        </span>
        {ritmo > 0 && ritmo < 100 && <span>┃ ritmo de hoje: {pct(ritmo)}</span>}
      </div>

      {lista.length === 0 ? (
        <div className={s.semAvisos}>
          <Check size={18} /> {filtro === "abaixo" ? "Ninguém abaixo do ritmo." : filtro === "batendo" ? "Ninguém bateu a meta ainda." : "Nenhum vendedor com meta no mês."}
        </div>
      ) : (
        <ul className={s.lista}>
          {lista.map((x) => {
            const sit = situacao(x.pct, e.ritmo);
            const falta = x.meta - x.realizado;
            return (
              <li key={x.codusur}>
                <button type="button" className={s.linha} onClick={() => onVendedor(x.codusur)}>
                  <span className={s.cima}>
                    <span className={s.nm}>
                      {rank.indexOf(x) + 1}. {x.nome}
                    </span>
                    <span className={SELO[sit]}>{pct(x.pct)}</span>
                  </span>
                  <span className={s.trilho} aria-hidden="true">
                    <i style={{ width: `${Math.min(100, x.pct)}%`, background: COR_SITUACAO[sit] }} />
                    {ritmo > 0 && ritmo < 100 && <b style={{ left: `${ritmo}%` }} />}
                  </span>
                  <span className={s.baixo}>
                    <span>
                      {milhar(x.realizado)} de {milhar(x.meta)}
                    </span>
                    <span>
                      posit. {x.positivados}/{x.clientes}
                    </span>
                    <span>falta {falta > 0 ? milhar(falta) : "—"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {semMeta.length > 0 && filtro === "todos" && (
        <p className={s.rodape}>
          Sem meta cadastrada: {semMeta.map((x) => x.nome).join(", ")}
        </p>
      )}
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
