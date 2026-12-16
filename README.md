# Meu dia

App de organização pessoal: compromissos do dia, lembretes com horário e registro do que você fez.
Site estático (HTML, CSS e JS puros), funciona no PC e no celular e pode ser instalado na tela inicial.

## Publicar no GitHub Pages

1. Crie um repositório e envie todos os arquivos desta pasta para a raiz dele.
2. No GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, escolha `main` e a pasta `/ (root)`.
3. Em alguns minutos o app fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

## Como funciona

- **Hoje**: relógio, compromissos do dia em ordem de horário com a linha do "agora", itens sem horário e o que já foi feito hoje.
- **Próximos**: lista dos próximos 14 dias (não é um calendário).
- **Feito**: tudo que você marcou como feito, mais atividades avulsas que você registrar, agrupado por dia.
- Compromissos podem repetir todo dia, em dias úteis ou toda semana.
- Os dados ficam no `localStorage` do navegador. Use **Exportar/Importar backup** para levar de um aparelho a outro.

## Limites dos lembretes

O app avisa com notificação do sistema (se permitido), vibração e um aviso na tela, **enquanto estiver aberto** (aba aberta, mesmo em segundo plano, ou app instalado aberto).
Sem um servidor, um site no GitHub Pages não consegue acordar o celular com o app fechado.
