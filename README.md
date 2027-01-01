# Surto na Vila (v2.6)

Jogo tático 3D em estilo diorama em miniatura (Three.js WebGL2, interface PT-BR, bundle único offline `dist/index.html`) empacotado também como APK Android nativo (`com.surtonavila.game`).

## Principais Recursos (v2.6)

- **Diorama 3D PBR/IBL em miniatura** com 4 cidades ampliadas (`Praça do Campinho`, `Bairro das Lanternas`, `Vila do Farol` e `Metrópole Central`).
- **4 tipos de zumbis posicionáveis**: Andarilho, Corredor, Brutamontes e **Titã Boss** (com martelo de pedra rachada, barra de vida 3D + no HUD, mortes diretas no impacto e geração periódica de cria fraca `minion` saindo da barriga para perseguir civis).
- **Modos de jogo**: **Clássico** e **Modo Quartéis** (fortalezas `QUARTEL` que enviam reforços de guardas até serem destruídas), ambos **sem limite de tempo** (`∞` no planejamento, cronômetro progressivo no combate).
- **Defesa inteligente**: Guardas com evolução por EXP (Nv.1–4), mira horizontal rápida, **Último Guarda** com metralhadora giratória e **Curandeiros** de campo.
- **Controles de combate**: ações táticas ao vivo (`Atrair`, `Frenesi`, `Apagão`, `Reforço`), botão para **minimizar a tela durante o combate** e efeitos sonoros sintetizados offline via Web Audio API.

## Build Web (Local)

```bash
npm install
npm run build
```

O comando gera o arquivo único offline `dist/index.html`, pronto para abrir em qualquer navegador moderno ou embutir no Android WebView.

## Verificação Automatizada (Playwright)

Os scripts em `scripts/verify_*.py` executam validações visuais e funcionais contra `dist/index.html` (exemplo: `python3 scripts/verify_v26.py`).

## Build Android (APK)

O arquivo de assinatura (`android/surto-na-vila.keystore`) **não** é versionado neste repositório por segurança (bloqueado pelo `.gitignore`). Para gerar o APK localmente com o Android SDK / build-tools 35.0.0 configurados:

```bash
export ANDROID_HOME=/caminho/para/android-sdk
export SURTO_KEYSTORE_PASS="sua-senha-da-keystore"
# Opcional: export SURTO_KEY_ALIAS="surtonavila"
bash android/build_apk.sh
```

Se a keystore não existir em `android/surto-na-vila.keystore`, o script criará uma nova usando a senha informada em `SURTO_KEYSTORE_PASS`. Guarde seu arquivo `.keystore` original em local seguro para continuar atualizando o app por cima de instalações existentes.
