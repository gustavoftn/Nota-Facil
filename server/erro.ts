/** Erro com mensagem que pode ser mostrada à pessoa */
export class ErroApp extends Error {
  constructor(message: string, public status = 502, public codigo?: "sessao") {
    super(message);
  }
}

/** O Canvas não mostra esse conteúdo para a pessoa, mas o token está certo */
export class SemPermissao extends ErroApp {}
