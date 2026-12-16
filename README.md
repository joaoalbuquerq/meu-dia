# Meu dia

App de organização pessoal: compromissos do dia, lembretes com horário e registro do que você fez.
Site estático (HTML, CSS e JS puros), funciona no PC e no celular e pode ser instalado na tela inicial.

## Publicar no GitHub Pages

1. Crie um repositório e envie todos os arquivos desta pasta para a raiz dele.
2. No GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, escolha `main` e a pasta `/ (root)`.
3. Em alguns minutos o app fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

## Como funciona

- **Fundo animado** com 6 opções (céu estrelado, aurora, colinas ao entardecer, neve, vaga-lumes e liso). Troque pelo botão **Fundo** no menu. Respeita a opção de reduzir movimento do sistema.
- **Menu flutuante** e transparente no meio da tela, que pode ser recolhido para mostrar só os ícones.
- **Frases motivacionais**: uma frase do dia na home e uma nova a cada foco (toque nela para trocar).

- **Hoje**: céu ilustrado que acompanha a hora do dia (sol e lua), relógio, timer de foco em andamento, compromissos do dia em ordem de horário com a linha do "agora", itens sem horário e o que já foi feito hoje.
- **Foco**: timer pomodoro (25/5/15 min, pausa longa a cada 4 focos, tudo ajustável). Você diz no que está trabalhando, cada foco concluído vai para a lista Feito, e o app mostra quantos focos cabem antes do próximo compromisso.
- **Próximos**: lista dos próximos 14 dias (não é um calendário).
- **Feito**: tudo que você marcou como feito, mais atividades avulsas que você registrar, agrupado por dia.
- Compromissos podem repetir todo dia, em dias úteis ou toda semana.
- Os dados ficam no `localStorage` do navegador. Use **Exportar/Importar backup** para levar de um aparelho a outro.

## Limites dos lembretes

O app avisa com notificação do sistema (se permitido), vibração e um aviso na tela, **enquanto estiver aberto** (aba aberta, mesmo em segundo plano, ou app instalado aberto).
Sem um servidor, um site no GitHub Pages não consegue acordar o celular com o app fechado.
