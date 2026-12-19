-- Restaurante do Chef - estrutura vazia para instalacao
-- Extraida do banco PostgreSQL 19 atual, sem registros ou credenciais.
-- Execute este arquivo conectado a um banco PostgreSQL vazio, previamente criado.
-- Contem tabelas, chaves, indices, relacionamentos e sequencias; nao cria o banco nem usuarios PostgreSQL.
-- Nenhum gerente, PIN, produto ou venda e incluido. Configure o gerente inicial depois da importacao.
-- A transacao impede a aplicacao parcial da estrutura em caso de erro.

BEGIN;

--
-- PostgreSQL database dump
--


-- Dumped from database version 19.0
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: CategoriaProduto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CategoriaProduto" (
    ativa boolean DEFAULT true NOT NULL,
    id integer NOT NULL,
    nome text NOT NULL,
    ordem integer DEFAULT 0 NOT NULL
);


--
-- Name: CategoriaProduto_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."CategoriaProduto_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: CategoriaProduto_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."CategoriaProduto_id_seq" OWNED BY public."CategoriaProduto".id;


--
-- Name: Comanda; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Comanda" (
    "abertaEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "codigoDiario" text NOT NULL,
    "criadoPorId" integer NOT NULL,
    "fechadaEm" timestamp(3) with time zone,
    id integer NOT NULL,
    "mesaId" integer,
    "nomeResponsavel" text NOT NULL,
    "numeroComandaPapel" text,
    status text DEFAULT 'ABERTA'::text NOT NULL,
    "turnoId" integer NOT NULL,
    "valorTotalCentavos" integer DEFAULT 0 NOT NULL,
    "chaveOperacao" text,
    "resumoOperacao" text,
    "trocoCentavos" integer DEFAULT 0 NOT NULL,
    versao integer DEFAULT 0 NOT NULL,
    CONSTRAINT "Comanda_status_check_04faf3ee" CHECK ((status = ANY (ARRAY['ABERTA'::text, 'FECHADA'::text, 'CANCELADA'::text])))
);


--
-- Name: Comanda_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Comanda_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Comanda_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Comanda_id_seq" OWNED BY public."Comanda".id;


--
-- Name: ConfiguracaoRestaurante; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ConfiguracaoRestaurante" (
    "atualizadoEm" timestamp(3) with time zone NOT NULL,
    id integer DEFAULT 1 NOT NULL,
    "modoOperacao" text DEFAULT 'COMANDA_PAPEL'::text NOT NULL,
    "totalMesas" integer DEFAULT 15 NOT NULL,
    CONSTRAINT "ConfiguracaoRestaurante_modoOperacao_check_cc4754db" CHECK (("modoOperacao" = ANY (ARRAY['COMANDA_PAPEL'::text, 'PEDIDOS_SALAO'::text])))
);


--
-- Name: EventoCedula; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."EventoCedula" (
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    "pagamentoId" integer NOT NULL,
    tipo text NOT NULL,
    "valorCentavos" integer NOT NULL,
    CONSTRAINT "EventoCedula_tipo_check_6796b0d5" CHECK ((tipo = ANY (ARRAY['RECEBI'::text, 'DEVOLVI'::text])))
);


--
-- Name: EventoCedula_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."EventoCedula_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: EventoCedula_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."EventoCedula_id_seq" OWNED BY public."EventoCedula".id;


--
-- Name: ItemComanda; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ItemComanda" (
    "autorId" integer NOT NULL,
    cancelado boolean DEFAULT false NOT NULL,
    "canceladoPorId" integer,
    "comandaId" integer NOT NULL,
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    entregue boolean DEFAULT false NOT NULL,
    "entreguePorId" integer,
    id integer NOT NULL,
    "nomeHistorico" text NOT NULL,
    observacao text,
    "precoUnitarioCentavos" integer NOT NULL,
    "produtoId" integer NOT NULL,
    quantidade integer DEFAULT 1 NOT NULL,
    "subtotalCentavos" integer NOT NULL,
    "autorNome" text DEFAULT ''::text NOT NULL,
    "entregueEm" timestamp(3) with time zone,
    "quantidadeEntregue" integer DEFAULT 0 NOT NULL
);


