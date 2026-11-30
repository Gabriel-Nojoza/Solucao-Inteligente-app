# Conectar o Power BI no banco do app (só leitura)

O Power BI busca os pedidos de crédito direto no banco do app (Supabase = PostgreSQL),
como mais uma fonte ao lado do Winthor. A cada atualização agendada ele pega tudo até aquele momento.

## 1. No Supabase (uma vez)
1. SQL Editor > colar `supabase/11-power-bi-leitura.sql`.
2. Trocar `COLOQUE-A-SENHA-AQUI` por uma senha forte (16+ caracteres, letras e números). **Não salvar a senha em arquivo.**
3. Run. O resultado mostra as 2 visões e quantas linhas cada uma tem.

O que foi criado:
| Visão | O que tem |
|---|---|
| `bi.creditos` | Um pedido por linha: data, tipo, situação, valor pedido e aprovado, cliente, vendedor, supervisor, aprovador, horas até decidir, motivo da recusa |
| `bi.limite_previsto` | Por cliente com pedido: limite do Winthor + aprovado e ainda não lançado = limite que vai valer |

O usuário `powerbi_leitura` só enxerga essas 2 visões. Não vê as tabelas, não grava, não apaga.

## 2. Os dados da conexão
No Supabase, botão **Connect** (no alto) > **Session pooler**. Anotar:
- **Servidor:** o `host` (algo como `aws-0-sa-east-1.pooler.supabase.com`) + `:5432`
- **Banco:** `postgres`
- **Usuário:** `powerbi_leitura.` + o código do projeto (ex.: `powerbi_leitura.bawubmfgctumajansgpo`)
- **Senha:** a que foi colocada no passo 1

Usar o **Session pooler** (não o "Direct connection"): a conexão direta do Supabase não funciona em muitas redes.

## 3. Certificado (evita o erro "certificado inválido")
O Supabase usa um certificado próprio, que o Windows não conhece.
1. Supabase > Project Settings > Database > **SSL Configuration** > **Download certificate**.
2. No computador do Power BI Desktop: clicar 2 vezes no arquivo > Instalar certificado > **Máquina Local** >
   "Colocar todos os certificados no repositório a seguir" > **Autoridades de Certificação Raiz Confiáveis** > Concluir.
3. Fazer o mesmo no computador do **gateway**, se o Power BI online usar um.

## 4. No Power BI Desktop
1. Obter dados > **Banco de dados PostgreSQL**.
2. Servidor: `host:5432` · Banco de dados: `postgres` · Modo: **Importar**.
3. Credenciais: aba **Banco de dados** > usuário e senha do passo 2.
4. Marcar `bi.creditos` e `bi.limite_previsto` > Carregar.
5. Relacionar com o modelo do Winthor por `codcli` (cliente) e `codusur` (vendedor).

## 5. No Power BI online (depois de publicar)
Configurações do modelo semântico > **Credenciais da fonte de dados** > PostgreSQL > usuário e senha.
Se pedir gateway, usar o mesmo que já atualiza o Winthor (com o certificado do passo 3 instalado nele).
A atualização agendada que já existe (7:30, 12:30, 14:00, 16:30) passa a trazer os créditos também.

## Trocar a senha
Rodar o `11-power-bi-leitura.sql` de novo com a senha nova e atualizar as credenciais no Power BI.

## Desligar o acesso
```sql
alter role powerbi_leitura nologin;
```
