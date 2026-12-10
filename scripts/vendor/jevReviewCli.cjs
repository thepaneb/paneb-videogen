#!/usr/bin/env node
// Entrypoint fino para o CLI vendorizado (jevReview.js exporta main, não executa).
const { main } = require('./jevReview.js');

main(process.argv.slice(2))
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(`ERRO: ${error && error.message ? error.message : error}`);
    process.exit(1);
  });