--
-- Name: ItemComanda_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."ItemComanda_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ItemComanda_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."ItemComanda_id_seq" OWNED BY public."ItemComanda".id;


--
-- Name: LogAuditoria; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."LogAuditoria" (
    acao text NOT NULL,
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    detalhes text NOT NULL,
    id integer NOT NULL,
    "usuarioId" integer NOT NULL
);


--
-- Name: LogAuditoria_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."LogAuditoria_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: LogAuditoria_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."LogAuditoria_id_seq" OWNED BY public."LogAuditoria".id;


--
-- Name: Mesa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Mesa" (
    ativa boolean DEFAULT true NOT NULL,
    id integer NOT NULL,
    numero integer NOT NULL
);


--
-- Name: Mesa_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Mesa_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Mesa_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Mesa_id_seq" OWNED BY public."Mesa".id;


--
-- Name: MovimentacaoCaixa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."MovimentacaoCaixa" (
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    motivo text NOT NULL,
    tipo text NOT NULL,
    "turnoId" integer NOT NULL,
    "valorCentavos" integer NOT NULL,
    CONSTRAINT "MovimentacaoCaixa_tipo_check_fed940cd" CHECK ((tipo = ANY (ARRAY['REFORCO'::text, 'SANGRIA'::text, 'DEVOLUCAO'::text])))
);


--
-- Name: MovimentacaoCaixa_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."MovimentacaoCaixa_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: MovimentacaoCaixa_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."MovimentacaoCaixa_id_seq" OWNED BY public."MovimentacaoCaixa".id;


--
-- Name: Pagamento; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Pagamento" (
    "comandaId" integer NOT NULL,
    "confirmadoManualmente" boolean DEFAULT true NOT NULL,
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    forma text NOT NULL,
    id integer NOT NULL,
    "turnoId" integer NOT NULL,
    "valorCentavos" integer NOT NULL,
    CONSTRAINT "Pagamento_forma_check_6bb2ff39" CHECK ((forma = ANY (ARRAY['DINHEIRO'::text, 'PIX'::text, 'CREDITO'::text, 'DEBITO'::text])))
);


--
-- Name: Pagamento_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Pagamento_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Pagamento_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Pagamento_id_seq" OWNED BY public."Pagamento".id;


--
-- Name: Produto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Produto" (
    ativo boolean DEFAULT true NOT NULL,
    "categoriaId" integer NOT NULL,
    "codigoRapido" text,
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    disponivel boolean DEFAULT true NOT NULL,
    id integer NOT NULL,
    nome text NOT NULL,
    "precoCentavos" integer NOT NULL
);


--
-- Name: Produto_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Produto_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Produto_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Produto_id_seq" OWNED BY public."Produto".id;


--
-- Name: SessaoAcesso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SessaoAcesso" (
    "credencialHash" text NOT NULL,
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "expiraEm" timestamp(3) with time zone NOT NULL,
    "tokenHash" text NOT NULL,
    "usuarioId" integer NOT NULL
);


--
-- Name: TentativaAcesso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TentativaAcesso" (
    chave text NOT NULL,
    "inicioJanela" timestamp(3) with time zone DEFAULT now() NOT NULL,
    quantidade integer DEFAULT 0 NOT NULL
);


--
-- Name: TurnoCaixa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TurnoCaixa" (
    "abertoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "fechadoEm" timestamp(3) with time zone,
    id integer NOT NULL,
    "operadorId" integer NOT NULL,
    "saldoFinalCentavos" integer,
    "saldoInicialCentavos" integer NOT NULL,
    status text DEFAULT 'ABERTO'::text NOT NULL,
    CONSTRAINT "TurnoCaixa_status_check_832b3649" CHECK ((status = ANY (ARRAY['ABERTO'::text, 'BLOQUEADO'::text, 'FECHADO'::text])))
);


--
-- Name: TurnoCaixa_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."TurnoCaixa_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: TurnoCaixa_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."TurnoCaixa_id_seq" OWNED BY public."TurnoCaixa".id;


