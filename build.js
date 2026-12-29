// Lê o feed e gera public/episodios.json (roda no GitHub Actions)
const fs = require('fs');
const { getData } = require('./lib/feed');

getData()
  .then((data) => {
    if (data.demo) throw new Error('Preencha o feedUrl no config.js');
    fs.writeFileSync('public/episodios.json', JSON.stringify(data));
    console.log(`${data.episodes.length} episódios gerados`);
  })
  .catch((err) => { console.error(err.message); process.exit(1); });
