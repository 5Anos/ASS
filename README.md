# Atelier ReForma — Plataforma de Transformação de Vestuário e Reconstrução Têxtil

Plataforma autónoma de engenharia têxtil e modelação paramétrica em **Português Europeu (PT-PT)** para transformar peças de vestuário existentes em novos modelos tecnicamente exequíveis, preservando rigorosamente as cores, texturas, quantidades e limites físicos dos materiais fornecidos.

## Princípios de Engenharia

- **Conservação Material Absoluta**: o sistema nunca inventa tecidos, cores, estampados ou metros adicionais fora do inventário registado pelo utilizador.
- **Independência de Runtime**: todos os motores de engenharia (geometria 2D, deconstrução de painéis, antropometria ISO 8559, graduação diferencial, modelação paramétrica em mm, encaixe poligonal 2D, validação de costuras, análise cromática local Canvas 2D e exportação SVG/DXF/PDF) correm localmente sem dependência da Gemini API nem de APIs generativas externas.
- **Universalidade 17 × 17**: qualquer categoria de peça de origem pode ser transformada em qualquer categoria de destino (incluindo conjuntos de duas peças e combinação de múltiplas peças de origem).
- **Modos A e B**: suporta estimação provisória sobre peça montada (Modo A) e medição exata de painéis desmontados (Modo B), com exclusão obrigatória de zonas danificadas e emendas estruturais (piecing) explícitas.
- **Exportação Técnica 1:1 (mm)**: moldes em SVG 1:1, AutoCAD R12 DXF, plano de corte SVG 1:1, PDF em mosaico A4/A3 com recorte geométrico Cohen-Sutherland e dossiê técnico JSON.

## Execução Local

```bash
npm install
npm run dev
```

A aplicação fica disponível em `http://localhost:3000`.

## Verificação e Testes de Aceitação

```bash
npm run verify
```

Este comando executa sequencialmente:
1. `npm run lint` — verificação estrita de tipos TypeScript (`tsc --noEmit`).
2. `npm run test` — bateria completa de testes unitários de engenharia (conservação cromática/textural, impossibilidade física em XXL, deconstrução, danos, graduação diferencial, costuras emparelhadas, encaixe poligonal em painéis desconectados, bloqueio direcional de pelo/riscas, recorte PDF Cohen-Sutherland, instruções de confeção por categoria e governação RGPD).
3. `npm run lint:rules` — auditoria estática de `firestore.rules`.
4. `npm run build` — compilação de produção Vite.

## Publicação e Deploy no GitHub (GitHub Pages)

Este repositório inclui o workflow automático `.github/workflows/ci-deploy.yml`:

1. Publique o repositório no GitHub (via botão **Save to GitHub** do AI Studio ou `git push -u origin main`).
2. No repositório GitHub, aceda a **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. A cada push para `main`, o GitHub executa os testes, audita as regras de segurança, gera o build com o caminho base do repositório (`VITE_BASE_PATH`) e publica automaticamente o site.
5. Caso utilize início de sessão Google com Firebase Auth no domínio `*.github.io`, adicione esse domínio em **Firebase Console → Authentication → Settings → Authorized domains**.

## Deploy Alternativo via Firebase Hosting

```bash
npm run build
firebase deploy --only hosting,firestore:rules
```

## Privacidade, RGPD e Licenças

Consulte a secção **Engenharia e IA** na aplicação para gerir consentimentos explícitos de aprendizagem contínua (desativados por predefinição), auditar a matriz honesta de implementação e verificar o registo jurídico de licenças de datasets e bibliotecas.