--
-- Name: Usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Usuario" (
    ativo boolean DEFAULT true NOT NULL,
    "criadoEm" timestamp(3) with time zone DEFAULT now() NOT NULL,
    id integer NOT NULL,
    nome text NOT NULL,
    perfil text NOT NULL,
    "pinHash" text NOT NULL,
    CONSTRAINT "Usuario_perfil_check_9acf8114" CHECK ((perfil = ANY (ARRAY['GERENTE'::text, 'CAIXA'::text, 'GARCOM'::text, 'COZINHA'::text, 'BUFE'::text])))
);


--
-- Name: Usuario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Usuario_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Usuario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Usuario_id_seq" OWNED BY public."Usuario".id;


--
-- Name: CategoriaProduto id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CategoriaProduto" ALTER COLUMN id SET DEFAULT nextval('public."CategoriaProduto_id_seq"'::regclass);


--
-- Name: Comanda id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comanda" ALTER COLUMN id SET DEFAULT nextval('public."Comanda_id_seq"'::regclass);


--
-- Name: EventoCedula id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."EventoCedula" ALTER COLUMN id SET DEFAULT nextval('public."EventoCedula_id_seq"'::regclass);


--
-- Name: ItemComanda id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ItemComanda" ALTER COLUMN id SET DEFAULT nextval('public."ItemComanda_id_seq"'::regclass);


--
-- Name: LogAuditoria id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LogAuditoria" ALTER COLUMN id SET DEFAULT nextval('public."LogAuditoria_id_seq"'::regclass);


--
-- Name: Mesa id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Mesa" ALTER COLUMN id SET DEFAULT nextval('public."Mesa_id_seq"'::regclass);


--
-- Name: MovimentacaoCaixa id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimentacaoCaixa" ALTER COLUMN id SET DEFAULT nextval('public."MovimentacaoCaixa_id_seq"'::regclass);


--
-- Name: Pagamento id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Pagamento" ALTER COLUMN id SET DEFAULT nextval('public."Pagamento_id_seq"'::regclass);


--
-- Name: Produto id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Produto" ALTER COLUMN id SET DEFAULT nextval('public."Produto_id_seq"'::regclass);


--
-- Name: TurnoCaixa id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TurnoCaixa" ALTER COLUMN id SET DEFAULT nextval('public."TurnoCaixa_id_seq"'::regclass);


--
-- Name: Usuario id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Usuario" ALTER COLUMN id SET DEFAULT nextval('public."Usuario_id_seq"'::regclass);


--
-- Name: CategoriaProduto CategoriaProduto_nome_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CategoriaProduto"
    ADD CONSTRAINT "CategoriaProduto_nome_key" UNIQUE (nome);


--
-- Name: CategoriaProduto CategoriaProduto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CategoriaProduto"
    ADD CONSTRAINT "CategoriaProduto_pkey" PRIMARY KEY (id);


--
-- Name: Comanda Comanda_chaveOperacao_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comanda"
    ADD CONSTRAINT "Comanda_chaveOperacao_key" UNIQUE ("chaveOperacao");


--
-- Name: Comanda Comanda_codigoDiario_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comanda"
    ADD CONSTRAINT "Comanda_codigoDiario_key" UNIQUE ("codigoDiario");


--
-- Name: Comanda Comanda_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comanda"
    ADD CONSTRAINT "Comanda_pkey" PRIMARY KEY (id);


--
-- Name: ConfiguracaoRestaurante ConfiguracaoRestaurante_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ConfiguracaoRestaurante"
    ADD CONSTRAINT "ConfiguracaoRestaurante_pkey" PRIMARY KEY (id);


--
-- Name: EventoCedula EventoCedula_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."EventoCedula"
    ADD CONSTRAINT "EventoCedula_pkey" PRIMARY KEY (id);


--
-- Name: ItemComanda ItemComanda_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ItemComanda"
    ADD CONSTRAINT "ItemComanda_pkey" PRIMARY KEY (id);


--
-- Name: LogAuditoria LogAuditoria_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LogAuditoria"
    ADD CONSTRAINT "LogAuditoria_pkey" PRIMARY KEY (id);


