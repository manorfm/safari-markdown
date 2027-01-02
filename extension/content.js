(() => {
  // extension/locale-vault.js
  var vaultMessages = {
    en: {
      vaultTitle: "Vault",
      vaultLoad: "Load vault",
      vaultLoadLocal: "Load local vault",
      vaultLoadProgress: "Vault loading progress",
      vaultRemoteUrlLabel: "HTTPS address of a vault, index, or GitHub repository",
      vaultLoadRemote: "Load remote vault",
      vaultViewLabel: "Vault view",
      vaultList: "List",
      vaultMap: "Map",
      vaultSearch: "Search notes",
      vaultBuildMap: "Build the map",
      vaultReadAndBuild: "Read notes and build map",
      vaultCancel: "Cancel",
      vaultNotesLabel: "Vault notes",
      vaultCloseConnections: "Close connections",
      vaultOpenNote: "Open note",
      vaultRemoteTitle: "Remote vault",
      vaultLoadAnother: "Load another vault",
      vaultNoteError: "Couldn't open this note.",
      vaultNoNotes: "No notes",
      vaultOutgoing: "Outgoing links",
      vaultIncoming: "Backlinks",
      vaultNoSearchResults: "No notes match your search.",
      vaultMoreNotes: "Show more notes ($1 remaining)",
      vaultRemoteConsentOne: "Some connections are missing from the index. Read $1 note from this vault to build the map.",
      vaultRemoteConsentMany: "Some connections are missing from the index. Read up to $1 notes from this vault to build the map.",
      vaultBuildingMap: "Building the map\u2026",
      vaultIndexingLinks: "Mapping connections: $1 of $2\u2026",
      vaultMapError: "Couldn't build the map.",
      vaultFetchingNotes: "Fetching notes: $1 of $2.",
      vaultOneNote: "$1 note",
      vaultManyNotes: "$1 notes",
      vaultUnverified: "$1 with unverified connections",
      vaultUnread: "$1 unread",
      vaultFetchingIndex: "Loading the vault index\u2026",
      vaultRemoteError: "Couldn't load the remote vault.",
      vaultLocalUnsupported: "This browser doesn't support loading a local vault.",
      vaultPreparing: "Preparing the vault\u2026",
      vaultSelectionExpired: "The vault selection expired. Load the vault again.",
      vaultNoMarkdown: "This vault has no Markdown notes.",
      vaultReadingNotes: "Reading notes: $1 of $2\u2026",
      vaultUnreadable: "Couldn't read any notes. Each file must be 1 MiB or smaller.",
      vaultIndexing: "Organizing notes\u2026",
      vaultLoadError: "Couldn't load the vault.",
      vaultZoomOut: "Zoom out",
      vaultZoomFit: "Show all notes",
      vaultZoomIn: "Zoom in",
      vaultOneConnection: "1 connection",
      vaultManyConnections: "$1 connections",
      vaultMapHelp: "3D note map. Use the arrow keys to orbit, Shift and arrows to pan, or plus and minus to zoom.",
      vaultRemoteNoMarkdown: "The vault index must list Markdown notes.",
      vaultRemoteBadUrl: "Enter an HTTPS address for a vault or its index, without credentials, query parameters, or fragments.",
      vaultRemoteNoteUrl: "Enter the address of the vault containing this note or the address of an index.",
      vaultRemoteBadLinks: "The links in the vault index are invalid or exceed the limit.",
      vaultRemoteBadLink: "A link in the vault index is invalid.",
      vaultRemoteBadJson: "The remote index contains invalid JSON.",
      vaultRemoteIndexFormat: "Use a version 1 JSON index with a notes array.",
      vaultRemoteNoteLimit: "The remote index exceeds the limit of 500 notes.",
      vaultRemoteMissingPath: "A note in the remote index has no path.",
      vaultRemoteUnknownListing: "This page doesn't show a recognizable directory listing.",
      vaultRemoteFetchError: "Couldn't reach this address. Check the URL and the site permission in Safari.",
      vaultRemoteUnavailable: "The server didn't provide this address directly.",
      vaultGitHubBadUrl: "Enter the GitHub address of a repository or a folder inside it.",
      vaultGitHubOpenTab: "Open this repository in a Safari tab and allow Safari Markdown on GitHub, then try again.",
      vaultGitHubUnavailable: "Could not read this repository in the linked GitHub tab. Check that the signed-in account can open it.",
      vaultGitHubCatalogFormat: "The GitHub repository page did not provide a recognizable listing.",
      vaultGitHubTreeFormat: "GitHub did not provide a usable tree or file listing for this folder.",
      vaultGitHubNoteFormat: "The Markdown source returned by GitHub could not be read.",
      vaultGitHubScopeFormat: "The repository or folder returned by GitHub did not match the address.",
      vaultGitHubLimit: "GitHub did not return a complete list within the vault limit. Try opening a subfolder.",
      vaultGitHubPartial: "Showing notes in this GitHub folder. To read its subfolders, open one directly.",
      vaultGitHubSubfolder: "GitHub did not provide the full listing, and this folder has no Markdown notes. Try opening one of its subfolders.",
      vaultRemoteByteLimit: "The remote response exceeds 1 MiB.",
      vaultRemoteUseListingOrIndex: "Open the vault's HTML directory listing or enter the address of a JSON index.",
      vaultRemoteUnsafeNote: "The index lists a note outside the vault or with an invalid path.",
      vaultRemoteDuplicateNote: "The remote index lists the same note more than once.",
      vaultRemoteNoteNotIndexed: "This note isn't in the remote vault index.",
      vaultRemoteNotMarkdown: "The server didn't return a plain-text Markdown note."
    },
    pt: {
      vaultTitle: "Vault",
      vaultLoad: "Carregar vault",
      vaultLoadLocal: "Carregar vault local",
      vaultLoadProgress: "Progresso do carregamento do vault",
      vaultRemoteUrlLabel: "Endere\xE7o HTTPS do vault, do \xEDndice ou do reposit\xF3rio GitHub",
      vaultLoadRemote: "Carregar vault remoto",
      vaultViewLabel: "Visualiza\xE7\xE3o do vault",
      vaultList: "Lista",
      vaultMap: "Mapa",
      vaultSearch: "Buscar notas",
      vaultBuildMap: "Montar o mapa",
      vaultReadAndBuild: "Ler notas e montar mapa",
      vaultCancel: "Cancelar",
      vaultNotesLabel: "Notas do vault",
      vaultCloseConnections: "Fechar conex\xF5es",
      vaultOpenNote: "Abrir nota",
      vaultRemoteTitle: "Vault remoto",
      vaultLoadAnother: "Carregar outro vault",
      vaultNoteError: "N\xE3o foi poss\xEDvel abrir esta nota.",
      vaultNoNotes: "Nenhuma nota",
      vaultOutgoing: "Para onde aponta",
      vaultIncoming: "Quem aponta para ela",
      vaultNoSearchResults: "Nenhuma nota corresponde \xE0 busca.",
      vaultMoreNotes: "Mostrar mais notas ($1 restantes)",
      vaultRemoteConsentOne: "O \xEDndice n\xE3o informa todas as conex\xF5es. Leia $1 nota deste vault para montar o mapa.",
      vaultRemoteConsentMany: "O \xEDndice n\xE3o informa todas as conex\xF5es. Leia at\xE9 $1 notas deste vault para montar o mapa.",
      vaultBuildingMap: "Montando o mapa\u2026",
      vaultIndexingLinks: "Mapeando conex\xF5es: $1 de $2\u2026",
      vaultMapError: "N\xE3o foi poss\xEDvel montar o mapa.",
      vaultFetchingNotes: "Consultando notas: $1 de $2.",
      vaultOneNote: "$1 nota",
      vaultManyNotes: "$1 notas",
      vaultUnverified: "$1 sem conex\xF5es verificadas",
      vaultUnread: "$1 sem leitura",
      vaultFetchingIndex: "Carregando o \xEDndice do vault\u2026",
      vaultRemoteError: "N\xE3o foi poss\xEDvel carregar o vault remoto.",
      vaultLocalUnsupported: "Este navegador n\xE3o permite carregar um vault local.",
      vaultPreparing: "Preparando o vault\u2026",
      vaultSelectionExpired: "A sele\xE7\xE3o expirou. Carregue o vault novamente.",
      vaultNoMarkdown: "Este vault n\xE3o tem notas Markdown.",
      vaultReadingNotes: "Lendo notas: $1 de $2\u2026",
      vaultUnreadable: "Nenhuma nota p\xF4de ser lida. Cada arquivo deve ter at\xE9 1 MiB.",
      vaultIndexing: "Organizando notas\u2026",
      vaultLoadError: "N\xE3o foi poss\xEDvel carregar o vault.",
      vaultZoomOut: "Diminuir zoom",
      vaultZoomFit: "Mostrar todas as notas",
      vaultZoomIn: "Aumentar zoom",
      vaultOneConnection: "1 conex\xE3o",
      vaultManyConnections: "$1 conex\xF5es",
      vaultMapHelp: "Mapa de notas 3D. Use as setas para girar, Shift e setas para mover, ou mais e menos para alterar o zoom.",
      vaultRemoteNoMarkdown: "O \xEDndice do vault precisa listar notas Markdown.",
      vaultRemoteBadUrl: "Informe uma URL HTTPS de vault ou de \xEDndice, sem credenciais, par\xE2metros ou fragmentos.",
      vaultRemoteNoteUrl: "Informe o endere\xE7o do vault da nota ou do \xEDndice.",
      vaultRemoteBadLinks: "Os v\xEDnculos publicados no \xEDndice do vault s\xE3o inv\xE1lidos ou excedem o limite.",
      vaultRemoteBadLink: "Um v\xEDnculo publicado no \xEDndice do vault \xE9 inv\xE1lido.",
      vaultRemoteBadJson: "O \xEDndice remoto cont\xE9m JSON inv\xE1lido.",
      vaultRemoteIndexFormat: "Use um \xEDndice JSON de vers\xE3o 1 com uma lista notes.",
      vaultRemoteNoteLimit: "O \xEDndice remoto excede o limite de 500 notas.",
      vaultRemoteMissingPath: "Uma nota do \xEDndice remoto est\xE1 sem caminho.",
      vaultRemoteUnknownListing: "Esta p\xE1gina n\xE3o apresenta uma listagem de diret\xF3rio reconhec\xEDvel.",
      vaultRemoteFetchError: "N\xE3o foi poss\xEDvel acessar o endere\xE7o. Confira a URL e a permiss\xE3o deste site no Safari.",
      vaultRemoteUnavailable: "O servidor n\xE3o disponibilizou este endere\xE7o diretamente.",
      vaultGitHubBadUrl: "Informe o endere\xE7o de um reposit\xF3rio GitHub ou de uma pasta dentro dele.",
      vaultGitHubOpenTab: "Abra este reposit\xF3rio em uma aba do Safari, autorize o Safari Markdown no GitHub e tente novamente.",
      vaultGitHubUnavailable: "N\xE3o foi poss\xEDvel ler o reposit\xF3rio na aba do GitHub. Confira se a conta conectada tem acesso a ele.",
      vaultGitHubCatalogFormat: "A p\xE1gina do reposit\xF3rio no GitHub n\xE3o apresentou uma listagem reconhec\xEDvel.",
      vaultGitHubTreeFormat: "O GitHub n\xE3o apresentou uma \xE1rvore ou listagem de arquivos utiliz\xE1vel para esta pasta.",
      vaultGitHubNoteFormat: "N\xE3o foi poss\xEDvel ler a fonte Markdown retornada pelo GitHub.",
      vaultGitHubScopeFormat: "O reposit\xF3rio ou a pasta retornada pelo GitHub n\xE3o corresponde ao endere\xE7o informado.",
      vaultGitHubLimit: "O GitHub n\xE3o retornou uma listagem completa dentro do limite do vault. Tente abrir uma subpasta.",
      vaultGitHubPartial: "Mostrando as notas desta pasta do GitHub. Para ler uma subpasta, abra o endere\xE7o dela.",
      vaultGitHubSubfolder: "O GitHub n\xE3o forneceu a listagem completa, e esta pasta n\xE3o tem notas Markdown. Tente abrir uma das subpastas.",
      vaultRemoteByteLimit: "A resposta remota excede 1 MiB.",
      vaultRemoteUseListingOrIndex: "Abra a listagem HTML do vault ou informe o endere\xE7o de um \xEDndice JSON.",
      vaultRemoteUnsafeNote: "O \xEDndice declara uma nota fora do vault ou com caminho inv\xE1lido.",
      vaultRemoteDuplicateNote: "O \xEDndice remoto declara a mesma nota mais de uma vez.",
      vaultRemoteNoteNotIndexed: "A nota n\xE3o est\xE1 no \xEDndice do vault remoto.",
      vaultRemoteNotMarkdown: "O servidor n\xE3o retornou uma nota Markdown em texto."
    }
  };

  // extension/locale-ui.js
  var uiMessages = {
    en: {
      loadVault: "Load vault",
      loadRemoteVault: "Load remote vault",
      loadDetectedVault: "Load this vault",
      chooseMarkdown: "Choose Markdown file",
      localFile: "Local Markdown file",
      options: "More options",
      checkTab: "Check this tab",
      readPage: "Read page text",
      readSelection: "Read selection",
      diagnostics: "Diagnostics",
      checkActivation: "Check automatic activation",
      checkLocal: "Diagnose local access",
      checkingTab: "Checking this tab\u2026",
      noActiveTab: "Could not identify the active tab.",
      noActivePage: "Could not identify the active page.",
      remoteDetected: "Vault index detected.",
      remoteOpenFailed: "Could not open the remote vault.",
      skipBrowserPage: "This Safari page stays as it is.",
      unknownTabAccess: "Safari did not provide the URL and declined to run the reader. If this is a file, choose it below.",
      localTabAccess: "Safari declined to run the reader in this local tab. Choose the file below to read it in a new tab.",
      siteAccess: "Access denied. Check Safari\u2019s permission for this site.",
      readerStartFailed: "Could not start the reader on this page.",
      primaryFrame: "Safari did not confirm execution in the main frame.",
      readerCommunication: "Could not communicate with the reader.",
      noMarkdown: "No raw Markdown found in this tab.",
      readingUnconfirmed: "The reader did not confirm that it opened.",
      autoFailed: "AUTO_FAILED: The script ran, but automatic reading failed. Try the manual command.",
      autoRendered: "AUTO_RENDERED: The script ran and opened the reader automatically.",
      autoIneligible: "AUTO_INELIGIBLE: The script ran and found no unambiguous raw Markdown. The page stayed as it was.",
      autoPending: "AUTO_PENDING: The script ran and the reader is still loading.",
      autoUnconfirmed: "SCRIPT_UNCONFIRMED: The script did not respond. Its execution and the native cause are unconfirmed. This check neither injects code nor reads page text.",
      chooseFileSize: "Choose a file up to 1 MiB.",
      openingFile: "Opening the file\u2026",
      fileOpenFailed: "Could not open the file. Choose it again.",
      fileEntry: "Choose Markdown file (up to 1 MiB)",
      pasteMarkdown: "Or paste Markdown",
      sourcePlaceholder: "# Your document",
      renderMarkdown: "Read Markdown",
      resumeReading: "Resume reading",
      renderFailed: "Could not render Markdown.",
      readerStyleFailed: "Could not load the reader stylesheet.",
      sourceRestored: "Original source restored",
      fileReadFailed: "Could not read this file: $1",
      fileUnavailable: "The file is unavailable. Choose it again in this tab.",
      importUnavailable: "File unavailable.",
      directUnavailable: "Safari restricted direct access. Choose the original file or paste Markdown.",
      pageUnavailable: "Could not identify the active page. Choose the original file or paste Markdown.",
      renderTabFailed: "Could not render Markdown in this tab.",
      readTabFailed: "Could not read this tab.",
      selectText: "Select text on the page before using this option."
    },
    pt: {
      loadVault: "Carregar vault",
      loadRemoteVault: "Carregar vault remoto",
      loadDetectedVault: "Carregar este vault",
      chooseMarkdown: "Escolher arquivo Markdown",
      localFile: "Arquivo Markdown local",
      options: "Mais op\xE7\xF5es",
      checkTab: "Verificar esta aba",
      readPage: "Ler texto da p\xE1gina",
      readSelection: "Ler sele\xE7\xE3o",
      diagnostics: "Diagn\xF3stico",
      checkActivation: "Verificar ativa\xE7\xE3o autom\xE1tica",
      checkLocal: "Diagnosticar acesso local",
      checkingTab: "Verificando a aba\u2026",
      noActiveTab: "N\xE3o foi poss\xEDvel identificar a aba ativa.",
      noActivePage: "N\xE3o foi poss\xEDvel identificar a p\xE1gina ativa.",
      remoteDetected: "\xCDndice do vault reconhecido.",
      remoteOpenFailed: "N\xE3o foi poss\xEDvel abrir o vault remoto.",
      skipBrowserPage: "Esta p\xE1gina do Safari fica como est\xE1.",
      unknownTabAccess: "O Safari n\xE3o disponibilizou a URL e recusou a execu\xE7\xE3o. Se for um arquivo, selecione-o abaixo.",
      localTabAccess: "O Safari recusou a execu\xE7\xE3o na aba local. Selecione o arquivo abaixo para ler em outra aba.",
      siteAccess: "Acesso recusado. Confira a autoriza\xE7\xE3o deste site no Safari.",
      readerStartFailed: "N\xE3o foi poss\xEDvel iniciar o leitor nesta p\xE1gina.",
      primaryFrame: "O Safari n\xE3o confirmou a execu\xE7\xE3o no quadro principal.",
      readerCommunication: "Falha de comunica\xE7\xE3o com o leitor.",
      noMarkdown: "Nenhum Markdown bruto reconhecido nesta aba.",
      readingUnconfirmed: "Falha de comunica\xE7\xE3o: o leitor n\xE3o confirmou a leitura.",
      autoFailed: "AUTO_FAILED: o script executou, mas o leitor autom\xE1tico falhou. Tente o comando manual.",
      autoRendered: "AUTO_RENDERED: o script executou e apresentou a leitura autom\xE1tica.",
      autoIneligible: "AUTO_INELIGIBLE: o script executou e n\xE3o encontrou Markdown bruto inequ\xEDvoco. A p\xE1gina ficou intacta.",
      autoPending: "AUTO_PENDING: o script executou e a leitura ainda est\xE1 em andamento.",
      autoUnconfirmed: "SCRIPT_UNCONFIRMED: sem resposta do script. A execu\xE7\xE3o e a causa nativa seguem sem confirma\xE7\xE3o. Esta consulta n\xE3o injeta c\xF3digo nem l\xEA o texto da aba.",
      chooseFileSize: "Escolha um arquivo de at\xE9 1 MiB.",
      openingFile: "Abrindo o arquivo\u2026",
      fileOpenFailed: "N\xE3o foi poss\xEDvel abrir o arquivo. Tente selecion\xE1-lo novamente.",
      fileEntry: "Escolher arquivo Markdown (at\xE9 1 MiB)",
      pasteMarkdown: "Ou cole Markdown",
      sourcePlaceholder: "# Seu documento",
      renderMarkdown: "Ler Markdown",
      resumeReading: "Continuar leitura",
      renderFailed: "N\xE3o foi poss\xEDvel renderizar o Markdown.",
      readerStyleFailed: "N\xE3o foi poss\xEDvel carregar o estilo do leitor.",
      sourceRestored: "Fonte recebida restaurada",
      fileReadFailed: "N\xE3o foi poss\xEDvel ler este arquivo: $1",
      fileUnavailable: "O arquivo ficou indispon\xEDvel. Escolha-o novamente nesta aba.",
      importUnavailable: "Arquivo indispon\xEDvel.",
      directUnavailable: "O Safari restringiu a abertura direta. Escolha o arquivo original ou cole Markdown.",
      pageUnavailable: "N\xE3o foi poss\xEDvel identificar a p\xE1gina ativa. Escolha o arquivo original ou cole Markdown.",
      renderTabFailed: "N\xE3o foi poss\xEDvel renderizar o Markdown desta aba.",
      readTabFailed: "N\xE3o foi poss\xEDvel ler esta aba.",
      selectText: "Selecione texto na p\xE1gina antes de usar esta op\xE7\xE3o."
    }
  };

  // extension/locale-transfer.js
  var transferMessages = {
    en: {
      transferPickerUnavailable: "This version of Safari does not support loading a local vault.",
      transferSelecting: "Waiting for your selection\u2026",
      transferOpening: "Opening vault\u2026",
      transferOpenFailed: "The vault tab could not open. Try loading the vault again.",
      transferReselect: "Safari could not transfer the vault. Load it again from this tab."
    },
    pt: {
      transferPickerUnavailable: "Esta vers\xE3o do Safari n\xE3o oferece suporte a vaults locais.",
      transferSelecting: "Aguardando sele\xE7\xE3o\u2026",
      transferOpening: "Abrindo vault\u2026",
      transferOpenFailed: "A aba do vault n\xE3o abriu. Tente carregar o vault novamente.",
      transferReselect: "O Safari n\xE3o conseguiu transferir o vault. Carregue-o novamente nesta aba."
    }
  };

  // extension/locale-second-brain.js
  var secondBrainMessages = {
    en: {
      vaultOrganize: "Search and organize",
      vaultSearchContent: "Search note content",
      vaultTags: "Tag",
      vaultType: "Type",
      vaultState: "Status",
      vaultAllValues: "All",
      vaultReview: "Review links",
      vaultCloseReview: "Close review",
      vaultReviewBusy: "Reviewing notes\u2026",
      vaultReviewError: "Could not review the links.",
      vaultMissingLinks: "Broken links",
      vaultAmbiguousLinks: "Ambiguous links",
      vaultUnlinkedMentions: "Unlinked mentions",
      vaultReviewEmpty: "No issues or unlinked mentions found.",
      vaultRemoteContentExplanation: "Read remote notes to search their content, collect metadata, and review links. The notes are held in this tab.",
      vaultReadContent: "Read remote notes",
      vaultRetryContent: "Retry reading notes",
      vaultContentPartial: "Remote content is available for $1 of $2 notes.",
      vaultSearchingContent: "Searching note content\u2026",
      vaultContentError: "Could not read note content.",
      vaultReadingConnections: "Note connections",
      vaultConnectionsEmpty: "This note has no links to other notes.",
      vaultConnectionsBusy: "Finding connections\u2026",
      vaultConnectionsPartial: "Showing known references. The extension has not read all remote notes.",
      vaultConnectionsError: "Could not find connections.",
      vaultNoteNeighborhood: "Map around this note",
      vaultClearNeighborhood: "Show entire vault"
    },
    pt: {
      vaultOrganize: "Busca e organiza\xE7\xE3o",
      vaultSearchContent: "Buscar no conte\xFAdo das notas",
      vaultTags: "Tag",
      vaultType: "Tipo",
      vaultState: "Status",
      vaultAllValues: "Todos",
      vaultReview: "Revisar links",
      vaultCloseReview: "Fechar revis\xE3o",
      vaultReviewBusy: "Revisando notas\u2026",
      vaultReviewError: "N\xE3o foi poss\xEDvel revisar os links.",
      vaultMissingLinks: "Links quebrados",
      vaultAmbiguousLinks: "Links amb\xEDguos",
      vaultUnlinkedMentions: "Men\xE7\xF5es sem link",
      vaultReviewEmpty: "Nenhum problema ou men\xE7\xE3o sem link encontrado.",
      vaultRemoteContentExplanation: "Leia as notas remotas para buscar no conte\xFAdo, reunir metadados e revisar links. As notas ficam na mem\xF3ria desta aba.",
      vaultReadContent: "Ler notas remotas",
      vaultRetryContent: "Tentar ler as notas novamente",
      vaultContentPartial: "Conte\xFAdo remoto dispon\xEDvel para $1 de $2 notas.",
      vaultSearchingContent: "Buscando no conte\xFAdo das notas\u2026",
      vaultContentError: "N\xE3o foi poss\xEDvel ler o conte\xFAdo das notas.",
      vaultReadingConnections: "Conex\xF5es desta nota",
      vaultConnectionsEmpty: "Esta nota n\xE3o tem conex\xF5es com outras notas.",
      vaultConnectionsBusy: "Buscando conex\xF5es\u2026",
      vaultConnectionsPartial: "Refer\xEAncias conhecidas at\xE9 agora. A extens\xE3o ainda n\xE3o leu todas as notas remotas.",
      vaultConnectionsError: "N\xE3o foi poss\xEDvel encontrar as conex\xF5es.",
      vaultNoteNeighborhood: "Mapa ao redor desta nota",
      vaultClearNeighborhood: "Mostrar o vault inteiro"
    }
  };

  // extension/locale-reader.js
  var readerEnglish = {
    "biblioteca indispon\xEDvel": "library unavailable",
    "Diagrama; use as setas para rolar": "Diagram. Use the arrow keys to scroll.",
    "Editorial t\xE9cnico": "Technical editorial",
    "Documenta\xE7\xE3o": "Documentation",
    "Livro": "Book",
    "Sistema": "System",
    "Claro": "Light",
    "Escuro": "Dark",
    "Estilo": "Style",
    "Tema": "Theme",
    "Nota": "Note",
    "Dica": "Tip",
    "Importante": "Important",
    "Aten\xE7\xE3o": "Warning",
    "Cuidado": "Caution",
    "a rede n\xE3o respondeu": "the network did not respond",
    "Reduzir movimento": "Reduce motion",
    "Falha ao obter imagem.": "Could not retrieve the image.",
    "Leitor fechado.": "Reader closed.",
    "Voltar \xE0 p\xE1gina": "Back to page",
    "Ver fonte": "View source",
    "Ver leitura": "View reading",
    "Leitura": "Reading",
    "Recursos externos": "External resources",
    "Leitor Markdown": "Markdown reader",
    "Corrigir interpreta\xE7\xE3o": "Fix text encoding",
    "Restaurar fonte": "Restore source",
    "Baixar bytes originais": "Download original bytes",
    "Neste documento": "On this page",
    "Markdown recebido": "Original Markdown",
    "Diagrama ampliado": "Expanded diagram",
    "Diminuir": "Zoom out",
    "Aumentar": "Zoom in",
    "Ajustar": "Fit",
    "Fechar": "Close",
    "Carregar todos": "Load all",
    "Recursos de fora do documento": "External document resources",
    "Este documento aponta para endere\xE7os externos. Carregar revela a esses sites que voc\xEA abriu o documento (endere\xE7o IP e hor\xE1rio). Sem permiss\xE3o, o texto alternativo e a fonte continuam na p\xE1gina.": "This document links to external resources. Loading them shares your IP address and the time of your visit with those sites. Alternative text and source remain available without loading.",
    "A permiss\xE3o vale s\xF3 para esta leitura. Ao recarregar ou navegar, volta a ser pedida.": "Permission lasts for this reading session. You will be asked again after reloading or navigating away.",
    "Manter bloqueados": "Keep blocked",
    "C\xF3digo": "Code",
    "Copiar": "Copy",
    "C\xF3digo copiado.": "Code copied.",
    "N\xE3o foi poss\xEDvel copiar. O c\xF3digo est\xE1 selecionado; use Command C.": "Could not copy. The code is selected. Press Command+C to copy it.",
    "A fonte do bloco segue abaixo, sem altera\xE7\xE3o.": "The original source is shown below.",
    "Diagrama em preparo": "Preparing diagram",
    "Desenhando diagrama\u2026": "Drawing diagram\u2026",
    "C\xF3digo do diagrama Mermaid": "Mermaid diagram code",
    "Ampliar diagrama": "Expand diagram",
    "Tentar de novo": "Try again",
    "Imagens externas n\xE3o carregadas": "External images haven\u2019t loaded",
    "Imagem externa n\xE3o carregada": "External image hasn\u2019t loaded",
    "O diagrama aparece com o lugar da imagem marcado.": "The diagram shows an image placeholder.",
    "Ver c\xF3digo": "View code",
    "Mostrando o diagrama.": "Showing the diagram.",
    "Ver diagrama": "View diagram",
    "Mostrando o c\xF3digo do diagrama, pronto para copiar.": "Showing the diagram code, ready to copy.",
    "Diagrama largo: role para o lado ou amplie.": "Wide diagram. Scroll sideways or expand it.",
    "sintaxe Mermaid inv\xE1lida": "invalid Mermaid syntax",
    "sa\xEDda inesperada": "unexpected output",
    "Imagem de diagrama": "Diagram image",
    "Diagrama Mermaid": "Mermaid diagram",
    "a imagem n\xE3o chegou": "the image failed to load",
    "Diagrama de fluxo.": "Flowchart.",
    " O c\xF3digo em texto abre em \u201CVer c\xF3digo\u201D.": " Select \u201CView code\u201D to see the source.",
    "recurso externo sem permiss\xE3o: ": "external resource blocked: ",
    "Este gr\xE1fico tem um erro na especifica\xE7\xE3o Vega-Lite (JSON inv\xE1lido).": "This chart has a Vega-Lite specification error (invalid JSON).",
    "Fonte do diagrama Mermaid": "Mermaid diagram source",
    "Fonte do gr\xE1fico Vega-Lite": "Vega-Lite chart source",
    "Gr\xE1fico": "Chart",
    "Desenhando gr\xE1fico\u2026": "Drawing chart\u2026",
    "C\xF3digo do gr\xE1fico Vega-Lite": "Vega-Lite chart code",
    "Mostrando o gr\xE1fico.": "Showing the chart.",
    "Ver gr\xE1fico": "View chart",
    "Mostrando o c\xF3digo do gr\xE1fico, pronto para copiar.": "Showing the chart code, ready to copy.",
    "O gr\xE1fico precisa de um endere\xE7o HTTP ou HTTPS v\xE1lido para carregar os dados. O conte\xFAdo continua dispon\xEDvel em Ver c\xF3digo.": "The chart needs a valid HTTP or HTTPS URL to load its data. Its source is available under View code.",
    "Dados externos n\xE3o carregados": "External data hasn\u2019t loaded",
    "Os dados do gr\xE1fico n\xE3o chegaram. A fonte segue abaixo.": "Chart data failed to load. The source is shown below.",
    "Dados de gr\xE1fico": "Chart data",
    "N\xE3o foi poss\xEDvel desenhar o gr\xE1fico. A tabela continua dispon\xEDvel.": "Could not draw the chart. The table remains available.",
    "Ver como gr\xE1fico": "View as chart",
    "Mostrando a tabela.": "Showing the table.",
    "Ver como tabela": "View as table",
    "Mostrando o gr\xE1fico da tabela.": "Showing the table as a chart.",
    "linha": "row",
    "Descri\xE7\xE3o: ": "Description: ",
    "Sem descri\xE7\xE3o": "No description",
    "Endere\xE7o de imagem indispon\xEDvel": "Image URL unavailable",
    "A imagem precisa de um endere\xE7o HTTP ou HTTPS v\xE1lido.": "The image needs a valid HTTP or HTTPS URL.",
    "Esta p\xE1gina bloqueia o carregamento no leitor. O link abre a imagem nesta aba.": "This page blocks loading in the reader. The link opens the image in this tab.",
    "O endere\xE7o da imagem n\xE3o pode ser aberto pelo leitor.": "The reader cannot open this image URL.",
    "Imagem": "Image",
    "Carregando externos\u2026": "Loading external resources\u2026",
    "Carregando recursos externos.": "Loading external resources.",
    "Recursos externos carregados.": "External resources loaded.",
    "Movimento reduzido.": "Reduced motion enabled.",
    "Movimento ativado.": "Motion enabled.",
    "Mostrando o Markdown recebido.": "Showing the original Markdown.",
    "Mostrando a leitura.": "Showing the rendered document.",
    "Bytes UTF-8 v\xE1lidos prevaleceram sobre o cabe\xE7alho declarado.": "The valid UTF-8 bytes took precedence over the declared encoding.",
    "UTF-8 inv\xE1lido: interpreta\xE7\xE3o Windows-1252. Latin-1 coincide nos acentos; confira a leitura. Bytes originais preservados.": "Invalid UTF-8. Interpreted as Windows-1252. Check the rendering. The original bytes are preserved.",
    "Interpreta\xE7\xE3o UTF-8 autom\xE1tica por invers\xE3o Windows-1252 do documento inteiro. Fonte recebida preservada; bytes HTTP n\xE3o capturados. Use Restaurar fonte para ver a interpreta\xE7\xE3o do navegador.": "Automatically reinterpreted the document as UTF-8 from Windows-1252. The received source is preserved. Select Restore source to see the browser\u2019s interpretation.",
    "H\xE1 U+FFFD (\uFFFD), poss\xEDvel perda irrevers\xEDvel. Sem bytes n\xE3o \xE9 poss\xEDvel recuperar com seguran\xE7a. Escolha o arquivo original.": "The document contains U+FFFD (\uFFFD), which may indicate lost text. Choose the original file to attempt recovery from its bytes.",
    "Nenhum reparo revers\xEDvel confi\xE1vel encontrado.": "No reliable reversible encoding fix was found.",
    "Interpreta\xE7\xE3o corrigida por sua a\xE7\xE3o; fonte recebida preservada. C\xF3digo n\xE3o foi alterado.": "The encoding was corrected. The original source and any code are preserved.",
    "o servidor respondeu $1": "the server returned $1",
    "Copiar c\xF3digo $1": "Copy $1 code",
    "C\xF3digo $1": "$1 code",
    "A imagem de $1 n\xE3o carregou": "The image from $1 failed to load",
    "O diagrama aparece com o lugar da imagem marcado. Sem permiss\xE3o, nada \xE9 pedido a $1.": "The diagram displays an image placeholder. Loading the image requires permission to contact $1.",
    "Carregar imagens ($1)": "Load images ($1)",
    "Carregar imagem de $1": "Load image from $1",
    "N\xE3o foi poss\xEDvel desenhar este diagrama ($1).": "Could not draw this diagram ($1).",
    "Este gr\xE1fico busca dados em $1. Sem permiss\xE3o, nada \xE9 pedido a esse endere\xE7o.": "This chart uses data from $1. Loading the data requires permission to contact that address.",
    "Carregar dados de $1": "Load data from $1",
    "Carregando dados de $1\u2026": "Loading data from $1\u2026",
    "Os dados de $1 n\xE3o carregaram": "The data from $1 failed to load",
    "O gr\xE1fico precisa desses dados; o c\xF3digo continua em Ver c\xF3digo.": "The chart needs this data. Its source is available under View code.",
    "N\xE3o foi poss\xEDvel desenhar este gr\xE1fico ($1).": "Could not draw this chart ($1).",
    "Gr\xE1fico de barras da tabela: $1 por $2.": "Table bar chart: $1 by $2.",
    "Abrir imagem de $1": "Open image from $1",
    "Externos bloqueados ($1)": "External resources blocked ($1)",
    "Externos com falha ($1)": "External resources failed ($1)",
    "Externos carregados ($1)": "External resources loaded ($1)",
    " \u2014 n\xE3o carregou": " \u2014 failed to load",
    "Carregando de $1.": "Loading from $1.",
    "N\xE3o foi poss\xEDvel carregar de $1.": "Could not load from $1.",
    "Carregado de $1.": "Loaded from $1.",
    "Ainda carregando de $1.": "Still loading from $1.",
    "$1 e mais $2": "$1 and $2 more",
    "Estilo $1.": "$1 style.",
    " Voc\xEA continua em \u201C$1\u201D.": " You are still at \u201C$1\u201D.",
    "Tema $1.": "$1 theme.",
    "Tema $1 (agora $2).": "$1 theme (currently $2)."
  };

  // extension/i18n.js
  var extension = globalThis.browser || globalThis.chrome;
  function interfaceLanguage(preferred) {
    return /^pt(?:-|$)/i.test(preferred ?? "") ? "pt" : "en";
  }
  var language = interfaceLanguage(globalThis.navigator?.language || extension?.i18n?.getUILanguage?.());
  var messages = { ...uiMessages[language], ...vaultMessages[language], ...transferMessages[language], ...secondBrainMessages[language] };
  function format(message, values) {
    return message.replace(/\$(\d+)/g, (token, index) => values[Number(index) - 1] ?? token);
  }
  function t(key, ...values) {
    return format(Object.hasOwn(messages, key) ? messages[key] : key, values);
  }
  function uiText(portuguese, ...values) {
    const message = language === "en" && Object.hasOwn(readerEnglish, portuguese) ? readerEnglish[portuguese] : portuguese;
    return format(message, values);
  }

  // extension/github-vault-payload.js
  var github = "https://github.com";
  var oid = /^[a-f\d]{40}$/i;
  var unsafe = /[\\\u0000-\u001f\u007f]|%[\da-f]{2}/i;
  function pathParts(value) {
    if (typeof value !== "string") return null;
    const parts = value.split("/");
    return parts.every((part) => part && part !== "." && part !== ".." && !unsafe.test(part)) ? parts : null;
  }
  function githubURL(value) {
    if (!value) return null;
    let url, segments;
    try {
      url = new URL(value, github);
      segments = url.pathname.replace(/^\/|\/$/g, "").split("/").map(decodeURIComponent);
    } catch {
      return null;
    }
    if (url.origin !== github || url.username || url.password || url.search || url.hash || segments.length < 2 || !segments.every((value2) => !value2.includes("/") && pathParts(value2))) return null;
    const [owner, repo, kind, ...path] = segments;
    return { owner, repo, kind, path };
  }
  var sameRepo = (a, b) => a.owner.toLowerCase() === b.owner.toLowerCase() && a.repo.toLowerCase() === b.repo.toLowerCase();
  var text = (...values) => values.find((value) => typeof value === "string" && value) ?? null;
  var hash = (...values) => values.find((value) => typeof value === "string" && oid.test(value)) ?? null;
  function repositoryInfo(entity) {
    if (!entity || typeof entity !== "object") return null;
    const slug = text(entity.nameWithOwner, entity.fullName)?.split("/");
    const owner = text(entity.ownerLogin, entity.owner?.login, entity.owner?.name, entity.owner, slug?.[0]);
    const repo = text(entity.name, slug?.[1]);
    return owner && repo ? { owner, repo } : null;
  }
  function documentPayloads(root) {
    const selector = 'script[type="application/json"][data-target$=".embeddedData"]';
    const candidates = root.querySelectorAll?.(selector) ?? [root.querySelector?.(selector)];
    const result = [];
    for (const candidate of candidates) {
      if (!candidate?.textContent) continue;
      try {
        result.push(JSON.parse(candidate.textContent));
      } catch {
      }
    }
    return result;
  }
  function folderNames(root, target, prefix) {
    if (!root || !target || !prefix) return [];
    const links = root.querySelectorAll?.(".react-directory-filename-column a[href], .js-navigation-item a.js-navigation-open[href]") ?? [];
    const files = /* @__PURE__ */ new Map();
    for (const link of links) {
      const item = githubURL(link.getAttribute("href"));
      if (!item || !sameRepo(item, target) || !["blob", "tree"].includes(item.kind)) continue;
      if (!prefix.every((part, i) => part === item.path[i])) continue;
      const tail = item.path.slice(prefix.length);
      if (!tail.length || item.kind === "blob" && tail.length !== 1) continue;
      files.set(item.path.join("/"), { tail, directory: item.kind === "tree" });
    }
    return Array.from(files.values());
  }
  function visibleRootRef(root, target) {
    const defaultRef = root?.querySelector?.('meta[name="octolytics-dimension-repository_default_branch"]')?.getAttribute?.("content");
    const defaultParts = pathParts(defaultRef);
    if (defaultParts && (!target.kind || defaultParts.every((part, i) => target.path[i] === part))) return defaultRef;
    if (target.kind) return null;
    const links = root?.querySelectorAll?.(".react-directory-filename-column a[href], .js-navigation-item a.js-navigation-open[href]") ?? [];
    const candidates = /* @__PURE__ */ new Set();
    for (const link of links) {
      const href = githubURL(link.getAttribute("href"));
      if (href && sameRepo(href, target) && href.kind === "blob" && href.path.length >= 2) {
        candidates.add(href.path.slice(0, -1).join("/"));
      }
    }
    return candidates.size === 1 ? [...candidates][0] : null;
  }
  function fromCatalog(data, root, target) {
    const layout = data.codeViewLayoutRoute || data.layout || {};
    const route = data.codeViewTreeRoute || data.codeViewRepoRoute || data.treeRoute || data;
    const repo = layout.repo || route.repo || data.repo || data.repository;
    const found = repositoryInfo(repo);
    if (found && target && !sameRepo(found, target)) return null;
    const repository = found || target;
    if (!repository) return null;
    const fileLayout = data.codeViewFileTreeLayoutRoute;
    const information = [route.refInfo, data.refInfo, layout.refInfo, fileLayout?.refInfo].filter(Boolean);
    const refName = text(
      ...information.flatMap(({ name, refName: refName2 }) => [name, refName2]),
      route.ref,
      data.ref,
      !target?.kind && (repo?.defaultBranch?.name || repo?.defaultBranch)
    );
    const commit = hash(
      ...information.flatMap(({ currentOid, oid: oid2, commitOid }) => [currentOid, oid2, commitOid]),
      route.commitOid,
      layout.commitOid,
      data.commitOid,
      fileLayout?.commitOid,
      refName,
      target?.kind === "tree" ? target.path[0] : null
    );
    const ref = refName || commit || (target ? visibleRootRef(root, target) : null);
    const refParts = pathParts(ref);
    if (!refParts) return null;
    let path = text(route.path, layout.path, data.path);
    if (path?.startsWith("/") && !path.startsWith("//")) path = path.slice(1) || null;
    if (!path && target?.kind === "tree") {
      if (!refParts.every((part, i) => target.path[i] === part)) return null;
      path = target.path.slice(refParts.length).join("/") || null;
    }
    const pathSegments = path ? pathParts(path) : [];
    if (!pathSegments) return null;
    const tree = route.tree || route.fileTree || data.tree || data.fileTree;
    const files = tree && Object.hasOwn(tree, ref) ? tree[ref] : tree;
    const entries = files?.items || files?.entries || (Array.isArray(files) ? files : null) || route.items;
    let items = Array.isArray(entries) ? entries.flatMap((entry) => {
      const kind = entry?.contentType || entry?.type;
      const directory = kind === "directory" || kind === "dir" || kind === "tree";
      if (!directory && !["file", "blob"].includes(kind)) return [];
      const location2 = text(entry.path, typeof entry.name === "string" && [...pathSegments, entry.name].join("/"));
      return pathParts(location2) ? [{ path: location2, directory }] : [];
    }) : null;
    if (!items?.length && root && target) {
      const visible = folderNames(root, target, [...refParts, ...pathSegments]);
      if (visible.length) items = visible.map(({ tail, directory }) => ({ path: [...pathSegments, ...tail].join("/"), directory }));
    }
    if (!items && !commit && (target?.kind || !refName || !found && !data.codeViewLayoutRoute && !data.codeViewRepoRoute)) return null;
    return {
      owner: repository.owner,
      repo: repository.repo,
      ref,
      commit,
      path: path || "/",
      partial: files?.truncated === true || files?.totalCount > (Array.isArray(entries) ? entries.length : 0),
      items
    };
  }
  function fromNote(data, target) {
    const layout = data.codeViewLayoutRoute || data.layout || {};
    const route = data.codeViewBlobLayoutRoute || data.codeViewBlobRoute || data.blobRoute || data;
    const blob = route.blob || data.blob || route;
    const found = repositoryInfo(layout.repo || route.repo || data.repo || data.repository);
    if (found && target && !sameRepo(found, target)) return null;
    const repository = found || target;
    const lines = data["codeViewBlobLayoutRoute.StyledBlob"]?.rawLines || data["codeViewBlobRoute.StyledBlob"]?.rawLines || route.styledBlob?.rawLines || route.rawLines || blob.rawLines || data.rawLines;
    const rawPath = text(route.path, layout.path, data.path);
    const path = rawPath?.replace(/^\/(?!\/)/, "");
    const file = pathParts(path);
    if (!repository || !file) return null;
    const exactFile = target?.kind === "blob" && target.path.length > file.length && target.path.slice(-file.length).every((part, i) => part === file[i]);
    const requestedRef = exactFile ? target.path.slice(0, -file.length).join("/") : null;
    const information = [route.refInfo, data.refInfo, layout.refInfo].filter(Boolean);
    const commit = hash(
      ...information.flatMap(({ currentOid, oid: oid2, commitOid }) => [currentOid, oid2, commitOid]),
      route.commitOid,
      data.commitOid,
      requestedRef
    );
    const ref = text(...information.map(({ name }) => name), route.ref, data.ref, requestedRef);
    if (!commit && !ref) return null;
    return {
      owner: repository.owner,
      repo: repository.repo,
      commit,
      path,
      ...ref && { ref },
      truncated: blob.truncated === true || route.truncated === true,
      lines: Array.isArray(lines) && lines.every((line) => typeof line === "string") && blob.headerInfo?.isGitLfs !== true && (!blob.headerInfo?.mode || blob.headerInfo.mode === "file") ? lines : null
    };
  }
  function project(kind, value, root, target) {
    const data = value?.payload ?? value?.data ?? value;
    if (!data || typeof data !== "object") return null;
    if (kind === "paths") {
      const paths = data.paths || data.files;
      if (!Array.isArray(paths) || paths.some((item) => typeof item !== "string")) return null;
      return { paths, partial: data.truncated === true };
    }
    if (kind === "catalog") return fromCatalog(data, root, target);
    if (kind === "note") return fromNote(data, target);
    return null;
  }
  function projectGitHubVaultDocument(kind, root, target) {
    const scope = githubURL(target);
    const candidates = documentPayloads(root);
    let best = null;
    let score = -1;
    for (const candidate of candidates) {
      const result = project(kind, candidate, null, scope);
      if (!result) continue;
      if (kind === "note" && (result.lines || result.truncated)) return result;
      const strength = (result.commit ? 2 : 0) + (result.items ? 1 : 0);
      if (strength > score) {
        best = { result, candidate };
        score = strength;
      }
    }
    if (kind !== "catalog") return best?.result ?? null;
    if (best) return project(kind, best.candidate, root, scope) || best.result;
    for (const candidate of candidates) {
      const value = candidate?.payload ?? candidate?.data ?? candidate;
      if (!value?.codeViewLayoutRoute && !value?.codeViewTreeRoute && !value?.codeViewRepoRoute) continue;
      const result = project(kind, candidate, root, scope);
      if (result) return result;
    }
    return scope ? fromCatalog({}, root, scope) : null;
  }
  function projectGitHubVaultPage(kind, source, owner = globalThis.document, target) {
    if (typeof source !== "string" || !source.trim()) return null;
    if (kind === "paths" || source.trimStart().startsWith("{")) {
      return project(kind, JSON.parse(source), null, githubURL(target));
    }
    const template = owner.createElement("template");
    template.innerHTML = source;
    return projectGitHubVaultDocument(kind, template.content, target);
  }

  // extension/github-bridge.js
  var ORIGIN = "https://github.com";
  var RESOURCES = /* @__PURE__ */ new Set(["tree", "blob", "tree-list"]);
  var NON_REPOSITORY_ROUTES = /* @__PURE__ */ new Set([
    "account",
    "codespaces",
    "dashboard",
    "explore",
    "issues",
    "login",
    "logout",
    "marketplace",
    "new",
    "notifications",
    "organizations",
    "orgs",
    "pulls",
    "search",
    "settings",
    "sponsors",
    "topics"
  ]);
  var MAX_BYTES = 8 * 1024 * 1024;
  var TIMEOUT = 15e3;
  function githubRepositoryPage(value) {
    if (typeof value !== "string" || value.length > 4096 || /[\\\u0000-\u001f]/.test(value)) return null;
    let url;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    if (url.origin !== ORIGIN || url.username || url.password) return null;
    const segments = url.pathname.replace(/\/$/, "").slice(1).split("/");
    const [owner, repository, resource] = segments;
    if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(owner ?? "") || NON_REPOSITORY_ROUTES.has(owner.toLowerCase()) || !/^[a-z\d_.-]{1,100}$/i.test(repository ?? "") || repository === "." || repository === ".." || resource !== void 0 && (!RESOURCES.has(resource) || segments.length < 4)) return null;
    if (resource === "tree-list" && (segments.length !== 4 || !/^[a-f\d]{40}$/i.test(segments[3]))) return null;
    try {
      for (const segment of segments.slice(3)) {
        const decoded = decodeURIComponent(segment);
        if (!decoded || decoded === "." || decoded === ".." || /[\\/\u0000-\u001f\u007f]|%[\da-f]{2}/i.test(decoded)) return null;
      }
    } catch {
      return null;
    }
    url.hash = "";
    url.search = "";
    const kind = resource === "blob" ? "note" : resource === "tree-list" ? "paths" : "catalog";
    return { href: url.href, repository: `${owner.toLowerCase()}/${repository.toLowerCase()}`, kind };
  }
  function githubReadTarget(value) {
    const page = githubRepositoryPage(value);
    if (!page || /[?#]/.test(value)) return null;
    return page;
  }
  function projectedResponse(projected) {
    return { ok: true, text: JSON.stringify(projected), contentType: "application/json" };
  }
  async function readGithubPage(value, location2, fetcher = fetch, owner = globalThis.document) {
    const source = githubRepositoryPage(location2);
    const target = githubReadTarget(value);
    if (!source || !target || source.repository !== target.repository) return { ok: false, reason: "forbidden" };
    if (target.kind === "catalog" && owner && source.href.replace(/\/$/, "") === target.href.replace(/\/$/, "")) {
      try {
        const visible = projectGitHubVaultDocument("catalog", owner, target.href);
        if (visible) return projectedResponse(visible);
      } catch {
      }
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT);
    const media = target.kind === "paths" ? "application/json" : "text/html";
    try {
      const response = await fetcher(target.href, {
        method: "GET",
        mode: "same-origin",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        headers: { Accept: media },
        signal: controller.signal
      });
      if (response.redirected || response.url && response.url !== target.href) return { ok: false, reason: "forbidden" };
      if (!response.ok) return { ok: false, reason: "http", status: response.status };
      const contentType = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() || "";
      const json = contentType === "application/json" || contentType.endsWith("+json");
      const html = contentType === "text/html" || contentType === "application/xhtml+xml";
      if (!json && !(target.kind !== "paths" && html) || !response.body) {
        controller.abort();
        return { ok: false, reason: "unsupported", detail: "response-type" };
      }
      if (Number(response.headers.get("content-length")) > MAX_BYTES) {
        controller.abort();
        return { ok: false, reason: "too-large", status: 413 };
      }
      const stream = response.body.getReader();
      const decoder = new TextDecoder();
      const chunks = [];
      let size = 0;
      for (; ; ) {
        const { value: chunk, done } = await stream.read();
        if (done) break;
        size += chunk.byteLength;
        if (size > MAX_BYTES) {
          controller.abort();
          return { ok: false, reason: "too-large", status: 413 };
        }
        chunks.push(decoder.decode(chunk, { stream: true }));
      }
      chunks.push(decoder.decode());
      let projected;
      try {
        projected = projectGitHubVaultPage(target.kind, chunks.join(""), owner, target.href);
      } catch {
        return { ok: false, reason: "unsupported", detail: "payload" };
      }
      if (!projected) return { ok: false, reason: "unsupported", detail: "payload" };
      return projectedResponse(projected);
    } catch {
      return { ok: false, reason: "network" };
    } finally {
      clearTimeout(timeout);
    }
  }

  // <stdin>
  function isMarkdown(source, contentType) {
    if (typeof source !== "string" || !source.trim()) return false;
    let hasMetadata = false;
    const opening = /^\ufeff?---[ \t]*\r?\n/.exec(source);
    if (opening) {
      const afterOpening = source.slice(opening[0].length);
      const closing = /^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m.exec(afterOpening);
      if (closing && /^[\p{L}_][\p{L}\p{N}_-]*[ \t]*:(?:[ \t]|\r?$)/mu.test(afterOpening.slice(0, closing.index))) {
        source = afterOpening.slice(closing.index + closing[0].length);
        hasMetadata = true;
      }
    }
    const prose = [];
    let fence = null, closedFence = false;
    for (const line of source.split("\n")) {
      const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (fence) {
        if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
          fence = null;
          closedFence = true;
        }
      } else if (marker) {
        fence = marker[1];
        prose.push("");
      } else prose.push(line);
    }
    const text2 = prose.join("\n");
    const table = prose.some((line, index) => {
      if (!index || !prose[index - 1].includes("|")) return false;
      const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
      return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
    });
    const heading = /^ {0,3}#{1,6}[\t ]+\S/m.test(text2) || /^ {0,3}[\p{L}\p{N}][^\r\n]*\r?\n {0,3}(?:=+|-+)[\t ]*\r?$/mu.test(text2);
    const inlineFormatting = /(?:^|[^\\`])`[^`\r\n]+`(?!`)/.test(text2) || /(?:^|[^\\*])\*\*[^*\s](?:[^*\r\n]*[^*\s])?\*\*(?!\*)/.test(text2);
    const signs = [
      heading,
      (text2.match(/^ {0,3}(?:[-+*]|\d+[.)])[\t ]+\S/gm) || []).length >= 2,
      /\[[^\[\]\n]+\]\([^\s)]+\)/.test(text2),
      (text2.match(/^ {0,3}>[\t ]?\S/gm) || []).length >= 2,
      inlineFormatting
    ];
    const mime = contentType?.split(";", 1)[0].trim().toLowerCase();
    const explicitlyMarkdown = mime === "text/markdown" || mime === "text/x-markdown";
    return closedFence || table || heading && (hasMetadata || explicitlyMarkdown) || signs.filter(Boolean).length >= 2;
  }
  function rawMarkdown(owner) {
    if (!owner.body || owner.head?.querySelector("title,script,style,link,base") || owner.body.hasAttributes?.())
      return null;
    const nodes = [...owner.body.childNodes].filter(
      (node) => node.nodeType !== 3 || node.textContent.trim()
    );
    let source;
    if (nodes.length === 1 && nodes[0].nodeName === "PRE" && nodes[0].childElementCount === 0)
      source = nodes[0].textContent;
    else if (nodes.every((node) => node.nodeType === 3))
      source = owner.body.textContent;
    else return null;
    return isMarkdown(source, owner.contentType) ? source : null;
  }
  var legacy = new TextDecoder("windows-1252");
  var utf8 = new TextDecoder("utf-8", { fatal: true });
  var reverseLegacy = new Map(
    Array.from({ length: 256 }, (_, byte) => [
      legacy.decode(Uint8Array.of(byte)),
      byte
    ])
  );
  function decodeDocument(text2, charset) {
    if (charset?.toLowerCase() !== "windows-1252" || text2.length > 1048576)
      return { text: text2, warning: "" };
    const bytes = new Uint8Array(text2.length);
    let offset = 0;
    for (const character of text2) {
      const byte = reverseLegacy.get(character);
      if (byte === void 0) return { text: text2, warning: "" };
      bytes[offset++] = byte;
    }
    if (legacy.decode(bytes) !== text2) return { text: text2, warning: "" };
    try {
      const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return {
        text: decoded,
        warning: decoded === text2 ? "" : "Interpreta\xE7\xE3o UTF-8 autom\xE1tica por invers\xE3o Windows-1252 do documento inteiro. Fonte recebida preservada; bytes HTTP n\xE3o capturados. Use Restaurar fonte para ver a interpreta\xE7\xE3o do navegador."
      };
    } catch {
      return { text: text2, warning: "" };
    }
  }
  function repairText(text2) {
    if (text2.includes("\uFFFD"))
      return {
        text: text2,
        warning: "H\xE1 U+FFFD (\uFFFD), poss\xEDvel perda irrevers\xEDvel. Sem bytes n\xE3o \xE9 poss\xEDvel recuperar com seguran\xE7a. Escolha o arquivo original."
      };
    let fence = null;
    let inlineRun = null;
    const repaired = text2.split("\n").map((line) => {
      const nested = line.replace(/^\s*(?:>\s*)*(?:[-+*]\s+|\d+[.)]\s+)?/, "");
      const marker = /^(`{3,}|~{3,})/.exec(nested);
      if (marker) {
        const run = marker[1];
        if (!fence) fence = run;
        else if (run[0] === fence[0] && run.length >= fence.length && /^[`~]+\s*$/.test(nested))
          fence = null;
        return line;
      }
      if (fence) return line;
      const runs = [...line.matchAll(/`+/g)].map((match) => match[0]);
      if (runs.length || inlineRun) {
        for (const run of runs) {
          if (inlineRun === null) inlineRun = run;
          else if (run === inlineRun) inlineRun = null;
        }
        return line;
      }
      if (/^(\s|>)/.test(line)) return line;
      return line.split(/(`+[^`]*`+)/g).map(
        (part) => part.startsWith("`") ? part : part.replace(
          /(?:Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|â[\u0080-\u00bf\u2000-\u2122]{2})+/g,
          (token) => {
            const bytes = Array.from(
              token,
              (character) => reverseLegacy.get(character)
            );
            if (bytes.some((byte) => byte === void 0)) return token;
            try {
              const decoded = new TextDecoder("utf-8", {
                fatal: true
              }).decode(Uint8Array.from(bytes));
              return legacy.decode(new TextEncoder().encode(decoded)) === token ? decoded : token;
            } catch {
              return token;
            }
          }
        )
      ).join("");
    }).join("\n");
    return {
      text: repaired,
      warning: repaired === text2 ? "Nenhum reparo revers\xEDvel confi\xE1vel encontrado." : "Interpreta\xE7\xE3o corrigida por sua a\xE7\xE3o; fonte recebida preservada. C\xF3digo n\xE3o foi alterado."
    };
  }
  var allowedTags = new Set(
    "H1 H2 H3 H4 H5 H6 P UL OL LI DL DT DD BLOCKQUOTE HR A CODE PRE TABLE THEAD TBODY TR TH TD EM STRONG DEL BR ASIDE".split(
      " "
    )
  );
  function safeDocument(html, baseURL, owner = document, resolveNote) {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    function copy(node) {
      if (node.nodeType === 3) return owner.createTextNode(node.textContent);
      if (node.nodeType !== 1) return owner.createTextNode("");
      const metadata = node.tagName === "DETAILS" && node.className === "sm-metadados" && node.parentElement === parsed.body;
      const summary = node.tagName === "SUMMARY" && node.parentElement?.tagName === "DETAILS" && node.parentElement.className === "sm-metadados" && node.parentElement.parentElement === parsed.body && node.parentElement.firstElementChild === node;
      if (!metadata && !summary && !allowedTags.has(node.tagName))
        return owner.createTextNode(node.textContent);
      const target = owner.createElement(node.tagName.toLowerCase());
      if (metadata || node.tagName === "P" && node.className === "sm-metadados__fonte")
        target.className = node.className;
      if (node.tagName === "A") {
        try {
          const href = node.getAttribute("href") || "";
          const note = resolveNote?.(href);
          if (note) {
            target.dataset.notePath = note.path;
            target.dataset.noteHash = note.hash;
          }
          const url = new URL(href, baseURL || "https://invalid.local/");
          const mesmoEsquema = baseURL && ["file:", "ftp:"].includes(url.protocol) && url.protocol === new URL(baseURL).protocol;
          if (note) {
            target.setAttribute("href", note.hash || "#vault");
          } else if (!baseURL && href.startsWith("#") && href.length > 1) {
            target.setAttribute("href", href);
          } else if ((["https:", "http:", "mailto:"].includes(url.protocol) || mesmoEsquema) && (baseURL || /^[a-z]+:/i.test(href))) {
            target.href = url.href;
            if (!baseURL || resolveNote) target.target = "_blank";
            target.rel = "noopener noreferrer";
          }
        } catch {
        }
      }
      if (node.tagName === "CODE" && /^language-[\w+-]+$/.test(node.className))
        target.className = node.className;
      if (["TD", "TH"].includes(node.tagName)) {
        const match = /text-align:\s*(left|center|right)/.exec(
          node.getAttribute("style") || ""
        );
        if (match) target.dataset.alinha = match[1];
      }
      if (node.tagName === "OL" && /^\d{1,9}$/.test(node.getAttribute("start") || ""))
        target.setAttribute("start", node.getAttribute("start"));
      for (const child of node.childNodes) target.append(copy(child));
      return target;
    }
    const fragment = owner.createDocumentFragment();
    for (const child of parsed.body.childNodes) fragment.append(copy(child));
    return fragment;
  }
  var SM_API = globalThis.browser || globalThis.chrome;
  var SM_ESTILOS = { editorial: uiText("Editorial t\xE9cnico"), documentacao: uiText("Documenta\xE7\xE3o"), livro: uiText("Livro") };
  var SM_TEMAS = { sistema: uiText("Sistema"), claro: uiText("Claro"), escuro: uiText("Escuro") };
  var SM_LINGUAGENS = {
    ts: "TypeScript",
    typescript: "TypeScript",
    js: "JavaScript",
    javascript: "JavaScript",
    tsx: "TSX",
    jsx: "JSX",
    bash: "Terminal",
    sh: "Terminal",
    shell: "Terminal",
    shellscript: "Terminal",
    zsh: "Terminal",
    rust: "Rust",
    rs: "Rust",
    python: "Python",
    py: "Python",
    yaml: "YAML",
    yml: "YAML",
    go: "Go",
    golang: "Go",
    swift: "Swift",
    toml: "TOML",
    diff: "Diff",
    patch: "Diff",
    json: "JSON",
    jsonc: "JSONC",
    json5: "JSON5",
    jsonl: "JSONL",
    ndjson: "JSONL"
  };
  var SM_CLASSES_REALCE = /* @__PURE__ */ new Set(["comment", "keyword", "string", "constant", "json-key", "json-literal", "symbol", "deleted"]);
  var SM_SAIDA = "cubic-bezier(0.2, 0.8, 0.2, 1)";
  var SM_RE_IMAGEM = /^\[imagem bloqueada: (\S+) \| ([\s\S]*)\]$/;
  var SM_ALERTAS = { NOTE: uiText("Nota"), TIP: uiText("Dica"), IMPORTANT: uiText("Importante"), WARNING: uiText("Aten\xE7\xE3o"), CAUTION: uiText("Cuidado") };
  function smEl(tag, attrs = {}, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const f of filhos) if (f != null) n.append(f);
    return n;
  }
  function smRealcarCodigo(article) {
    const codes = [...article.querySelectorAll("pre > code[class^='language-']")];
    if (!codes.length) return Promise.resolve();
    const blocos = codes.map((code) => ({
      codigo: code.textContent,
      linguagem: code.className.slice("language-".length).toLowerCase()
    }));
    return SM_API.runtime.sendMessage({ type: "realce", blocos }).then((result) => {
      codes.forEach((code, index) => {
        const linhas = result?.tokens?.[index];
        const { codigo } = blocos[index];
        if (!linhas || !code.isConnected || code.textContent !== codigo) return;
        const realcado = code.ownerDocument.createDocumentFragment();
        const quebras = codigo.match(/\r\n|[\r\n]/g) ?? [];
        linhas.forEach((linha, i) => {
          if (i) realcado.append(quebras[i - 1] ?? "\n");
          for (const [text2, classe] of linha) {
            if (!SM_CLASSES_REALCE.has(classe)) {
              realcado.append(text2);
              continue;
            }
            const token = code.ownerDocument.createElement("span");
            token.className = `sm-tk sm-tk--${classe}`;
            token.textContent = text2;
            realcado.append(token);
          }
        });
        if (realcado.textContent === codigo) code.replaceChildren(realcado);
      });
    }).catch(() => {
    });
  }
  var SM_DESENHOS = {
    copiar: [["rect", { x: 6.5, y: 6.5, width: 10, height: 10, rx: 2 }], ["path", { d: "M13.5 6.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v7A1.5 1.5 0 0 0 5 13.5h1.5" }]],
    ok: [["path", { d: "m4.5 10.5 3.5 3.5 7.5-8" }]],
    ampliar: [["path", { d: "M11.5 3.5h5v5M8.5 16.5h-5v-5M16.5 3.5l-5.5 5.5M3.5 16.5 9 11" }]],
    fonte: [["path", { d: "m7 6-4 4 4 4M13 6l4 4-4 4" }]],
    grafico: [["path", { d: "M3.5 16.5h13M6 13.5v-4M10 13.5v-8M14 13.5v-6" }]],
    tabela: [["rect", { x: 3.5, y: 4.5, width: 13, height: 11, rx: 1.5 }], ["path", { d: "M3.5 8.5h13M3.5 12h13M8 8.5v7" }]],
    diagrama: [["rect", { x: 2.75, y: 7.75, width: 4.5, height: 4.5, rx: 1 }], ["rect", { x: 12.75, y: 3.25, width: 4.5, height: 4.5, rx: 1 }], ["rect", { x: 12.75, y: 12.25, width: 4.5, height: 4.5, rx: 1 }], ["path", { d: "M7.25 10h2.25M9.5 5.5v9M9.5 5.5h3.25M9.5 14.5h3.25" }]],
    externo: [["path", { d: "M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM3.5 10h13M10 3.5c1.8 2 2.6 4.1 2.6 6.5S11.8 14.5 10 16.5M10 3.5C8.2 5.5 7.4 7.6 7.4 10s.8 4.5 2.6 6.5" }]],
    ajustes: [["path", { d: "M3 6h9M15 6h2M3 14h2M8 14h9" }], ["circle", { cx: 13.5, cy: 6, r: 1.9 }], ["circle", { cx: 6.5, cy: 14, r: 1.9 }]],
    voltar: [["path", { d: "M8.5 5 3.5 10l5 5M4 10h12.5" }]]
  };
  function smIcone(nome) {
    const NS = "http://www.w3.org/2000/svg";
    const t2 = document.createElementNS(NS, "svg");
    for (const [k, v] of Object.entries({ viewBox: "0 0 20 20", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round" }))
      t2.setAttribute(k, v);
    for (const [tag, attrs] of SM_DESENHOS[nome]) {
      const p = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, String(v));
      t2.append(p);
    }
    return t2;
  }
  function smHost(url) {
    try {
      return new URL(url).host || url;
    } catch {
      return url;
    }
  }
  function smMotivo(e) {
    const m = String(e?.message ?? e).match(/(?:^|\D)([45]\d\d)(?!\d)/);
    return m ? uiText("o servidor respondeu $1", m[1]) : uiText("a rede n\xE3o respondeu");
  }
  function smNumero(t2) {
    const s = t2.trim().replace(/\s/g, "");
    if (!/^-?[\d.,]+%?$/.test(s)) return null;
    const n = Number(s.replace(/%$/, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  var SM_ATRIBUTOS_URL = /* @__PURE__ */ new Set(["href", "xlink:href", "src", "srcset", "poster", "data", "background"]);
  var SM_ELEMENTOS_PROIBIDOS = /* @__PURE__ */ new Set(["script", "foreignobject", "iframe", "object", "embed", "audio", "video", "link", "meta"]);
  function smRefInterna(v) {
    const s = v.trim();
    return s === "" || s.startsWith("#") || /^data:image\//i.test(s);
  }
  function smLimparCss(css) {
    const t2 = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 1114111) || 65533)).replace(/\\(.)/g, "$1");
    if (!/url\s*\(|image-set|cross-fade|@import|@font-face/i.test(t2)) return css;
    return t2.replace(/@import[^;]*;?/gi, "").replace(/@font-face\s*\{[^}]*\}/gi, "").replace(/(?:-webkit-)?(?:image-set|cross-fade)\s*\((?:[^()]|\([^()]*\))*\)/gi, "none").replace(/url\s*\(\s*(["']?)(.*?)\1\s*\)/gi, (todo, _, alvo) => alvo.trim().startsWith("#") ? todo : "none");
  }
  function smMarcarImagemSvg(el) {
    const r = el.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const k of ["x", "y", "width", "height", "transform"]) if (el.hasAttribute(k)) r.setAttribute(k, el.getAttribute(k));
    r.setAttribute("rx", "4");
    r.setAttribute("class", "sm-imagem-ausente");
    el.replaceWith(r);
  }
  function smLimparSvg(svg, resolver, permitido) {
    const retiradas = [], mantidas = [];
    for (const el of [svg, ...svg.querySelectorAll("*")]) {
      if (el !== svg && !svg.contains(el)) continue;
      const nome = el.localName.toLowerCase();
      if (SM_ELEMENTOS_PROIBIDOS.has(nome)) {
        el.remove();
        continue;
      }
      if (nome === "style") {
        el.textContent = smLimparCss(el.textContent);
        continue;
      }
      for (const a of [...el.attributes]) {
        const n = a.name.toLowerCase();
        if (n.startsWith("on")) {
          el.removeAttribute(a.name);
          continue;
        }
        if (nome === "a" && (n === "href" || n === "xlink:href")) {
          if (/^\s*(javascript|data|vbscript):/i.test(a.value)) el.removeAttribute(a.name);
          continue;
        }
        if (SM_ATRIBUTOS_URL.has(n)) {
          if (smRefInterna(a.value)) continue;
          const url = resolver(a.value);
          if (nome === "image" && url && permitido(url)) {
            mantidas.push([url, el]);
            continue;
          }
          el.removeAttribute(a.name);
          if (url) retiradas.push(url);
          if (nome === "image") {
            smMarcarImagemSvg(el);
            break;
          }
        } else if (/url\s*\(|image-set|@import|\\/i.test(a.value)) a.value = smLimparCss(a.value);
      }
    }
    return { retiradas: [...new Set(retiradas)], mantidas };
  }
  var smBibliotecas = /* @__PURE__ */ new Map();
  function smBiblioteca(nome) {
    if (!smBibliotecas.has(nome))
      smBibliotecas.set(nome, SM_API.runtime.sendMessage({ type: "biblioteca", nome }).then(async (r) => {
        if (!r || r.error) throw new Error(r?.error || uiText("biblioteca indispon\xEDvel"));
        for (const arquivo of r.arquivos ?? []) {
          await new Promise((resolve, reject) => {
            const script = smEl("script", { src: SM_API.runtime.getURL(arquivo) });
            script.addEventListener("load", () => {
              script.remove();
              resolve();
            }, { once: true });
            script.addEventListener("error", () => {
              script.remove();
              reject(new Error(uiText("biblioteca indispon\xEDvel")));
            }, { once: true });
            document.head.append(script);
          });
        }
      }).catch((e) => {
        smBibliotecas.delete(nome);
        throw e;
      }));
    return smBibliotecas.get(nome);
  }
  var smFontesProntas;
  function smFontes() {
    smFontesProntas ??= SM_API.runtime.sendMessage({ type: "fontes" }).then((r) => {
      if (!r || r.error) return;
      for (const f of r.faces) {
        const bin = atob(f.dados);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const face = new FontFace(f.familia, bytes, { style: f.estilo, weight: f.peso, unicodeRange: f.faixa, display: "swap" });
        document.fonts.add(face);
        face.load().catch(() => {
        });
      }
    }).catch(() => {
    });
    return smFontesProntas;
  }
  function smCriarSuporteLeitor() {
    const raiz = document.createElement("safari-markdown-reader");
    raiz.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:block;overflow:auto";
    return { raiz, sombra: raiz.attachShadow({ mode: "open" }) };
  }
  function smEstilosLeitor(css, nativeControls = false) {
    const shadowStyles = css.replace(
      /:root((?:\[[^\]]+\])*)((?::not\([^)]*\))*)/g,
      (_, attrs, nots) => ":host" + (attrs || nots ? "(" + attrs + nots + ")" : "")
    ).replace(/\bhtml\s*\{/g, ":host {");
    if (!nativeControls) return shadowStyles;
    return shadowStyles.replace(
      /:host\(((?:\[data-(?:tema|estilo)="[\w-]+"\]|:not\(\[data-(?:tema|estilo)="[\w-]+"\]\))+?)\)/g,
      (_, selectors) => ".sm-shell" + selectors.replace(
        /(:not\()?\[data-(tema|estilo)="([\w-]+)"\]\)?/g,
        (_2, negated, group, value) => {
          const checked = `:has(input[name="sm-${group}"][value="${value}"]:checked)`;
          return negated ? `:not(${checked})` : checked;
        }
      )
    );
  }
  function smAplicarPreferencias(raiz, preferencias) {
    raiz.dataset.estilo = Object.hasOwn(SM_ESTILOS, preferencias?.estilo) ? preferencias.estilo : "editorial";
    raiz.dataset.tema = Object.hasOwn(SM_TEMAS, preferencias?.tema) ? preferencias.tema : "sistema";
    if (preferencias?.movimento === "reduzido" || preferencias?.movimento === "normal") {
      raiz.dataset.movimento = preferencias.movimento;
    }
  }
  function smControlesLeitura(raiz, movimento) {
    function grupo(nome, rotulo, opcoes) {
      return smEl(
        "fieldset",
        { class: "seg", "data-grupo": nome },
        smEl("legend", { text: rotulo }),
        ...Object.entries(opcoes).map(([valor, texto]) => smEl(
          "label",
          {},
          smEl("input", { type: "radio", name: "sm-" + nome, value: valor, checked: valor === raiz.dataset[nome] }),
          smEl("span", { text: texto })
        ))
      );
    }
    return [
      grupo("estilo", uiText("Estilo"), SM_ESTILOS),
      grupo("tema", uiText("Tema"), SM_TEMAS),
      movimento && smEl("label", { class: "interruptor" }, movimento, smEl("span", { text: uiText("Reduzir movimento") }))
    ];
  }
  function smMontarLeitor({ raiz, sombra, fragmento, original, explicacao, preferencias, baseURL = location.href, nativeControls = false, aoFechar, aoCorrigir, aoRestaurar, aoPreferir, arquivo, imagemLocal, tituloDocumento, painelVault }) {
    const obterImagemComoBlob = !baseURL || location.protocol.endsWith("-extension:");
    const reduzSO = matchMedia("(prefers-reduced-motion: reduce)");
    const escuroSO = matchMedia("(prefers-color-scheme: dark)");
    const renderizadores = /* @__PURE__ */ new Set();
    const externos = /* @__PURE__ */ new Map();
    const permitidos = /* @__PURE__ */ new Set();
    const cargas = /* @__PURE__ */ new Map();
    const recursosLocais = new AbortController();
    const imagensLocais = /* @__PURE__ */ new Map();
    function resolverRecurso(endereco) {
      try {
        const url = new URL(endereco.trim(), baseURL ?? void 0);
        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
      } catch {
        return null;
      }
    }
    function obterImagemLocal(url) {
      if (!imagensLocais.has(url)) {
        const carga = fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: recursosLocais.signal }).then((resposta) => {
          if (!resposta.ok) throw new Error(uiText("Falha ao obter imagem."));
          return resposta.blob();
        }).then((imagem) => {
          if (recursosLocais.signal.aborted) throw new Error(uiText("Leitor fechado."));
          return URL.createObjectURL(imagem);
        }).catch((erro) => {
          imagensLocais.delete(url);
          throw erro;
        });
        imagensLocais.set(url, carga);
      }
      return imagensLocais.get(url);
    }
    function registrarExterno(url, tipo, descricao, consumidor) {
      let x = externos.get(url);
      if (!x) externos.set(url, x = { host: smHost(url), tipo, descricoes: /* @__PURE__ */ new Set(), consumidores: /* @__PURE__ */ new Set(), estado: "carregando", detalhe: "" });
      if (descricao) x.descricoes.add(descricao);
      if (consumidor) x.consumidores.add(consumidor);
      agendarExternos();
    }
    const estadoExterno = (url) => permitidos.has(url) ? externos.get(url)?.estado ?? "carregando" : "bloqueado";
    function marcarExterno(url, estado2, detalhe = "") {
      const x = externos.get(url);
      if (!x || x.estado === estado2 && x.detalhe === detalhe) return;
      x.estado = estado2;
      x.detalhe = detalhe;
      agendarExternos();
      for (const ver of [...esperasExternos]) ver();
    }
    const esperasExternos = /* @__PURE__ */ new Set();
    let externosAgendado = false;
    function agendarExternos() {
      if (externosAgendado) return;
      externosAgendado = true;
      queueMicrotask(() => {
        externosAgendado = false;
        atualizarExternos();
      });
    }
    const temporizadores = /* @__PURE__ */ new WeakMap();
    let seqDiagrama = 0, seqTabela = 0, seqVista = 0;
    const $ = (s) => sombra.querySelector(s);
    smAplicarPreferencias(raiz, preferencias);
    const anuncioEl = smEl("div", { class: "sr-only", "aria-live": "polite" });
    const titulo = smEl("span", { class: "barra__titulo", text: "" });
    const voltar = [smIcone("voltar"), smEl("span", { class: "barra__rotulo", text: uiText("Voltar \xE0 p\xE1gina") })];
    const fechar = nativeControls ? smEl(
      "label",
      { class: "botao barra__voltar sm-native-toggle" },
      smEl("input", { type: "checkbox", class: "sm-native-input sm-native-close", "aria-label": uiText("Voltar \xE0 p\xE1gina") }),
      ...voltar
    ) : smEl("button", { type: "button", class: "botao barra__voltar", "aria-label": uiText("Voltar \xE0 p\xE1gina") }, ...voltar);
    const verFonte = nativeControls ? smEl(
      "label",
      { class: "botao sm-native-toggle" },
      smEl("input", { type: "checkbox", class: "sm-native-input sm-native-source", "aria-label": uiText("Ver fonte") }),
      smEl("span", { class: "sm-native-source-label", text: uiText("Ver fonte") }),
      smEl("span", { class: "sm-native-reading-label", text: uiText("Ver leitura") })
    ) : smEl("button", { type: "button", class: "botao", "aria-pressed": "false", text: uiText("Ver fonte") });
    const abrirAjustes = nativeControls ? smEl("summary", { class: "barra__ajustes" }, smIcone("ajustes"), uiText("Leitura")) : smEl("button", { type: "button", class: "barra__ajustes", "aria-expanded": "false", "aria-controls": "sm-ajustes" }, smIcone("ajustes"), uiText("Leitura"));
    const movimento = smEl("input", { type: "checkbox", role: "switch" });
    const botaoExternos = smEl("button", { type: "button", class: "externos", "aria-haspopup": "dialog", hidden: true }, smEl("span", { class: "externos__ponto", "aria-hidden": "true" }), smEl("span", { class: "externos__rotulo", text: uiText("Recursos externos") }));
    const ajustes = smEl(
      "div",
      { class: "ajustes", id: "sm-ajustes" },
      ...smControlesLeitura(raiz, nativeControls ? null : movimento),
      nativeControls ? null : botaoExternos
    );
    const painel = nativeControls ? smEl("details", { class: "barra__menu sm-native-settings" }, abrirAjustes, ajustes) : smEl("div", { class: "barra__menu" }, abrirAjustes, ajustes);
    const barra = smEl("header", { class: "barra" }, smEl(
      "div",
      { class: "barra__linha" },
      fechar,
      smEl("p", { class: "barra__doc" }, smEl("span", { class: "barra__marca", text: "Safari Markdown" }), titulo),
      smEl("nav", { class: "barra__acoes", "aria-label": uiText("Leitor Markdown") }, verFonte, painel)
    ));
    const estado = smEl("span", { role: "status", class: "sm-aviso__estado", text: explicacao || "" });
    const corrigir = smEl("button", { type: "button", class: "botao botao--fino", text: uiText("Corrigir interpreta\xE7\xE3o") });
    const restaurar = smEl("button", { type: "button", class: "botao botao--fino", text: uiText("Restaurar fonte") });
    if (!nativeControls) ajustes.append(smEl(
      "div",
      { class: "sm-aviso__acoes" },
      corrigir,
      restaurar,
      arquivo && smEl("a", { class: "botao botao--fino", href: arquivo.url, download: arquivo.nome, text: uiText("Baixar bytes originais") })
    ));
    const aviso = smEl("p", { class: "sm-aviso" }, estado);
    const doc = smEl("article", { class: "sm-doc" });
    const sumario = smEl("nav", { class: "sumario", "aria-label": uiText("Neste documento"), hidden: true });
    const main = smEl("main", { tabindex: "-1" }, doc);
    if (painelVault) {
      main.classList.add("sm-vault-main");
      main.append(smEl("aside", { class: "sm-vault-sidebar" }, painelVault));
    }
    const pagina = smEl("div", { class: painelVault ? "pagina pagina--vault" : "pagina" }, sumario, main);
    const bruto = smEl("pre", { class: "sm-fonte sm-fonte--doc", tabindex: "0", "aria-label": uiText("Markdown recebido"), hidden: !nativeControls });
    bruto.textContent = original;
    const fecharBotao = (texto, forte) => smEl("button", { type: "button", class: forte ? "botao botao--forte" : "botao", "data-fechar": true, text: texto });
    const zoomValor = smEl("output", { class: "dialogo__zoom", text: "100%" });
    const palco = smEl("div", { class: "dialogo__palco", tabindex: "0", "aria-label": uiText("Diagrama; use as setas para rolar") });
    const dlgDiagrama = smEl(
      "dialog",
      { class: "dialogo dialogo--diagrama", "aria-labelledby": "sm-dlg-diagrama" },
      smEl(
        "div",
        { class: "dialogo__cabeca" },
        smEl("h2", { id: "sm-dlg-diagrama", text: uiText("Diagrama ampliado") }),
        smEl(
          "div",
          { class: "dialogo__acoes" },
          smEl("button", { type: "button", class: "botao", "data-zoom": "-1", "aria-label": uiText("Diminuir"), text: "\u2212" }),
          zoomValor,
          smEl("button", { type: "button", class: "botao", "data-zoom": "1", "aria-label": uiText("Aumentar"), text: "+" }),
          smEl("button", { type: "button", class: "botao", "data-zoom": "0", text: uiText("Ajustar") }),
          fecharBotao(uiText("Fechar"), true)
        )
      ),
      palco
    );
    const listaExternos = smEl("ul", { class: "lista-externos" });
    const permitirTodos = smEl("button", { type: "button", class: "botao botao--forte", text: uiText("Carregar todos") });
    const dlgExternos = smEl(
      "dialog",
      { class: "dialogo dialogo--externos", "aria-labelledby": "sm-dlg-externos" },
      smEl(
        "div",
        { class: "dialogo__corpo" },
        smEl("h2", { id: "sm-dlg-externos", text: uiText("Recursos de fora do documento") }),
        smEl("p", { text: uiText("Este documento aponta para endere\xE7os externos. Carregar revela a esses sites que voc\xEA abriu o documento (endere\xE7o IP e hor\xE1rio). Sem permiss\xE3o, o texto alternativo e a fonte continuam na p\xE1gina.") }),
        listaExternos,
        smEl("p", { class: "dica", text: uiText("A permiss\xE3o vale s\xF3 para esta leitura. Ao recarregar ou navegar, volta a ser pedida.") }),
        smEl("div", { class: "dialogo__rodape" }, fecharBotao(uiText("Manter bloqueados")), permitirTodos)
      )
    );
    const shell = smEl("section", { class: "sm-shell", lang: language }, barra, aviso, pagina, bruto, anuncioEl, dlgDiagrama, dlgExternos);
    sombra.append(shell);
    smFontes();
    function abrirTrecho(hash2, busca = "") {
      if (!raiz.isConnected || raiz.hidden) return;
      soltarAncora?.();
      let titulo2;
      try {
        titulo2 = hash2 && sombra.getElementById(decodeURIComponent(hash2.slice(1)));
      } catch {
      }
      if (busca) {
        const normalizar = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ");
        const termo = normalizar(busca);
        let noTrecho = !titulo2;
        for (const bloco of doc.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,pre,td,dt,dd")) {
          if (bloco === titulo2) noTrecho = true;
          else if (noTrecho && titulo2 && /^H[1-6]$/.test(bloco.tagName)) break;
          if (noTrecho && normalizar(bloco.textContent).includes(termo)) {
            bloco.scrollIntoView({ block: "center" });
            return;
          }
        }
      }
      if (titulo2) titulo2.scrollIntoView({ block: "start" });
      else if (!hash2) raiz.scrollTop = 0;
    }
    const navegarTrecho = () => abrirTrecho(location.hash);
    shell.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest("a[href]");
      if (!anchor || anchor.target === "_blank") return;
      const destination = new URL(anchor.href);
      if (destination.origin === location.origin && destination.pathname === location.pathname && destination.search === location.search && destination.hash) {
        requestAnimationFrame(navegarTrecho);
      }
    });
    function anunciar(texto) {
      anuncioEl.textContent = "";
      setTimeout(() => anuncioEl.textContent = texto, 30);
    }
    const movimentoReduzido = () => raiz.dataset.movimento === "reduzido" || raiz.dataset.movimento !== "normal" && reduzSO.matches;
    const temaEfetivo = () => raiz.dataset.tema === "sistema" ? escuroSO.matches ? "escuro" : "claro" : raiz.dataset.tema;
    const sonda = smEl("span", { "aria-hidden": "true" });
    sonda.style.position = "absolute";
    sonda.style.visibility = "hidden";
    const tela = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    function cor(variavel) {
      if (!sonda.isConnected) shell.append(sonda);
      sonda.style.color = `var(${variavel})`;
      tela.clearRect(0, 0, 1, 1);
      tela.fillStyle = getComputedStyle(sonda).color;
      tela.fillRect(0, 0, 1, 1);
      const [r, g, b] = tela.getImageData(0, 0, 1, 1).data;
      return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
    }
    const fonteUI = () => getComputedStyle(raiz).getPropertyValue("--sm-fonte-ui").trim();
    async function copiarTexto(fonte, pre) {
      try {
        await navigator.clipboard.writeText(fonte);
        return true;
      } catch {
        const sel = sombra.getSelection?.() || getSelection();
        const r = document.createRange();
        r.selectNodeContents(pre);
        sel.removeAllRanges();
        sel.addRange(r);
        let ok = false;
        try {
          ok = document.execCommand("copy");
        } catch {
          ok = false;
        }
        if (ok) sel.removeAllRanges();
        return ok;
      }
    }
    function blocoCodigo(pre) {
      const fonte = pre.textContent;
      let ling = pre.querySelector("code")?.className.match(/^language-([\w+-]+)$/)?.[1]?.toLowerCase() ?? null;
      if (ling === null && fonte.length <= 16384 && /^\s*[\[{]/.test(fonte)) {
        try {
          JSON.parse(fonte);
          ling = "json";
        } catch {
        }
      }
      const nome2 = Object.hasOwn(SM_LINGUAGENS, ling) ? SM_LINGUAGENS[ling] : ling?.toUpperCase() ?? uiText("C\xF3digo");
      const rotulo = smEl("span", { class: "sm-codigo__copiar-rotulo", text: uiText("Copiar") });
      const botao = smEl("button", { type: "button", class: "sm-copiar", "aria-label": uiText("Copiar c\xF3digo $1", nome2) }, smIcone("copiar"), rotulo);
      const novoPre = smEl(
        "pre",
        { tabindex: "0", "aria-label": uiText("C\xF3digo $1", nome2) },
        smEl("code", { class: ling ? `language-${ling}` : null, text: fonte })
      );
      const fig = smEl(
        "figure",
        { class: "sm-codigo" },
        smEl("figcaption", { class: "sm-codigo__barra" }, smEl("span", { class: "sm-codigo__titulo", text: nome2 }), botao),
        novoPre
      );
      botao.addEventListener("click", async () => {
        const ok = await copiarTexto(fonte, novoPre);
        botao.dataset.estado = ok ? "copiado" : "falhou";
        botao.replaceChild(smIcone(ok ? "ok" : "copiar"), botao.firstChild);
        rotulo.textContent = ok ? "Copiado" : "Selecionado: use \u2318C";
        anunciar(ok ? uiText("C\xF3digo copiado.") : uiText("N\xE3o foi poss\xEDvel copiar. O c\xF3digo est\xE1 selecionado; use Command C."));
        clearTimeout(temporizadores.get(botao));
        temporizadores.set(botao, setTimeout(() => {
          delete botao.dataset.estado;
          botao.replaceChild(smIcone("copiar"), botao.firstChild);
          rotulo.textContent = uiText("Copiar");
        }, 2200));
      });
      return fig;
    }
    function botaoIcone(desenho, dica, attrs = {}) {
      return smEl("button", { type: "button", class: "sm-icone", "data-dica": dica, "aria-label": dica, ...attrs }, desenho);
    }
    function botaoCopiarIcone(fonte, pre, nome2) {
      const dica = uiText("Copiar c\xF3digo $1", nome2);
      const b = botaoIcone(smIcone("copiar"), dica);
      b.addEventListener("click", async () => {
        const ok = await copiarTexto(fonte, pre);
        b.dataset.estado = ok ? "copiado" : "falhou";
        b.replaceChildren(smIcone(ok ? "ok" : "copiar"));
        b.dataset.dica = ok ? "Copiado" : "Selecionado: use \u2318C";
        anunciar(ok ? uiText("C\xF3digo copiado.") : uiText("N\xE3o foi poss\xEDvel copiar. O c\xF3digo est\xE1 selecionado; use Command C."));
        clearTimeout(temporizadores.get(b));
        temporizadores.set(b, setTimeout(() => {
          delete b.dataset.estado;
          b.replaceChildren(smIcone("copiar"));
          b.dataset.dica = dica;
        }, 2200));
      });
      return b;
    }
    function painelFonte(fonte, rotulo) {
      return smEl("pre", { class: "sm-fonte", tabindex: "0", "aria-label": rotulo }, smEl("code", { text: fonte.replace(/\n$/, "") }));
    }
    function falha(fig, mensagem, fonte, rotuloFonte) {
      fig.replaceChildren(
        smEl(
          "div",
          { class: "sm-falha", role: "note" },
          smEl("p", { class: "sm-falha__titulo", text: mensagem }),
          smEl("p", { class: "sm-falha__texto", text: uiText("A fonte do bloco segue abaixo, sem altera\xE7\xE3o.") })
        ),
        painelFonte(fonte, rotuloFonte)
      );
    }
    function vistaCodigo(fonte, rotulo) {
      const pre = smEl("pre", { class: "sm-vista-codigo", tabindex: "0", "aria-label": rotulo, hidden: true }, smEl("code", { text: fonte.replace(/\n$/, "") }));
      pre.addEventListener("scroll", () => pre.toggleAttribute("data-rolado", pre.scrollTop > 0), { passive: true });
      return pre;
    }
    function alternadorDeVistas({ vistas, principal, alternativa, ferramentas, rotulos, aoTrocar }) {
      const id = "sm-vista-" + ++seqVista;
      vistas.id = id;
      const comando = botaoIcone(smIcone(rotulos.principal.icone), rotulos.principal.dica, { "aria-controls": id, "data-comando": "vista" });
      let naAlternativa = false;
      const aplicar = (alternar) => {
        naAlternativa = alternar;
        const r = alternar ? rotulos.alternativa : rotulos.principal;
        const sai = alternar ? principal : alternativa, entra = alternar ? alternativa : principal;
        vistas.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        if (alternar) {
          const altura = vistas.offsetHeight;
          vistas.style.minHeight = altura + "px";
          if (entra.classList.contains("sm-vista-codigo")) {
            entra.style.maxHeight = Math.max(0, altura - parseFloat(getComputedStyle(entra).marginTop || 0)) + "px";
            entra.scrollTop = 0;
            entra.toggleAttribute("data-rolado", false);
          }
        } else vistas.style.minHeight = "";
        sai.hidden = true;
        entra.hidden = false;
        comando.replaceChildren(smIcone(r.icone));
        comando.dataset.dica = r.dica;
        comando.setAttribute("aria-label", r.dica);
        comando.toggleAttribute("data-alternativa", alternar);
        comando.classList.remove("sm-sem-dica");
        aoTrocar?.(alternar);
        if (!movimentoReduzido()) entra.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
        anunciar(r.anuncio);
      };
      comando.addEventListener("click", () => aplicar(!naAlternativa));
      ferramentas.append(comando);
      return { emAlternativa: () => naAlternativa };
    }
    function blocoMermaid(fonte) {
      const arte = smEl("div", { class: "sm-diagrama__arte", role: "img", "aria-label": uiText("Diagrama em preparo") }, smEl("p", { class: "sm-espera", text: uiText("Desenhando diagrama\u2026") }));
      const codigo = vistaCodigo(fonte, uiText("C\xF3digo do diagrama Mermaid"));
      const vistas = smEl("div", { class: "sm-vistas" }, arte, codigo);
      const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": "Diagrama" });
      const ampliar = botaoIcone(smIcone("ampliar"), uiText("Ampliar diagrama"), { disabled: true, "aria-haspopup": "dialog" });
      const copiarCodigo = botaoCopiarIcone(fonte, codigo, "Mermaid");
      ferramentas.append(ampliar);
      const quadro = smEl("div", { class: "sm-quadro sm-diagrama__quadro" }, ferramentas, vistas);
      const fig = smEl("figure", { class: "sm-diagrama sm-larga" }, quadro);
      ampliar.addEventListener("click", () => abrirDiagrama(arte.querySelector("svg"), ampliar, quadro));
      let redesenharNaVolta = false, medirNaVolta = false;
      const urlsDiagrama = /* @__PURE__ */ new Set();
      const avisoImagens = () => {
        fig.querySelector(".sm-externo-aviso")?.remove();
        const falhas = [...urlsDiagrama].filter((u) => estadoExterno(u) === "falhou");
        const bloqueadas = [...urlsDiagrama].filter((u) => estadoExterno(u) === "bloqueado");
        const urls = falhas.length ? falhas : bloqueadas;
        if (!urls.length || !fig.contains(quadro)) return;
        const h = smHost(urls[0]);
        quadro.after(falhas.length ? avisoExterno({ urls, classe: "sm-externo-aviso", titulo: uiText("A imagem de $1 n\xE3o carregou", h), texto: uiText("O diagrama aparece com o lugar da imagem marcado."), rotulo: uiText("Tentar de novo") }) : avisoExterno({ urls, classe: "sm-externo-aviso", titulo: urls.length > 1 ? uiText("Imagens externas n\xE3o carregadas") : uiText("Imagem externa n\xE3o carregada"), texto: uiText("O diagrama aparece com o lugar da imagem marcado. Sem permiss\xE3o, nada \xE9 pedido a $1.", h), rotulo: urls.length > 1 ? uiText("Carregar imagens ($1)", urls.length) : uiText("Carregar imagem de $1", h) }));
      };
      const alternador = alternadorDeVistas({
        vistas,
        principal: arte,
        alternativa: codigo,
        ferramentas,
        rotulos: {
          principal: { icone: "fonte", dica: uiText("Ver c\xF3digo"), anuncio: uiText("Mostrando o diagrama.") },
          alternativa: { icone: "diagrama", dica: uiText("Ver diagrama"), anuncio: uiText("Mostrando o c\xF3digo do diagrama, pronto para copiar.") }
        },
        aoTrocar: (alt) => {
          (alt ? ampliar : copiarCodigo).replaceWith(alt ? copiarCodigo : ampliar);
          const dica = fig.querySelector(".sm-dica-rolar");
          if (dica) dica.style.visibility = alt ? "hidden" : "";
          if (!alt && redesenharNaVolta) {
            redesenharNaVolta = false;
            desenhar();
          } else if (!alt && medirNaVolta) {
            medirNaVolta = false;
            medir();
          }
        }
      });
      const medir = () => {
        const novo = arte.querySelector("svg");
        if (!novo) return;
        const larguraNatural = novo.viewBox.baseVal?.width || 0;
        novo.style.minWidth = larguraNatural ? `${Math.round(larguraNatural * 0.8)}px` : "";
        const transborda = larguraNatural * 0.8 > arte.clientWidth;
        arte.tabIndex = transborda ? 0 : -1;
        fig.querySelector(".sm-dica-rolar")?.remove();
        if (transborda) quadro.after(smEl("p", { class: "sm-dica-rolar", text: uiText("Diagrama largo: role para o lado ou amplie.") }));
      };
      const desenhar = async ({ carregar = false } = {}) => {
        const oculto = alternador.emAlternativa();
        if (oculto && !carregar) {
          redesenharNaVolta = true;
          return;
        }
        redesenharNaVolta = false;
        try {
          await smBiblioteca("mermaid");
          const m = globalThis.mermaid;
          const fontes = fonteUI();
          m.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            suppressErrorRendering: true,
            theme: "base",
            fontFamily: fontes,
            flowchart: { htmlLabels: false, curve: "basis", padding: 10, nodeSpacing: 26, rankSpacing: 30, diagramPadding: 4 },
            themeVariables: {
              fontFamily: fontes,
              fontSize: "15px",
              background: cor("--sm-papel"),
              primaryColor: cor("--sm-papel-2"),
              primaryTextColor: cor("--sm-tinta"),
              primaryBorderColor: cor("--sm-regra-forte"),
              lineColor: cor("--sm-tinta-2"),
              secondaryColor: cor("--sm-papel-2"),
              tertiaryColor: cor("--sm-papel"),
              edgeLabelBackground: cor("--sm-papel"),
              textColor: cor("--sm-tinta"),
              mainBkg: cor("--sm-papel-2"),
              nodeBorder: cor("--sm-regra-forte")
            }
          });
          const valido = await m.parse(fonte, { suppressErrors: true });
          if (!valido) throw new Error(uiText("sintaxe Mermaid inv\xE1lida"));
          const { svg: marcacao } = await m.render("sm-mermaid-" + Date.now().toString(36) + "-" + ++seqDiagrama, fonte);
          const s = new DOMParser().parseFromString(marcacao, "image/svg+xml").documentElement;
          if (s.localName !== "svg") throw new Error(uiText("sa\xEDda inesperada"));
          const { retiradas, mantidas } = smLimparSvg(s, resolverRecurso, (u) => permitidos.has(u));
          urlsDiagrama.clear();
          for (const u of retiradas) {
            urlsDiagrama.add(u);
            registrarExterno(u, uiText("Imagem de diagrama"), uiText("Diagrama Mermaid"), desenhar);
          }
          for (const [u, el] of mantidas) {
            urlsDiagrama.add(u);
            registrarExterno(u, uiText("Imagem de diagrama"), uiText("Diagrama Mermaid"), desenhar);
            el.setAttribute("data-sm-externo", u);
          }
          if (obterImagemComoBlob) {
            await Promise.all(mantidas.map(async ([u, el]) => {
              try {
                const objeto = await obterImagemLocal(u);
                el.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
                el.setAttribute("href", objeto);
              } catch {
                marcarExterno(u, "falhou", uiText("a imagem n\xE3o chegou"));
                smMarcarImagemSvg(el);
              }
            }));
            if (recursosLocais.signal.aborted) return;
          }
          s.querySelectorAll(".sm-imagem-ausente").forEach((r) => {
            r.setAttribute("fill", cor("--sm-papel-2"));
            r.setAttribute("stroke", cor("--sm-regra-forte"));
            r.setAttribute("stroke-dasharray", "4 3");
          });
          s.removeAttribute("height");
          s.setAttribute("aria-hidden", "true");
          s.setAttribute("focusable", "false");
          const novo = document.importNode(s, true);
          for (const img of novo.querySelectorAll("image[data-sm-externo]")) {
            const u = img.getAttribute("data-sm-externo");
            if (estadoExterno(u) !== "carregado") marcarExterno(u, "carregando");
            img.addEventListener("load", () => {
              marcarExterno(u, "carregado");
              avisoImagens();
            }, { once: true });
            img.addEventListener("error", () => {
              marcarExterno(u, "falhou", uiText("a imagem n\xE3o chegou"));
              avisoImagens();
            }, { once: true });
          }
          arte.replaceChildren(novo);
          avisoImagens();
          if (alternador.emAlternativa()) medirNaVolta = true;
          else medir();
          const primeira = fonte.trim().split("\n")[0];
          arte.setAttribute("aria-label", (/flowchart|graph/.test(primeira) ? uiText("Diagrama de fluxo.") : "Diagrama.") + uiText(" O c\xF3digo em texto abre em \u201CVer c\xF3digo\u201D."));
          ampliar.disabled = false;
        } catch (e) {
          renderizadores.delete(desenhar);
          falha(fig, uiText("N\xE3o foi poss\xEDvel desenhar este diagrama ($1).", String(e?.message ?? e).split("\n")[0].slice(0, 90)), fonte, uiText("Fonte do diagrama Mermaid"));
        }
      };
      renderizadores.add(desenhar);
      return { fig, desenhar };
    }
    function configVega() {
      const f = fonteUI();
      const tinta = cor("--sm-tinta"), tinta2 = cor("--sm-tinta-2"), regra = cor("--sm-regra"), forte = cor("--sm-regra-forte");
      return {
        background: null,
        font: f,
        padding: { left: 4, right: 4, top: 8, bottom: 4 },
        view: { stroke: null },
        axis: { labelColor: tinta2, titleColor: tinta2, gridColor: regra, domainColor: forte, tickColor: forte, labelFontSize: 12, titleFontSize: 12, titleFontWeight: 500, labelPadding: 6 },
        axisY: { domain: false, ticks: false },
        text: { color: tinta, fontSize: 12.5, font: f },
        range: { category: [cor("--sm-serie-1"), cor("--sm-serie-2"), cor("--sm-serie-3"), cor("--sm-serie-4")] },
        bar: { fill: cor("--sm-serie-1") },
        line: { strokeCap: "round" },
        title: { color: tinta, font: f },
        legend: { labelColor: tinta2, titleColor: tinta2 }
      };
    }
    async function desenharVega(alvo, spec, rotulo) {
      await smBiblioteca("vega");
      const { vega, vegaLite } = globalThis;
      const s = structuredClone(spec);
      if (s.width == null) s.width = "container";
      s.height ??= 260;
      s.autosize = { type: "fit-x", contains: "padding" };
      s.config = { ...configVega(), ...s.config ?? {} };
      const vg = vegaLite.compile(s).spec;
      const loader = vega.loader();
      const sanitizarOriginal = loader.sanitize.bind(loader);
      const carregarOriginal = loader.load.bind(loader);
      loader.sanitize = async (uri, opt) => {
        if (!permitidos.has(resolverRecurso(uri))) throw new Error(uiText("recurso externo sem permiss\xE3o: ") + smHost(uri));
        return sanitizarOriginal(uri, opt);
      };
      loader.load = (uri, opt) => {
        const url = resolverRecurso(uri);
        const chave = url + "\0" + (opt?.response ?? "text");
        if (!cargas.has(chave)) {
          marcarExterno(url, "carregando");
          cargas.set(chave, carregarOriginal(uri, opt).then(
            (r) => {
              marcarExterno(url, "carregado");
              return r;
            },
            (e) => {
              cargas.delete(chave);
              marcarExterno(url, "falhou", smMotivo(e));
              throw e;
            }
          ));
        }
        return cargas.get(chave);
      };
      alvo._view?.finalize();
      alvo.replaceChildren();
      const nomeAntes = alvo.getAttribute("aria-label"), papelAntes = alvo.getAttribute("role");
      const view = new vega.View(vega.parse(vg, null, { ast: true }), { renderer: "svg", container: alvo, hover: true, loader, expr: globalThis.__smVegaInterpreter });
      alvo._view = view;
      await view.runAsync();
      for (const [attr, valor] of [["aria-label", nomeAntes], ["role", papelAntes]]) {
        if (valor == null) alvo.removeAttribute(attr);
        else alvo.setAttribute(attr, valor);
      }
      alvo.removeAttribute("aria-roledescription");
      const svgEl = alvo.querySelector("svg");
      if (svgEl) {
        svgEl.setAttribute("role", "img");
        svgEl.setAttribute("aria-label", rotulo);
      }
    }
    function blocoVega(fonte) {
      const fig = smEl("figure", { class: "sm-grafico sm-larga" });
      let spec;
      try {
        spec = JSON.parse(fonte);
      } catch {
        falha(fig, uiText("Este gr\xE1fico tem um erro na especifica\xE7\xE3o Vega-Lite (JSON inv\xE1lido)."), fonte, uiText("Fonte do gr\xE1fico Vega-Lite"));
        return { fig, desenhar: async () => {
        } };
      }
      const descricao = typeof spec?.description === "string" ? spec.description : uiText("Gr\xE1fico");
      const arte = smEl("div", { class: "sm-grafico__arte" }, smEl("p", { class: "sm-espera", text: uiText("Desenhando gr\xE1fico\u2026") }));
      const codigo = vistaCodigo(fonte, uiText("C\xF3digo do gr\xE1fico Vega-Lite"));
      const vistas = smEl("div", { class: "sm-vistas" }, arte, codigo);
      const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": uiText("Gr\xE1fico") });
      const copiarCodigo = botaoCopiarIcone(fonte, codigo, "Vega-Lite");
      const quadro = smEl("div", { class: "sm-quadro sm-quadro--faixa sm-grafico__quadro" }, ferramentas, vistas);
      fig.append(quadro, smEl("figcaption", { class: "sm-legenda" }, smEl("span", { text: descricao })));
      const especificacao = structuredClone(spec);
      const urls = /* @__PURE__ */ new Set();
      let enderecoIndisponivel = false;
      (function trocar(o) {
        if (!o || typeof o !== "object") return;
        for (const [k, v] of Object.entries(o)) {
          if (k === "url" && typeof v === "string") {
            const url = resolverRecurso(v);
            if (url) {
              o[k] = url;
              urls.add(url);
            } else enderecoIndisponivel = true;
          } else trocar(v);
        }
      })(especificacao);
      const enderecos = [...urls];
      let redesenharNaVolta = false;
      const alternador = alternadorDeVistas({
        vistas,
        principal: arte,
        alternativa: codigo,
        ferramentas,
        rotulos: {
          principal: { icone: "fonte", dica: uiText("Ver c\xF3digo"), anuncio: uiText("Mostrando o gr\xE1fico.") },
          alternativa: { icone: "grafico", dica: uiText("Ver gr\xE1fico"), anuncio: uiText("Mostrando o c\xF3digo do gr\xE1fico, pronto para copiar.") }
        },
        aoTrocar: (alt) => {
          if (alt) ferramentas.prepend(copiarCodigo);
          else copiarCodigo.remove();
          if (!alt && redesenharNaVolta) {
            redesenharNaVolta = false;
            desenhar();
          }
        }
      });
      const desenhar = async ({ carregar = false } = {}) => {
        const oculto = alternador.emAlternativa();
        if (oculto && !carregar) {
          redesenharNaVolta = true;
          return;
        }
        if (enderecoIndisponivel) {
          arte.replaceChildren(smEl("p", {
            class: "sm-bloqueado",
            text: uiText("O gr\xE1fico precisa de um endere\xE7o HTTP ou HTTPS v\xE1lido para carregar os dados. O conte\xFAdo continua dispon\xEDvel em Ver c\xF3digo.")
          }));
          return;
        }
        const bloqueadas = enderecos.filter((u) => !permitidos.has(u));
        if (bloqueadas.length) {
          const h = smHost(bloqueadas[0]);
          arte._view?.finalize();
          arte.replaceChildren(avisoExterno({ urls: bloqueadas, titulo: uiText("Dados externos n\xE3o carregados"), texto: uiText("Este gr\xE1fico busca dados em $1. Sem permiss\xE3o, nada \xE9 pedido a esse endere\xE7o.", h), rotulo: uiText("Carregar dados de $1", h) }));
          return;
        }
        try {
          if (!arte.querySelector("svg")) arte.replaceChildren(smEl("p", { class: "sm-espera", role: "status", text: enderecos.length ? uiText("Carregando dados de $1\u2026", smHost(enderecos[0])) : uiText("Desenhando gr\xE1fico\u2026") }));
          await desenharVega(arte, especificacao, descricao);
          const falhas = enderecos.filter((u) => estadoExterno(u) === "falhou");
          if (oculto) redesenharNaVolta = !falhas.length;
          if (falhas.length) {
            const x = externos.get(falhas[0]);
            arte._view?.finalize();
            arte.replaceChildren(avisoExterno({ urls: falhas, falha: true, titulo: uiText("Os dados de $1 n\xE3o carregaram", x.host), texto: `${x.detalhe ? x.detalhe[0].toUpperCase() + x.detalhe.slice(1) + ". " : ""}${uiText("O gr\xE1fico precisa desses dados; o c\xF3digo continua em Ver c\xF3digo.")}`, rotulo: uiText("Tentar de novo") }));
          }
        } catch (e) {
          const msg = String(e?.message ?? e);
          renderizadores.delete(desenhar);
          falha(fig, /fetch|load|network|Failed/i.test(msg) ? uiText("Os dados do gr\xE1fico n\xE3o chegaram. A fonte segue abaixo.") : uiText("N\xE3o foi poss\xEDvel desenhar este gr\xE1fico ($1).", msg.slice(0, 90)), fonte, uiText("Fonte do gr\xE1fico Vega-Lite"));
        }
      };
      if (!enderecoIndisponivel) {
        for (const u of enderecos) registrarExterno(u, uiText("Dados de gr\xE1fico"), descricao, desenhar);
      }
      renderizadores.add(desenhar);
      return { fig, desenhar };
    }
    function blocoTabela(table) {
      const id = "sm-tabela-" + ++seqTabela;
      const cab = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
      const linhas = [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((td) => td.textContent.trim()));
      const rotulo = cab.length ? `Tabela: ${cab[0]} \xD7 ${cab.slice(1).join(", ")}` : "Tabela";
      const regiao = smEl("div", { class: "sm-tabela", role: "region", "aria-label": rotulo, tabindex: "0", id }, table);
      const fig = smEl("figure", { class: "sm-tabela-bloco sm-larga" }, regiao);
      const colunasNum = cab.map((_, j) => j > 0 && linhas.length > 0 && linhas.every((l) => smNumero(l[j] ?? "") != null));
      if (!colunasNum.some(Boolean)) return { fig };
      const dados = [];
      linhas.forEach((l) => cab.forEach((c, j) => {
        if (colunasNum[j]) dados.push({ categoria: l[0], serie: c, valor: smNumero(l[j]) });
      }));
      const series = cab.filter((_, j) => colunasNum[j]);
      const primeira = linhas[0][0];
      const arte = smEl("div", { class: "sm-grafico__arte", role: "region", tabindex: "0", hidden: true });
      const vistas = smEl("div", { class: "sm-vistas" }, regiao, arte);
      const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": "Tabela" });
      fig.replaceChildren(smEl("div", { class: "sm-quadro sm-quadro--faixa sm-tabela__quadro" }, ferramentas, vistas));
      fig.classList.add("sm-tabela-bloco--alternavel");
      let mostrandoGrafico = false;
      const spec = {
        data: { values: dados.map((d) => ({ ...d, rotulo: d.categoria === primeira ? `${d.valor} \xB7 ${d.serie}` : String(d.valor) })) },
        height: { step: 15 },
        encoding: {
          y: { field: "categoria", type: "nominal", sort: null, title: null, axis: { labelFontSize: 13, labelPadding: 10 } },
          yOffset: { field: "serie", sort: series },
          x: { field: "valor", type: "quantitative", title: null, axis: { grid: true, tickCount: 5 } },
          color: { field: "serie", type: "nominal", sort: series, legend: null }
        },
        layer: [
          { mark: { type: "bar", height: 11, cornerRadiusEnd: 2 } },
          { mark: { type: "text", align: "left", dx: 5, baseline: "middle" }, encoding: { text: { field: "rotulo" }, color: { value: null } } }
        ]
      };
      const descricao = uiText("Gr\xE1fico de barras da tabela: $1 por $2.", series.join(", "), (cab[0] || uiText("linha")).toLowerCase());
      arte.setAttribute("aria-label", descricao);
      const desenhar = async () => {
        if (!mostrandoGrafico) return;
        try {
          const s = structuredClone(spec);
          s.layer[1].encoding.color = { value: cor("--sm-tinta") };
          s.padding = { right: 110 };
          await desenharVega(arte, s, descricao);
        } catch {
          arte.replaceChildren(smEl("p", { class: "sm-falha__titulo", text: uiText("N\xE3o foi poss\xEDvel desenhar o gr\xE1fico. A tabela continua dispon\xEDvel.") }));
        }
      };
      renderizadores.add(desenhar);
      alternadorDeVistas({
        vistas,
        principal: regiao,
        alternativa: arte,
        ferramentas,
        rotulos: {
          principal: { icone: "grafico", dica: uiText("Ver como gr\xE1fico"), anuncio: uiText("Mostrando a tabela.") },
          alternativa: { icone: "tabela", dica: uiText("Ver como tabela"), anuncio: uiText("Mostrando o gr\xE1fico da tabela.") }
        },
        aoTrocar: (alt) => {
          mostrandoGrafico = alt;
          if (alt && !arte.querySelector("svg")) arte.replaceChildren(smEl("p", { class: "sm-espera", text: uiText("Desenhando gr\xE1fico\u2026") }));
          if (alt) desenhar();
        }
      });
      return { fig };
    }
    function blocoImagem(endereco, alt) {
      const fig = smEl("figure", { class: "sm-figura sm-larga" });
      const local = imagemLocal?.(endereco);
      if (local) {
        fig.append(smEl("img", { src: local, alt, decoding: "async" }), smEl("figcaption", { class: "sm-legenda", text: alt }));
        return { fig };
      }
      const url = resolverRecurso(endereco);
      const descricaoAlt = smEl("p", { class: "sm-bloqueado__alt" }, smEl("span", { class: "sr-only", text: uiText("Descri\xE7\xE3o: ") }), alt || uiText("Sem descri\xE7\xE3o"));
      if (!url) {
        fig.append(avisoExterno({
          urls: [],
          classe: "sm-bloqueado--imagem",
          titulo: uiText("Endere\xE7o de imagem indispon\xEDvel"),
          extra: descricaoAlt,
          texto: uiText("A imagem precisa de um endere\xE7o HTTP ou HTTPS v\xE1lido."),
          acao: null
        }));
        return { fig };
      }
      const h = smHost(url);
      const abrirImagem = () => smEl(
        "a",
        { href: url, target: "_self", class: "botao", rel: "noreferrer", referrerpolicy: "no-referrer" },
        smIcone("externo"),
        uiText("Abrir imagem de $1", h)
      );
      if (nativeControls) {
        const link = abrirImagem();
        fig.append(avisoExterno({
          urls: [url],
          classe: "sm-bloqueado--imagem",
          titulo: uiText("Imagem externa n\xE3o carregada"),
          extra: descricaoAlt,
          texto: link ? uiText("Esta p\xE1gina bloqueia o carregamento no leitor. O link abre a imagem nesta aba.") : uiText("O endere\xE7o da imagem n\xE3o pode ser aberto pelo leitor."),
          acao: link
        }));
        return { fig };
      }
      fig.append(avisoExterno({ urls: [url], classe: "sm-bloqueado--imagem", titulo: uiText("Imagem externa n\xE3o carregada"), extra: descricaoAlt, rotulo: uiText("Carregar imagem de $1", h) }));
      const desenhar = async () => {
        if (!permitidos.has(url)) return;
        const img = smEl("img", { alt: alt || "", decoding: "async", referrerpolicy: "no-referrer" });
        img.addEventListener("load", () => marcarExterno(url, "carregado"), { once: true });
        function falhaImagem() {
          marcarExterno(url, "falhou", uiText("a imagem n\xE3o chegou"));
          const aviso2 = avisoExterno({ urls: [url], falha: true, titulo: uiText("A imagem de $1 n\xE3o carregou", h), extra: descricaoAlt.cloneNode(true), rotulo: uiText("Tentar de novo") });
          aviso2.append(abrirImagem());
          fig.replaceChildren(aviso2);
        }
        img.addEventListener("error", falhaImagem, { once: true });
        if (!obterImagemComoBlob) img.src = url;
        else {
          try {
            img.src = await obterImagemLocal(url);
            if (recursosLocais.signal.aborted) return;
          } catch {
            if (!recursosLocais.signal.aborted) falhaImagem();
            return;
          }
        }
        fig.replaceChildren(img, smEl("figcaption", { class: "sm-legenda", text: alt }));
      };
      registrarExterno(url, uiText("Imagem"), alt, desenhar);
      return { fig };
    }
    function talvezAlerta(bq) {
      const p = bq.firstElementChild;
      const t2 = p?.firstChild;
      if (p?.localName !== "p" || t2?.nodeType !== Node.TEXT_NODE) return bq;
      const m = t2.data.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/);
      if (!m) return bq;
      t2.data = t2.data.slice(m[0].length);
      return smEl(
        "aside",
        { class: "sm-alerta", "data-variante": m[1].toLowerCase(), "aria-label": SM_ALERTAS[m[1]] },
        smEl("p", { class: "sm-alerta__rotulo", text: SM_ALERTAS[m[1]] }),
        ...bq.childNodes
      );
    }
    const pendentes = [];
    const usados = /* @__PURE__ */ new Set();
    const saida = [];
    function transformar(n) {
      const tag = n.localName;
      if (tag === "pre") {
        const ling = n.querySelector("code")?.className.match(/^language-([\w+-]+)$/)?.[1];
        if (ling === "mermaid") {
          const b = blocoMermaid(n.textContent);
          pendentes.push([b.fig, b.desenhar]);
          return b.fig;
        }
        if (ling === "vega-lite" || ling === "vegalite") {
          const b = blocoVega(n.textContent);
          pendentes.push([b.fig, b.desenhar]);
          return b.fig;
        }
        return blocoCodigo(n);
      }
      if (tag === "table") return blocoTabela(n).fig;
      if (tag === "p") {
        const m = n.childNodes.length === 1 && n.firstChild.nodeType === Node.TEXT_NODE && n.textContent.trim().match(SM_RE_IMAGEM);
        return m ? blocoImagem(m[1], m[2]).fig : n;
      }
      if (tag === "blockquote") {
        const bq = talvezAlerta(n);
        percorrer(bq);
        return bq;
      }
      percorrer(n);
      return n;
    }
    const SM_CONTEINERES = /* @__PURE__ */ new Set(["ul", "ol", "li", "blockquote", "aside", "details", "div", "section", "dl", "dd"]);
    function percorrer(conteiner) {
      if (!SM_CONTEINERES.has(conteiner.localName)) return;
      for (const filho of [...conteiner.children]) {
        const lugar = document.createComment("");
        filho.replaceWith(lugar);
        lugar.replaceWith(transformar(filho));
      }
    }
    for (const n of [...fragmento.childNodes]) {
      if (n.nodeType === Node.TEXT_NODE) {
        if (n.data.trim()) saida.push(smEl("p", { text: n.data }));
        continue;
      }
      if (n.nodeType !== Node.ELEMENT_NODE) continue;
      saida.push(transformar(n));
    }
    saida.forEach((b, i) => b.dataset.bloco = String(i));
    doc.replaceChildren(...saida);
    for (const h of doc.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
      const base = h.textContent.toLowerCase().trim().replace(/[^\p{L}\p{N}_\-\s]/gu, "").replace(/\s/g, "-") || "secao";
      let id = base, n = 0;
      while (usados.has(id)) id = `${base}-${++n}`;
      usados.add(id);
      h.id = id;
    }
    const h1 = doc.querySelector("h1");
    const nome = baseURL ? location.pathname.split("/").pop() || location.host : "";
    let tituloPadrao = tituloDocumento || arquivo?.nome || nome || "Documento";
    if (!tituloDocumento && !arquivo && nome) {
      try {
        tituloPadrao = decodeURIComponent(nome);
      } catch {
      }
    }
    titulo.textContent = h1?.textContent || tituloPadrao;
    const titulos = [...doc.querySelectorAll("h2")];
    if (titulos.length > 1) {
      const lista = smEl("ol");
      for (const h of titulos) lista.append(smEl("li", {}, smEl("a", { href: "#" + encodeURIComponent(h.id), text: h.textContent.trim() })));
      sumario.replaceChildren(smEl("p", { class: "sumario__titulo", text: uiText("Neste documento") }), lista);
      sumario.hidden = false;
      const links = new Map([...lista.querySelectorAll("a")].map((a, i) => [titulos[i].id, a]));
      const obs = new IntersectionObserver((entradas) => {
        for (const e of entradas) if (e.isIntersecting) {
          links.forEach((a) => a.removeAttribute("aria-current"));
          links.get(e.target.id)?.setAttribute("aria-current", "location");
        }
      }, { root: raiz, rootMargin: "-15% 0px -75% 0px" });
      titulos.forEach((h) => obs.observe(h));
    }
    const SM_ESTADO_ROTULO = { bloqueado: "Carregar", carregando: "Carregando\u2026", carregado: "Carregado", falhou: uiText("Tentar de novo") };
    const itensExternos = /* @__PURE__ */ new Map();
    function atualizarExternos() {
      const contagem = { bloqueado: 0, carregando: 0, carregado: 0, falhou: 0 };
      for (const u of externos.keys()) contagem[estadoExterno(u)]++;
      const total = externos.size;
      botaoExternos.hidden = total === 0;
      const [estado2, rotulo] = contagem.bloqueado ? ["bloqueado", uiText("Externos bloqueados ($1)", contagem.bloqueado)] : contagem.falhou ? ["falhou", uiText("Externos com falha ($1)", contagem.falhou)] : contagem.carregando ? ["carregando", uiText("Carregando externos\u2026")] : ["liberado", uiText("Externos carregados ($1)", total)];
      botaoExternos.dataset.estado = estado2;
      botaoExternos.querySelector(".externos__rotulo").textContent = rotulo;
      [...externos].forEach(([url, x], i) => {
        const e = estadoExterno(url);
        let item = itensExternos.get(url);
        if (!item) {
          const botao = smEl("button", { type: "button", class: "botao botao--fino" });
          botao.addEventListener("click", () => {
            if (botao.getAttribute("aria-disabled") !== "true") permitir([url], botao);
          });
          const tipo = smEl("p", { class: "lista-externos__tipo" }), desc = smEl("p", { class: "lista-externos__desc" });
          item = { li: smEl("li", {}, smEl("div", {}, tipo, desc), botao), botao, tipo, desc };
          itensExternos.set(url, item);
        }
        if (listaExternos.children[i] !== item.li) listaExternos.insertBefore(item.li, listaExternos.children[i] ?? null);
        item.li.dataset.estado = e;
        item.tipo.textContent = `${x.tipo} \xB7 ${x.host}`;
        item.desc.textContent = [...x.descricoes].join(" \xB7 ") + (e === "falhou" ? `${uiText(" \u2014 n\xE3o carregou")}${x.detalhe ? ` (${x.detalhe})` : ""}` : "");
        item.botao.textContent = SM_ESTADO_ROTULO[e];
        if (e === "carregado" || e === "carregando") item.botao.setAttribute("aria-disabled", "true");
        else item.botao.removeAttribute("aria-disabled");
      });
      permitirTodos.disabled = contagem.bloqueado + contagem.falhou === 0;
      permitirTodos.textContent = contagem.bloqueado ? uiText("Carregar todos") : uiText("Tentar de novo");
    }
    let intencaoAtual = 0, figuraDaIntencao = null;
    async function permitir(urls, origem) {
      if (!urls.length) return;
      const intencao = ++intencaoAtual;
      for (const u of urls) {
        permitidos.add(u);
        if (estadoExterno(u) !== "carregado") marcarExterno(u, "carregando");
      }
      atualizarExternos();
      const alvos = new Set(urls.flatMap((u) => [...externos.get(u)?.consumidores ?? []]));
      const figura = origem?.closest?.("figure");
      figuraDaIntencao = figura ?? null;
      anunciar(urls.length > 1 ? uiText("Carregando recursos externos.") : uiText("Carregando de $1.", smHost(urls[0])));
      await Promise.all([...alvos].map((r) => Promise.resolve(r({ carregar: true })).catch(() => {
      })));
      const concluir = () => {
        const falhas = urls.filter((u) => estadoExterno(u) === "falhou");
        anunciar(falhas.length ? uiText("N\xE3o foi poss\xEDvel carregar de $1.", smHost(falhas[0])) : urls.length > 1 ? uiText("Recursos externos carregados.") : uiText("Carregado de $1.", smHost(urls[0])));
        const ativo = sombra.activeElement;
        if (ativo && ativo !== origem) return;
        const destino = intencao === intencaoAtual ? figura : figuraDaIntencao;
        if (destino?.isConnected && !destino.contains(ativo)) {
          destino.tabIndex = -1;
          destino.focus({ preventScroll: true });
        }
      };
      if (await externosAssentados(urls, 8e3)) return concluir();
      const pendente = urls.find((u) => estadoExterno(u) === "carregando");
      if (!pendente) return concluir();
      anunciar(uiText("Ainda carregando de $1.", smHost(pendente)));
      externosAssentados(urls).then(concluir);
    }
    function externosAssentados(urls, limite = Infinity) {
      return new Promise((ok) => {
        let relogio;
        const ver = () => {
          if (urls.some((u) => estadoExterno(u) === "carregando")) return;
          esperasExternos.delete(ver);
          clearTimeout(relogio);
          ok(true);
        };
        esperasExternos.add(ver);
        if (Number.isFinite(limite)) relogio = setTimeout(() => {
          esperasExternos.delete(ver);
          ok(false);
        }, limite);
        ver();
      });
    }
    function avisoExterno({ urls, titulo: titulo2, texto, rotulo, classe = "", extra = null, falha: falha2 = false, acao }) {
      if (acao === void 0) {
        acao = smEl("button", { type: "button", class: "botao" }, smIcone("externo"), rotulo);
        acao.addEventListener("click", (evento) => permitir(urls, evento.currentTarget));
      }
      return smEl(
        "div",
        { class: `sm-bloqueado ${falha2 ? "sm-bloqueado--falha" : ""} ${classe}`.trim(), role: falha2 ? "alert" : "note" },
        smEl("p", { class: "sm-bloqueado__titulo", text: titulo2 }),
        extra,
        texto ? smEl("p", { text: texto }) : null,
        smEl("p", { class: "sm-bloqueado__url", text: urls.length > 1 ? uiText("$1 e mais $2", urls[0], urls.length - 1) : urls[0] }),
        acao
      );
    }
    atualizarExternos();
    let gatilho = null;
    function abrirDialogo(d, origem) {
      gatilho = origem ?? sombra.activeElement;
      d.showModal();
    }
    function fecharDialogo(d) {
      if (!d.open || d._fechando) return;
      const volta = d._volta?.();
      if (!volta) {
        d.close();
        return;
      }
      d._fechando = true;
      const limite = (Number(volta.effect?.getTiming?.().duration) || 0) + 120;
      const fecharJa = () => {
        if (!d._fechando) return;
        d._fechando = false;
        d.close();
      };
      volta.finished.catch(() => {
      }).finally(fecharJa);
      setTimeout(fecharJa, limite);
    }
    for (const d of [dlgDiagrama, dlgExternos]) {
      d.addEventListener("close", () => {
        d.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        gatilho?.focus?.({ preventScroll: true });
        gatilho = null;
      });
      d.addEventListener("cancel", (e) => {
        if (d._volta && e.cancelable) {
          e.preventDefault();
          fecharDialogo(d);
        }
      });
      d.addEventListener("click", (e) => {
        if (e.target === d) fecharDialogo(d);
      });
      d.querySelectorAll("[data-fechar]").forEach((b) => b.addEventListener("click", () => fecharDialogo(d)));
    }
    let zoom = 1, natural = { w: 0, h: 0 };
    function aplicarZoom(z) {
      const antes = zoom;
      zoom = Math.min(4, Math.max(0.25, z));
      const s = palco.querySelector("svg");
      const cx = (palco.scrollLeft + palco.clientWidth / 2) / antes, cy = (palco.scrollTop + palco.clientHeight / 2) / antes;
      if (s) {
        s.style.width = natural.w * zoom + "px";
        s.style.height = natural.h * zoom + "px";
      }
      palco.scrollLeft = cx * zoom - palco.clientWidth / 2;
      palco.scrollTop = cy * zoom - palco.clientHeight / 2;
      zoomValor.textContent = Math.round(zoom * 100) + "%";
    }
    const escalaQueCabe = () => {
      const r = palco.getBoundingClientRect();
      return Math.min((r.width - 48) / natural.w, (r.height - 48) / natural.h);
    };
    const ajustar = () => aplicarZoom(escalaQueCabe());
    function abrirDiagrama(svgOriginal, origem, quadro) {
      if (!svgOriginal) return;
      const idNovo = svgOriginal.id + "-ampliado";
      const s = svgOriginal.cloneNode(true);
      s.id = idNovo;
      s.querySelectorAll("style").forEach((st) => st.textContent = st.textContent.split("#" + svgOriginal.id).join("#" + idNovo));
      const vb = s.viewBox.baseVal;
      natural = { w: vb?.width || 600, h: vb?.height || 400 };
      s.removeAttribute("width");
      s.style.minWidth = "0";
      s.style.maxWidth = "none";
      palco.replaceChildren(s);
      abrirDialogo(dlgDiagrama, origem);
      const cabe = escalaQueCabe();
      aplicarZoom(cabe >= 0.75 ? Math.min(cabe, 1.5) : 1);
      palco.scrollLeft = 0;
      palco.scrollTop = Math.max(0, (palco.scrollHeight - palco.clientHeight) / 2);
      palco.focus({ preventScroll: true });
      const deFigura = () => {
        const f = quadro.getBoundingClientRect(), d = dlgDiagrama.getBoundingClientRect();
        return `translate(${f.left - d.left}px, ${f.top - d.top}px) scale(${f.width / d.width}, ${f.height / d.height})`;
      };
      const reduzido = movimentoReduzido();
      dlgDiagrama.style.transformOrigin = "0 0";
      dlgDiagrama.animate(reduzido ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: deFigura(), opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: reduzido ? 120 : 240, easing: SM_SAIDA });
      if (!reduzido) palco.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
      dlgDiagrama._volta = () => {
        const red = movimentoReduzido();
        if (!quadro.isConnected) return null;
        return dlgDiagrama.animate(red ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: "none", opacity: 1 }, { transform: deFigura(), opacity: 0 }], { duration: red ? 100 : 180, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
      };
    }
    let arrasto = null;
    palco.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      arrasto = { x: e.clientX, y: e.clientY, l: palco.scrollLeft, t: palco.scrollTop };
      palco.setPointerCapture(e.pointerId);
      palco.classList.add("arrastando");
    });
    palco.addEventListener("pointermove", (e) => {
      if (!arrasto) return;
      palco.scrollLeft = arrasto.l - (e.clientX - arrasto.x);
      palco.scrollTop = arrasto.t - (e.clientY - arrasto.y);
    });
    for (const ev of ["pointerup", "pointercancel"]) palco.addEventListener(ev, () => {
      arrasto = null;
      palco.classList.remove("arrastando");
    });
    dlgDiagrama.querySelectorAll("[data-zoom]").forEach((b) => b.addEventListener("click", () => {
      const d = Number(b.dataset.zoom);
      if (d === 0) ajustar();
      else aplicarZoom(zoom * (d > 0 ? 1.25 : 0.8));
    }));
    palco.addEventListener("keydown", (e) => {
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        aplicarZoom(zoom * 1.25);
      }
      if (e.key === "-") {
        e.preventDefault();
        aplicarZoom(zoom * 0.8);
      }
      if (e.key === "0") {
        e.preventDefault();
        ajustar();
      }
    });
    shell.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && e.target.classList?.contains("sm-icone")) e.target.classList.add("sm-sem-dica");
    });
    for (const ev of ["focusout", "pointerleave"]) shell.addEventListener(ev, (e) => {
      if (e.target.classList?.contains("sm-icone")) e.target.classList.remove("sm-sem-dica");
    }, true);
    botaoExternos.addEventListener("click", (e) => abrirDialogo(dlgExternos, e.currentTarget));
    permitirTodos.addEventListener("click", async () => {
      await permitir([...externos.keys()].filter((u) => ["bloqueado", "falhou"].includes(estadoExterno(u))));
      dlgExternos.close();
    });
    const salvar = () => aoPreferir?.({ estilo: raiz.dataset.estilo, tema: raiz.dataset.tema, movimento: raiz.dataset.movimento ?? null });
    function pontoDeLeitura() {
      const topo = barra.getBoundingClientRect().bottom + 8;
      for (const b of doc.querySelectorAll(":scope > [data-bloco]")) {
        const r = b.getBoundingClientRect();
        if (r.bottom > topo) return { b, fracao: r.height ? Math.max(0, (topo - r.top) / r.height) : 0, deslocamento: r.top - topo };
      }
      return null;
    }
    function restaurarPonto(p) {
      if (!p || raiz.scrollTop < 4) return;
      const topo = barra.getBoundingClientRect().bottom + 8;
      const r = p.b.getBoundingClientRect();
      const alvo = p.fracao > 0 ? r.top + p.fracao * r.height - topo : r.top - topo - p.deslocamento;
      raiz.scrollTo({ top: raiz.scrollTop + alvo, behavior: "instant" });
    }
    let soltarAncora = null;
    function ancorar(p) {
      soltarAncora?.();
      if (!p) return;
      let vivo = true;
      const passo = () => {
        if (!vivo) return;
        restaurarPonto(p);
        setTimeout(passo, 50);
      };
      passo();
      const parar = () => {
        vivo = false;
        clearTimeout(t2);
        for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) raiz.removeEventListener(e, parar);
        soltarAncora = null;
      };
      const t2 = setTimeout(parar, 1500);
      for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) raiz.addEventListener(e, parar, { passive: true, once: true });
      document.fonts?.ready.then(() => restaurarPonto(p));
      soltarAncora = parar;
    }
    function nomeDoTrecho(b) {
      let n = b;
      while (n && !/^H[1-6]$/.test(n.tagName)) n = n.previousElementSibling;
      return n ? n.textContent.trim() : null;
    }
    let pontoPrevio = null;
    for (const ev of ["keydown", "pointerdown"]) barra.addEventListener(ev, () => {
      pontoPrevio = { p: pontoDeLeitura(), y: raiz.scrollTop, t: performance.now() };
    }, true);
    function pontoParaTroca() {
      const prev = pontoPrevio;
      pontoPrevio = null;
      if (prev && performance.now() - prev.t < 1e3) {
        if (Math.abs(raiz.scrollTop - prev.y) > 1) raiz.scrollTo({ top: prev.y, behavior: "instant" });
        return prev.p;
      }
      return pontoDeLeitura();
    }
    const redesenharTudo = async () => {
      for (const r of renderizadores) await r();
    };
    async function trocarEstilo(valor) {
      if (raiz.dataset.estilo === valor) return;
      const ponto = pontoParaTroca();
      const aplicar = () => {
        raiz.dataset.estilo = valor;
        restaurarPonto(ponto);
      };
      if (!movimentoReduzido() && document.startViewTransition) {
        try {
          await document.startViewTransition(aplicar).updateCallbackDone;
        } catch {
          aplicar();
        }
      } else aplicar();
      salvar();
      ancorar(ponto);
      const trecho = ponto && raiz.scrollTop > 4 ? nomeDoTrecho(ponto.b) : null;
      anunciar(uiText("Estilo $1.", SM_ESTILOS[valor]) + (trecho ? uiText(" Voc\xEA continua em \u201C$1\u201D.", trecho) : ""));
    }
    async function trocarTema(valor) {
      if (raiz.dataset.tema === valor) return;
      const ponto = pontoParaTroca();
      raiz.dataset.tema = valor;
      salvar();
      restaurarPonto(ponto);
      ancorar(ponto);
      await redesenharTudo();
      anunciar(valor === "sistema" ? uiText("Tema $1 (agora $2).", SM_TEMAS[valor], SM_TEMAS[temaEfetivo() === "escuro" ? "escuro" : "claro"]) : uiText("Tema $1.", SM_TEMAS[valor]));
    }
    for (const r of ajustes.querySelectorAll('input[name="sm-estilo"]')) r.addEventListener("change", () => r.checked && trocarEstilo(r.value));
    for (const r of ajustes.querySelectorAll('input[name="sm-tema"]')) r.addEventListener("change", () => r.checked && trocarTema(r.value));
    movimento.checked = movimentoReduzido();
    movimento.addEventListener("change", () => {
      raiz.dataset.movimento = movimento.checked ? "reduzido" : "normal";
      salvar();
      anunciar(movimento.checked ? uiText("Movimento reduzido.") : uiText("Movimento ativado."));
    });
    const aoMudarMovimento = () => {
      if (!raiz.dataset.movimento) movimento.checked = reduzSO.matches;
    };
    const aoMudarTema = () => {
      if (raiz.dataset.tema === "sistema") redesenharTudo();
    };
    reduzSO.addEventListener("change", aoMudarMovimento);
    escuroSO.addEventListener("change", aoMudarTema);
    if (!nativeControls) {
      const fecharPainel = (devolverFoco) => {
        abrirAjustes.setAttribute("aria-expanded", "false");
        ajustes.classList.remove("aberto");
        if (devolverFoco) abrirAjustes.focus({ preventScroll: true });
      };
      abrirAjustes.addEventListener("click", () => {
        const aberto = abrirAjustes.getAttribute("aria-expanded") === "true";
        abrirAjustes.setAttribute("aria-expanded", String(!aberto));
        ajustes.classList.toggle("aberto", !aberto);
        if (!aberto) ajustes.querySelector("input:checked")?.focus({ preventScroll: true });
      });
      ajustes.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && ajustes.classList.contains("aberto")) fecharPainel(true);
      });
      shell.addEventListener("click", (e) => {
        if (ajustes.classList.contains("aberto") && !barra.contains(e.target)) fecharPainel(false);
      });
      verFonte.addEventListener("click", () => {
        const mostrar = bruto.hidden;
        bruto.hidden = !mostrar;
        pagina.hidden = mostrar;
        verFonte.textContent = mostrar ? uiText("Ver leitura") : uiText("Ver fonte");
        verFonte.setAttribute("aria-pressed", String(mostrar));
        anunciar(mostrar ? uiText("Mostrando o Markdown recebido.") : uiText("Mostrando a leitura."));
      });
      fechar.addEventListener("click", aoFechar);
      corrigir.addEventListener("click", aoCorrigir);
      restaurar.addEventListener("click", aoRestaurar);
    }
    smRealcarCodigo(doc);
    setTimeout(() => {
      const visiveis = new IntersectionObserver((es) => {
        for (const e of es) if (e.isIntersecting) {
          visiveis.unobserve(e.target);
          e.target._desenhar?.();
        }
      }, { root: raiz, rootMargin: "600px 0px" });
      for (const [fig, desenhar] of pendentes) {
        fig._desenhar = desenhar;
        visiveis.observe(fig);
      }
    }, 0);
    return {
      fechar: nativeControls ? fechar.querySelector("input") : fechar,
      estado,
      navegarTrecho,
      abrirTrecho,
      destruir() {
        recursosLocais.abort();
        for (const carga of imagensLocais.values()) carga.then((objeto) => URL.revokeObjectURL(objeto), () => {
        });
        imagensLocais.clear();
        soltarAncora?.();
        reduzSO.removeEventListener("change", aoMudarMovimento);
        escuroSO.removeEventListener("change", aoMudarTema);
        for (const fig of doc.querySelectorAll(".sm-grafico__arte")) fig._view?.finalize();
      }
    };
  }
  (() => {
    if (window === window.top && location.origin === "https://github.com") {
      globalThis.__safariMarkdownGitHubRead = (url) => readGithubPage(url, location.href);
    }
    if (globalThis.__safariMarkdownInstalled) return;
    globalThis.__safariMarkdownInstalled = true;
    const api = globalThis.browser || globalThis.chrome;
    const readerAttribute = "data-safari-markdown-reader";
    const readerRevision = "4";
    const disposeEvent = "safari-markdown:dispose";
    const closeEvent = "safari-markdown:close";
    let host;
    let automatic = "ineligible";
    let markdownReading;
    let closeCount = 0;
    document.addEventListener(closeEvent, () => {
      closeCount++;
    });
    function mountedReaders() {
      return [...document.querySelectorAll("html > safari-markdown-reader")].filter(
        (element) => element.shadowRoot?.querySelector(".sm-shell")
      );
    }
    function removeReader(element) {
      if (element === host) {
        leitor?.destruir();
        host = null;
        leitor = null;
      } else {
        element.dispatchEvent(new Event(disposeEvent));
      }
      element.remove();
    }
    function reuseReader() {
      const readers = mountedReaders();
      const current = readers.findLast(
        (element) => element.getAttribute(readerAttribute) === readerRevision && !element.shadowRoot.querySelector(".sm-native-close:checked")
      );
      if (!current) return false;
      for (const element of readers) {
        if (element !== current) removeReader(element);
      }
      return true;
    }
    const scrollToFragment = () => leitor?.navegarTrecho();
    window.addEventListener("hashchange", scrollToFragment);
    window.addEventListener("pageshow", () => requestAnimationFrame(scrollToFragment));
    let leitor;
    async function read(source, original = source, explanation = "", { reuse = false, replace } = {}) {
      const before = closeCount;
      if (!explanation && source.includes("\uFFFD"))
        explanation = uiText(repairText(source).warning);
      const [result, prefs] = await Promise.all([
        api.runtime.sendMessage({ type: "render", source }),
        api.runtime.sendMessage({ type: "preferencias" }).catch(() => null)
      ]);
      if (result.error) throw new Error(result.error);
      if (before !== closeCount || replace && !replace.isConnected) return false;
      if (reuse && reuseReader()) return true;
      const { raiz: nextHost, sombra: shadow } = smCriarSuporteLeitor();
      nextHost.setAttribute(readerAttribute, readerRevision);
      const style = document.createElement("style");
      const probe = document.createElement("button");
      let nativeControls = true;
      probe.addEventListener("click", () => {
        nativeControls = false;
      }, { once: true });
      probe.click();
      nextHost.toggleAttribute("data-sm-native", nativeControls);
      style.textContent = smEstilosLeitor(result.css, nativeControls);
      shadow.append(style);
      const fragment = safeDocument(result.html, location.href);
      const nextReader = smMontarLeitor({
        raiz: nextHost,
        sombra: shadow,
        fragmento: fragment,
        original,
        explicacao: explanation,
        preferencias: prefs?.valor,
        nativeControls,
        aoPreferir: (valor) => api.runtime.sendMessage({ type: "preferencias", valor }).catch(() => {
        }),
        aoFechar: () => {
          document.dispatchEvent(new Event(closeEvent));
          for (const element of mountedReaders()) removeReader(element);
        },
        aoCorrigir: () => {
          const fixed = repairText(original);
          read(fixed.text, original, uiText(fixed.warning), { replace: nextHost }).catch((error) => {
            nextReader.estado.textContent = error.message;
          });
        },
        aoRestaurar: () => read(original, original, t("sourceRestored"), { replace: nextHost }).catch((error) => {
          nextReader.estado.textContent = error.message;
        })
      });
      nextHost.addEventListener(disposeEvent, () => {
        nextReader.destruir();
        if (host === nextHost) {
          host = null;
          leitor = null;
        }
      }, { once: true });
      const preceding = mountedReaders();
      document.documentElement.append(nextHost);
      for (const element of preceding) removeReader(element);
      host = nextHost;
      leitor = nextReader;
      try {
        leitor.fechar.focus({ preventScroll: true });
      } catch {
      }
      requestAnimationFrame(scrollToFragment);
      return true;
    }
    async function readMarkdown() {
      if (document.readyState === "loading") {
        await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
      }
      if (reuseReader()) {
        automatic = "rendered";
        return { ok: true };
      }
      if (markdownReading) return markdownReading;
      const source = rawMarkdown(document);
      if (source === null) return { ok: false, code: "NOT_MARKDOWN" };
      const decoded = decodeDocument(source, document.characterSet);
      automatic = "pending";
      markdownReading = read(decoded.text, source, uiText(decoded.warning), { reuse: true }).then(
        (rendered) => {
          automatic = rendered ? "rendered" : "ineligible";
          return { ok: rendered };
        },
        () => {
          automatic = "failed";
          return { ok: false, error: t("renderTabFailed") };
        }
      ).finally(() => {
        markdownReading = null;
      });
      return markdownReading;
    }
    function remoteVaultCandidate() {
      const url = new URL(location.href);
      if (url.protocol !== "https:" || url.username || url.password || /[?#]/.test(url.href) || /%2f|%5c/i.test(url.pathname)) return null;
      const mime = document.contentType;
      const json = /\.json$/i.test(url.pathname) && (mime === "application/json" || /^application\/[\w.+-]+\+json$/.test(mime));
      if (!json && (mime !== "text/html" || !/(?:\/|\/index\.html?)$/i.test(url.pathname))) return null;
      const root = url.pathname.endsWith("/") ? url : new URL(".", url);
      const noteUnderRoot = (href) => {
        if (typeof href !== "string" || /[\\]|%2f|%5c/i.test(href)) return false;
        try {
          const note = new URL(href, url);
          return note.origin === root.origin && !note.username && !note.password && !/[?#]/.test(note.href) && note.pathname.startsWith(root.pathname) && /\.(?:md|markdown|mdown|mkd)$/i.test(decodeURIComponent(note.pathname));
        } catch {
          return false;
        }
      };
      if (json) {
        const content = document.body?.textContent;
        if (!content || content.length > 1024 * 1024) return null;
        try {
          const index = JSON.parse(content);
          return index?.version === 1 && Array.isArray(index.notes) && index.notes.some((note) => noteUnderRoot(note?.path)) ? url.href : null;
        } catch {
          return null;
        }
      }
      const listing = /^(?:index of|directory listing for)\s+\//i;
      if (!listing.test(document.title?.trim()) && !listing.test(document.querySelector("h1")?.textContent?.trim()) && !document.body?.querySelector("[data-safari-markdown-vault]")) return null;
      return [...document.querySelectorAll("a[href]")].some((link) => noteUnderRoot(link.getAttribute("href"))) ? url.href : null;
    }
    api.runtime.onMessage.addListener((message, sender, reply) => {
      if (sender.id !== api.runtime.id) return false;
      if (message?.type === "remote-vault-candidate") {
        reply({ url: remoteVaultCandidate() });
        return false;
      }
      if (message?.type === "reader-state") {
        reply({ executed: true, automatic });
        return false;
      }
      if (message?.type === "read-markdown") {
        readMarkdown().then(reply, () => reply({ error: t("readTabFailed") }));
        return true;
      }
      if (!["read-page", "read-selection"].includes(message?.type)) return false;
      const source = message.type === "read-selection" ? window.getSelection().toString() : document.body.innerText;
      if (!source.trim()) {
        reply({ error: t("selectText") });
        return false;
      }
      read(source).then(
        (rendered) => reply({ ok: rendered }),
        (error) => reply({ error: error.message })
      );
      return true;
    });
    void readMarkdown();
  })();
})();
