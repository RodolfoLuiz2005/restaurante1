PROJETO: RL Restaurante - Cardápio Digital + Painel Administrativo

Tecnologias:
- HTML
- CSS
- JavaScript puro
- LocalStorage para simular banco de dados em tempo real no navegador
- Chart.js via CDN para gráficos financeiros

Como abrir:
1. Abra o arquivo index.html para ver a área do cliente.
2. Abra o arquivo admin.html para ver o painel administrativo.
3. Senha do administrador: 987654329

Fluxo:
- Cliente informa nome, quantidade de pessoas, mesa ou endereço de delivery.
- Cliente escolhe itens do cardápio.
- Pedido vai para o carrinho.
- Ao finalizar, o pedido aparece no painel Kanban do administrador.
- O administrador muda os status: Novo > Em preparo > Pronto > Entregue.
- Cada mudança registra histórico com data, hora e responsável.
- O painel financeiro mostra faturamento do mês, pedidos, ticket médio e gráficos.
- O cardápio diário pode ser atualizado pelo painel administrativo.
- O botão de reset do rendimento mensal exige a senha do administrador.

Observação:
Por ser HTML/CSS/JS puro, os dados ficam no LocalStorage do navegador. Para produção real, o próximo passo seria conectar com Firebase ou Supabase.
