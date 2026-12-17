# AI Betting Robot V1 — starter cloud project

Dashboard responsivo para Safari/iPhone 15, com backend FastAPI.

## O que já funciona
- Dashboard web responsivo.
- Configuração de banca inicial de $50.
- Limite por registo de 1% da banca ($0.50 inicialmente).
- Limite diário de perda configurado em 3% ($1.50 inicialmente; é um parâmetro de controlo, não uma garantia).
- Registo e histórico de apostas feitas manualmente.
- Scanner com as sete modalidades selecionadas, sem inventar eventos ou odds.

## Limitações intencionais
- Não existe feed de odds ao vivo ligado nesta versão.
- Não existe integração oficial de colocação de apostas BetMGM.
- A aplicação não faz login, não clica nem envia apostas à BetMGM.
- `LIVE_BETTING_ENABLED` fica `false`. Não altere para `true` para tentar contornar a ausência de integração oficial.

## Executar localmente
Requer Python 3.11+.

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Abrir `http://127.0.0.1:8000`.

## Executar em cloud
O projeto inclui Dockerfile. Publique-o num serviço cloud que suporte Docker e configure:
- `STARTING_BANKROLL=50`
- `RISK_PER_BET=0.01`
- `DAILY_LOSS_LIMIT=0.03`
- `LIVE_BETTING_ENABLED=false`

**Persistência:** configure um volume persistente para a pasta `/app/data`, porque o histórico desta versão é guardado em `data/state.json`. Sem volume persistente, os registos podem desaparecer após reinício/redeploy.

## Próximas fases
1. Escolher um fornecedor de dados desportivos com plano gratuito e confirmar limites/licença.
2. Criar adaptador para odds e resultados, sem scraping não autorizado.
3. Validar previsões em paper trading e medir calibração/ROI antes de considerar dinheiro real.
4. Só considerar qualquer integração de apostas se a BetMGM disponibilizar e autorizar formalmente uma API/integração aplicável à conta e jurisdição.
