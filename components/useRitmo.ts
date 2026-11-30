"use client";

// Estado da tela de Ritmo: filtros (guardados na sessão), dados do robô, painel e opções.
import { useCallback, useEffect, useMemo, useState } from "react";
import { buscarOpcoes, buscarRitmo, guardarFiltros, lerFiltros, type FiltrosRitmo, type Opcoes, type Ritmo, type Situacao } from "@/lib/ritmo";

export function useRitmo(tela: string, codusur?: number, situacaoInicial?: Situacao) {
  const [filtros, setFiltros] = useState<FiltrosRitmo>(() => {
    const f = lerFiltros(tela);
    return situacaoInicial ? { ...f, situacao: situacaoInicial } : f;
  });
  const [dados, setDados] = useState<Ritmo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const [painel, setPainel] = useState(false);
  const [opcoes, setOpcoes] = useState<Opcoes | null>(null);
  const [erroOpcoes, setErroOpcoes] = useState<string | null>(null);

  // Só o que muda a conta vai para o robô ("situação" só filtra a tabela na tela)
  const chave = useMemo(
    () => JSON.stringify([filtros.tipos, filtros.periodo, filtros.de, filtros.ate, filtros.filial, filtros.fornecedor?.cod, filtros.vendedor?.cod]),
    [filtros],
  );

  useEffect(() => {
    let vivo = true;
    setCarregando(true);
    setErro(null);
    buscarRitmo(filtros, codusur)
      .then((d) => vivo && setDados(d))
      .catch((e: Error) => vivo && setErro(e.message))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- "chave" resume os filtros que importam
  }, [chave, codusur, tentativa]);

  // Opções do painel (filiais, tipos, fornecedores): só quando abrir pela primeira vez
  useEffect(() => {
    if (!painel || opcoes) return;
    let vivo = true;
    setErroOpcoes(null);
    buscarOpcoes(codusur)
      .then((o) => vivo && setOpcoes(o))
      .catch((e: Error) => vivo && setErroOpcoes(e.message));
    return () => {
      vivo = false;
    };
  }, [painel, opcoes, codusur]);

  const aplicar = useCallback(
    (f: FiltrosRitmo) => {
      setFiltros(f);
      guardarFiltros(tela, f);
      setPainel(false);
    },
    [tela],
  );
  const abrir = useCallback(() => setPainel(true), []);
  const fechar = useCallback(() => setPainel(false), []);
  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);

  return { filtros, aplicar, dados, erro, carregando, painel, abrir, fechar, opcoes, erroOpcoes, tentarDeNovo };
}
