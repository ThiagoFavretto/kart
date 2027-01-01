---
name: escrevendo-specs
description: Divide uma etapa do jogo de kart em specs pequenas com critérios de aceite verificáveis em docs/specs. Use antes de programar qualquer funcionalidade nova ou quando uma funcionalidade não tiver critério claro de pronto.
---

# Escrevendo specs

Arquivo: `docs/specs/NN-nome.md`.

```markdown
# Spec NN: nome
Objetivo em uma frase, do ponto de vista de quem joga.
## Critérios de aceite
- [ ] observável, com número quando houver, e fonte
## Fora desta spec
## Como testar
unitário: … | no jogo: … | online: …
```

- Um critério é bom quando duas pessoas concordariam se passou ou não. "Derrapagem gostosa" não serve; "256 unidades liberam o primeiro nível" serve.
- Spec que não cabe em uma sessão de trabalho deve ser dividida.
- Marque `[x]` só depois de ver o critério passar, com o teste ou a captura que o mostrou.
