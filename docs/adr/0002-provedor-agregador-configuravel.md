# 0002 — Provedor agregador genérico configurável por ambiente

- **Status:** aceita
- **Data:** 2026-11-22
- **Contexto:** fal, Replicate e Civitai API expõem vídeo por REST, mas cada um tem nomes de campo,
  vocabulário de status e URL de resultado diferentes. Escrever um `providers/x.ts` por agregador
  repete o mesmo HTTP e atrasa a validação. O contrato `VideoProvider` já é pequeno (submit/poll/cancel).
- **Decisão:** `providers/generic.ts` + `GENERIC_<NOME>_*` (URL, auth, CREATE/POLL/CANCEL, `ID_FIELD`,
  `STATUS_FIELD`/`STATUS_MAP`, `VIDEO_FIELD`, `DURATION_FIELD`, `CREATE_BODY` com substituições e `CAPS`).
  Cada entrada de `GENERIC_PROVIDERS` vira `generic-<nome>` no `/capabilities`.
- **Consequências:** adicionar um agregador passa a ser configuração, não código; o mapeamento cobre
  só REST simples (sem upload de imagem nem webhooks na v1). O teste sem rede usa `fetch` falso;
  provedores que fogem do formato (auth exótica, multipart, SDK) continuam merecendo arquivo próprio.
