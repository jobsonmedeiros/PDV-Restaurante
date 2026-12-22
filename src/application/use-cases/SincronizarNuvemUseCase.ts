export interface ResultadoSincronizacaoNuvem {
  sincronizadas: number;
  pendentes: number;
  ultimaSincronizacao: Date | null;
}

export interface StatusSincronizacaoNuvem {
  nuvemAtiva: boolean;
  pendentes: number;
}

export interface RepositorioSincronizacaoNuvemPort {
  sincronizar(): Promise<ResultadoSincronizacaoNuvem>;
  consultarStatus(): Promise<StatusSincronizacaoNuvem>;
}

export class SincronizarNuvemUseCase {
  constructor(private readonly repositorio: RepositorioSincronizacaoNuvemPort) {}

  executar(): Promise<ResultadoSincronizacaoNuvem> {
    return this.repositorio.sincronizar();
  }

  consultarStatus(): Promise<StatusSincronizacaoNuvem> {
    return this.repositorio.consultarStatus();
  }
}
