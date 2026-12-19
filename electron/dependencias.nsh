!include nsDialogs.nsh

!ifndef BUILD_UNINSTALLER
!macro customPageAfterChangeDir
  Page custom MostrarDependencias
!macroend

!macro customHeader
Function MostrarDependencias
  !insertmacro MUI_HEADER_TEXT "Requisitos para usar o PDV" "Confira a preparação do banco antes de abrir o sistema."
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  ${NSD_CreateLabel} 0 0 100% 28u "O PDV precisa de PostgreSQL 15 ou superior. O banco pode estar neste computador ou em um servidor acessível pela rede."
  Pop $0
  SetRegView 64
  ClearErrors
  EnumRegKey $1 HKLM "SOFTWARE\PostgreSQL\Installations" 0
  ${If} ${Errors}
    StrCpy $1 "Nenhum registro de instalação local do PostgreSQL foi encontrado. Se não houver um servidor na rede, instale o PostgreSQL."
  ${Else}
    StrCpy $1 "Encontramos registro de PostgreSQL nesta máquina. A versão e a conexão serão verificadas ao abrir o PDV."
  ${EndIf}
  SetRegView lastused
  ${NSD_CreateLabel} 0 32u 100% 28u "$1"
  Pop $0
  ${NSD_CreateLink} 0 64u 100% 14u "Baixar PostgreSQL pelo site oficial"
  Pop $0
  ${NSD_OnClick} $0 AbrirDownloadPostgreSQL
  ${NSD_CreateLabel} 0 82u 100% 28u "É necessário um banco com as tabelas desta versão e um gerente ativo. Configure a conexão no arquivo .env indicado pelo aplicativo."
  Pop $0
  ${NSD_CreateLabel} 0 114u 100% 28u "O PDV verifica os requisitos antes de abrir. Não cria tabelas nem executa migrações automaticamente. Node.js e navegador já estão incluídos."
  Pop $0
  nsDialogs::Show
FunctionEnd

Function AbrirDownloadPostgreSQL
  Pop $0
  ExecShell "open" "https://www.postgresql.org/download/windows/"
FunctionEnd
!macroend
!endif
