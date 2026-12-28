'use strict';

/**
 * Registra os comandos slash no Discord. Rode UMA vez (e de novo só se
 * mudar os comandos):  npm run deploy
 *
 * Com GUILD_ID no .env: registra só naquele servidor e aparece na hora
 * (ideal pra testar). Sem GUILD_ID: registro global, pode levar até ~1h
 * pra aparecer em todos os servidores.
 */

require('dotenv').config();

const { REST, Routes } = require('discord.js');
const { comandos } = require('./commands');

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId) {
  console.error('Faltam DISCORD_TOKEN e/ou CLIENT_ID no .env (veja .env.example).');
  process.exit(1);
}

const rest = new REST().setToken(token);
const corpo = comandos.map((c) => c.toJSON());

(async () => {
  try {
    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: corpo });
      console.log(`✅ ${corpo.length} comandos registrados no servidor ${guildId} (efeito imediato).`);
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body: corpo });
      console.log(`✅ ${corpo.length} comandos registrados globalmente (pode levar até ~1h pra aparecer).`);
    }
  } catch (erro) {
    console.error('❌ Falha ao registrar comandos:', erro.message);
    process.exit(1);
  }
})();
