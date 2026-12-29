"use client";
import type React from "react";
import { ItensContaPdv } from "./ItensContaPdv";
import { ConferenciaCedulas } from "./ConferenciaCedulas";
import { IdentificacaoComanda } from "./IdentificacaoComanda";
import { PagamentosEletronicos } from "./PagamentosEletronicos";
import { DivisaoContaPdv } from "./DivisaoContaPdv";
import { BarraFinalizacaoPdv } from "./BarraFinalizacaoPdv";
import type { Comanda } from "@/domain/entities/Comanda";
import {
  type FormaPagamentoEletronico,
  type RegistroPagamentoEletronico,
  type MovimentacaoNota,
} from "@/domain/services/CalculadoraFinanceira";

interface FechamentoPdvProps {
  modoPapelAtivo: boolean;
  vendaBalcao: boolean;
  aoAlterarVendaBalcao: (balcao: boolean) => void;
  finalizando: boolean;
  finalizacaoIncerta: boolean;
  aoLimparConferencia: () => void;
  numeroComandaPapel: string;
  setNumeroComandaPapel: (valor: string) => void;
  mesaPapelSelecionada: number | null;
  setMesaPapelSelecionada: (mesa: number | null) => void;
  mesasValidas: number[];
  comandaAtiva: Comanda | undefined;
  totalContaCentavos: number;
  saldoRestanteCentavos: number;
  totalRecebidoDinheiroCentavos: number;
  totalDevolvidoDinheiroCentavos: number;
  liquidoNotasCentavos: number;
  trocoCentavos: number;
  pagamentos: RegistroPagamentoEletronico[];
  setPagamentos: React.Dispatch<React.SetStateAction<RegistroPagamentoEletronico[]>>;
  movimentacoesNotas: MovimentacaoNota[];
  aoRemoverNota: (id: string) => void;
  aoRemoverItem: (itemId: string) => void;
  aoRegistrarPagamento: (forma: FormaPagamentoEletronico, valorTexto: string) => boolean;
  aoRegistrarNota: (tipo: "RECEBI" | "DEVOLVI", valorTexto: string) => boolean;
  aoEditarNota: (id: string, novoValorTexto: string) => boolean;
  aoFinalizar: () => void;
}

export function FechamentoPdv(propriedades: FechamentoPdvProps) {
  const { finalizando, finalizacaoIncerta, modoPapelAtivo, comandaAtiva, totalContaCentavos, saldoRestanteCentavos } = propriedades;
  const bloqueado = finalizando || finalizacaoIncerta;
  const itens = comandaAtiva?.listarItensAgrupados() ?? [];
  const quantidadeItens = itens.reduce((total, item) => total + item.quantidade, 0);
  const podeLimparEletronicos = propriedades.pagamentos.length > 0 && propriedades.movimentacoesNotas.length === 0;

  return (
    <section id="resumo-comanda" className="fechamento-pdv superficie">
      {modoPapelAtivo && (
        <div className="identificacao-resumo">
          <IdentificacaoComanda
            vendaBalcao={propriedades.vendaBalcao}
            aoAlterarVendaBalcao={propriedades.aoAlterarVendaBalcao}
            bloqueado={bloqueado}
            numero={propriedades.numeroComandaPapel}
            aoAlterarNumero={propriedades.setNumeroComandaPapel}
            mesa={propriedades.mesaPapelSelecionada}
            aoAlterarMesa={propriedades.setMesaPapelSelecionada}
            mesas={propriedades.mesasValidas}
          />
        </div>
      )}

      <div className="cabecalho-conta" style={{ position: "relative" }}>
        <div>
          <h2>
            {modoPapelAtivo
              ? propriedades.vendaBalcao
                ? "Venda de balcão"
                : propriedades.numeroComandaPapel.trim()
                  ? `Resumo da comanda #${propriedades.numeroComandaPapel.trim()}`
                  : "Resumo da comanda"
              : comandaAtiva?.nomeCliente ?? "Selecione uma comanda"}
          </h2>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <DivisaoContaPdv saldoRestanteCentavos={saldoRestanteCentavos} totalContaCentavos={totalContaCentavos} />
          <span className="selo-itens">
            {quantidadeItens} {quantidadeItens === 1 ? "item" : "itens"}
          </span>
        </div>
      </div>

      <div className="corpo-conta">
        <ItensContaPdv comanda={comandaAtiva} bloqueado={bloqueado} totalCentavos={totalContaCentavos} aoRemover={propriedades.aoRemoverItem} />
        <section className="area-pagamentos-pdv" aria-label="Recebimento da venda">
          <div className="pagamentos-comanda">
            <ConferenciaCedulas
              bloqueado={bloqueado}
              saldoRestanteCentavos={saldoRestanteCentavos}
              totalRecebidoDinheiroCentavos={propriedades.totalRecebidoDinheiroCentavos}
              totalDevolvidoDinheiroCentavos={propriedades.totalDevolvidoDinheiroCentavos}
              liquidoNotasCentavos={propriedades.liquidoNotasCentavos}
              trocoCentavos={propriedades.trocoCentavos}
              movimentacoesNotas={propriedades.movimentacoesNotas}
              aoRemoverNota={propriedades.aoRemoverNota}
              aoRegistrarNota={propriedades.aoRegistrarNota}
              aoEditarNota={propriedades.aoEditarNota}
            />
            <PagamentosEletronicos
              bloqueado={bloqueado}
              pagamentos={propriedades.pagamentos}
              aoAlterar={propriedades.setPagamentos}
              aoRegistrar={propriedades.aoRegistrarPagamento}
            />
          </div>
          <BarraFinalizacaoPdv
            finalizando={finalizando}
            finalizacaoIncerta={finalizacaoIncerta}
            quantidadeItens={quantidadeItens}
            trocoCentavos={propriedades.trocoCentavos}
            saldoRestanteCentavos={saldoRestanteCentavos}
            podeLimparEletronicos={podeLimparEletronicos}
            aoLimparConferencia={propriedades.aoLimparConferencia}
            aoFinalizar={propriedades.aoFinalizar}
          />
        </section>
      </div>
    </section>
  );
}