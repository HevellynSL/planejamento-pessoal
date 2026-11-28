# Planejamento Pessoal

Aplicativo de finanças pessoais que separa **contas fixas** de **despesas extras** e projeta o **saldo mês a mês** pelos próximos 12 meses.

Feito com **React Native + Expo + TypeScript**. O mesmo código roda no **iPhone**, no **Android** e como **app web (PWA)**.

🔗 **Versão web:** https://planejamento-pessoal-liard.vercel.app
(no iPhone: abra no Safari → Compartilhar → *Adicionar à Tela de Início*)

> 🇬🇧 **English summary:** Personal finance app built with React Native, Expo and TypeScript. It separates recurring bills from one-off/instalment expenses, tracks monthly spending by category and projects the cash balance for the next 12 months (month-to-month rollover). Runs on iOS, Android and as an installable PWA. Fully offline: data stays on the device, with JSON backup/restore.

<!--
Capturas de tela: crie a pasta docs/prints, coloque os prints com estes nomes
e apague esta linha de comentário (e a de baixo) para elas aparecerem.

| Visão Geral | Lançamentos | Linha do Tempo |
|---|---|---|
| ![Visão Geral](docs/prints/visao-geral.png) | ![Lançamentos](docs/prints/lancamentos.png) | ![Linha do Tempo](docs/prints/linha-do-tempo.png) |
-->

---

## Funcionalidades

- **Caixa que acompanha você:** informe o saldo do banco uma vez; ao marcar uma conta como paga, uma receita como recebida ou lançar um gasto, o caixa se atualiza sozinho.
- **Projeção de 12 meses:** o que sobra em um mês passa para o seguinte (*rollover*), com gráfico e linha do tempo detalhada.
- **Três tipos de lançamento:**
  - **Recorrentes** (aluguel, internet...) com início e fim opcionais;
  - **Extras** à vista ou parcelados (ex.: 6x a partir de março), com centavos exatos na última parcela;
  - **Receitas** fixas ou pontuais.
- **Gastos do mês por categoria** (mercado, farmácia...) com orçamento, real x estimado e categorias arquiváveis.
- **Vários planejamentos** com moedas diferentes (ex.: "Meu" em € e "Sogros" em R$), sem misturar valores.
- **Histórico** dos meses anteriores, com meses "em aberto" e "fechados".
- **Mudança de valor a partir de um mês** (ex.: aluguel sobe em março) sem alterar o passado.
- **Backup e restauração** em arquivo `.json`, compatível entre celular e web.
- **100% offline:** sem conta e sem servidor; os dados ficam no aparelho.

## Tecnologias

| | |
|---|---|
| Framework | React Native 0.88 · Expo SDK 58 · React 19 (React Compiler) |
| Linguagem | TypeScript |
| Navegação | Expo Router (abas nativas no celular, abas em JavaScript na web) |
| Armazenamento | AsyncStorage (celular) / armazenamento do navegador (web) |
| Web | react-native-web, PWA publicado na Vercel |

## Estrutura

```
src/
├── app/                 # Telas (Expo Router)
│   ├── _layout.tsx      # Abas, tela de abertura
│   ├── index.tsx        # Visão Geral
│   ├── gastos.tsx       # Gastos do mês por categoria
│   ├── lancamentos.tsx  # Recorrentes, extras e receitas
│   └── linha-do-tempo.tsx
├── components/          # Peças visuais reutilizáveis
├── projection.ts        # Motor de cálculo (projeção, parcelas, histórico)
├── DadosContext.tsx     # Estado global e ações
├── storage.ts           # Persistência, validação e migração
├── backup.ts            # Backup no celular
├── backup.web.ts        # Backup na web
└── types.ts             # Modelo de dados
public/                  # Arquivos do PWA (manifest, ícones, index.html)
scripts/publicar-web.js  # Gera e publica a versão web
```

As telas não calculam nada: elas leem do `DadosContext`, que usa o `projection.ts` (funções puras) para calcular a projeção.

## Como rodar

Pré-requisitos: Node.js LTS e o app **Expo Go** no celular.

```bash
npm install
npx expo start        # escaneie o QR code com o Expo Go
npx expo start --web  # versão web no navegador
```

Publicar a versão web (Vercel):

```bash
node scripts/publicar-web.js
```

## Próximos passos

- [ ] Publicação na Google Play (EAS Build)
- [ ] Publicação na App Store
- [ ] Notificações de vencimento e modo escuro

---

Desenvolvido por **Hevellyn** · [GitHub](https://github.com/HevellynSL)
