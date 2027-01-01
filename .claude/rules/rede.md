---
paths:
  - "src/net/**"
  - "server/**"
---

# Rede

- Toda mensagem recebida pelo servidor é validada antes do uso: tipo, tamanho, números finitos, sala e dono do kart.
- Mudou o formato de uma mensagem: aumente `PROTOCOL` em `src/net/protocol.ts`.
- Nome de jogador entra na tela com `textContent`, nunca com `innerHTML`.