--
-- Name: Mesa Mesa_numero_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Mesa"
    ADD CONSTRAINT "Mesa_numero_key" UNIQUE (numero);


--
-- Name: Mesa Mesa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Mesa"
    ADD CONSTRAINT "Mesa_pkey" PRIMARY KEY (id);


--
-- Name: MovimentacaoCaixa MovimentacaoCaixa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimentacaoCaixa"
    ADD CONSTRAINT "MovimentacaoCaixa_pkey" PRIMARY KEY (id);


--
-- Name: Pagamento Pagamento_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Pagamento"
    ADD CONSTRAINT "Pagamento_pkey" PRIMARY KEY (id);


--
-- Name: Produto Produto_codigoRapido_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Produto"
    ADD CONSTRAINT "Produto_codigoRapido_key" UNIQUE ("codigoRapido");


--
-- Name: Produto Produto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Produto"
    ADD CONSTRAINT "Produto_pkey" PRIMARY KEY (id);


--
-- Name: SessaoAcesso SessaoAcesso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SessaoAcesso"
    ADD CONSTRAINT "SessaoAcesso_pkey" PRIMARY KEY ("tokenHash");


--
-- Name: TentativaAcesso TentativaAcesso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TentativaAcesso"
    ADD CONSTRAINT "TentativaAcesso_pkey" PRIMARY KEY (chave);


--
-- Name: TurnoCaixa TurnoCaixa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TurnoCaixa"
    ADD CONSTRAINT "TurnoCaixa_pkey" PRIMARY KEY (id);


--
-- Name: Usuario Usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Usuario"
    ADD CONSTRAINT "Usuario_pkey" PRIMARY KEY (id);


--
-- Name: Comanda_criadoPorId_idx_b3526585; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Comanda_criadoPorId_idx_b3526585" ON public."Comanda" USING btree ("criadoPorId");


--
-- Name: Comanda_mesaId_idx_81c645f6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Comanda_mesaId_idx_81c645f6" ON public."Comanda" USING btree ("mesaId");


--
-- Name: Comanda_turnoId_idx_52a60591; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Comanda_turnoId_idx_52a60591" ON public."Comanda" USING btree ("turnoId");


--
-- Name: EventoCedula_pagamentoId_idx_e79e4f15; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "EventoCedula_pagamentoId_idx_e79e4f15" ON public."EventoCedula" USING btree ("pagamentoId");


--
-- Name: ItemComanda_autorId_idx_be130d49; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ItemComanda_autorId_idx_be130d49" ON public."ItemComanda" USING btree ("autorId");


--
-- Name: ItemComanda_canceladoPorId_idx_262c11d8; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ItemComanda_canceladoPorId_idx_262c11d8" ON public."ItemComanda" USING btree ("canceladoPorId");


--
-- Name: ItemComanda_comandaId_idx_f7c18942; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ItemComanda_comandaId_idx_f7c18942" ON public."ItemComanda" USING btree ("comandaId");


--
-- Name: ItemComanda_entreguePorId_idx_d0db8591; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ItemComanda_entreguePorId_idx_d0db8591" ON public."ItemComanda" USING btree ("entreguePorId");


--
-- Name: ItemComanda_produtoId_idx_eb62fdb9; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "ItemComanda_produtoId_idx_eb62fdb9" ON public."ItemComanda" USING btree ("produtoId");


--
-- Name: LogAuditoria_usuarioId_idx_5f01c7d6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "LogAuditoria_usuarioId_idx_5f01c7d6" ON public."LogAuditoria" USING btree ("usuarioId");


--
-- Name: MovimentacaoCaixa_turnoId_idx_52a60591; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "MovimentacaoCaixa_turnoId_idx_52a60591" ON public."MovimentacaoCaixa" USING btree ("turnoId");


--
-- Name: Pagamento_comandaId_idx_f7c18942; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Pagamento_comandaId_idx_f7c18942" ON public."Pagamento" USING btree ("comandaId");


--
-- Name: Pagamento_turnoId_idx_52a60591; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Pagamento_turnoId_idx_52a60591" ON public."Pagamento" USING btree ("turnoId");


