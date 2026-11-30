-- =====================================================================
-- Power BI lendo o banco do app (SÓ LEITURA)
--
-- Cria:
--   1. a pasta "bi" com 2 visões prontas para o Power BI:
--        bi.creditos         -> cada pedido de crédito/limite, com vendedor, supervisor e decisão
--        bi.limite_previsto  -> limite do Winthor + o que foi aprovado no app e ainda não foi lançado
--   2. o usuário "powerbi_leitura", que só enxerga a pasta "bi".
--      Ele NÃO vê as tabelas do app, NÃO altera e NÃO apaga nada.
--
-- Antes de rodar: troque COLOQUE-A-SENHA-AQUI por uma senha forte (só letras e números,
-- 20 ou mais). Não salve a senha em arquivo: guarde no gerenciador de senhas.
-- Pode rodar de novo quantas vezes quiser (só troca a senha e refaz as visões).
-- =====================================================================

do $$
declare
  v_senha text := 'COLOQUE-A-SENHA-AQUI';
begin
  if v_senha = 'COLOQUE-A-SENHA-AQUI' or length(v_senha) < 16 then
    raise exception 'Troque COLOQUE-A-SENHA-AQUI por uma senha de 16 caracteres ou mais.';
  end if;
  if exists (select 1 from pg_roles where rolname = 'powerbi_leitura') then
    execute format('alter role powerbi_leitura with login password %L', v_senha);
  else
    execute format('create role powerbi_leitura with login password %L connection limit 5', v_senha);
  end if;
end $$;

-- Consultas do Power BI não podem travar o banco: no máximo 2 minutos cada.
alter role powerbi_leitura set statement_timeout = '120s';
-- Só leitura, mesmo se alguém tentar gravar.
alter role powerbi_leitura set default_transaction_read_only = on;
-- Horário de Brasília nas datas.
alter role powerbi_leitura set timezone = 'America/Sao_Paulo';

-- A pasta só do Power BI.
create schema if not exists bi;
revoke all on schema bi from public;

-- ---------------------------------------------------------------------
-- 1. Cada pedido de crédito / aumento de limite
-- ---------------------------------------------------------------------
drop view if exists bi.creditos;
create view bi.creditos as
select
  s.id                                                         as id_pedido,
  (s.criado_em at time zone 'America/Sao_Paulo')               as pedido_em,
  (s.criado_em at time zone 'America/Sao_Paulo')::date         as data_pedido,
  case s.tipo when 'credito' then 'Crédito' else 'Aumento de limite' end as tipo,
  case s.status
    when 'pendente' then 'Aguardando'
    when 'aprovado' then 'Aprovado (falta lançar)'
    when 'lancado'  then 'Lançado no Winthor'
    when 'recusado' then 'Recusado'
  end                                                          as situacao,
  s.valor                                                      as valor_pedido,
  s.valor_aprovado,
  c.codcli,
  c.nome                                                       as cliente,
  coalesce(v.codusur, c.codusur)                               as codusur,
  v.nome                                                       as vendedor,
  r.codsupervisor,
  e.nome                                                       as supervisor,
  a.nome                                                       as aprovador,
  (s.decidido_em at time zone 'America/Sao_Paulo')             as decidido_em,
  (s.lancado_em  at time zone 'America/Sao_Paulo')             as lancado_em,
  round((extract(epoch from (s.decidido_em - s.criado_em)) / 3600)::numeric, 1) as horas_ate_decidir,
  s.num_pedido,
  s.valor_pedido                                               as valor_do_pedido_de_venda,
  s.nf,
  s.motivo                                                     as motivo_recusa,
  s.observacao
from public.fca_solicitacoes s
join public.fca_clientes c       on c.codcli = s.codcli
left join public.fca_perfis v    on v.id = s.vendedor_id
left join public.fca_perfis a    on a.id = s.aprovador_id
left join public.fca_rcas r      on r.codusur = coalesce(v.codusur, c.codusur)
left join public.fca_equipes e   on e.codsupervisor = r.codsupervisor;

-- ---------------------------------------------------------------------
-- 2. Limite que vai valer: Winthor + aprovado no app e ainda não lançado
--    (só clientes que têm algum pedido no app; o resto já está no Winthor)
-- ---------------------------------------------------------------------
drop view if exists bi.limite_previsto;
create view bi.limite_previsto as
select
  c.codcli,
  c.nome                                                       as cliente,
  c.codusur,
  c.limite                                                     as limite_winthor,
  c.em_aberto,
  c.disponivel                                                 as disponivel_winthor,
  coalesce(sum(s.valor_aprovado) filter (where s.status = 'aprovado' and s.tipo = 'limite'), 0)  as limite_a_lancar,
  coalesce(sum(s.valor_aprovado) filter (where s.status = 'aprovado' and s.tipo = 'credito'), 0) as credito_a_lancar,
  c.limite + coalesce(sum(s.valor_aprovado) filter (where s.status = 'aprovado' and s.tipo = 'limite'), 0) as limite_previsto,
  count(*) filter (where s.status = 'pendente')                as pedidos_aguardando,
  (c.atualizado_em at time zone 'America/Sao_Paulo')           as winthor_copiado_em
from public.fca_clientes c
join public.fca_solicitacoes s on s.codcli = c.codcli
group by c.codcli;

-- As visões leem as tabelas com a permissão do dono (por isso o Power BI não precisa ver as tabelas).
-- O usuário do Power BI só pode LER a pasta "bi".
grant usage on schema bi to powerbi_leitura;
grant select on all tables in schema bi to powerbi_leitura;
revoke all on all tables in schema public from powerbi_leitura;

-- Conferência: deve mostrar as 2 visões e quantas linhas cada uma tem.
select 'bi.creditos' as visao, count(*) as linhas from bi.creditos
union all
select 'bi.limite_previsto', count(*) from bi.limite_previsto;
