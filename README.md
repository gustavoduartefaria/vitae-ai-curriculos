# Vitae AI

Aplicativo mobile instalável para criar, revisar e exportar currículos profissionais com assistência inteligente e privacidade local.

## O que o aplicativo faz

- Editor completo de dados pessoais, experiências, formação, competências, idiomas e certificações
- Geração inteligente de resumo profissional
- Melhoria de descrições sem inventar resultados
- Nota de qualidade e revisão guiada do currículo
- Comparação de palavras-chave com uma vaga
- Três modelos profissionais
- Exportação em PDF, cópia, compartilhamento e backup
- Salvamento automático no aparelho
- Instalação como aplicativo no Android, iPhone e computador
- Funcionamento offline após o primeiro acesso

## Rodar no computador

Requisito: Node.js 22.13 ou superior.

No Windows, você também pode dar dois cliques em `ABRIR VITAE AI.bat`.

```powershell
npm install
npm run dev
```

Abra `http://localhost:3000`.

## Testar a versão de produção

```powershell
npm run lint
npm test
```

## Privacidade

O Vitae AI não envia currículos ou descrições de vagas para serviços externos. A análise inteligente é executada localmente e os dados são salvos no navegador do aparelho.