--
-- Name: Produto_categoriaId_idx_63b46427; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Produto_categoriaId_idx_63b46427" ON public."Produto" USING btree ("categoriaId");


--
-- Name: SessaoAcesso_expiraEm_idx_775818ab; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SessaoAcesso_expiraEm_idx_775818ab" ON public."SessaoAcesso" USING btree ("expiraEm");


--
-- Name: SessaoAcesso_usuarioId_idx_5f01c7d6; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "SessaoAcesso_usuarioId_idx_5f01c7d6" ON public."SessaoAcesso" USING btree ("usuarioId");


--
-- Name: TurnoCaixa_operadorId_idx_b7d31568; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "TurnoCaixa_operadorId_idx_b7d31568" ON public."TurnoCaixa" USING btree ("operadorId");


--
-- Name: Comanda Comanda_criadoPorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comanda"
    ADD CONSTRAINT "Comanda_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES public."Usuario"(id);


--
-- Name: Comanda Comanda_mesaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comanda"
    ADD CONSTRAINT "Comanda_mesaId_fkey" FOREIGN KEY ("mesaId") REFERENCES public."Mesa"(id);


--
-- Name: Comanda Comanda_turnoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comanda"
    ADD CONSTRAINT "Comanda_turnoId_fkey" FOREIGN KEY ("turnoId") REFERENCES public."TurnoCaixa"(id);


--
-- Name: EventoCedula EventoCedula_pagamentoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."EventoCedula"
    ADD CONSTRAINT "EventoCedula_pagamentoId_fkey" FOREIGN KEY ("pagamentoId") REFERENCES public."Pagamento"(id);


--
-- Name: ItemComanda ItemComanda_autorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ItemComanda"
    ADD CONSTRAINT "ItemComanda_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES public."Usuario"(id);


--
-- Name: ItemComanda ItemComanda_canceladoPorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ItemComanda"
    ADD CONSTRAINT "ItemComanda_canceladoPorId_fkey" FOREIGN KEY ("canceladoPorId") REFERENCES public."Usuario"(id);


--
-- Name: ItemComanda ItemComanda_comandaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ItemComanda"
    ADD CONSTRAINT "ItemComanda_comandaId_fkey" FOREIGN KEY ("comandaId") REFERENCES public."Comanda"(id);


--
-- Name: ItemComanda ItemComanda_entreguePorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ItemComanda"
    ADD CONSTRAINT "ItemComanda_entreguePorId_fkey" FOREIGN KEY ("entreguePorId") REFERENCES public."Usuario"(id);


--
-- Name: ItemComanda ItemComanda_produtoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ItemComanda"
    ADD CONSTRAINT "ItemComanda_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES public."Produto"(id);


--
-- Name: LogAuditoria LogAuditoria_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."LogAuditoria"
    ADD CONSTRAINT "LogAuditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: MovimentacaoCaixa MovimentacaoCaixa_turnoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimentacaoCaixa"
    ADD CONSTRAINT "MovimentacaoCaixa_turnoId_fkey" FOREIGN KEY ("turnoId") REFERENCES public."TurnoCaixa"(id);


--
-- Name: Pagamento Pagamento_comandaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Pagamento"
    ADD CONSTRAINT "Pagamento_comandaId_fkey" FOREIGN KEY ("comandaId") REFERENCES public."Comanda"(id);


--
-- Name: Pagamento Pagamento_turnoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Pagamento"
    ADD CONSTRAINT "Pagamento_turnoId_fkey" FOREIGN KEY ("turnoId") REFERENCES public."TurnoCaixa"(id);


--
-- Name: Produto Produto_categoriaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Produto"
    ADD CONSTRAINT "Produto_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES public."CategoriaProduto"(id);


--
-- Name: SessaoAcesso SessaoAcesso_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SessaoAcesso"
    ADD CONSTRAINT "SessaoAcesso_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: TurnoCaixa TurnoCaixa_operadorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TurnoCaixa"
    ADD CONSTRAINT "TurnoCaixa_operadorId_fkey" FOREIGN KEY ("operadorId") REFERENCES public."Usuario"(id);


--
-- PostgreSQL database dump complete
--

COMMIT;
